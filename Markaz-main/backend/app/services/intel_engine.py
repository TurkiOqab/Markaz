"""Intelligence rule engine — evaluates IntelRules against fresh data and
writes IntelAlerts when a rule's condition is met.

DESIGN
══════
Every IntelRule is a generic IF-THEN clause:

    IF <criterion> <trend> <threshold> AT <level>
    THEN show alert: <alert_template>     (with {var} placeholders)
    WITH suggestion: <suggestion_template>

The values live in `intel_rules` and are user-managed; this module only
provides the *logic* for the few combinations we actively detect today.
New criterion/trend combinations can be wired by:

  1. registering a new entry in METRIC_EXTRACTORS (or a domain-specific
     evaluator below), and
  2. calling the appropriate `evaluate_*` function from the route that
     creates the underlying data.

The engine returns IntelAlert rows after committing them, so the caller can
attach them to a response if it wants to (for now we just flush them).

WHY a services module: the engine is called from multiple routes (ratings,
incidents, takmeel, …) and we want the *same* generic matching/templating
logic everywhere — only the per-domain extractor differs.
"""

from __future__ import annotations

import json
import re
from dataclasses import dataclass
from datetime import date, datetime, timedelta
from typing import Iterable

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import IntelAlert, IntelRule
from app.models.app_users import AppUser
from app.models.employees import Employee, MonthlyRating
from app.models.takmeel import DailyTakmeel
from app.models.vehicles import Vehicle


# ─────────────────────────────────────────────────────────────
# Window helpers
# ─────────────────────────────────────────────────────────────


def window_to_days(value: int, unit: str) -> int:
    """Convert a rule's «خلال X يوم/أسبوع/شهر» to a flat number of days.

    Months are approximated as 30 days — fine for the comparison logic
    (we always pick the nearest historical sample to that cutoff).
    """
    v = max(1, int(value))
    if unit == "أسبوع":
        return v * 7
    if unit == "شهر":
        return v * 30
    return v  # يوم (or unknown → treat as days)


def cutoff_for_window(reference: date, value: int, unit: str) -> date:
    """Date `value`-units BEFORE the reference date."""
    return reference - timedelta(days=window_to_days(value, unit))


# ─────────────────────────────────────────────────────────────
# Template rendering
# ─────────────────────────────────────────────────────────────

_VAR_RE = re.compile(r"\{([^{}]+)\}")


def render_template(template: str, vars: dict[str, object]) -> str:
    """Replace each `{name}` in `template` with `vars[name]` (str-coerced).
    Unknown placeholders are left as-is so the user sees what wasn't bound.
    """
    def sub(m: re.Match[str]) -> str:
        key = m.group(1).strip()
        if key in vars:
            return str(vars[key])
        return m.group(0)
    return _VAR_RE.sub(sub, template)


# ─────────────────────────────────────────────────────────────
# Trend matching
# ─────────────────────────────────────────────────────────────


@dataclass
class TrendCheck:
    """Result of comparing observed change against a rule's threshold."""

    matched: bool
    delta_pct: float | None  # signed % change (negative = drop)
    baseline: float | None
    current: float | None


