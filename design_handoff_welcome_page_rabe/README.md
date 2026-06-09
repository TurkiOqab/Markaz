# Handoff: صفحة الترحيب — لوحة شعبة العمليات (Injaz / نظام إنجاز)

## Overview
صفحة ترحيبية (Landing / Welcome) لمدير شعبة العمليات في نظام "إنجاز". تظهر بعد تسجيل الدخول مباشرةً، وغرضها:

1. **الترحيب الشخصي** بالمستخدم باسمه ودوره.
2. **عرض حالة التكميل اليومي** للمراكز التابعة لشعبة العمليات بشكل بصري واضح (عدد المراكز التي أكملت التكميل من الإجمالي، مع تفاصيل كل مركز).
3. **عرض حالة الإنذار التشغيلي** الحالية (عادي / مرتفع / حرج).
4. **توجيه المستخدم** للوحة التحكم الرئيسية أو لمتابعة المراكز المعلّقة مباشرةً.

اللغة: العربية (RTL). الجمهور: مديرو العمليات والضبّاط المناوبون.

---

## About the Design Files

الملفات في هذه الحزمة هي **مرجع تصميمي مبني بـ HTML/CSS فقط** — بمعنى أنها بروتوتايب يوضّح المظهر المقصود والسلوك المتوقع، **وليست كود إنتاجي يُنسخ مباشرة**.

المطلوب من المطوّر:

- **إعادة بناء التصميم في بيئة المشروع الفعلية** (React, Vue, Angular, Next.js, …) باستخدام أنماط المشروع المعتمدة (state management, routing, design system, component library).
- إذا لم تكن البيئة موجودة بعد، اختر إطار العمل الأنسب (يُقترح **Next.js + Tailwind CSS** للسرعة والـ RTL support).
- **لا تنسخ ملفات HTML كما هي**؛ استخرج منها التوكنز والقياسات والسلوك ثم أعد بناءها بالطريقة الصحيحة في الكودبيس.

---

## Fidelity

**High-fidelity (Hi-fi):**
- الألوان، الخطوط، القياسات، الـ spacing، والـ border-radius كلها نهائية — نفّذها بدقة.
- النصوص الموجودة هي النصوص النهائية (يمكن تعديلها لاحقاً عبر i18n).
- التصميم متجاوب جزئياً (محاوِر للموبايل وتابلت).

ما هو ليس بـ Hi-fi:
- الشعار في أعلى يمين الصفحة عبارة عن **شعار نائب** — استبدله بشعار المؤسسة الفعلي.
- البيانات (أسماء المراكز، أسماء المسؤولين، الأوقات) **بيانات تجريبية**؛ يجب ربطها بـ API.

---

## Screens / Views

### 1. الصفحة الترحيبية (Welcome Page)

**الاسم:** `WelcomePage` / `OperationsWelcome`
**المسار المقترح:** `/` بعد تسجيل الدخول، أو `/welcome`
**الغرض:** يهبط عليها المستخدم بعد المصادقة، تعرض تحية ولوحة حالة المراكز، ثم يضغط زر للانتقال للوحة التحكم.

#### Layout (الهيكل العام)

```
┌──────────────────────────────────────────────────────────────┐
│ [Footer top]  [Mid: pills + bell]              [Brand right] │  ← Top bar (~44px)
├──────────────────────────────────────────────────────────────┤
│                                                              │
│                                                              │
│  ┌───────────────────┐         ┌───────────────────┐         │
│  │                   │         │                   │         │
│  │  Right column:    │         │  Left column:     │         │
│  │  Greeting + role  │         │  Completion panel │         │
│  │  + actions        │         │  + centers list   │         │
│  │                   │         │                   │         │
│  └───────────────────┘         └───────────────────┘         │
│                                                              │
├──────────────────────────────────────────────────────────────┤
│  [Footer: نظام إنجاز · شعبة العمليات · الإصدار 2.4.1]         │
└──────────────────────────────────────────────────────────────┘
```

**Grid layout (main stage):**
- `display: grid`
- `grid-template-columns: 1.05fr 1fr` (يمين أكبر شوي)
- `gap: 32px`
- `max-width: 1280px`, `margin: 0 auto`
- `align-items: center`

**Page padding:** `22px 28px`
**Page rows:** `grid-template-rows: auto 1fr auto` (top / stage / footer)

#### Responsive Breakpoints
- `< 980px`: stage يصير عمود واحد، الـ ring تصغر إلى 130×130
- `< 560px`: تختفي البلز الوسطى، الـ ring تتوسط

