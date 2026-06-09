# Markaz — Leaves Feature Design

**Date:** 2026-05-08
**Status:** Approved (user authorized implementation)

Adds employee leaves tracking to the Markaz fire-station dashboard:
annual leave with a 30-day balance, sick leave with mandatory return-team
handover, plus five other typed categories. Includes a leave-priority page
to help the chief decide who deserves the next vacation.

---

## 1. Architecture

- New table `leaves`.
- New nullable FK `proxies.leave_id` (optional link between a proxy and a
  leave).
- New router `/api/leaves` and `/api/employees/{id}/leaves` (REST,
  session-cookie auth).
- New top-level page `/leaves` in the React app (priority + global state).
- New tab "الإجازات" inside the employee detail page (per-employee state).
- New Dashboard widget for "today's sick-leave returns".

Touch points:
- `backend/app/models/leaves.py` (new)
- `backend/app/schemas/leaves.py` (new)
- `backend/app/routes/leaves.py` (new)
- `backend/app/services/leaves.py` (new)
- `backend/alembic/versions/0018_leaves.py` (new)
- `backend/app/main.py` (register router)
- `backend/app/models/__init__.py`, `routes/__init__.py`, `schemas/__init__.py`
- `backend/app/models/proxies.py` (add `leave_id` FK)
- `frontend/src/api/leaves.ts` (new)
- `frontend/src/types/models.ts` (add types)
- `frontend/src/pages/LeavesPage.tsx` (new)
- `frontend/src/pages/employees/tabs/LeavesTab.tsx` (new)
- `frontend/src/components/NavRail.tsx` (add link)
- `frontend/src/App.tsx` (route)

## 2. Data Model

### `leaves` table

| column | type | notes |
|---|---|---|
| id | integer PK | |
| employee_id | FK → employees | not null, on delete cascade |
| type | text | enum (Arabic): سنوية، مرضية، اضطرارية، أمومة/أبوة، حج، وفاة، بدون راتب |
| start_date | date | not null |
| end_date | date | not null, ≥ start_date |
| reason | text nullable | optional details |
| return_team_id | FK → teams nullable | sick leave only — receiving team on return day |
| original_team_id | FK → teams | snapshot of employee's team at leave creation |
| created_at, updated_at | timestamps | |

- `days = end_date - start_date + 1` is computed at query time, not stored.
- Index `(employee_id, start_date)` for ordering and last-leave queries.
- Index `(type, start_date)` for yearly aggregation.

### `proxies.leave_id`

Nullable FK → `leaves.id`. Allows linking many proxies to one leave (a
multi-day leave can span multiple shifts that needed cover).

### Leave types (constants, Arabic, stored verbatim)

`سنوية`, `مرضية`, `اضطرارية`, `أمومة/أبوة`, `حج`, `وفاة`, `بدون راتب`

## 3. Business Rules

### Annual balance

- Quota: **30 days/year** (uniform, hardcoded constant).
- Used = `SUM(days WHERE type='سنوية' AND YEAR(start_date) = current_year)`
  for the employee.
- Remaining = `30 - used`.
- Exceeding 30 → **warning** in API response, **does not block** save.
  Reason: real-life cases sometimes exceed quota; chief stays in control.

### Year boundary

A leave that spans Dec→Jan is counted entirely under `start_date`'s year.
This is a deliberate v1 simplification; documented as a limitation.

### Validation

1. `end_date ≥ start_date` → else 400 `INVALID_DATE_RANGE`.
2. No overlap with another leave for the same employee → else 409 `LEAVE_OVERLAP`.
3. Type must be one of the 7 enum values → else 400 `INVALID_LEAVE_TYPE`.
4. Annual quota exceeded → 200 with `warning: BALANCE_EXCEEDED` (not blocking).

### Sick-leave return rule

When `type = مرضية`:
- The receiving team for `end_date + 1` is the team on duty that day.
- `return_team_id` may be set on creation, edited later, or auto-suggested
  from `roll_calls` for the date `end_date + 1` (if a roll call exists).
- The employee resumes his original team after that single handover day.
- We do **not** automatically increment `roll_calls` counters; the chief
  enters those manually because roll-calls are aggregate, not per-person.

### Priority ranking

Endpoint returns employees sorted by:
1. `last_annual_leave_date ASC NULLS FIRST` (never-took-leave goes first)
2. `employees.created_at ASC` (older tenure breaks the tie)

Only **annual leaves** count toward "last leave"; sick/emergency are
involuntary and shouldn't penalize priority.

## 4. API

