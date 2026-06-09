# Handoff: صفحة الترحيب — صلاحية "واجب" (الضابط المناوب)

## Overview
صفحة ترحيبية لصلاحية **"واجب"** (الضابط المناوب) في نظام إنجاز. الضابط يصلها مباشرةً بعد تسجيل الدخول، وتعرض في شاشة واحدة كل ما يحتاجه ليبدأ نوبته:

1. **عدّاد النوبة** — كم المتبقي ووقت الانتهاء
2. **عدّاد الحوادث** — كم حادثة سُجّلت منذ بداية النوبة
3. **الزيارة المفاجئة** — المركز المسنَد للزيارة اليوم
4. **مجموعة الاستلام** — الموثّق المستلم + قائمة الإشراف

اللغة: العربية (RTL). الهوية البصرية: خلفية خضراء داكنة، أكسنت ذهبي، خطوط ذهبية متحركة، وخريطة المملكة كعنصر زخرفي خلفي.

---

## About the Design Files

الملف الأساسي `welcome-duty.html` هو **مرجع تصميمي مبني بـ HTML/CSS فقط** — بروتوتايب يوضّح المظهر المقصود والسلوك المتوقع.

المطلوب من المطوّر:
- **إعادة بناء التصميم في بيئة المشروع الفعلية** (React, Vue, Next.js, …) باستخدام أنماط المشروع المعتمدة.
- **لا تنسخ ملف HTML كما هو**؛ استخرج منه التوكنز والقياسات والسلوك ثم أعد بناءه بالطريقة الصحيحة في الكودبيس.
- استخدم مكتبة icons (`lucide-react` مقترحة) بدل الـ SVG inline.
- استخدم نظام i18n لكل النصوص (لا تحطّها مباشرة في الكود).

---

## Fidelity

**High-fidelity (Hi-fi)**: الألوان، الخطوط، القياسات، الـ spacing، والـ border-radius كلها نهائية — نفّذها بدقة.

غير نهائي:
- **الشعار** في الزاوية: دائرة ذهبية مع حرف "إ" — استبدل بشعار المؤسسة الفعلي
- **اسم الضابط** "الملازم خالد العتيبي" — placeholder، اربطه باسم المستخدم الفعلي
- **رقم النوبة** "واجب ١" — placeholder
- **البيانات** (المركز، الحوادث، التواريخ) كلها تجريبية — يجب ربطها بـ API
- **خريطة المملكة** كملف `assets/shape-ksa.webp` — يمكن استبدالها بـ SVG أصلي

---

## Screens / Views

### الصفحة الترحيبية للواجب (Duty Welcome Page)

**الاسم:** `DutyWelcomePage` / `OnDutyWelcome`
**المسار المقترح:** `/duty/welcome` أو `/welcome` (بعد تسجيل الدخول إذا كان الدور = duty)
**الغرض:** يهبط عليها الضابط بعد المصادقة، يكمل بيانات الاستلام، ثم يدخل لوحة التحكم.

#### Layout Structure

```
┌──────────────────────────────────────────────────────────────┐
│ [Brand]                    [Mid: alert + date + bell]  [---] │  ← Top bar (~44px)
├──────────────────────────────────────────────────────────────┤
│                                                              │
│  ┌─────────────────┐         ┌──────────────────────────┐    │
│  │                 │         │  Section 1: Shift counter│    │
│  │  Right column:  │         ├──────────────────────────┤    │
│  │  Greeting +     │         │  Section 2: Incidents    │    │
│  │  role chips +   │         ├──────────────────────────┤    │
│  │  summary +      │         │  Section 3: Surprise     │    │
│  │  actions        │         │             visit        │    │
│  │                 │         ├──────────────────────────┤    │
│  │                 │         │  Section 4: Handover     │    │
│  └─────────────────┘         └──────────────────────────┘    │
│                                                              │
├──────────────────────────────────────────────────────────────┤
│  [Footer]                                                    │
└──────────────────────────────────────────────────────────────┘
```

**Grid layout (main stage):**
- `display: grid`
- `grid-template-columns: 1.05fr 1fr`
- `gap: 32px`
- `max-width: 1280px; margin: 0 auto`
- `align-items: center`

**Page padding:** `22px 28px 32px`
**Responsive:** at `< 1020px` columns collapse to single column

---

#### Component 1: Top Bar