---

#### Component 1: Top Bar

**Position:** Sticky-top, `display: flex; justify-content: space-between; align-items: center; min-height: 44px;`

##### 1.1 Brand (Right side in RTL)
- شعار دائري نائب (44×44px) — Letter "إ" داخل دائرة ذهبية بـ`border: 1.5px solid var(--gold)` و`border-radius: 50%`
- نص: "نظام إنجاز" (14.5px, weight 700, color: var(--ink))
- نص فرعي: "لوحة شعبة العمليات" (11.5px, color: var(--muted))

##### 1.2 Middle pills + Bell
- شرحة "حالة الإنذار" — pill مع:
  - label "حالة الإنذار" (11.5px, muted)
  - فاصل عمودي 1×14px
  - نقطة 7×7px لون أخضر متوهّج (`box-shadow: 0 0 10px`) — تنبض animation
  - قيمة "عادي" داخل badge بخلفية `--green-soft`
- شرحة التاريخ — pill مع أيقونة `calendar` ونص "الأحد · ١٧ مايو ٢٠٢٦"
- زر جرس التنبيهات — 34×34px, `border-radius: 10px`, badge برتقالي بعدد 3 في الزاوية

**Pill base style:**
```css
display: inline-flex; align-items: center; gap: 8px;
background: rgba(245,241,230,.04);
border: 1px solid var(--line);
padding: 6px 11px;
border-radius: 999px;
font-size: 12.5px;
color: var(--muted);
```

##### 1.3 Top-right (left side in RTL) — currently empty

---

#### Component 2: Greeting (Right column)

##### 2.1 Eyebrow
نص صغير محاط بخطين أفقيين رفيعَين:
```
─ INJAZ · OPERATIONS CENTER ─
```
- color: `var(--gold)`
- font-size: 11px, weight 600
- letter-spacing: 0.22em
- text-transform: uppercase
- خطّان جانبيّان: 22×1px, `rgba(217,199,154,.4)`

##### 2.2 Title `<h1>`
```
مرحباً بعودتك،
ربيع
```
- font-family: 'Tajawal', 'IBM Plex Sans Arabic'
- font-weight: 800
- font-size: `clamp(40px, 5.6vw, 76px)`
- line-height: 1.05
- letter-spacing: -0.025em
- color: var(--ink) للسطر الأول
- "ربيع" يأخذ تدرّج ذهبي:
  ```css
  background: linear-gradient(180deg, var(--gold-2), var(--gold));
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  ```

##### 2.3 Role chip
شرحة واحدة فقط:
- أيقونة user + نص "مدير شعبة العمليات"
- نفس نمط الـ pill أعلاه

##### 2.4 Summary text
نص توضيحي (15.5px, line-height 1.7, max-width 540px):
> لديك **مركز واحد** لم يُكمل تكميل اليوم حتى الآن — **مركز م٢٣** متأخّر منذ **٩ ساعات و٤٧ دقيقة**. ابدأ بمتابعته قبل الانتقال إلى لوحة التحكم.

الكلمات الـ`<b>` تأخذ `color: var(--gold-2)`.

##### 2.5 Actions
زرّان جنبًا إلى جنب:

**Primary button — "الانتقال إلى لوحة التحكم":**
- padding: 12px 20px, border-radius: 12px
- background: `linear-gradient(180deg, var(--gold-2), var(--gold))`
- color: `#1d160a`
- box-shadow: `0 10px 30px -10px rgba(217,199,154,.45), inset 0 1px 0 rgba(255,255,255,.4), inset 0 -1px 0 rgba(0,0,0,.10)`
- يحتوي سهم يسار يتحرك 3px عند الـ hover

**Ghost button — "تكميل المراكز المعلّقة":**
- background: transparent
- border: 1px solid var(--line-2)
- color: var(--ink-2)
- أيقونة clipboard

---

#### Component 3: Completion Panel (Left column)

**Container:**
```css
background: linear-gradient(180deg, rgba(245,241,230,.04), rgba(245,241,230,.02)),
            rgba(6,26,16,.55);
border: 1px solid var(--line-2);
border-radius: 22px;
padding: 22px;
backdrop-filter: blur(8px);
box-shadow: 0 30px 80px -30px rgba(0,0,0,.55),
            inset 0 1px 0 rgba(245,241,230,.06);
```