def check_trend(
    trend: str,
    baseline: float | None,
    current: float | None,
    threshold: float,
) -> TrendCheck:
    """Generic trend matcher. Returns matched=True when the observed change
    matches the rule's intent. Thresholds for percent-based trends are
    interpreted as percentage points (e.g. 10 == 10%).

    Supports the trend verbs surfaced in `frontend/.../domains.ts`:
      «انخفض», «انخفضت بـ», «أقل من»            → went down by >= threshold (or below threshold)
      «ارتفع», «ارتفعت بـ», «تجاوز»               → went up by >= threshold (or above threshold)
      «تحت الحد»                                    → current strictly below threshold
      «تكرّر»                                       → caller passes the count as `current`; True if current >= threshold
    """
    if current is None:
        return TrendCheck(False, None, baseline, current)

    # No baseline → only the threshold-comparison variants apply.
    if baseline is None or baseline == 0:
        if trend in {"تحت الحد"}:
            return TrendCheck(current < threshold, None, baseline, current)
        if trend in {"أقل من"}:
            return TrendCheck(current < threshold, None, baseline, current)
        if trend in {"تجاوز", "أكثر من"}:
            return TrendCheck(current > threshold, None, baseline, current)
        if trend in {"تكرّر"}:
            return TrendCheck(current >= threshold, None, baseline, current)
        # Down/up verbs need a baseline — without one we can't compute delta.
        return TrendCheck(False, None, baseline, current)

    delta_pct = (current - baseline) / baseline * 100.0

    if trend in {"انخفض", "انخفضت بـ"}:
        return TrendCheck(delta_pct <= -threshold, delta_pct, baseline, current)
    if trend in {"ارتفع", "ارتفعت بـ"}:
        return TrendCheck(delta_pct >= threshold, delta_pct, baseline, current)
    if trend in {"تحت الحد", "أقل من"}:
        return TrendCheck(current < threshold, delta_pct, baseline, current)
    if trend in {"تجاوز", "أكثر من"}:
        return TrendCheck(current > threshold, delta_pct, baseline, current)
    return TrendCheck(False, delta_pct, baseline, current)


# ─────────────────────────────────────────────────────────────
# Training domain — per-criterion metric extractors
# ─────────────────────────────────────────────────────────────


def _criterion_field(criterion: str) -> str | None:
    """Map a rule's Arabic criterion label to the MonthlyRating column."""
    if criterion in {"اللياقة"}:
        return "fitness_score"
    if criterion in {"الانضباط"}:
        return "discipline_score"
    if criterion in {"الأداء"}:
        return "total"
    if criterion in {"التخصص"}:
        return "specialty_score"
    if criterion in {"التدريب", "المظهر"}:
        return "appearance_score"
    return None


def _rating_date(r: MonthlyRating) -> date:
    """Treat a monthly rating as occurring at the 1st of its (year, month)."""
    return date(r.year, r.month, 1)


def _baseline_rating_value(
    db: Session,
    employee_id: int,
    current_rating_id: int,
    field: str,
    window_days: int,
) -> tuple[float | None, int | None]:
    """Find the historical baseline for the criterion, within the rule's
    observation window.

    Strategy: pick the most recent rating that is:
      • strictly before the current rating's (year, month), AND
      • at least `window_days` apart from the current rating.

    Falls back to the most recent prior rating when no rating reaches that
    far back — so rules still fire on short data, and the caller can use
    `days_available` to show "data only spans N days" to the user.

    Returns (baseline_value, days_available). days_available is the gap
    between the current and chosen baseline in days, or the maximum span
    we have (if no baseline matches the window).
    """
    cur = db.get(MonthlyRating, current_rating_id)
    if cur is None:
        return None, None
    cur_date = _rating_date(cur)
    cutoff = cur_date - timedelta(days=window_days)

    # All prior ratings, newest first.
    rows = (
        db.execute(
            select(MonthlyRating)
            .where(MonthlyRating.employee_id == employee_id)
            .where(MonthlyRating.id != current_rating_id)
            .order_by(MonthlyRating.year.desc(), MonthlyRating.month.desc())
        )
        .scalars()
        .all()
    )
    prior = [r for r in rows if (r.year, r.month) < (cur.year, cur.month)]
    if not prior:
        return None, None

    # Prefer a rating at-or-before the cutoff (i.e. genuinely from `window_days` ago).
    chosen: MonthlyRating | None = None
    for r in prior:
        if _rating_date(r) <= cutoff:
            chosen = r
            break
    if chosen is None:
        # Insufficient history — fall back to the oldest rating we have so the
        # caller can still compute SOMETHING + flag insufficient data.
        chosen = prior[-1]

    v = getattr(chosen, field, None)
    val = float(v) if v is not None else None
    days_gap = max(1, (cur_date - _rating_date(chosen)).days)
    return val, days_gap


