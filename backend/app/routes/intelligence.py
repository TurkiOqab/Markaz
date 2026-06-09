"""Intelligence routes — admin-gated today (designed to move to غازي later).

All thresholds, pattern definitions, and pattern→suggestion mappings live in
the database (see app.models.intelligence). The detector reads the LATEST
settings on every call, so a UI threshold change immediately changes alert
behavior — this is the test of the "no value buried" principle.

Endpoints:
- /api/intel/settings              GET, PUT
- /api/intel/pattern-suggestions   GET, POST, PATCH /{id}, DELETE /{id}
- /api/intel/applied-suggestions   GET, POST, DELETE /{id}
- /api/intel/clusters              GET (runs the detector)
- /api/intel/impact                GET (before/after per applied suggestion)
"""

import json
from collections import defaultdict
from datetime import date, datetime, timedelta
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import get_db
from app.dependencies import get_current_chief
from datetime import datetime as _dt

from app.dependencies import get_current_actor
from app.models import (
    AppliedSuggestion,
    Incident,
    IntelAlert,
    IntelligenceSettings,
    PatternSuggestion,
)
from app.models.app_users import AppUser
from app.models.auth import Chief
from app.models.intelligence import IntelIndicator, IntelRule
from app.schemas.common import IncidentType
from app.schemas.intelligence import (
    AppliedSuggestionCreate,
    AppliedSuggestionOut,
    ClusterIncident,
    DetectedCluster,
    ImpactReport,
    IndicatorSourceValue,
    IndicatorSubjectValue,
    IndicatorValueOut,
    IntelAlertApply,
    IntelAlertImpact,
    IntelAlertOut,
    IntelIndicatorCreate,
    IntelIndicatorOut,
    IntelIndicatorUpdate,
    IntelRuleCreate,
    IntelRuleOut,
    IntelRuleUpdate,
    PatternSuggestionCreate,
    PatternSuggestionOut,
    PatternSuggestionUpdate,
    SettingsOut,
    SettingsUpdate,
    TimeseriesPoint,
)
from app.services.intel_engine import (
    IndicatorComputation,
    compute_indicator,
    current_metric_value,
    window_to_days,
)

router = APIRouter(prefix="/api/intel", tags=["intelligence"])


# ---------- helpers ----------

def _get_settings_row(db: Session) -> IntelligenceSettings:
    """Load the singleton settings row (id=1). The migration seeds it; we also
    fall back to creating it on first read so a missing-row situation can't
    take the dashboard down."""
    row = db.get(IntelligenceSettings, 1)
    if row is None:
        row = IntelligenceSettings(id=1)
        db.add(row)
        db.commit()
        db.refresh(row)
    return row


def _settings_to_out(row: IntelligenceSettings) -> SettingsOut:
    return SettingsOut(
        id=row.id,
        cluster_threshold_count=row.cluster_threshold_count,
        cluster_threshold_days=row.cluster_threshold_days,
        pattern_dimensions=json.loads(row.pattern_dimensions),
        observation_repeat_threshold=row.observation_repeat_threshold,
        updated_at=row.updated_at,
    )


def _safe_details(inc: Incident) -> dict:
    if not inc.details:
        return {}
    try:
        return json.loads(inc.details)
    except (json.JSONDecodeError, TypeError):
        return {}


# ---------- settings ----------

@router.get("/settings", response_model=SettingsOut)
def get_settings(db: Session = Depends(get_db), _: Any = Depends(get_current_chief)):
    return _settings_to_out(_get_settings_row(db))


@router.put("/settings", response_model=SettingsOut)
def put_settings(
    body: SettingsUpdate,
    db: Session = Depends(get_db),
    _: Any = Depends(get_current_chief),
):
    row = _get_settings_row(db)
    row.cluster_threshold_count = body.cluster_threshold_count
    row.cluster_threshold_days = body.cluster_threshold_days
    row.pattern_dimensions = json.dumps(body.pattern_dimensions, ensure_ascii=False)
    row.observation_repeat_threshold = body.observation_repeat_threshold
    db.commit()
    db.refresh(row)
    return _settings_to_out(row)