Identical to Rabee's page. See structure:

**Brand (right side in RTL):**
- Crest 44×44px (gold ring + dashed inner ring + letter "إ")
- "نظام إنجاز" + sub "لوحة الواجب"

**Middle pills (left side in RTL):**
- **Alert status pill** — multi-part:
  - Label "حالة الإنذار" (muted, 11.5px)
  - 1×14px vertical separator
  - Pulsing dot 7×7px (green, `box-shadow: 0 0 10px`)
  - Value badge "عادي" in green-soft background
- **Date pill** — calendar icon + "الأحد · ١٧ مايو ٢٠٢٦"
- **Bell button** — 34×34px with orange `2` badge

**Alert level variants:**
- `normal` → green dot + `--green-soft` badge
- `elevated` → orange dot + `--warn-soft` badge ("متأهب")
- `critical` → red dot + critical badge ("طارئ")

---

#### Component 2: Greeting (Right column)

##### 2.1 Eyebrow
"**INJAZ · DUTY OFFICER**" — small caps with horizontal lines on either side
- color: `var(--gold)`, font-size: 11px, weight 600, letter-spacing: 0.22em, uppercase

##### 2.2 Title `<h1>`
```
مرحباً بعودتك،
واجب ١
```
- Tajawal, weight 800, `clamp(38px, 5.2vw, 70px)`, line-height 1.05
- "واجب ١" gets gold gradient via background-clip

##### 2.3 Role chips
- Chip 1: officer icon + "الملازم خالد العتيبي" (officer name — dynamic)
- Chip 2: green pulse dot + "نوبتك نشطة الآن" (with `--green-soft` background)

##### 2.4 Summary
Paragraph (15.5px, line-height 1.7, max-width 540px):
> تبدأ مهمتك اليوم بـ **زيارة مفاجئة واحدة** مُسندة إليك، مع متابعة الحوادث الجارية في القطاع الجنوبي. راجع تفاصيل النوبة على اليسار، وأكمل بيانات مجموعة الاستلام قبل الانتقال إلى لوحة التحكم.

##### 2.5 Actions (`.greet-actions`)
- **Primary:** "دخول إلى لوحة التحكم" + left arrow → gold gradient button
- **Ghost:** "إنهاء الاستلام وإصدار التقرير" + stop icon → outlined button

Side-by-side, flex-wrap, gap 12px.

---

#### Component 3: Main Panel (Left column)

Container with frosted-glass treatment:
```css
background: linear-gradient(180deg, rgba(245,241,230,.04), rgba(245,241,230,.02)),
            rgba(6,26,16,.55);
border: 1px solid var(--line-2);
border-radius: 22px;
backdrop-filter: blur(8px);
box-shadow: 0 30px 80px -30px rgba(0,0,0,.55),
            inset 0 1px 0 rgba(245,241,230,.06);
```

Each section has `padding: 20px 22px` and dashed bottom border (except last).

##### Section header (`.sec-head`)
- Icon badge 30×30 in gold-soft + gold icon
- Title (14px, weight 600, ink-2)
- Optional `meta-end` (right-aligned muted small text)

##### Section 1: نوبتك (Shift counter)
- Header: clock icon + "نوبتك" + meta-end "بدأت ٣:٢٨ م"
- Centered timer block:
  - Small label "المتبقي من النوبة"
  - **Big number**: "١٧ ساعة ٣٢ دقيقة" (Tajawal, clamp(36px,4.4vw,56px), weight 800)
    - Units (ساعة، دقيقة) in muted color, 0.42em smaller
  - Caption: "تنتهي عند **٨:٠٠ صباحاً** — الإثنين ١٨ مايو"
- **Progress bar** (6px height, 999px radius):
  - Track: rgba(245,241,230,.06)
  - Fill: `linear-gradient(90deg, gold 0%, green-2 100%)`, width = % elapsed
- Bar meta row (3 cols): start time / "أُكمل **٢٨٪** من النوبة" / end time

##### Section 2: حوادث منذ بداية النوبة (Incidents counter)
- Header: chart icon + title + meta-end "القطاع الجنوبي"
- Grid `auto 1fr auto`:
  - Big gold number "٣" (Tajawal, 64px, weight 800, gold gradient text)
  - Middle: title "حالات مُسجَّلة" + sub "حريقان · إسعاف واحد · جميعها قيد المتابعة" + link button "عرض الحوادث ←" (gold)
  - 7-bar mini chart (varying heights, 2 highlighted bars in gold, others in gold-soft)