def evaluate_training_rating(
    db: Session, employee_id: int, rating_id: int,
) -> list[IntelAlert]:
    """Run every active training-domain rule against the new/updated rating.

    Returns the list of newly-created alerts (already added & committed).
    """
    rating = db.get(MonthlyRating, rating_id)
    if rating is None:
        return []
    employee = db.get(Employee, employee_id)
    employee_name = employee.name if employee else f"موظف #{employee_id}"

    rules = (
        db.execute(
            select(IntelRule)
            .where(IntelRule.domain == "training")
            .where(IntelRule.active.is_(True))
        )
        .scalars()
        .all()
    )

    new_alerts: list[IntelAlert] = []
    for rule in rules:
        # Today we only auto-evaluate per-فرد (individual) rules; team/center
        # aggregates can be added later by extending this match block.
        if rule.level not in {"فرد"}:
            continue
        field = _criterion_field(rule.criterion)
        if field is None:
            continue
        current = getattr(rating, field, None)
        current_f = float(current) if current is not None else None
        window_days = window_to_days(rule.window_value, rule.window_unit)
        baseline, _gap_days = _baseline_rating_value(
            db, employee_id, rating_id, field, window_days,
        )
        result = check_trend(rule.trend, baseline, current_f, rule.threshold_value)
        if not result.matched:
            continue

        # Render the alert + suggestion templates with the variables we have.
        delta_abs = abs(result.delta_pct) if result.delta_pct is not None else None
        vars_: dict[str, object] = {
            "اسم": employee_name,
            "x": f"{delta_abs:.0f}" if delta_abs is not None else "",
            "نسبة": f"{delta_abs:.0f}" if delta_abs is not None else "",
            "رقم": employee_id,
            "فرقة": "",
        }
        alert_text = render_template(rule.alert_template, vars_)
        suggestion_text = render_template(rule.suggestion_template, vars_)

        alert = IntelAlert(
            rule_id=rule.id,
            domain=rule.domain,
            subject_kind="employee",
            subject_id=employee_id,
            subject_label=employee_name,
            alert_text=alert_text,
            suggestion_text=suggestion_text,
            payload_json=json.dumps(vars_, ensure_ascii=False),
            baseline_value=result.baseline,
            current_value=result.current,
        )
        db.add(alert)
        new_alerts.append(alert)

    if new_alerts:
        db.commit()
        for a in new_alerts:
            db.refresh(a)
    return new_alerts


# ─────────────────────────────────────────────────────────────
# Re-measurement for impact reporting
# ─────────────────────────────────────────────────────────────


def current_metric_value(
    db: Session,
    alert: IntelAlert,
    at_date: date | None = None,
) -> tuple[float | None, int | None]:
    """Re-measure the criterion's value for the alert's subject.

    `at_date` (optional): pick the rating closest to (but not after) this
    date — used by the windowed impact view to show "30 days after applied"
    rather than "right now". When None, picks the latest rating.

    Returns (value, days_available). days_available is the gap (in days)
    between the applied date and the latest data point we found — used
    by the impact view to surface "البيانات المتاحة: N يوم فقط" when
    the requested window outruns the data.
    """
    rule = db.get(IntelRule, alert.rule_id)
    if rule is None:
        return alert.current_value, None
    if alert.domain != "training" or alert.subject_kind != "employee":
        return alert.current_value, None
    if alert.subject_id is None:
        return alert.current_value, None
    field = _criterion_field(rule.criterion)
    if field is None:
        return alert.current_value, None

    ratings = (
        db.execute(
            select(MonthlyRating)
            .where(MonthlyRating.employee_id == alert.subject_id)
            .order_by(MonthlyRating.year.desc(), MonthlyRating.month.desc())
        )
        .scalars()
        .all()
    )
    if not ratings:
        return alert.current_value, None

    if at_date is None:
        target = ratings[0]
    else:
        # Pick the rating with the smallest |date - at_date|.
        target = min(ratings, key=lambda r: abs((_rating_date(r) - at_date).days))

    v = getattr(target, field, None)
    val = float(v) if v is not None else alert.current_value

    applied_dt = alert.applied_at or alert.created_at
    applied_d = applied_dt.date() if isinstance(applied_dt, datetime) else applied_dt
    days_available = max(0, (_rating_date(target) - applied_d).days) if applied_d else None
    return val, days_available