# ---------- pattern-suggestion CRUD ----------

@router.get("/pattern-suggestions", response_model=list[PatternSuggestionOut])
def list_patterns(db: Session = Depends(get_db), _: Any = Depends(get_current_chief)):
    rows = db.execute(
        select(PatternSuggestion).order_by(PatternSuggestion.id.desc())
    ).scalars().all()
    return [PatternSuggestionOut.model_validate(r) for r in rows]


@router.post(
    "/pattern-suggestions",
    response_model=PatternSuggestionOut,
    status_code=status.HTTP_201_CREATED,
)
def create_pattern(
    body: PatternSuggestionCreate,
    db: Session = Depends(get_db),
    _: Any = Depends(get_current_chief),
):
    row = PatternSuggestion(**body.model_dump())
    db.add(row)
    db.commit()
    db.refresh(row)
    return PatternSuggestionOut.model_validate(row)


@router.patch("/pattern-suggestions/{pid}", response_model=PatternSuggestionOut)
def update_pattern(
    pid: int,
    body: PatternSuggestionUpdate,
    db: Session = Depends(get_db),
    _: Any = Depends(get_current_chief),
):
    row = db.get(PatternSuggestion, pid)
    if not row:
        raise HTTPException(404, detail="غير موجود")
    for k, v in body.model_dump(exclude_unset=True).items():
        setattr(row, k, v)
    db.commit()
    db.refresh(row)
    return PatternSuggestionOut.model_validate(row)


@router.delete("/pattern-suggestions/{pid}", status_code=status.HTTP_204_NO_CONTENT)
def delete_pattern(
    pid: int, db: Session = Depends(get_db), _: Any = Depends(get_current_chief)
):
    row = db.get(PatternSuggestion, pid)
    if not row:
        raise HTTPException(404, detail="غير موجود")
    db.delete(row)
    db.commit()


# ---------- applied-suggestion CRUD ----------

@router.get("/applied-suggestions", response_model=list[AppliedSuggestionOut])
def list_applied(db: Session = Depends(get_db), _: Any = Depends(get_current_chief)):
    rows = db.execute(
        select(AppliedSuggestion).order_by(AppliedSuggestion.applied_at.desc())
    ).scalars().all()
    return [AppliedSuggestionOut.model_validate(r) for r in rows]


@router.post(
    "/applied-suggestions",
    response_model=AppliedSuggestionOut,
    status_code=status.HTTP_201_CREATED,
)
def create_applied(
    body: AppliedSuggestionCreate,
    db: Session = Depends(get_db),
    _: Any = Depends(get_current_chief),
):
    if not db.get(PatternSuggestion, body.pattern_suggestion_id):
        raise HTTPException(400, detail="نمط الاقتراح غير موجود")
    row = AppliedSuggestion(**body.model_dump())
    db.add(row)
    db.commit()
    db.refresh(row)
    return AppliedSuggestionOut.model_validate(row)


@router.delete("/applied-suggestions/{aid}", status_code=status.HTTP_204_NO_CONTENT)
def delete_applied(
    aid: int, db: Session = Depends(get_db), _: Any = Depends(get_current_chief)
):
    row = db.get(AppliedSuggestion, aid)
    if not row:
        raise HTTPException(404, detail="غير موجود")
    db.delete(row)
    db.commit()


# ---------- cluster detector ----------

def _extract_dim_keys(inc: Incident, dims: list[str]) -> list[tuple[str | None, str | None]]:
    """Per active-dimensions list, return one or more (district, cause) tuples
    describing where the incident falls. If "cause" is active and the incident
    has multiple causes, it contributes to multiple buckets (one per cause)."""
    details = _safe_details(inc)
    use_district = "district" in dims
    use_cause = "cause" in dims
    district = details.get("location_district") if use_district else None
    causes = details.get("probable_causes") or []
    if use_cause and causes:
        return [(district, c) for c in causes]
    return [(district, None)]


def _truncate(text: str, n: int = 140) -> str:
    text = (text or "").strip()
    return text if len(text) <= n else text[: n - 1].rstrip() + "…"