##### Section 3: زيارتك المفاجئة (Surprise visit)
- Header: target icon + title
- Visit card (rgba(245,241,230,.03) bg, 1px border, 14px radius, 14px padding):
  - 38×38 pin icon in gold-soft
  - Center: center name "مركز م٢٣ — صبيا" (17px, weight 700) + sub "مدير المركز: **عبدالله الشهري** · المسافة التقديرية ٢٢ كم"
- Actions row (gap 10px):
  - Small primary button "ابدأ الزيارة" + play icon
  - Small ghost button "طباعة النموذج" + printer icon

##### Section 4: مجموعة الاستلام (Handover)
- Header: users icon + title + meta-end "نوبة اليوم"
- 2-column grid (`1fr 1.2fr`, gap 14px):
  - **Documenter field:**
    - Label "الموثّق المستلم"
    - Input with leading gold doc-icon, placeholder "اكتب اسم الموثّق المستلم…"
  - **Supervision list:**
    - Label "مجموعة الإشراف" + hint "(اسم في كل سطر)"
    - Multi-line textarea (rows=3, min-height 78px), placeholder with example list

Both inputs/textarea share style:
```css
background: rgba(245,241,230,.04);
border: 1px solid var(--line);
border-radius: 10px;
padding: 9-10px 12px;
font-size: 13.5px;
color: var(--ink);
/* on focus: */
border-color: rgba(217,199,154,.45);
background: rgba(245,241,230,.06);
```

At `< 760px`, columns collapse to single column.

---

#### Component 4: Footer
`display: flex; justify-content: space-between` (left side only used currently)
- "نظام إنجاز · لوحة الواجب · الإصدار 2.4.1"
- font-size: 11.5px, color: var(--muted-2)
- border-top: 1px solid var(--line), padding-top: 14px

---

## Background Composition

The background uses **4 stacked layers**, all `position: fixed; inset: 0`:

### Layer 1: `.bg` (z-index: -2)
```css
background:
  radial-gradient(1100px 600px at 80% -10%, rgba(70,169,106,.18), transparent 60%),
  radial-gradient(800px 500px at 10% 100%, rgba(217,199,154,.06), transparent 60%),
  linear-gradient(160deg, #062319 0%, #061a10 50%, #04130b 100%);
```
- `::before` — radial dot pattern (18×18 grid) with elliptical mask, opacity 0.35
- `::after` — vignette (radial gradient with dark edges)

### Layer 2: `.bg-shapes` (z-index: -1)

#### 2a. KSA dotted map (`.sh-map`)
- Asset: `assets/shape-ksa.webp` (306×237, dotted outline of Saudi Arabia, transparent bg)
- Centered, `width: min(1100px, 95vw)`, opacity 0.18
- Filter pipeline to tint gold:
  ```css
  filter: brightness(1.4) sepia(.6) hue-rotate(355deg) saturate(2);
  ```
- Soft elliptical mask for fade at edges

#### 2b. Golden scan lines (`.sh-lines`)
SVG with viewBox `0 0 1600 900`, preserveAspectRatio `none`:
- 4 horizontal `<rect>` elements (1.2–1.6px height)
- Each has gold gradient fill (transparent → gold (0.30–0.55 opacity) → transparent)
- Each animated via SMIL `<animate>` on `x` attribute, moving from off-screen left through to off-screen right then back
- Durations: 18s, 20s, 22s, 26s (intentionally desynced)
- Begin offsets: 0, -5s, -10s, -13s
- `drop-shadow(0 0 4px rgba(232,217,184,.25))` for subtle glow

**SVG inline source** — keep as-is or migrate to React component that renders this SVG.

---

## Interactions & Behavior

### Navigation
- **"دخول إلى لوحة التحكم"** → routes to `/dashboard` or `/duty/dashboard`
- **"إنهاء الاستلام وإصدار التقرير"** → opens shift-end report modal/page
- **"ابدأ الزيارة"** → opens visit form (separate session)
- **"طباعة النموذج"** → opens printable visit form template (window.print or PDF route)
- **"عرض الحوادث ←"** → routes to `/incidents?filter=current-shift`
- **Bell** → opens notifications drawer

