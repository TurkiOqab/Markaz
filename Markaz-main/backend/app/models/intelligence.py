"""Intelligence layer for incidents — Layers 2 (observe), 3 (suggest), 4 (measure).

CORE PRINCIPLE: nothing here is hardcoded. Thresholds, pattern definitions, and
pattern→suggestion mappings are all stored as data so the region manager (غازي,
in the future) can tune them from the dashboard without code changes.

Three resources:
- IntelligenceSettings:   single-row config (thresholds + pattern dimensions).
- PatternSuggestion:      mutable lookup of (type[+sub+district+cause]) → text.
- AppliedSuggestion:      records when a suggestion was put into action; the
                          impact tab computes before/after incident counts off
                          the applied_at date.

The home of this dashboard is admin today, designed to move to غازي later — so
none of the columns are admin-specific (no chief_id FKs). Add a center_id column
in a future migration when per-region tuning is needed.
"""

from datetime import date, datetime

from sqlalchemy import Boolean, Date, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, TimestampMixin


# Defaults that ship with the migration's seeded row. Stored, not enforced —
# the UI can change them at any time and the detector reads the latest values.
DEFAULT_CLUSTER_COUNT = 5
DEFAULT_CLUSTER_DAYS = 30
DEFAULT_PATTERN_DIMENSIONS = '["type","district","cause"]'
DEFAULT_OBSERVATION_REPEAT = 2


class IntelligenceSettings(Base, TimestampMixin):
    """Singleton config row. The detector always reads id=1; the UI patches it."""
    __tablename__ = "intelligence_settings"

    id: Mapped[int] = mapped_column(primary_key=True)
    cluster_threshold_count: Mapped[int] = mapped_column(
        Integer, nullable=False, default=DEFAULT_CLUSTER_COUNT
    )
    cluster_threshold_days: Mapped[int] = mapped_column(
        Integer, nullable=False, default=DEFAULT_CLUSTER_DAYS
    )
    # JSON-encoded subset of {"type","district","cause"} — the shape of a pattern.
    pattern_dimensions: Mapped[str] = mapped_column(
        Text, nullable=False, default=DEFAULT_PATTERN_DIMENSIONS
    )
    observation_repeat_threshold: Mapped[int] = mapped_column(
        Integer, nullable=False, default=DEFAULT_OBSERVATION_REPEAT
    )


class PatternSuggestion(Base, TimestampMixin):
    """(type[+sub_type][+district][+cause]) → suggested action text.

    The manager builds this table from experience. NULL means "any" for that
    dimension when matching a detected cluster to a suggestion.
    """
    __tablename__ = "intelligence_pattern_suggestions"

    id: Mapped[int] = mapped_column(primary_key=True)
    incident_type: Mapped[str] = mapped_column(String(50), nullable=False)  # إطفاء/إنقاذ/إسعاف
    sub_type_code: Mapped[str | None] = mapped_column(String(20), nullable=True)
    district: Mapped[str | None] = mapped_column(String(100), nullable=True)
    cause: Mapped[str | None] = mapped_column(String(200), nullable=True)
    suggestion: Mapped[str] = mapped_column(Text, nullable=False)


class AppliedSuggestion(Base, TimestampMixin):
    """Stamps a suggestion as 'put into action on date X'.

    Impact = (incidents matching the same pattern in the cluster_threshold_days
    window ending on applied_at) vs (the same window starting at applied_at).
    """
    __tablename__ = "intelligence_applied_suggestions"

    id: Mapped[int] = mapped_column(primary_key=True)
    pattern_suggestion_id: Mapped[int] = mapped_column(
        ForeignKey("intelligence_pattern_suggestions.id", ondelete="CASCADE"),
        nullable=False,
    )
    applied_at: Mapped[date] = mapped_column(Date, nullable=False)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)


# ─────────────────────────────────────────────────────────────
# الجدول الجديد للقواعد المُبسَّطة (4 مجالات)
# ─────────────────────────────────────────────────────────────


class IntelRule(Base, TimestampMixin):
    """A single «IF criterion trend threshold AT level THEN alert / suggestion» rule.

    Stored as data so any value (criterion, trend, threshold, level, alert
    template, suggestion) can be edited from the UI without code changes.
    Detection logic is per-domain and can be added incrementally — the
    incidents domain currently uses the separate cluster detector above.
    """

    __tablename__ = "intel_rules"

    id: Mapped[int] = mapped_column(primary_key=True)
    domain: Mapped[str] = mapped_column(String(30), nullable=False, index=True)
    criterion: Mapped[str] = mapped_column(String(120), nullable=False)
    trend: Mapped[str] = mapped_column(String(80), nullable=False)
    threshold_value: Mapped[float] = mapped_column(Float, nullable=False)
    threshold_unit: Mapped[str | None] = mapped_column(String(30), nullable=True)
    level: Mapped[str] = mapped_column(String(60), nullable=False)
    alert_template: Mapped[str] = mapped_column(Text, nullable=False)
    suggestion_template: Mapped[str] = mapped_column(Text, nullable=False, default="")
    active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    # Observation window: «خلال X [يوم/أسبوع/شهر]» — used by the engine to
    # locate the historical baseline value the current measurement is
    # compared against, and by the impact view as the default before/after
    # period (the UI lets the user override it for short/medium/long views).
    window_value: Mapped[int] = mapped_column(Integer, nullable=False, default=30)
    window_unit: Mapped[str] = mapped_column(String(20), nullable=False, default="يوم")
    # Which user role sees the alerts this rule fires. The /alerts endpoint
    # filters by the caller's role so only the intended dashboard surfaces
    # them. Admin always sees all alerts as the system manager.
    target_role: Mapped[str] = mapped_column(String(30), nullable=False, default="admin")


