# Handoff: Injaz Welcome Page (صفحة الترحيب)

## Overview
صفحة الترحيب (Landscape) بعد تسجيل الدخول لمنظومة **إنجاز** — لوحة تحكم مدراء المراكز.
- Greeting: "مرحباً يعودك / إنجاز ٢٢" + التاريخ الكامل بالعربية + اسم المستخدم.
- بطاقة الفرقة المستلمة (أ/ب/ج) قابلة للتبديل، مع قائد الفرقة وعدد الأفراد.
- بطاقة حالة الجو (الرياض): درجة الحرارة، الرطوبة، الرياح، الرؤية.
- Alert switch: أبيض / برتقالي / أحمر مع نقطة نابضة.
- ساعة حية بالأرقام العربية.
- زر CTA ذهبي للانتقال إلى لوحة التحكم.
- خلفية: dark green gradient + shape silhouette متحرك + خطوط مسح ذهبية أفقية.
- Reveal animation عند الدخول (blur+fade+sheen ذهبي).

التصميم بالكامل **RTL عربي** — High fidelity.

## About the Design Files
الملفات هنا **مراجع تصميم HTML/React (Babel inline)** — يجب إعادة بنائها في codebase الهدف بأنماطه ومكتباته.

## Files
- `Welcome.html` — entry point.
- `welcome.jsx` — مكوّن الصفحة.
- `icons.jsx` — أيقونات + OrgSeal placeholder.
- `styles.css` — كل الـ tokens والأنماط (يحتوي تعريفات صفحة الدخول أيضاً، يمكن تنقيحها لاحقاً).
- `assets/shape.webp` — silhouette decorative.

## Design Tokens (الأهم)
- Greens: #0d3a24 / #14502f / #1a6b3d / #228550.
- Gold: #c8a96a / soft #e8d9b8.
- Paper: #fafbf9.
- Fonts: IBM Plex Sans Arabic (body) + Tajawal (display 700/800).

### Alert palette
- White: bg `rgba(255,255,255,.08)`, text `#fff`.
- Orange: bg `rgba(232,158,64,.14)`, text `#f3b566`, dot `#e89e40`.
- Red: bg `rgba(192,57,43,.18)`, text `#ff8a7a`, dot `#e56050`.

## State
- `team: 'أ'|'ب'|'ج'` (default 'ب').
- `alert: 'white'|'orange'|'red'`.
- `now` — wall-clock string, refreshes every 30s.
- `entering` — flag for reveal animation (1s).

## Animations
- `shapeDrift` 22s — انجراف الـ shape.
- `pulse` 2s — نقطة الإنذار.
- `welcomeReveal` 0.9s — blur(10px → 0) + scale(1.02 → 1).
- `incomingSheen` 0.9s — وميض ذهبي يجتاح من اليمين.

## Notes للمطوّر
- زر CTA يستدعي `goToDashboard` — استبدل `document.querySelector('.welcome')?.classList.add('leaving')` بـ navigation الفعلي للوحة التحكم.
- استبدل `OrgSeal` بشعار الجهة الفعلي (PNG/SVG).
- استبدل بيانات `userName` و`teams` ببيانات حقيقية من الـ backend.
- الأرقام العربية تُولَّد عبر helper بسيط في `welcome.jsx` — يفضّل استخدام `Intl.NumberFormat('ar-SA')` في الإنتاج.