@router.get("/clusters", response_model=list[DetectedCluster])
def detect_clusters(
    db: Session = Depends(get_db), _: Any = Depends(get_current_chief)
):
    settings_row = _get_settings_row(db)
    dims = json.loads(settings_row.pattern_dimensions)
    cutoff = datetime.utcnow() - timedelta(days=settings_row.cluster_threshold_days)

    incidents = db.execute(
        select(Incident).where(Incident.occurred_at >= cutoff)
    ).scalars().all()

    # Bucket by (type, district, cause) tuple — store the contributing incidents
    # so we can render the expandable per-incident list on the dashboard.
    buckets: dict[tuple, list[Incident]] = defaultdict(list)
    for inc in incidents:
        for (district, cause) in _extract_dim_keys(inc, dims):
            buckets[(inc.type, district, cause)].append(inc)

    active = [
        (k, v) for k, v in buckets.items()
        if len(v) >= settings_row.cluster_threshold_count
    ]

    # Match each active cluster to a PatternSuggestion (NULL pattern fields = "any").
    patterns = db.execute(select(PatternSuggestion)).scalars().all()
    out: list[DetectedCluster] = []
    for (inc_type, district, cause), incs in active:
        match = next(
            (
                p for p in patterns
                if p.incident_type == inc_type
                and (p.district is None or p.district == district)
                and (p.cause is None or p.cause == cause)
            ),
            None,
        )
        ordered = sorted(incs, key=lambda i: i.occurred_at)
        out.append(DetectedCluster(
            incident_type=inc_type,
            district=district,
            cause=cause,
            count=len(incs),
            threshold=settings_row.cluster_threshold_count,
            window_days=settings_row.cluster_threshold_days,
            first_occurred_at=ordered[0].occurred_at,
            last_occurred_at=ordered[-1].occurred_at,
            incidents=[
                ClusterIncident(
                    id=i.id,
                    occurred_at=i.occurred_at,
                    description=_truncate(i.description),
                )
                for i in ordered
            ],
            suggestion_id=match.id if match else None,
            suggestion=match.suggestion if match else None,
        ))
    out.sort(key=lambda c: c.count, reverse=True)
    return out


# ---------- timeseries (for trend charts) ----------

def _sunday_week_start(dt: datetime) -> date:
    """Sunday-aligned week start (matches Saudi calendar convention).
    Mon=0..Sun=6 in Python; we want Sun→0 days back."""
    days_back = (dt.weekday() + 1) % 7
    return (dt - timedelta(days=days_back)).date()


def _matches(inc: Incident, *, inc_type: str, district: str | None,
             cause: str | None, sub_type_code: str | None) -> bool:
    if inc.type != inc_type:
        return False
    details = _safe_details(inc)
    if district and details.get("location_district") != district:
        return False
    if cause and cause not in (details.get("probable_causes") or []):
        return False
    if sub_type_code and details.get("classification_sub") != sub_type_code:
        return False
    return True


@router.get("/timeseries", response_model=list[TimeseriesPoint])
def timeseries(
    pattern_suggestion_id: int | None = Query(default=None),
    incident_type: IncidentType | None = Query(default=None),
    district: str | None = Query(default=None),
    cause: str | None = Query(default=None),
    sub_type_code: str | None = Query(default=None),
    days: int = Query(default=180, ge=7, le=730),
    db: Session = Depends(get_db),
    _: Any = Depends(get_current_chief),
):
    """Returns weekly counts for a pattern over the last `days` days. Either
    pass `pattern_suggestion_id` (its fields define the pattern) or pass the
    raw dimension params (used by the cluster cards in the thresholds tab)."""
    if pattern_suggestion_id is not None:
        pat = db.get(PatternSuggestion, pattern_suggestion_id)
        if not pat:
            raise HTTPException(404, detail="نمط الاقتراح غير موجود")
        inc_type = pat.incident_type
        d, c, st = pat.district, pat.cause, pat.sub_type_code
    else:
        if not incident_type:
            raise HTTPException(400, detail="incident_type أو pattern_suggestion_id مطلوب")
        inc_type, d, c, st = incident_type, district, cause, sub_type_code

    cutoff = datetime.utcnow() - timedelta(days=days)
    incidents = db.execute(
        select(Incident).where(Incident.occurred_at >= cutoff)
    ).scalars().all()

    # Pre-seed all weeks in the window with 0 so the chart line stays continuous.
    counts: dict[date, int] = {}
    week = _sunday_week_start(cutoff)
    last_week = _sunday_week_start(datetime.utcnow())
    while week <= last_week:
        counts[week] = 0
        week += timedelta(days=7)

    for inc in incidents:
        if _matches(inc, inc_type=inc_type, district=d, cause=c, sub_type_code=st):
            wk = _sunday_week_start(inc.occurred_at)
            counts[wk] = counts.get(wk, 0) + 1

    return [TimeseriesPoint(period=w, count=n) for w, n in sorted(counts.items())]