### Animations
- **Alert dot pulse** — 2s ease-in-out box-shadow expansion
- **Online dot pulse** (chip) — same 2s pulse
- **Scan lines** — SMIL `animate` x-attribute, 18–26s duration
- **Button arrow hover** — `translateX(-3px)` over 0.2s (RTL: moves toward left)
- **Input focus** — border-color + background transition 0.15s

### Live data
- **Shift counter** — `setInterval(1000)` to recalculate `endTime - now`, update display + progress %
- **Incidents counter** — refetch every 30s or use WebSocket
- **Alert level** — push notification or polling every 60s

### Empty / Error states (recommend)
- **No surprise visit assigned today** — replace visit card with empty state: "لا توجد زيارة مفاجئة مُسندة اليوم"
- **No incidents** — show "٠" in muted color, sub: "لا توجد حوادث منذ بداية نوبتك"
- **Shift ended** — show banner: "انتهت نوبتك. يُرجى تعبئة تقرير التسليم."

### Validation
- Documenter name: required (latin/arabic letters, min 3 chars)
- Supervision list: optional, but if filled — minimum 1 line

---

## State Management

```ts
type AlertLevel = 'normal' | 'elevated' | 'critical';

interface DutyWelcomeData {
  user: {
    dutyNumber: string;       // "١" (gets rendered as "واجب ١")
    officer: {
      rank: string;           // "الملازم"
      fullName: string;       // "خالد العتيبي"
    };
  };
  alertLevel: AlertLevel;
  date: {
    label: string;            // "الأحد · ١٧ مايو ٢٠٢٦"
  };
  shift: {
    startedAt: string;        // ISO timestamp
    endsAt: string;           // ISO timestamp
    endLabel: string;         // "٨:٠٠ صباحاً — الإثنين ١٨ مايو"
    // computed live:
    remaining: { hours: number; minutes: number };
    percentElapsed: number;   // 0..100
  };
  incidents: {
    count: number;            // 3
    breakdown: string;        // "حريقان · إسعاف واحد · جميعها قيد المتابعة"
    sector: string;           // "القطاع الجنوبي"
    trend: number[];          // 7 values for mini bars
  };
  surpriseVisit: {
    centerCode: string;       // "م٢٣"
    centerName: string;       // "صبيا"
    managerName: string;      // "عبدالله الشهري"
    distanceKm: number;       // 22
  } | null;
  handover: {
    documenter: string;
    supervisionList: string;
  };
  notifications: { count: number };
}
```

### Form persistence
- Auto-save handover fields to local state (debounced 400ms)
- Submit when user clicks primary CTA or shift-end report button
- Show "تم الحفظ تلقائياً" toast on auto-save

---

## Design Tokens

### Colors
```css
/* Ink */
--ink:        #f5f1e6;
--ink-2:      #e6dfcc;
--muted:      #a9b8ad;
--muted-2:    #7b8a80;

/* Background */
--bg:         #061a10;
--bg-2:       #0c2a1a;
--bg-3:       #103823;

/* Borders */
--line:       rgba(245,241,230,.10);
--line-2:     rgba(245,241,230,.16);

/* Gold (CTA, accent, lines, map tint) */
--gold:       #d9c79a;
--gold-2:     #e8d8aa;
--gold-soft:  rgba(217,199,154,.14);

/* Green (status: normal, OK) */
--green:      #2f8b53;
--green-2:    #46a96a;
--green-soft: rgba(70,169,106,.16);

/* Warning (status: elevated) */
--warn:       #e1a04a;
--warn-soft:  rgba(225,160,74,.16);
```

### Typography
| Use | Family | Size | Weight |
|---|---|---|---|
| H1 title | Tajawal | clamp(38, 5.2vw, 70)px | 800 |
| Section title | IBM Plex Sans Arabic | 13.5–14px | 600 |
| Body / summary | IBM Plex Sans Arabic | 14–15.5px | 400 |
| Timer big | Tajawal | clamp(36, 4.4vw, 56)px | 800 |
| Incident big | Tajawal | 64px | 800 |
| Pill / chip | IBM Plex Sans Arabic | 11.5–12.5px | 500–600 |
| Eyebrow | IBM Plex Sans Arabic | 11px | 600, 0.22em tracking, uppercase |

