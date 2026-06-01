"""Schemas for the incident-intelligence dashboard.

Mirrors the three resources in app.models.intelligence + two compute-only
shapes (DetectedCluster, ImpactReport) returned by the analysis endpoints.
"""

from datetime import date, datetime
from typing import List, Literal

from pydantic import BaseModel, Field

from app.schemas.common import IncidentType, OrmBase


# ---------- IntelligenceSettings ----------

class SettingsUpdate(BaseModel):
    cluster_threshold_count: int = Field(ge=1, le=1000)
    cluster_threshold_days: int = Field(ge=1, le=365)
    # Any subset of {"type","district","cause"} — at least one required.
    pattern_dimensions: List[Literal["type", "district", "cause"]] = Field(min_length=1)
    observation_repeat_threshold: int = Field(ge=1, le=100)


class SettingsOut(OrmBase):
    id: int
    cluster_threshold_count: int
    cluster_threshold_days: int
    pattern_dimensions: List[str]  # decoded JSON
    observation_repeat_threshold: int
    updated_at: datetime


# ---------- PatternSuggestion ----------

class PatternSuggestionBase(BaseModel):
    incident_type: IncidentType
    sub_type_code: str | None = Field(default=None, max_length=20)
    district: str | None = Field(default=None, max_length=100)
    cause: str | None = Field(default=None, max_length=200)
    suggestion: str = Field(min_length=1, max_length=2000)


class PatternSuggestionCreate(PatternSuggestionBase):
    pass


class PatternSuggestionUpdate(BaseModel):
    incident_type: IncidentType | None = None
    sub_type_code: str | None = Field(default=None, max_length=20)
    district: str | None = Field(default=None, max_length=100)
    cause: str | None = Field(default=None, max_length=200)
    suggestion: str | None = Field(default=None, min_length=1, max_length=2000)


class PatternSuggestionOut(OrmBase):
    id: int
    incident_type: IncidentType
    sub_type_code: str | None
    district: str | None
    cause: str | None
    suggestion: str
    created_at: datetime


# ---------- AppliedSuggestion ----------

class AppliedSuggestionCreate(BaseModel):
    pattern_suggestion_id: int
    applied_at: date
    notes: str | None = Field(default=None, max_length=2000)


class AppliedSuggestionOut(OrmBase):
    id: int
    pattern_suggestion_id: int
    applied_at: date
    notes: str | None
    created_at: datetime


# ---------- Compute-only (analysis) ----------

class ClusterIncident(BaseModel):
    """Brief info for a single incident contributing to a cluster — enough for
    the dashboard's expandable list without an extra round-trip per row."""
    id: int
    occurred_at: datetime
    description: str  # truncated to ~140 chars in the route


class DetectedCluster(BaseModel):
    """One cluster the detector flagged (count exceeded threshold in the window)."""
    incident_type: IncidentType
    district: str | None
    cause: str | None
    count: int
    threshold: int                          # echo of settings.cluster_threshold_count
    window_days: int                        # echo of settings.cluster_threshold_days
    first_occurred_at: datetime
    last_occurred_at: datetime
    incidents: list[ClusterIncident]
    # Matched suggestion (if a PatternSuggestion exists for this exact tuple).
    suggestion_id: int | None = None
    suggestion: str | None = None


class TimeseriesPoint(BaseModel):
    """One bucket on the pattern's trend chart (week-start aligned)."""
    period: date          # Sunday-aligned week start
    count: int


class ImpactReport(BaseModel):
    """Before/after comparison for one applied suggestion."""
    applied_suggestion_id: int
    pattern_suggestion_id: int
    suggestion: str
    incident_type: IncidentType
    sub_type_code: str | None
    district: str | None
    cause: str | None
    applied_at: date
    window_days: int                  # echo of settings.cluster_threshold_days
    before_count: int                 # matching incidents in [applied-window, applied)
    after_count: int                  # matching incidents in [applied, applied+window]
    delta_pct: float | None           # % change ((after-before)/before*100), None if before==0