# ---------- impact (before/after) ----------

def _incident_matches_pattern(inc: Incident, pat: PatternSuggestion) -> bool:
    """An incident matches a pattern when every non-NULL pattern field equals
    the corresponding incident value (NULL on the pattern = "any")."""
    if inc.type != pat.incident_type:
        return False
    details = _safe_details(inc)
    if pat.district and details.get("location_district") != pat.district:
        return False
    if pat.cause and pat.cause not in (details.get("probable_causes") or []):
        return False
    if pat.sub_type_code and details.get("classification_sub") != pat.sub_type_code:
        return False
    return True


@router.get("/impact", response_model=list[ImpactReport])
def impact(db: Session = Depends(get_db), _: Any = Depends(get_current_chief)):
    settings_row = _get_settings_row(db)
    window_days = settings_row.cluster_threshold_days
    applied_rows = db.execute(
        select(AppliedSuggestion).order_by(AppliedSuggestion.applied_at.desc())
    ).scalars().all()

    out: list[ImpactReport] = []
    for a in applied_rows:
        pat = db.get(PatternSuggestion, a.pattern_suggestion_id)
        if not pat:
            continue
        midnight = datetime.combine(a.applied_at, datetime.min.time())
        before_start = midnight - timedelta(days=window_days)
        before_end = midnight
        after_start = midnight
        after_end = midnight + timedelta(days=window_days)

        incidents = db.execute(
            select(Incident).where(
                Incident.occurred_at >= before_start,
                Incident.occurred_at <= after_end,
            )
        ).scalars().all()

        before_count = 0
        after_count = 0
        for inc in incidents:
            if not _incident_matches_pattern(inc, pat):
                continue
            if before_start <= inc.occurred_at < before_end:
                before_count += 1
            elif after_start <= inc.occurred_at <= after_end:
                after_count += 1

        delta_pct: float | None = None
        if before_count > 0:
            delta_pct = round((after_count - before_count) / before_count * 100, 1)

        out.append(ImpactReport(
            applied_suggestion_id=a.id,
            pattern_suggestion_id=pat.id,
            suggestion=pat.suggestion,
            incident_type=pat.incident_type,
            sub_type_code=pat.sub_type_code,
            district=pat.district,
            cause=pat.cause,
            applied_at=a.applied_at,
            window_days=window_days,
            before_count=before_count,
            after_count=after_count,
            delta_pct=delta_pct,
        ))
    return out


# ─────────────────────────────────────────────────────────────
# /api/intel/rules — simplified rule builder (4 domains)
# Every value (criterion, trend, threshold, level, alert template, suggestion)
# is stored on the row — nothing hardcoded. Detection per-domain is a future
# task; for now the rules are read-only data the dashboard surfaces.
# ─────────────────────────────────────────────────────────────


@router.get("/rules", response_model=list[IntelRuleOut])
def list_rules(
    domain: str | None = Query(default=None, max_length=30),
    db: Session = Depends(get_db),
    _chief=Depends(get_current_chief),
) -> list[IntelRule]:
    stmt = select(IntelRule).order_by(IntelRule.created_at.desc())
    if domain:
        stmt = stmt.where(IntelRule.domain == domain)
    return list(db.execute(stmt).scalars().all())


