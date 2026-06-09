# Handoff: Injaz Login Page (إنجاز — صفحة تسجيل الدخول)

## Overview
A redesigned login page for **Injaz** — an internal control-panel for center managers (مدراء المراكز) overseeing employees, vehicles, and buildings. The design is fully RTL (Arabic-first), in keeping with a Saudi government/institutional context. It explores 3 visual directions; the **selected and approved direction is Variant 3 (افتتاحي / Editorial)**.

## About the Design Files
The files in this bundle are **design references created in HTML/React (via Babel inline)** — they are prototypes showing the intended look and behavior, not production code to ship directly. Your task is to **recreate these designs in the target codebase's existing environment** (whichever framework, design system, and component library it uses), following its established patterns. If no codebase exists yet, choose the most appropriate framework for the project (React + Tailwind, Next.js, Vue, etc.) and implement there.

## Fidelity
**High-fidelity (hifi).** Final colors, typography, spacing, and interactions are pixel-precise. Recreate accurately using the codebase's libraries; do not copy the HTML/CSS verbatim unless the target codebase is also vanilla HTML/CSS.

## Selected Direction: Variant 3 — Editorial / Map-driven

### Layout
Two-column full-viewport split:
- **Left column (visual stage, ~58% width)**: dark green gradient background, contains a stylized "shape" silhouette (uploaded asset) with subtle horizontal scan-line animation, organization mark + status pill at top, large editorial headline in the middle.
- **Right column (form panel, ~42% width)**: cream/paper background, vertically centered login form, support link in footer.
- Below 900px: stage hides; form takes full width.

### Components

**Stage (left column)**
- Background: `linear-gradient(180deg, #0d3a24 0%, #14502f 60%, #1a6b3d 100%)`
- Padding: `48px 56px`
- Top bar: organization seal (placeholder shield SVG) + "منظومة إنجاز / لوحة تحكم المراكز" (13–14px), and a status pill "جميع الأنظمة تعمل" with a green pulsing dot (8px, animated `pulse` keyframe).
- **Shape**: `assets/shape.webp` (semi-transparent white silhouette). Width 95% of inner container, max 820px. Drop-shadow `0 20px 60px rgba(0,0,0,0.25)`. Drift animation `shapeDrift` 18s ease-in-out infinite (translate ±12px, scale 1↔1.02).
- **Scan lines** (3 horizontal SVG `<rect>` with linear-gradient fills, alpha 0.3–0.55) drift across the shape at different speeds (9s / 11s / 13s). Color `#e8d9b8` (gold-soft).
- Eyebrow text: `INJAZ · CONTROL CENTER`, 12px uppercase, letter-spacing 0.2em, opacity 0.6.
- Headline: `عمليات المركز / تُدار بدقة وفعالية.` — Tajawal 800, 64px, line-height 1.1, letter-spacing -0.02em. Second line in `#e8d9b8` (gold-soft).
- Sub: 16px, opacity 0.75, max-width 480px.

**Form panel (right column)**
- Background: `#fafbf9`
- Padding: `48px 48px`
- Form max-width: 380px, centered.
- Greet: `— أهلاً بك في إنجاز`, 13px, color `#1a6b3d`, weight 500.
- Heading: `تسجيل الدخول`, Tajawal 700, 36px.
- Sub: 14px, color `#5b6b62`.
- **Username field**: label `اسم المستخدم`, placeholder `مثال: مدير_مركز_الرياض`, leading user icon.
- **Password field**: label `كلمة المرور`, placeholder dots, leading lock icon, trailing eye/eye-off toggle.
- **Row**: checkbox `تذكرني` + link `نسيت كلمة المرور؟`.
- **Primary button**: `الدخول إلى لوحة التحكم` with leading arrow-left icon. Background `#1a6b3d`, hover `#14502f`, lift `translateY(-1px)`, shadow on hover.
- **Footer**: `بحاجة إلى مساعدة؟ تواصل مع الدعم الفني — متاح ٢٤/٧`, 12px, centered.
- All elements have entry animations (`fadeSlideUp`, 0.5s, staggered 0.05s → 0.44s).

