// The optional questions asked while creating an account. Each key matches a
// column on public.profiles (see supabase/migrations/20261204000000_profile_survey.sql),
// so answers can be inserted as-is once cleaned by sanitizeSurvey().
//
// The full date of birth is deliberately not part of this: it is only used in
// the browser to confirm the person is 18+. Only the birth YEAR is sent and
// stored (birth_year, below).

export const SURVEY_TEXT_FIELDS = [
  "gender",
  "race",
  "education",
  "employment_status",
  "household_income",
  "medication",
  "prescribed_condition_other",
  "time_on_medication",
  "previous_taper_attempts",
  "current_taper_duration",
  "working_with_provider",
  "tracking_frequency",
] as const;

export const SURVEY_LIST_FIELDS = [
  "prescribed_conditions",
  "tracking_motivations",
  "tracking_items",
  "tracking_info_included",
  "tracking_tools",
  "tracking_other_aspects",
  "tracking_challenges",
  "tracking_info_use",
] as const;

export type SurveyTextField = (typeof SURVEY_TEXT_FIELDS)[number];
export type SurveyListField = (typeof SURVEY_LIST_FIELDS)[number];

export type SurveyAnswers = Partial<Record<SurveyTextField, string>> &
  Partial<Record<SurveyListField, string[]>> & { birth_year?: number };

// Matches the check constraint on profiles.birth_year.
const MIN_BIRTH_YEAR = 1900;
const MAX_BIRTH_YEAR = 2100;

/** Pulls the year out of a date input value ("YYYY-MM-DD"). The full date is
 * dropped here and never leaves the browser. */
export function birthYearFromDob(dob: string): number | undefined {
  const match = /^(\d{4})-\d{2}-\d{2}$/.exec(dob);
  return match ? Number(match[1]) : undefined;
}

// Mirror the limits enforced by check constraints in the database.
const MAX_TEXT_LENGTH = 200;
const MAX_LIST_ITEMS = 30;

/** Keeps only known fields with the right shape and size. Used on both the
 * values read from the form and the copy that comes back via user_metadata. */
export function sanitizeSurvey(raw: unknown): SurveyAnswers {
  const source = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const out: SurveyAnswers = {};

  for (const field of SURVEY_TEXT_FIELDS) {
    const value = source[field];
    if (typeof value === "string" && value.trim() !== "") {
      out[field] = value.trim().slice(0, MAX_TEXT_LENGTH);
    }
  }

  for (const field of SURVEY_LIST_FIELDS) {
    const value = source[field];
    if (Array.isArray(value)) {
      const items = value
        .filter((item): item is string => typeof item === "string" && item.trim() !== "")
        .map((item) => item.trim().slice(0, MAX_TEXT_LENGTH))
        .slice(0, MAX_LIST_ITEMS);
      if (items.length > 0) out[field] = items;
    }
  }

  const year = source.birth_year;
  if (typeof year === "number" && Number.isInteger(year) && year >= MIN_BIRTH_YEAR && year <= MAX_BIRTH_YEAR) {
    out.birth_year = year;
  }

  return out;
}

/** Reads the survey answers out of the signup form. Unanswered questions are
 * omitted. Pass the date of birth so only its year is kept. */
export function collectSurvey(form: FormData, dob?: string): SurveyAnswers {
  const raw: Record<string, unknown> = {};
  if (dob) raw.birth_year = birthYearFromDob(dob);
  for (const field of SURVEY_TEXT_FIELDS) raw[field] = form.get(field);
  for (const field of SURVEY_LIST_FIELDS) raw[field] = form.getAll(field);
  return sanitizeSurvey(raw);
}