@router.post(
    "/rules",
    response_model=IntelRuleOut,
    status_code=status.HTTP_201_CREATED,
)
def create_rule(
    payload: IntelRuleCreate,
    db: Session = Depends(get_db),
    _chief=Depends(get_current_chief),
) -> IntelRule:
    rule = IntelRule(**payload.model_dump())
    db.add(rule)
    db.commit()
    db.refresh(rule)
    return rule


@router.patch("/rules/{rule_id}", response_model=IntelRuleOut)
def update_rule(
    rule_id: int,
    payload: IntelRuleUpdate,
    db: Session = Depends(get_db),
    _chief=Depends(get_current_chief),
) -> IntelRule:
    rule = db.get(IntelRule, rule_id)
    if rule is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="القاعدة غير موجودة")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(rule, field, value)
    db.commit()
    db.refresh(rule)
    return rule


@router.delete("/rules/{rule_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_rule(
    rule_id: int,
    db: Session = Depends(get_db),
    _chief=Depends(get_current_chief),
) -> None:
    rule = db.get(IntelRule, rule_id)
    if rule is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="القاعدة غير موجودة")
    db.delete(rule)
    db.commit()


# ─────────────────────────────────────────────────────────────
# /api/intel/alerts — engine-fired observations
# Generic across all 4 domains; consumed by the dashboard's «تنبيهات حالية»
# section and the unified «قياس الأثر» tab.
# ─────────────────────────────────────────────────────────────


def _actor_role(actor: Chief | AppUser) -> str:
    """The role key used to filter alerts. Chief == admin, AppUser uses .role."""
    return "admin" if isinstance(actor, Chief) else actor.role


def _alerts_visible_to(actor: Chief | AppUser, alerts: list[IntelAlert], db: Session) -> list[IntelAlert]:
    """Keep only alerts whose rule's target_role matches the actor.
    Admin always sees everything as the system manager.
    """
    role = _actor_role(actor)
    if role == "admin":
        return alerts
    visible: list[IntelAlert] = []
    rule_cache: dict[int, IntelRule | None] = {}
    for a in alerts:
        if a.rule_id not in rule_cache:
            rule_cache[a.rule_id] = db.get(IntelRule, a.rule_id)
        rule = rule_cache[a.rule_id]
        if rule and rule.target_role == role:
            visible.append(a)
    return visible


@router.get("/alerts", response_model=list[IntelAlertOut])
def list_alerts(
    domain: str | None = Query(default=None, max_length=30),
    alert_status: str | None = Query(default=None, max_length=20),
    db: Session = Depends(get_db),
    actor: Chief | AppUser = Depends(get_current_actor),
) -> list[IntelAlert]:
    stmt = select(IntelAlert).order_by(IntelAlert.created_at.desc())
    if domain:
        stmt = stmt.where(IntelAlert.domain == domain)
    if alert_status:
        stmt = stmt.where(IntelAlert.status == alert_status)
    rows = list(db.execute(stmt).scalars().all())
    return _alerts_visible_to(actor, rows, db)