##### 3.1 Panel Head
- يمين: أيقونة clipboard في خلفية `--gold-soft` (30×30, radius 9px) + عنوان "حالة التكميل اليومي" (14px, 600) + ساب "المراكز التابعة لشعبة العمليات" (11.5px, muted)
- يسار: تاريخ اليوم بـ`text-align: left`: "الأحد ١٧ مايو" (12.5px) + "ينتهي خلال 5:13 ساعة" (11px, muted)

##### 3.2 Hero Count (الـ Ring)
**Grid:** `grid-template-columns: 160px 1fr; gap: 22px; align-items: center;`

**Ring (160×160px):**
- SVG دائرتان متراكبتان
- Track: `circle r=68, stroke: rgba(245,241,230,.08), stroke-width: 12`
- Progress: نفس الدائرة مع `stroke: url(#g1)` (تدرّج من `#46a96a` إلى `#d9c79a`), `stroke-linecap: round`, `stroke-dasharray: <progress> <total - progress>` (circumference = 2π × 68 ≈ 427.26)
- SVG transform: `rotate(-90deg)` لبدء التقدم من الأعلى
- محتوى الوسط (label):
  - رقم كبير `١` (56px, weight 800, Tajawal)
  - `/ ٢` بلون muted وحجم 28px (يلتصق بنفس السطر داخل span)
  - تحته نص صغير "مركز أكمل اليوم" (11px, muted)

**Side info:**
- عنوان صغير "نسبة الإنجاز اليوم" (13px, muted)
- نص كبير: "**٥٠٪** من المراكز أكملت التكميل" (22px, weight 700, "50%" بلون gold-2)
- بطاقتان صغيرتان جنباً إلى جنب:
  - **مكتمل** — أخضر — رقم 1 + نقطة خضراء متوهجة
  - **بانتظار التكميل** — برتقالي — رقم 1 + نقطة برتقالية متوهجة

##### 3.3 Centers List
- Section header (12px, muted, weight 600, letter-spacing 0.04em): "تفاصيل المراكز" + رابط "إدارة المراكز ←" بلون gold
- قائمة عمودية، كل صف:
  ```
  Grid: 22px 1fr auto, gap 12px
  Padding: 10px 12px
  Border-radius: 12px
  Border: 1px solid var(--line)
  Background: rgba(245,241,230,.025)
  Hover: border-color: var(--line-2), background: rgba(245,241,230,.05)
  ```
- محتوى الصف:
  - أيقونة دائرية 22×22 (check للمُكمل، hourglass للمعلّق)
  - وسط: اسم المركز (13.5px, weight 600) + ساب توضيحي (11.5px, muted)
  - يسار: وقت التكميل (mono) + ساب "اليوم" / "غير مُسجّل"

**State variations:**
- `.ok` — أيقونة خضراء (`--green-soft` / `--done`)
- `.wait` — أيقونة برتقالية (`--warn-soft` / `--pending`) + ساب يعرض مدة التأخير بلون pending

**عدد المراكز:** يصل إلى **5 مراكز كحد أقصى**. التصميم يستوعبها عمودياً بدون تمرير.

---

#### Component 4: Footer

- `display: flex; justify-content: space-between` (الحالي فيه عنصر واحد فقط في اليمين)
- border-top: 1px solid var(--line)
- padding-top: 14px
- font-size: 11.5px, color: var(--muted-2)
- نص: "نظام إنجاز · شعبة العمليات · الإصدار 2.4.1"

---

## Interactions & Behavior

### Navigation
- **"الانتقال إلى لوحة التحكم"** → يوجّه المستخدم إلى `/dashboard` أو `/incidents` (لوحة التحكم الرئيسية).
- **"تكميل المراكز المعلّقة"** → يفتح modal أو يوجّه لقائمة المراكز المعلّقة `/centers?status=pending`.
- **صف مركز** في القائمة → ينقل لتفاصيل المركز `/centers/:id`.
- **"إدارة المراكز"** في رأس القائمة → `/centers`.
- **زر الجرس** → يفتح drawer التنبيهات.

### Animations
- **Pulse على نقطة حالة الإنذار:** `keyframes alertPulse` — box-shadow ينمو ويتلاشى كل 2s
- **Hover سهم زر الـ CTA:** `transform: translateX(-3px)` (يسار في RTL) خلال 0.2s ease
- **Center row hover:** `border-color` و`background` يتغيران خلال 0.15s
- **Ring entrance (مقترح للتنفيذ):** stroke-dasharray ينمو من 0 إلى القيمة النهائية خلال 1.2s ease-out