# ---------- IntelRule (new simplified rule builder, 4 domains) ----------

IntelDomain = Literal["incidents", "readiness", "inventory", "training"]


WindowUnit = Literal["يوم", "أسبوع", "شهر"]

# Roles that can receive alerts. Mirrors the app's UserRole list — we use a
# plain Literal here (not the user-management one) to keep this module free
# of cross-imports; the set is small and tests pin both lists.
IntelTargetRole = Literal[
    "admin",
    "injaz",
    "kashef",
    "rabea",
    "sahr",
    "wajib",
    "daal",
    "enad",
    "ghazy",
    "tadrib",
]


class IntelRuleBase(BaseModel):
    domain: IntelDomain
    criterion: str = Field(min_length=1, max_length=120)
    trend: str = Field(min_length=1, max_length=80)
    threshold_value: float
    threshold_unit: str | None = Field(default=None, max_length=30)
    level: str = Field(min_length=1, max_length=60)
    alert_template: str = Field(min_length=1, max_length=2000)
    suggestion_template: str = Field(default="", max_length=2000)
    active: bool = True
    # Observation window — default 30 day per the spec (matches the existing
    # backfill on the migration).
    window_value: int = Field(default=30, ge=1, le=3650)
    window_unit: WindowUnit = "يوم"
    # Target role — which dashboard sees the alerts this rule fires.
    target_role: IntelTargetRole = "admin"


class IntelRuleCreate(IntelRuleBase):
    pass


class IntelRuleUpdate(BaseModel):
    domain: IntelDomain | None = None
    criterion: str | None = Field(default=None, min_length=1, max_length=120)
    trend: str | None = Field(default=None, min_length=1, max_length=80)
    threshold_value: float | None = None
    threshold_unit: str | None = Field(default=None, max_length=30)
    level: str | None = Field(default=None, min_length=1, max_length=60)
    alert_template: str | None = Field(default=None, min_length=1, max_length=2000)
    suggestion_template: str | None = Field(default=None, max_length=2000)
    active: bool | None = None
    window_value: int | None = Field(default=None, ge=1, le=3650)
    window_unit: WindowUnit | None = None
    target_role: IntelTargetRole | None = None


class IntelRuleOut(OrmBase):
    id: int
    domain: IntelDomain
    criterion: str
    trend: str
    threshold_value: float
    threshold_unit: str | None
    level: str
    alert_template: str
    suggestion_template: str
    active: bool
    window_value: int
    window_unit: WindowUnit
    target_role: IntelTargetRole
    created_at: datetime
    updated_at: datetime


# ---------- IntelAlert (engine-fired observations) ----------

AlertStatus = Literal["new", "applied", "dismissed"]


class IntelAlertOut(OrmBase):
    id: int
    rule_id: int
    domain: IntelDomain
    subject_kind: str
    subject_id: int | None
    subject_label: str
    alert_text: str
    suggestion_text: str
    baseline_value: float | None
    current_value: float | None
    status: AlertStatus
    applied_at: datetime | None
    applied_notes: str | None
    created_at: datetime


class IntelAlertApply(BaseModel):
    notes: str | None = Field(default=None, max_length=2000)


# ---------- IntelIndicator (user-built measurements) ----------

IndicatorKind = Literal["simple", "composite"]
IndicatorColor = Literal["green", "amber", "red"]
# How per-subject values roll up to the scope value.
IndicatorAggregation = Literal["avg", "sum", "min", "max"]
# Where on the target dashboard the indicator renders.
IndicatorPlacement = Literal["kpi", "comparison"]


class IndicatorSource(BaseModel):
    """One weighted input of an indicator. Weights sum to 100 across sources."""
    source: str = Field(min_length=1, max_length=120)
    weight: int = Field(ge=0, le=100)