# `/alerts/impact` MUST be registered before `/alerts/{alert_id}` so FastAPI
# doesn't try to coerce "impact" into the int `alert_id` parameter and 422.
@router.get("/alerts/impact", response_model=list[IntelAlertImpact])
def alerts_impact(
    domain: str | None = Query(default=None, max_length=30),
    window_value: int | None = Query(default=None, ge=1, le=3650),
    window_unit: str | None = Query(default=None, max_length=20),
    db: Session = Depends(get_db),
    actor: Chief | AppUser = Depends(get_current_actor),
) -> list[IntelAlertImpact]:
    """Unified impact view: for every APPLIED alert across all domains, compare
    the metric at detection (`baseline_value`) to its value re-measured after
    the chosen window.

    Window selection rules:
      • If `window_value` + `window_unit` are passed → use them (UI override).
      • Otherwise default to each alert's *rule* window so a 30-day-rule
        gets a 30-day after-window without configuration.

    `data_days_available` is set whenever the measurement we found falls
    short of the requested window — the UI surfaces it as
    «البيانات المتاحة: N يوم فقط».
    """
    from datetime import timedelta as _td

    stmt = (
        select(IntelAlert)
        .where(IntelAlert.status == "applied")
        .order_by(IntelAlert.applied_at.desc())
    )
    if domain:
        stmt = stmt.where(IntelAlert.domain == domain)
    rows = _alerts_visible_to(actor, list(db.execute(stmt).scalars().all()), db)

    out: list[IntelAlertImpact] = []
    for a in rows:
        rule = db.get(IntelRule, a.rule_id)
        eff_value = window_value if window_value is not None else (rule.window_value if rule else 30)
        eff_unit = window_unit if window_unit else (rule.window_unit if rule else "يوم")
        window_days = window_to_days(eff_value, eff_unit)

        applied = a.applied_at or a.created_at
        applied_d = applied.date() if applied else None
        target_date = applied_d + _td(days=window_days) if applied_d else None

        current_now, days_avail = current_metric_value(db, a, target_date)
        delta_pct: float | None = None
        if a.baseline_value not in (None, 0) and current_now is not None:
            try:
                delta_pct = (current_now - a.baseline_value) / a.baseline_value * 100.0
            except (TypeError, ZeroDivisionError):
                delta_pct = None

        # Only surface days_available when it actually falls short of the window.
        data_days = days_avail if (days_avail is not None and days_avail < window_days) else None

        out.append(
            IntelAlertImpact(
                alert_id=a.id,
                rule_id=a.rule_id,
                domain=a.domain,  # type: ignore[arg-type]
                subject_label=a.subject_label,
                alert_text=a.alert_text,
                suggestion_text=a.suggestion_text,
                applied_at=a.applied_at,  # type: ignore[arg-type]
                baseline_value=a.baseline_value,
                current_value_now=current_now,
                delta_pct=delta_pct,
                window_value=eff_value,
                window_unit=eff_unit,  # type: ignore[arg-type]
                data_days_available=data_days,
            )
        )
    return out


def _alert_or_403(db: Session, alert_id: int, actor: Chief | AppUser) -> IntelAlert:
    """Load the alert and verify the actor's role is allowed to act on it."""
    alert = db.get(IntelAlert, alert_id)
    if alert is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="التنبيه غير موجود")
    if _alerts_visible_to(actor, [alert], db):
        return alert
    raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="التنبيه غير موجود")


@router.post("/alerts/{alert_id}/apply", response_model=IntelAlertOut)
def apply_alert(
    alert_id: int,
    payload: IntelAlertApply,
    db: Session = Depends(get_db),
    actor: Chief | AppUser = Depends(get_current_actor),
) -> IntelAlert:
    alert = _alert_or_403(db, alert_id, actor)
    alert.status = "applied"
    alert.applied_at = _dt.utcnow()
    if payload.notes is not None:
        alert.applied_notes = payload.notes
    db.commit()
    db.refresh(alert)
    return alert


@router.delete("/alerts/{alert_id}", status_code=status.HTTP_204_NO_CONTENT)
def dismiss_alert(
    alert_id: int,
    db: Session = Depends(get_db),
    actor: Chief | AppUser = Depends(get_current_actor),
) -> None:
    alert = _alert_or_403(db, alert_id, actor)
    db.delete(alert)
    db.commit()


# ─────────────────────────────────────────────────────────────
# /api/intel/indicators — user-built measurements
# Admin builds/tunes them (CRUD, chief-gated); the compute endpoints are
# role-scoped so a dashboard sees only its own indicators with live numbers.
# ─────────────────────────────────────────────────────────────


def _indicator_to_out(row: IntelIndicator) -> IntelIndicatorOut:
    try:
        sources = json.loads(row.sources_json) if row.sources_json else []
    except (json.JSONDecodeError, TypeError):
        sources = []
    return IntelIndicatorOut(
        id=row.id,
        domain=row.domain,
        name=row.name,
        metric_key=row.metric_key or row.name,
        aggregation=row.aggregation,
        kind=row.kind,
        sources=sources,
        unit=row.unit,
        higher_is_better=row.higher_is_better,
        green_min=row.green_min,
        amber_min=row.amber_min,
        level=row.level,
        target_role=row.target_role,
        placement=row.placement,
        active=row.active,
        created_at=row.created_at,
        updated_at=row.updated_at,
    )