### Spacing
`4, 6, 8, 10, 12, 14, 16, 18, 22, 28, 32px`

### Border radius
- `8–10px` icons/small pills
- `10–12px` inputs/buttons
- `14–16px` cards
- `18–22px` main panel
- `999px` pills

### Shadows
- Subtle (input/icon): `inset 0 0 0 1px rgba(...)` per component
- Panel: `0 30px 80px -30px rgba(0,0,0,.55), inset 0 1px 0 rgba(245,241,230,.06)`
- Gold CTA: `0 10px 30px -10px rgba(217,199,154,.45)` + insets
- Gold line glow: `drop-shadow(0 0 4px rgba(232,217,184,.25))`

---

## Assets

- **Fonts** (Google Fonts):
  - `IBM Plex Sans Arabic` (300, 400, 500, 600, 700)
  - `Tajawal` (400, 500, 700, 800, 900)
  - `IBM Plex Mono` (400, 500)
- **KSA map** — `assets/shape-ksa.webp` (306×237, dotted Saudi Arabia outline, transparent background)
- **Icons** — SVG inline (`<defs>` in HTML, ~20 icons). Replace with `lucide-react`:
  | HTML id | Lucide equivalent |
  |---|---|
  | `i-clock` | `Clock` |
  | `i-chart` | `BarChart3` |
  | `i-target` | `Target` |
  | `i-users` | `Users` |
  | `i-officer` | `UserCheck` / `Shield` |
  | `i-user` | `User` |
  | `i-bell` | `Bell` |
  | `i-cal` | `Calendar` |
  | `i-arrow-l` | `ArrowLeft` |
  | `i-pin` | `MapPin` |
  | `i-printer` | `Printer` |
  | `i-play` | `Play` |
  | `i-camera` | `Camera` |
  | `i-doc` | `FileText` |
  | `i-stop` | `Square` |
  | `i-info` | `Info` |

- **Logo placeholder** — gold ring with letter "إ" — replace with actual organization logo.

---

## Localization

- Default: Arabic (`dir="rtl"`, `lang="ar"`)
- Numbers: Arabic-Eastern (`٠–٩`) via `toLocaleString('ar-EG')`
- Dates: Gregorian calendar with Arabic month names
- Use `next-i18next` / `react-intl` / equivalent
- All strings in this design should map to `i18n` keys (e.g. `duty.welcome.title`, `duty.welcome.incidents.title`)

---

## Files in this handoff

- `welcome-duty.html` — primary design reference
- `assets/shape-ksa.webp` — KSA dotted map background asset
- `related/welcome.html` — sister page (Rabee / Operations Center) — same design system, reference for consistency

---

## Accessibility

- [ ] `aria-label` on bell button, ring SVGs
- [ ] Test text contrast: muted text on dark panel — verify ≥ 4.5:1
- [ ] Keyboard navigation: all buttons and inputs focusable with visible focus ring
- [ ] `prefers-reduced-motion`: stop scan-line animation, stop pulse animations (already wired in CSS)
- [ ] Form inputs have visible `<label>` associated by `for` attribute
- [ ] Maintain 200% browser zoom without layout breaking

---

## Suggested implementation order

1. Create design tokens file (`theme.ts` / `tokens.css`) from "Design Tokens" section
2. Build the background composition as a reusable `<BackgroundLayers />` component
3. Build the `<TopBar />` with alert pill, date, bell
4. Build the `<Greeting />` (eyebrow, title, chips, summary, actions)
5. Build each panel section as its own component:
   - `<ShiftCounter />` (with live tick)
   - `<IncidentsCounter />`
   - `<SurpriseVisit />`
   - `<HandoverForm />` (controlled form)
6. Compose into `<DutyWelcomePage />`
7. Wire to mock data, then real API
8. Add animations + reduced-motion handling
9. Test breakpoints: 1440 / 1280 / 980 / 600

---

## Notes

- The shift counter must tick live — implement `useShiftCountdown(endsAt)` hook returning `{ hoursLeft, minutesLeft, percentElapsed }`
- The handover textarea should auto-grow up to a max height (`max-height: 240px; overflow-y: auto`)
- "إنهاء الاستلام وإصدار التقرير" should require confirmation modal before submitting
- The scan lines SVG uses SMIL `<animate>` — works in all evergreen browsers; fall back to CSS animation if SMIL is deprecated in your target.