```
# Per-employee
GET    /api/employees/{id}/leaves
       → { items, summary: {
           annual_quota: 30, annual_used, annual_remaining,
           last_annual_leave: { id, start_date, end_date, days } | null,
           sick_days_this_year, total_leaves_this_year
         }}
POST   /api/employees/{id}/leaves
       → body: { type, start_date, end_date, reason?, return_team_id? }
       → 201 { data, warning? }
PATCH  /api/employees/{id}/leaves/{lid}
DELETE /api/employees/{id}/leaves/{lid}

# Global
GET    /api/leaves/priority?team_id=&shift=&search=
       → { items: [{ employee_id, name, rank, team_name, shift,
                     last_annual_leave_date, days_since_last_leave,
                     annual_used, annual_remaining }] }
GET    /api/leaves/active
       → leaves whose [start_date, end_date] contains today
GET    /api/leaves/returns-today
       → sick leaves with end_date == today - 1, plus suggested
         return_team from roll_calls.
```

Response shape: `{ data }` / `{ error: { code, message } }` (matches the
project's existing convention).

### Error codes

| code | HTTP | message |
|---|---|---|
| `INVALID_DATE_RANGE` | 400 | تاريخ النهاية يجب أن يكون بعد تاريخ البداية |
| `INVALID_LEAVE_TYPE` | 400 | نوع الإجازة غير صحيح |
| `LEAVE_OVERLAP` | 409 | توجد إجازة أخرى متداخلة في هذه الفترة |
| `EMPLOYEE_NOT_FOUND` | 404 | الموظف غير موجود |
| `LEAVE_NOT_FOUND` | 404 | الإجازة غير موجودة |
| `BALANCE_EXCEEDED` | 200 | تنبيه: تم تجاوز الرصيد السنوي (30 يوم) |

## 5. Frontend

### `/leaves` page (new sidebar entry)

- Header: title + CalendarDays icon.
- 3 stat cards: currently on leave, returning today, longest waiter.
- Section "عائدون من إجازة مرضية اليوم" (only renders if non-empty):
  rows with original team → suggested receiving team selector + confirm.
- Section "ترتيب الأحقية" (priority ranking table) with team/shift/search
  filters and ASC sort. Top 5 rows highlighted. NULL last-leave shows a
  green "لم يأخذ إجازة قط" badge.
- Section "إجازات جارية" (compact table).

### `LeavesTab` (employee detail)

- 3 stat cards: annual remaining (X / 30 + progress bar), sick days this
  year, last leave (date + type + "منذ N يوم").
- "تسجيل إجازة" button.
- History table: type badge, dates, days, reason, return team (sick),
  edit/delete buttons.

### `LeaveFormModal`

- Type SelectField (7 options).
- Date range fields with computed days display.
- If type = سنوية: live "remaining after this leave" with red text on
  exceed.
- If type = مرضية: "الفرقة المستلمة عند العودة" SelectField, suggested
  from roll_calls (optional).
- Reason textarea.

### NavRail

Insert after "الوكالات":
```js
{ to: "/leaves", label: "الإجازات", icon: CalendarDays,
  badgeTone: "info", badgeKey: "leaves" }
```
Badge count = today's sick-returns.

### Type badge palette

| type | tone |
|---|---|
| سنوية | brand (green) |
| مرضية | rose |
| اضطرارية | amber |
| أمومة/أبوة | indigo |
| حج | violet |
| وفاة | slate |
| بدون راتب | zinc |

Constants in `frontend/src/constants/leaves.ts`.

## 6. Testing

### Backend (pytest)
- `tests/test_leaves_crud.py` — CRUD per type.
- `tests/test_leaves_validation.py` — date range, overlap, type.
- `tests/test_leaves_balance.py` — quota math, year boundary, exceed warning.
- `tests/test_leaves_priority.py` — NULLS FIRST, tenure tiebreak, filters.
- `tests/test_leaves_sick_return.py` — `return_team_id`, `returns-today`,
  roll_call suggestion.

### Frontend (Vitest + RTL)
- `LeavesTab.test.tsx`, `LeavesPage.test.tsx`, `LeaveFormModal.test.tsx`.

Coverage targets unchanged from project: ~80% backend, ~60% frontend.

## 7. Seed Data

Add `plan/seed-data/leaves.json`:
- ~30 leave records across the 20 seeded employees.
- Mix of types, dates spread over the last 12 months.
- Some employees with no leaves (so "لم يأخذ إجازة قط" demos).
- 3–4 sick leaves with `return_team_id` set.

## 8. Out of Scope

- Approval workflow (request → approve/reject).
- Year-to-year balance carry-over.
- Notifications/alerts.
- PDF/Excel export.
- Calendar grid view.
- Cross-year leave splitting (counted under start year only).
- Auto-update `roll_calls.total_force` on sick return (chief enters manually).
- Ranking by non-annual types (sick/emergency don't affect priority).

## 9. Risks / Decisions Log

| Decision | Rationale |
|---|---|
| `original_team_id` snapshot | preserves history if employee changes team |
| Days computed, not stored | avoids drift on edits |
| Quota exceed = warning only | matches real-life flexibility |
| `proxies.leave_id` optional | doesn't break existing proxies; opt-in |
| Arabic enum stored verbatim | matches `shift`, `marital_status` pattern |
| Sick-only return rule | scoped to user's stated requirement; v1 keeps it tight |