class IntelIndicator(Base, TimestampMixin):
    """A user-built measurement — «مصادر + أوزان + عتبات → رقم».

    The counterpart to IntelRule. Where a rule fires an *alert* on an event,
    an indicator is a *standing measurement* recomputed on demand (e.g.
    «جاهزية الشعبة = 76٪»). Everything is data — the source list, their
    weights, the colour thresholds — so غازي/ربيع build and tune their own
    indicators from the dashboard with no code change (نفس مبدأ «لا دفن»).

    `sources_json` is a JSON array of {"source": <label>, "weight": <int>}.
    For a *simple* indicator it holds a single source at weight 100; for a
    *composite* the weights sum to 100. Each source label maps to a metric
    extractor in app.services.intel_engine; unknown labels simply contribute
    no data (and are surfaced as «بانتظار الربط»), never a fabricated value.

    Colours: with `higher_is_better`, value ≥ green_min → أخضر, ≥ amber_min →
    أصفر, else أحمر. When lower is better (e.g. زمن الاستجابة) the comparison
    flips (≤ green_min → أخضر, ≤ amber_min → أصفر, else أحمر).
    """

    __tablename__ = "intel_indicators"

    id: Mapped[int] = mapped_column(primary_key=True)
    domain: Mapped[str] = mapped_column(String(30), nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    # Shared identifier for the SAME metric across roles («الجاهزية»). Indicators
    # sharing a metric_key are one logical measurement that rolls up the hierarchy
    # (center → rabea → region). Editable; defaults to the name when omitted.
    metric_key: Mapped[str] = mapped_column(String(120), nullable=False, default="", index=True)
    # How per-subject values roll up to the scope value: avg (default) / sum /
    # min / max. Stored, not buried — the builder lets the user change it.
    aggregation: Mapped[str] = mapped_column(String(10), nullable=False, default="avg")
    kind: Mapped[str] = mapped_column(String(20), nullable=False, default="composite")
    sources_json: Mapped[str] = mapped_column(Text, nullable=False, default="[]")
    unit: Mapped[str | None] = mapped_column(String(20), nullable=True, default="%")
    higher_is_better: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    green_min: Mapped[float] = mapped_column(Float, nullable=False, default=85)
    amber_min: Mapped[float] = mapped_column(Float, nullable=False, default=70)
    # Scope the indicator measures/displays at: «مركز» / «شعبة» / «منطقة».
    level: Mapped[str] = mapped_column(String(60), nullable=False, default="شعبة")
    # Which dashboard surfaces this indicator (rabea/injaz/ghazy…). Admin sees all.
    target_role: Mapped[str] = mapped_column(String(30), nullable=False, default="admin")
    # WHERE on that dashboard it renders: «kpi» (المؤشرات الرئيسية) or
    # «comparison» (رسم مقارنة المراكز). User-chosen in the builder.
    placement: Mapped[str] = mapped_column(String(20), nullable=False, default="kpi")
    active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)


class IntelAlert(Base, TimestampMixin):
    """One observation fired by the detection engine when a rule's condition holds.

    `subject_kind`/`subject_id`/`subject_label` identify the entity the alert
    is about (e.g. an employee). `payload_json` keeps the template variables
    so the rendered text can be regenerated. `baseline_value`/`current_value`
    are the before/after numbers compared at detection time — impact
    measurement reads them to show the user what changed.
    """

    __tablename__ = "intel_alerts"

    id: Mapped[int] = mapped_column(primary_key=True)
    rule_id: Mapped[int] = mapped_column(
        ForeignKey("intel_rules.id", ondelete="CASCADE"), nullable=False, index=True
    )
    domain: Mapped[str] = mapped_column(String(30), nullable=False, index=True)
    subject_kind: Mapped[str] = mapped_column(String(30), nullable=False)
    subject_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    subject_label: Mapped[str] = mapped_column(String(200), nullable=False)
    alert_text: Mapped[str] = mapped_column(Text, nullable=False)
    suggestion_text: Mapped[str] = mapped_column(Text, nullable=False, default="")
    payload_json: Mapped[str] = mapped_column(Text, nullable=False, default="{}")
    baseline_value: Mapped[float | None] = mapped_column(Float, nullable=True)
    current_value: Mapped[float | None] = mapped_column(Float, nullable=True)
    # «new» — just detected; «applied» — user clicked تطبيق الاقتراح; «dismissed»
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="new", index=True)
    applied_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    applied_notes: Mapped[str | None] = mapped_column(Text, nullable=True)