def _indicator_subjects(db: Session, actor: Chief | AppUser) -> list[tuple[int, str]]:
    """The (center_id, label) list the indicator is computed over for `actor` —
    i.e. the entities one level down that roll up to this actor's scope.

    Backed by the real org links (AppUser.rabea_user_id / d_user_id):
    - إنجاز/كاشف → just its own center.
    - ربيع   → its child centers (rabea_user_id).
    - د       → its district's centers (d_user_id).
    - غازي/عناد → all إنجاز/كاشف centers (region-wide; no finer division link
      exists in the data yet — these aggregate the whole region).
    - admin  → every center (a global preview of the measurement).
    Anyone else has no centers to measure → empty.
    """
    def _label(c: AppUser) -> str:
        return c.center_name or c.call_sign or c.username

    def _all_centers() -> list[tuple[int, str]]:
        rows = db.execute(
            select(AppUser).where(AppUser.role.in_(("injaz", "kashef"))).order_by(AppUser.number)
        ).scalars().all()
        return [(c.id, _label(c)) for c in rows]

    if isinstance(actor, Chief):
        return _all_centers()
    if actor.role in ("injaz", "kashef"):
        return [(actor.id, _label(actor))]
    if actor.role == "rabea":
        rows = db.execute(
            select(AppUser).where(AppUser.rabea_user_id == actor.id).order_by(AppUser.number)
        ).scalars().all()
        return [(c.id, _label(c)) for c in rows]
    if actor.role == "daal":
        rows = db.execute(
            select(AppUser).where(AppUser.d_user_id == actor.id).order_by(AppUser.number)
        ).scalars().all()
        return [(c.id, _label(c)) for c in rows]
    if actor.role in ("ghazy", "enad"):
        return _all_centers()
    return []


def _computation_to_out(
    indicator_id: int,
    name: str,
    kind: str,
    aggregation: str,
    placement: str,
    unit: str | None,
    level: str,
    comp: IndicatorComputation,
) -> IndicatorValueOut:
    return IndicatorValueOut(
        indicator_id=indicator_id,
        name=name,
        kind=kind,
        aggregation=aggregation,
        placement=placement,
        unit=unit,
        level=level,
        value=comp.value,
        color=comp.color,
        sources=[IndicatorSourceValue(**s) for s in comp.sources],
        subjects=[IndicatorSubjectValue(**s) for s in comp.subjects],
        missing_sources=comp.missing_sources,
    )


@router.get("/indicators", response_model=list[IntelIndicatorOut])
def list_indicators(
    domain: str | None = Query(default=None, max_length=30),
    db: Session = Depends(get_db),
    _chief=Depends(get_current_chief),
) -> list[IntelIndicatorOut]:
    stmt = select(IntelIndicator).order_by(IntelIndicator.created_at.desc())
    if domain:
        stmt = stmt.where(IntelIndicator.domain == domain)
    return [_indicator_to_out(r) for r in db.execute(stmt).scalars().all()]