### Empty / Error states (يجب تنفيذها)
- **لا توجد مراكز مسجلة:** عرض رسالة "لم يتم تسجيل أي مراكز بعد" مع زر "إضافة مركز".
- **كل المراكز مكتملة:** badge كبير أخضر "✓ جميع المراكز أكملت اليوم" مكان قائمة المعلّقات.
- **فشل تحميل البيانات:** skeleton للـ panel مع زر "إعادة المحاولة".

### Loading state
- استخدم skeleton للـ ring، الـ stats، وقائمة المراكز بدلاً من spinner.

---

## State Management

### Required state
```ts
type AlertLevel = 'normal' | 'elevated' | 'critical';

interface WelcomePageData {
  user: {
    name: string;          // "ربيع"
    fullName: string;      // "ربيع المالكي"
    role: string;          // "مدير شعبة العمليات"
  };
  alertLevel: AlertLevel;  // determines pill color
  date: {
    label: string;         // "الأحد · ١٧ مايو ٢٠٢٦"
    shiftEndsIn: string;   // "5:13 ساعة"
  };
  completion: {
    completed: number;     // 1
    total: number;         // 2..5
  };
  centers: Array<{
    id: string;
    name: string;          // "مركز م٢٢"
    region: string;        // "جازان"
    responsible: string;   // "عبدالله الزهراني"
    status: 'completed' | 'pending';
    submittedAt?: string;  // "7:32 ص" (only if completed)
    delayMinutes?: number; // (only if pending)
  }>;
  notifications: { count: number };
}
```

### Data fetching
- جلب البيانات عند load عبر API endpoint: `GET /api/operations/welcome`
- Polling كل 60 ثانية لتحديث حالة المراكز (أو WebSocket).
- إعادة الجلب عند `visibilitychange` (الرجوع للتاب).

### State derivations
- نسبة الإكمال = `(completed / total) * 100`
- محيط الـ ring المرسوم = `(completed / total) * 427.26`
- لون نقطة حالة الإنذار:
  - `normal` → `--green-2`
  - `elevated` → `#e1a04a`
  - `critical` → `#c2362b`

---

## Design Tokens

### Colors
```css
/* Ink (text) */
--ink:        #f5f1e6;
--ink-2:      #e6dfcc;
--muted:      #a9b8ad;
--muted-2:    #7b8a80;

/* Background (very dark green) */
--bg:         #061a10;
--bg-2:       #0c2a1a;
--bg-3:       #103823;

/* Borders */
--line:       rgba(245,241,230,.10);
--line-2:     rgba(245,241,230,.16);

/* Gold (CTA + accent) */
--gold:       #d9c79a;
--gold-2:     #e8d8aa;
--gold-soft:  rgba(217,199,154,.14);

/* Green (status: completed / system OK) */
--green:      #2f8b53;
--green-2:    #46a96a;
--green-soft: rgba(70,169,106,.16);

/* Warning (status: pending / delay) */
--warn:       #e1a04a;
--warn-soft:  rgba(225,160,74,.16);

--done:       #46a96a;
--pending:    #e1a04a;

/* Critical (للاستخدام في alertLevel = critical — مقترح) */
--critical:   #c2362b;
--critical-soft: rgba(194,54,43,.16);
```

### Background composition
```css
background:
  radial-gradient(1100px 600px at 80% -10%, rgba(70,169,106,.18), transparent 60%),
  radial-gradient(800px 500px at 10% 100%, rgba(217,199,154,.06), transparent 60%),
  linear-gradient(160deg, #062319 0%, #061a10 50%, #04130b 100%);
```
+ overlay من نقاط رادياليّة (`radial-gradient(rgba(245,241,230,.06) 1px, transparent 1.5px); background-size: 18px 18px`) مع mask إهليلجي.

### Typography
| Use | Family | Size | Weight | Line-height |
|---|---|---|---|---|
| H1 title | Tajawal | clamp(40, 5.6vw, 76)px | 800 | 1.05 |
| Body | IBM Plex Sans Arabic | 14px | 400 | 1.5 |
| Summary | IBM Plex Sans Arabic | 15.5px | 400 | 1.7 |
| Pill / chip | IBM Plex Sans Arabic | 11.5–12.5px | 500 | — |
| Eyebrow | IBM Plex Sans Arabic | 11px | 600 | — |
| Ring number | Tajawal | 56px | 800 | 1 |
| Stat number | IBM Plex Sans Arabic | 20px | 700 | — |
| Mono / numerals | IBM Plex Mono | varies | 400–500 | — |

