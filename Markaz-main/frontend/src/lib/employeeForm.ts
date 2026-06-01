// Shared employee form validation (used by the create and edit forms).

// Arabic letters (hamza ء .. yaa ي) plus spaces — no digits or Latin.
export const ARABIC_NAME_RE = /^[ء-ي\s]+$/;
// Exactly 10 digits, Western (0-9) or Arabic-Indic (٠-٩), mixing allowed.
export const TEN_DIGITS_RE = /^[0-9٠-٩]{10}$/;

export type EmployeeFieldKey = "name" | "rank" | "specialty" | "national_id" | "phone";

export type EmployeeFieldErrors = Partial<Record<EmployeeFieldKey, string>>;

export function employeeFieldError(key: EmployeeFieldKey, value: string): string | undefined {
  switch (key) {
    case "name":
      return !value.trim() || !ARABIC_NAME_RE.test(value.trim())
        ? "الاسم يجب أن يكون بالعربية فقط"
        : undefined;
    case "rank":
      return !value ? "اختر الرتبة" : undefined;
    case "specialty":
      return !value ? "اختر التخصص" : undefined;
    case "national_id":
    case "phone":
      return !TEN_DIGITS_RE.test(value)
        ? "يجب أن يكون 10 أرقام (عربية أو إنجليزية)"
        : undefined;
  }
}

/** Build SelectField options, keeping the current value even if it isn't in the
 *  offered list (so legacy ranks/specialties on existing records aren't lost). */
export function optionsWithCurrent(
  list: readonly string[],
  current: string,
): { value: string; label: string }[] {
  const opts = list.map((x) => ({ value: x, label: x }));
  if (current && !list.includes(current)) {
    return [{ value: current, label: current }, ...opts];
  }
  return opts;
}