@router.post("/indicators", response_model=IntelIndicatorOut, status_code=status.HTTP_201_CREATED)
def create_indicator(
    payload: IntelIndicatorCreate,
    db: Session = Depends(get_db),
    _chief=Depends(get_current_chief),
) -> IntelIndicatorOut:
    row = IntelIndicator(
        domain=payload.domain,
        name=payload.name,
        metric_key=payload.metric_key.strip() or payload.name,
        aggregation=payload.aggregation,
        kind=payload.kind,
        sources_json=json.dumps([s.model_dump() for s in payload.sources], ensure_ascii=False),
        unit=payload.unit,
        higher_is_better=payload.higher_is_better,
        green_min=payload.green_min,
        amber_min=payload.amber_min,
        level=payload.level,
        target_role=payload.target_role,
        placement=payload.placement,
        active=payload.active,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return _indicator_to_out(row)


@router.post("/indicators/preview", response_model=IndicatorValueOut)
def preview_indicator(
    payload: IntelIndicatorCreate,
    db: Session = Depends(get_db),
    actor: Chief | AppUser = Depends(get_current_chief),
) -> IndicatorValueOut:
    """Compute an unsaved indicator over the admin's global scope so the builder
    can show «معاينة» before saving."""
    comp = compute_indicator(
        db,
        domain=payload.domain,
        sources=[s.model_dump() for s in payload.sources],
        green_min=payload.green_min,
        amber_min=payload.amber_min,
        higher_is_better=payload.higher_is_better,
        subjects=_indicator_subjects(db, actor),
        aggregation=payload.aggregation,
    )
    return _computation_to_out(
        0, payload.name, payload.kind, payload.aggregation, payload.placement,
        payload.unit, payload.level, comp,
    )


@router.get("/indicators/live", response_model=list[IndicatorValueOut])
def live_indicators(
    domain: str | None = Query(default=None, max_length=30),
    db: Session = Depends(get_db),
    actor: Chief | AppUser = Depends(get_current_actor),
) -> list[IndicatorValueOut]:
    """Active indicators the caller should see, each with its live number.

    Role-scoped: an actor sees indicators whose `target_role` matches its role
    (admin sees all). Computed over the caller's center scope.
    """
    role = "admin" if isinstance(actor, Chief) else actor.role
    stmt = select(IntelIndicator).where(IntelIndicator.active.is_(True))
    if domain:
        stmt = stmt.where(IntelIndicator.domain == domain)
    if role != "admin":
        stmt = stmt.where(IntelIndicator.target_role == role)
    rows = list(db.execute(stmt.order_by(IntelIndicator.created_at.desc())).scalars().all())

    subjects = _indicator_subjects(db, actor)
    out: list[IndicatorValueOut] = []
    for row in rows:
        try:
            sources = json.loads(row.sources_json) if row.sources_json else []
        except (json.JSONDecodeError, TypeError):
            sources = []
        comp = compute_indicator(
            db,
            domain=row.domain,
            sources=sources,
            green_min=row.green_min,
            amber_min=row.amber_min,
            higher_is_better=row.higher_is_better,
            subjects=subjects,
            aggregation=row.aggregation,
        )
        out.append(
            _computation_to_out(
                row.id, row.name, row.kind, row.aggregation, row.placement,
                row.unit, row.level, comp,
            )
        )
    return out


@router.patch("/indicators/{indicator_id}", response_model=IntelIndicatorOut)
def update_indicator(
    indicator_id: int,
    payload: IntelIndicatorUpdate,
    db: Session = Depends(get_db),
    _chief=Depends(get_current_chief),
) -> IntelIndicatorOut:
    row = db.get(IntelIndicator, indicator_id)
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="المؤشر غير موجود")
    data = payload.model_dump(exclude_unset=True)
    if "sources" in data and data["sources"] is not None:
        row.sources_json = json.dumps(data.pop("sources"), ensure_ascii=False)
    else:
        data.pop("sources", None)
    for field, value in data.items():
        setattr(row, field, value)
    db.commit()
    db.refresh(row)
    return _indicator_to_out(row)


@router.delete("/indicators/{indicator_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_indicator(
    indicator_id: int,
    db: Session = Depends(get_db),
    _chief=Depends(get_current_chief),
) -> None:
    row = db.get(IntelIndicator, indicator_id)
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="المؤشر غير موجود")
    db.delete(row)
    db.commit()


@router.get("/indicators/{indicator_id}/value", response_model=IndicatorValueOut)
def indicator_value(
    indicator_id: int,
    db: Session = Depends(get_db),
    actor: Chief | AppUser = Depends(get_current_actor),
) -> IndicatorValueOut:
    row = db.get(IntelIndicator, indicator_id)
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="المؤشر غير موجود")
    try:
        sources = json.loads(row.sources_json) if row.sources_json else []
    except (json.JSONDecodeError, TypeError):
        sources = []
    comp = compute_indicator(
        db,
        domain=row.domain,
        sources=sources,
        green_min=row.green_min,
        amber_min=row.amber_min,
        higher_is_better=row.higher_is_better,
        subjects=_indicator_subjects(db, actor),
        aggregation=row.aggregation,
    )
    return _computation_to_out(
        row.id, row.name, row.kind, row.aggregation, row.placement,
        row.unit, row.level, comp,
    )