## Interactions & Behavior
- **Show/hide password** toggle (eye icon) flips input type between `password` and `text`.
- **Remember-me** checkbox state persists in form state (in production: should sync to local storage / "remember device" backend flag).
- **Submit**: validates both fields are non-empty; otherwise shows shake-animated error (`الحقول مطلوبة لإكمال تسجيل الدخول`). On success, shows a spinner inside the button for ~1.4s (placeholder for real auth).
- **Focus state**: input border `#228550`, 4px box-shadow ring `rgba(34,133,80,0.12)`, leading icon recolors to green.
- **Hover state on inputs**: border `#9aa8a0`.
- **Error**: red panel with icon `#c0392b`, shake keyframe.

## State Management
- `username: string`
- `password: string`
- `showPw: boolean`
- `remember: boolean` (default true)
- `error: string`
- `loading: boolean`
- On submit → validate → call auth API → on success redirect to dashboard.

## Design Tokens

### Colors
| Token | Value |
|---|---|
| `--green-900` | `#0d3a24` |
| `--green-800` | `#14502f` |
| `--green-700` | `#1a6b3d` (primary) |
| `--green-600` | `#228550` |
| `--green-500` | `#2da366` |
| `--green-100` | `#e8f4ed` |
| `--green-50`  | `#f3f9f5` |
| `--gold` | `#c8a96a` |
| `--gold-soft` | `#e8d9b8` |
| `--ink-900` | `#0a1f15` |
| `--ink-700` | `#2c3e36` |
| `--ink-500` | `#5b6b62` |
| `--ink-300` | `#9aa8a0` |
| `--ink-100` | `#d8e0db` |
| `--paper` | `#fafbf9` |
| `--danger` | `#c0392b` |

### Typography
- Primary: **IBM Plex Sans Arabic** (300/400/500/600/700) — body, labels, inputs.
- Display: **Tajawal** (700/800) — headings, numerals.
- Both via Google Fonts.

### Spacing / Radii
- Field radius: 10px
- Card radius: 16px
- Pill: 999px
- Field padding: `14px 44px 14px 14px` (RTL — extra space for leading icon).

### Shadows
- `--shadow-sm`: `0 1px 2px rgba(13,58,36,0.04), 0 1px 3px rgba(13,58,36,0.06)`
- `--shadow-md`: `0 4px 12px rgba(13,58,36,0.06), 0 2px 6px rgba(13,58,36,0.04)`
- `--shadow-lg`: `0 16px 40px rgba(13,58,36,0.10), 0 4px 12px rgba(13,58,36,0.06)`

### Animations
- `fadeSlideUp` 0.5s ease (entry, staggered)
- `shake` 0.4s ease (error)
- `pulse` 2s ease-out infinite (status dot)
- `shapeDrift` 18s ease-in-out infinite (shape)
- `spin` 0.7s linear infinite (button spinner)

## Assets
- `assets/shape.webp` — uploaded by user (306×237, semi-transparent white silhouette). Used in stage as decorative background.
- **Icons**: hand-drawn inline SVGs (Feather-style, 1.8 stroke). See `icons.jsx`. In production, use the codebase's icon library (Lucide, Heroicons, Tabler, etc.) — match these names: User, Lock, Eye, EyeOff, ArrowLeft, Check, Shield, AlertCircle.
- **Org seal**: A generic placeholder shield+star SVG (NOT a real agency emblem). The user mentioned the actual logo is "الدفاع المدني السعودي" — they should drop in their own SVG/PNG. **Do not recreate any government emblem; use the placeholder until the user provides the official asset.**

## Direction (RTL) Notes
- Page is `<html dir="rtl">`.
- Form labels right-aligned by default.
- Field icon is on the leading edge (right in RTL); password toggle on trailing edge (left in RTL).
- Primary button arrow-left points logically forward in RTL (to next step).
- All copy is Arabic; Arabic-Indic numerals (٠١٢٣...) used in stat strings.

## Files
The original prototype files are included for reference:
- `Injaz Login.html` — entry point (loads React/Babel + the four JSX files)
- `styles.css` — all CSS variables, base + 3 variant styles
- `icons.jsx` — inline icon set + placeholder org seal
- `variant1.jsx`, `variant2.jsx`, `variant3.jsx` — the three explored directions (only V3 was approved; V1/V2 included as reference)
- `assets/shape.webp` — silhouette asset

## Other Variants (for reference)
- **V1 — Conservative Official**: two-column, light form left + dark green stats panel right with big number `إنجاز` brand mark, gold accent bar, system stats.
- **V2 — Modern with motion**: full-bleed dark gradient with floating blurred blobs, glassmorphism login card, segmented tab to switch between username and OTP-by-mobile login.