# ─────────────────────────────────────────────────────────────
# Hookable stubs for the other domains
# ─────────────────────────────────────────────────────────────

# Each function takes a Session + an event-specific id and returns the alerts
# that fired. Wire these from the corresponding route once the metric source
# is finalised — the engine infrastructure (rules + alerts + templating +
# impact) is already in place.


def evaluate_readiness_event(db: Session, _payload: dict) -> Iterable[IntelAlert]:
    """Hook for readiness events (takmeel, response time, vehicle status)."""
    return []


def evaluate_inventory_event(db: Session, _payload: dict) -> Iterable[IntelAlert]:
    """Hook for inventory events (consumption, cylinder pressure)."""
    return []


def evaluate_incidents_event(db: Session, _payload: dict) -> Iterable[IntelAlert]:
    """Hook for incident events — kept separate from the legacy cluster
    detector in routes/intelligence.py, which continues to power the
    «الحوادث» tab as before."""
    return []


# ═════════════════════════════════════════════════════════════
# INDICATORS — standing measurements built from the dashboard
# («مصادر + أوزان + عتبات → رقم»), the counterpart to the rule engine.
#
# Each source label maps to an extractor returning a 0-100 score for ONE
# subject (a center), or None when that subject has no data for the source.
# Unknown labels have no extractor → reported as missing, never fabricated.
# ═════════════════════════════════════════════════════════════

# Readiness minimums — must mirror app/routes/rabea.py.
_MIN_DRIVERS = 2
_MIN_OTHERS = 3
_READY_VEHICLE_STATUS = "في الخدمة"


def _today_payload(db: Session, center_id: int) -> dict | None:
    """Today's takmeel payload for a center, or None when nothing was raised."""
    tk = db.execute(
        select(DailyTakmeel).where(
            DailyTakmeel.date == date.today(),
            DailyTakmeel.center_id == center_id,
        )
    ).scalar_one_or_none()
    if tk is None or not tk.payload:
        return None
    return dict(tk.payload)


def _src_people_present(db: Session, center_id: int) -> float | None:
    """Present headcount vs the minimum manning (drivers+others)."""
    p = _today_payload(db, center_id)
    if p is None:
        return None
    present = int(p.get("presentCount", 0) or 0)
    target = _MIN_DRIVERS + _MIN_OTHERS
    return min(100.0, present / target * 100.0) if target else None


def _src_specialty_completeness(db: Session, center_id: int) -> float | None:
    """How much of the required specialty mix (2 drivers + 3 others) is met."""
    p = _today_payload(db, center_id)
    if p is None:
        return None
    spec = dict(p.get("specCounts") or {})
    drivers = int(spec.get("سائق", 0) or 0)
    others = sum(int(v or 0) for k, v in spec.items() if k not in ("سائق", "مدرب"))
    got = min(drivers, _MIN_DRIVERS) + min(others, _MIN_OTHERS)
    need = _MIN_DRIVERS + _MIN_OTHERS
    return got / need * 100.0 if need else None


def _src_vehicles_ready(db: Session, center_id: int) -> float | None:
    """Share of the center's vehicles currently «في الخدمة»."""
    rows = db.execute(
        select(Vehicle.status).where(Vehicle.center_id == center_id)
    ).scalars().all()
    if not rows:
        return None
    ready = sum(1 for s in rows if s == _READY_VEHICLE_STATUS)
    return ready / len(rows) * 100.0


def _src_avg_rating(db: Session, center_id: int) -> float | None:
    """Average of each center employee's latest monthly evaluation total (0-100).

    Source: the التقييم data entered on the employees page (MonthlyRating). Takes
    the most recent rating per employee, then averages across the center's staff.
    """
    emp_ids = db.execute(
        select(Employee.id).where(Employee.center_id == center_id)
    ).scalars().all()
    if not emp_ids:
        return None
    totals: list[float] = []
    for eid in emp_ids:
        latest = (
            db.execute(
                select(MonthlyRating)
                .where(MonthlyRating.employee_id == eid)
                .order_by(MonthlyRating.year.desc(), MonthlyRating.month.desc())
            )
            .scalars()
            .first()
        )
        if latest is not None:
            totals.append(float(latest.total))
    if not totals:
        return None
    return sum(totals) / len(totals)