class IntelIndicatorBase(BaseModel):
    domain: IntelDomain
    name: str = Field(min_length=1, max_length=120)
    # Shared identifier linking the same metric across roles (rolls up). When
    # blank the route backfills it from `name`.
    metric_key: str = Field(default="", max_length=120)
    aggregation: IndicatorAggregation = "avg"
    kind: IndicatorKind = "composite"
    sources: List[IndicatorSource] = Field(min_length=1)
    unit: str | None = Field(default="%", max_length=20)
    higher_is_better: bool = True
    green_min: float
    amber_min: float
    level: str = Field(min_length=1, max_length=60)
    target_role: IntelTargetRole = "admin"
    placement: IndicatorPlacement = "kpi"
    active: bool = True


class IntelIndicatorCreate(IntelIndicatorBase):
    pass


class IntelIndicatorUpdate(BaseModel):
    domain: IntelDomain | None = None
    name: str | None = Field(default=None, min_length=1, max_length=120)
    metric_key: str | None = Field(default=None, max_length=120)
    aggregation: IndicatorAggregation | None = None
    kind: IndicatorKind | None = None
    sources: List[IndicatorSource] | None = Field(default=None, min_length=1)
    unit: str | None = Field(default=None, max_length=20)
    higher_is_better: bool | None = None
    green_min: float | None = None
    amber_min: float | None = None
    level: str | None = Field(default=None, min_length=1, max_length=60)
    target_role: IntelTargetRole | None = None
    placement: IndicatorPlacement | None = None
    active: bool | None = None


class IntelIndicatorOut(OrmBase):
    id: int
    domain: IntelDomain
    name: str
    metric_key: str
    aggregation: IndicatorAggregation
    kind: IndicatorKind
    sources: List[IndicatorSource]  # decoded from sources_json
    unit: str | None
    higher_is_better: bool
    green_min: float
    amber_min: float
    level: str
    target_role: IntelTargetRole
    placement: IndicatorPlacement
    active: bool
    created_at: datetime
    updated_at: datetime


# ---------- Indicator computation (compute-only shapes) ----------


class IndicatorSourceValue(BaseModel):
    """Aggregate per-source contribution across the scope's subjects."""
    source: str
    weight: int
    value: float | None      # mean 0-100 score of this source (None = no data)
    available: bool          # False when no extractor or no subject had data


class IndicatorSubjectValue(BaseModel):
    """The indicator computed for one subject (e.g. a single center) — feeds
    the auto «مقارنة المراكز» view."""
    subject_id: int | None
    subject_label: str
    value: float | None
    color: IndicatorColor | None


class IndicatorValueOut(BaseModel):
    """An indicator with its computed number for the caller's scope.

    `value` is the scope aggregate (e.g. شعبة = mean across the rabea's
    centers). `subjects` is the per-subject breakdown. `missing_sources`
    names sources that produced no data so the UI flags «بانتظار الربط»
    instead of hiding the gap.
    """
    indicator_id: int
    name: str
    kind: IndicatorKind
    aggregation: IndicatorAggregation
    placement: IndicatorPlacement
    unit: str | None
    level: str
    value: float | None
    color: IndicatorColor | None
    sources: List[IndicatorSourceValue]
    subjects: List[IndicatorSubjectValue]
    missing_sources: List[str]


class IntelAlertImpact(BaseModel):
    """Before/after report for an applied alert — uniform across all 4 domains.

    `baseline_value` is the metric at detection. `current_value_now` is the
    same metric re-measured today (or at the window end, depending on the
    caller's chosen window). `delta_pct` makes the change comparable across
    criteria (positive = went up, negative = went down).

    `window_value`/`window_unit` echo the effective comparison window the
    impact view used — by default the rule's own window, overridable per
    request so the UI can show short/medium/long-term views of the same
    suggestion.

    `data_days_available` says how many days of subject history we actually
    had; when it's smaller than the requested window the UI shows a
    "data only spans N days" note so we never hide gaps.
    """

    alert_id: int
    rule_id: int
    domain: IntelDomain
    subject_label: str
    alert_text: str
    suggestion_text: str
    applied_at: datetime
    baseline_value: float | None
    current_value_now: float | None
    delta_pct: float | None
    window_value: int
    window_unit: WindowUnit
    data_days_available: int | None = None