**Number formatting:** الأرقام عربية شرقية (٠–٩) في الواجهة. استخدم `tnum, lnum` (`font-feature-settings`) لمحاذاة الأرقام في المونوسبيس.

### Spacing scale (proposed)
```
4, 6, 8, 10, 12, 14, 16, 18, 22, 28, 32px
```

### Border radius
```
small:  8–10px (icons, small pills)
medium: 12px   (buttons, cards)
large:  14–18px (containers)
xl:     22px   (panel)
pill:   999px
```

### Shadows
- Subtle: `0 1px 0 rgba(15,26,20,.04), 0 1px 2px rgba(15,26,20,.04)`
- Panel: `0 30px 80px -30px rgba(0,0,0,.55), inset 0 1px 0 rgba(245,241,230,.06)`
- Glow (gold CTA): `0 10px 30px -10px rgba(217,199,154,.45)`
- Glow (alert dot): `0 0 10px var(--green-2)`

---

## Assets

- **Fonts:** Google Fonts — `IBM Plex Sans Arabic` (300, 400, 500, 600, 700) و `Tajawal` (400, 500, 700, 800, 900) و `IBM Plex Mono` (400, 500).
- **Icons:** SVG inline داخل `<defs>` في الـ HTML. كلها icons مخصّصة بدون مكتبة خارجية. القائمة:
  `clipboard`, `cal`, `user`, `bell`, `clock`, `check`, `hourglass`, `arrow-l`, `arrow-l-sm`, `sparkle`, `shield`, `building`.
  **توصية:** استبدلها بمكتبة `lucide-react` أو `phosphor-icons` في الكودبيس.
- **Logo placeholder:** الشعار الحالي عبارة عن دائرة ذهبية مع حرف "إ" بداخلها — **يجب استبداله بشعار المؤسسة الفعلي**.

---

## Localization

- اللغة الافتراضية: العربية (`dir="rtl"`, `lang="ar"`).
- الأرقام: عربية شرقية (٠١٢٣٤٥٦٧٨٩) — استخدم locale `ar-EG` أو `ar-SA` مع `toLocaleString`.
- التوقيت: 12-hour مع "ص/م".
- التواريخ: تقويم ميلادي + أسماء أشهر عربية.

استخدم مكتبة i18n (مثل `next-i18next` أو `react-intl`) ولا تضع النصوص مباشرة في الكود.

---

## Files

- `welcome.html` — الصفحة الترحيبية (الموضوع الأساسي للهاندأوف).
- `related/incidents.html` — صفحة سجل الحوادث (للسياق فقط، نفس الـ design system).
- `related/ai-assistant.html` — لوحة المساعد الذكي (سيُدمج لاحقاً، نفس الـ design system).

---

## Accessibility checklist

- [ ] `aria-label` على زر الجرس وعلى الـ ring SVG (مُضاف: `role="img" aria-label="مركز واحد من أصل اثنين أكمل التكميل"`).
- [ ] Contrast ratio: تحقّق من النصوص بلون `var(--muted)` على الخلفية الداكنة — يجب ≥ 4.5:1 للنصوص الصغيرة.
- [ ] Keyboard navigation: زر "الانتقال للوحة التحكم" يجب أن يكون focusable مع focus ring واضح.
- [ ] `prefers-reduced-motion`: عطّل الـ pulse animation على نقطة الإنذار.
- [ ] دعم تكبير المتصفّح حتى 200% بدون كسر اللاي-آوت.

---

## Suggested implementation order

1. أنشئ التوكنز (`tokens.css` أو `theme.ts`) بكل القيم من قسم Design Tokens.
2. ابنِ المكونات بترتيب: `TopBar` → `Greeting` → `CompletionPanel` (مع `CountRing`, `CentersList`).
3. اربط بمصدر بيانات وهمي أولاً (`mockData.ts`)، ثم استبدله بـ API.
4. أضف الـ animations والـ hover states.
5. اختبر على breakpoints: 1440, 1280, 980, 560.
6. اختبر على Chrome / Safari / Firefox مع RTL.

---

## Notes

- الـ HTML الحالي يستخدم متغيرات CSS مباشرة وليس Tailwind — لكن نقل التوكنز إلى `tailwind.config.js` ثم استخدام classes ينطبق نفس النتيجة.
- لا تنسخ الـ SVG defs كما هي؛ استبدلها بمكتبة icons بمكوّن `<Icon name="bell" />`.
- الشعار النائب (الدائرة بحرف "إ") قابل للحذف فور توفّر شعار رسمي.