# label → extractor (Session, center_id) -> 0-100 score | None, grouped by
# domain. Extend here to wire a new source; the builder's catalog in the
# frontend lists the same labels (no buried values).
DOMAIN_SOURCES = {
    "readiness": {
        "الأفراد الموجودون": _src_people_present,
        "اكتمال التخصصات": _src_specialty_completeness,
        "الآليات الجاهزة": _src_vehicles_ready,
    },
    "training": {
        # التقييم — من صفحة الموظفين (التقييم الشهري لكل فرد).
        "متوسط التقييم": _src_avg_rating,
    },
}


def indicator_color(
    value: float | None, green_min: float, amber_min: float, higher_is_better: bool
) -> str | None:
    """Map a value to «green»/«amber»/«red» per the thresholds and direction."""
    if value is None:
        return None
    if higher_is_better:
        if value >= green_min:
            return "green"
        if value >= amber_min:
            return "amber"
        return "red"
    if value <= green_min:
        return "green"
    if value <= amber_min:
        return "amber"
    return "red"


def _rollup(values: list[float], method: str) -> float | None:
    """Combine per-subject values into the scope value per the chosen method.

    avg (default) / sum / min / max — the upward aggregation across the
    hierarchy (e.g. ربيع = aggregate of its centers). Simple unweighted for
    now; weighted rollup is a future extension.
    """
    if not values:
        return None
    if method == "sum":
        return round(sum(values), 1)
    if method == "min":
        return round(min(values), 1)
    if method == "max":
        return round(max(values), 1)
    return round(sum(values) / len(values), 1)  # avg


@dataclass
class IndicatorComputation:
    value: float | None
    color: str | None
    sources: list[dict]   # {source, weight, value, available}
    subjects: list[dict]  # {subject_id, subject_label, value, color}
    missing_sources: list[str]


def compute_indicator(
    db: Session,
    *,
    domain: str,
    sources: list[dict],
    green_min: float,
    amber_min: float,
    higher_is_better: bool,
    subjects: list[tuple[int, str]],
    aggregation: str = "avg",
) -> IndicatorComputation:
    """Compute a (composite) indicator across `subjects` = [(center_id, label)].

    Per subject: weighted mean over the sources that have data (weights are
    renormalised so a missing source doesn't crater the score). The scope
    value rolls the per-subject values up via `aggregation` (avg/sum/min/max)
    — this is the hierarchy's upward aggregation. A source with no extractor
    or no data anywhere is reported in `missing_sources`.
    """
    registry = DOMAIN_SOURCES.get(domain, {})
    src_accum: dict[str, list[float]] = {s["source"]: [] for s in sources}
    missing: set[str] = set()

    subj_values: list[dict] = []
    for sid, label in subjects:
        num = 0.0
        wsum = 0.0
        for s in sources:
            fn = registry.get(s["source"])
            if fn is None:
                missing.add(s["source"])
                continue
            v = fn(db, sid)
            if v is None:
                continue
            src_accum[s["source"]].append(v)
            num += v * s["weight"]
            wsum += s["weight"]
        comp = (num / wsum) if wsum > 0 else None
        subj_values.append(
            {
                "subject_id": sid,
                "subject_label": label,
                "value": round(comp, 1) if comp is not None else None,
                "color": indicator_color(comp, green_min, amber_min, higher_is_better),
            }
        )

    present = [sv["value"] for sv in subj_values if sv["value"] is not None]
    agg = _rollup(present, aggregation)

    src_break: list[dict] = []
    for s in sources:
        vals = src_accum[s["source"]]
        in_registry = s["source"] in registry
        if not in_registry:
            missing.add(s["source"])
        src_break.append(
            {
                "source": s["source"],
                "weight": s["weight"],
                "value": _rollup(vals, aggregation),
                "available": in_registry and len(vals) > 0,
            }
        )

    return IndicatorComputation(
        value=agg,
        color=indicator_color(agg, green_min, amber_min, higher_is_better),
        sources=src_break,
        subjects=subj_values,
        missing_sources=sorted(missing),
    )
