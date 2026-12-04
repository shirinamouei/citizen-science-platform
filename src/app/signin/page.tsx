"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/lib/auth-context";
import { isMinor, MINIMUM_AGE_DISCLAIMER } from "@/lib/age";
import { collectSurvey } from "@/lib/survey";
import { MedicationAutocomplete } from "@/components/MedicationAutocomplete";
import { Turnstile } from "@/components/Turnstile";
import styles from "./signin.module.css";

const TOTAL_STEPS = 6;
const MIN_PASSWORD_LENGTH = 6;

// Rejects leading/trailing/consecutive dots in the domain and requires an
// alphabetic TLD of at least 2 characters — catches more junk than a bare
// "has an @ and a dot" check, though it still can't confirm the mailbox exists.
const EMAIL_REGEX =
  /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?)*\.[a-zA-Z]{2,}$/;

const DISPOSABLE_EMAIL_DOMAINS = new Set([
  "mailinator.com",
  "tempmail.com",
  "temp-mail.org",
  "guerrillamail.com",
  "10minutemail.com",
  "throwawaymail.com",
  "yopmail.com",
  "trashmail.com",
  "getnada.com",
  "dispostable.com",
  "fakeinbox.com",
  "sharklasers.com",
]);

const COMMON_EMAIL_DOMAIN_TYPOS: Record<string, string> = {
  "gmial.com": "gmail.com",
  "gmai.com": "gmail.com",
  "gmaill.com": "gmail.com",
  "gmail.co": "gmail.com",
  "gnail.com": "gmail.com",
  "hotmial.com": "hotmail.com",
  "hotmal.com": "hotmail.com",
  "hotmai.com": "hotmail.com",
  "yaho.com": "yahoo.com",
  "yahooo.com": "yahoo.com",
  "outlok.com": "outlook.com",
  "outlool.com": "outlook.com",
};

function getEmailDomain(email: string) {
  const at = email.lastIndexOf("@");
  return at === -1 ? "" : email.slice(at + 1).toLowerCase();
}

function EyeIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" width="18" height="18" aria-hidden="true" focusable="false">
      <path
        d="M1.5 12S5 5 12 5s10.5 7 10.5 7-3.5 7-10.5 7S1.5 12 1.5 12Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

function EyeOffIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" width="18" height="18" aria-hidden="true" focusable="false">
      <path
        d="M1.5 12S5 5 12 5s10.5 7 10.5 7-3.5 7-10.5 7S1.5 12 1.5 12Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.6" />
      <path d="M3 3l18 18" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function ProgressBar({ step, total }: { step: number; total: number }) {
  const pct = ((step + 1) / total) * 100;
  return (
    <div className={styles.progressWrap}>
      <div
        className={styles.progressBarTrack}
        role="progressbar"
        aria-label="Account setup progress"
        aria-valuemin={1}
        aria-valuemax={total}
        aria-valuenow={step + 1}
        aria-valuetext={`Step ${step + 1} of ${total}`}
      >
        <div className={styles.progressBarFill} style={{ width: `${pct}%` }} />
      </div>
      <div className={styles.progressLabel} aria-live="polite">
        Step {step + 1} of {total}
      </div>
    </div>
  );
}

function SegmentedYesNo({ name }: { name: string }) {
  const [value, setValue] = useState<string | undefined>(undefined);
  return (
    <div className={styles.segmented}>
      <input type="hidden" name={name} value={value ?? ""} />
      <button
        type="button"
        className={`${styles.segBtn} ${value === "yes" ? styles.segBtnActive : ""}`}
        aria-pressed={value === "yes"}
        onClick={() => setValue("yes")}
      >
        Yes
      </button>
      <button
        type="button"
        className={`${styles.segBtn} ${value === "no" ? styles.segBtnActive : ""}`}
        aria-pressed={value === "no"}
        onClick={() => setValue("no")}
      >
        No
      </button>
    </div>
  );
}

function SelectField({
  label,
  name,
  hint,
  options,
}: {
  label: string;
  name: string;
  hint?: string;
  options: string[];
}) {
  const id = useId();
  return (
    <div className={styles.field}>
      <label htmlFor={id}>
        {label} {hint && <span className={styles.hint}>{hint}</span>}
      </label>
      <select id={id} name={name} defaultValue="">
        <option value="" disabled>
          Select one
        </option>
        {options.map((option) => (
          <option key={option}>{option}</option>
        ))}
      </select>
    </div>
  );
}

function MultiSelectQuestion({
  label,
  name,
  hint = "Select all that apply",
  options,
}: {
  label: string;
  name: string;
  hint?: string;
  options: string[];
}) {
  return (
    <fieldset className={styles.surveyQ}>
      <legend className={styles.surveyLabel}>{label}</legend>
      {hint && <span className={styles.surveyHint}>{hint}</span>}
      <div className={styles.checkboxGroup}>
        {options.map((option) => (
          <label key={option} className={styles.checkboxItem}>
            <input type="checkbox" name={name} value={option} />
            {option}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

const PRESCRIBED_CONDITION_GROUPS: { category: string; options: string[] }[] = [
  {
    category: "Mental Health Conditions",
    options: [
      "Depression",
      "Anxiety",
      "Bipolar disorder",
      "Obsessive-compulsive disorder (OCD)",
      "Post-traumatic stress disorder (PTSD)",
      "Schizophrenia or other psychotic disorder",
      "Attention-deficit/hyperactivity disorder (ADHD)",
    ],
  },
  {
    category: "Sleep and Neurological Conditions",
    options: [
      "Insomnia or other sleep disorder",
      "Migraine or other neurological condition",
      "Seizure disorder (e.g., epilepsy)",
    ],
  },
  {
    category: "Chronic Physical Health Conditions",
    options: [
      "Chronic pain or fibromyalgia",
      "Gastrointestinal disorder (e.g., Irritable Bowel Syndrome)",
      "Menopausal or premenstrual symptoms (e.g., PMDD, PMS)",
    ],
  },
];

const NOT_LISTED_CATEGORY = "Not listed above";

function PrescribedConditionQuestion() {
  const [category, setCategory] = useState("");
  const selectId = useId();

  return (
    <fieldset className={styles.surveyQ}>
      <legend className={styles.surveyLabel}>
        What condition(s) were you originally prescribed this medication for?
      </legend>
      <span className={styles.surveyHint}>Select all that apply</span>

      <div className={styles.conditionGroups}>
        <div className={styles.field}>
          <label htmlFor={selectId}>Condition category</label>
          <select id={selectId} value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="" disabled>
              Select one
            </option>
            {PRESCRIBED_CONDITION_GROUPS.map((g) => (
              <option key={g.category} value={g.category}>
                {g.category}
              </option>
            ))}
            <option value={NOT_LISTED_CATEGORY}>{NOT_LISTED_CATEGORY}</option>
          </select>
        </div>

        {/* Every group stays mounted (just hidden) so boxes ticked under one
            category are still submitted after switching to another. */}
        {PRESCRIBED_CONDITION_GROUPS.map((g) => (
          <div
            key={g.category}
            className={styles.checkboxGroup}
            style={g.category === category ? undefined : { display: "none" }}
          >
            {g.options.map((option) => (
              <label key={option} className={styles.checkboxItem}>
                <input type="checkbox" name="prescribed_conditions" value={option} />
                {option}
              </label>
            ))}
          </div>
        ))}

        <input
          type="text"
          name="prescribed_condition_other"
          className={styles.otherInput}
          placeholder="Please specify"
          aria-label="Please specify the condition"
          maxLength={200}
          style={category === NOT_LISTED_CATEGORY ? undefined : { display: "none" }}
        />
      </div>
    </fieldset>
  );
}

export default function SignInPage() {
  const router = useRouter();
  const { signInWithPassword, signUp } = useAuth();
  const [tab, setTab] = useState<"signin" | "create">("signin");
  const uid = useId();
  const ids = {
    signInEmail: `${uid}-signin-email`,
    signInPassword: `${uid}-signin-password`,
    email: `${uid}-email`,
    emailError: `${uid}-email-error`,
    name: `${uid}-name`,
    nameError: `${uid}-name-error`,
    password: `${uid}-password`,
    passwordError: `${uid}-password-error`,
    passwordHint: `${uid}-password-hint`,
    dob: `${uid}-dob`,
    dobError: `${uid}-dob-error`,
    consent: `${uid}-consent`,
  };

  const [step, setStep] = useState(0);
  const [email, setEmail] = useState("");
  const [preferredName, setPreferredName] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [dob, setDob] = useState("");
  const underage = isMinor(dob);

  const [signInSubmitting, setSignInSubmitting] = useState(false);
  const [signInError, setSignInError] = useState<string | null>(null);
  const [signInTurnstileToken, setSignInTurnstileToken] = useState<string | null>(null);
  const [createSubmitting, setCreateSubmitting] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [createTurnstileToken, setCreateTurnstileToken] = useState<string | null>(null);
  const [confirmEmailSent, setConfirmEmailSent] = useState(false);
  const [consentChecked, setConsentChecked] = useState(false);

  const [touched, setTouched] = useState({
    email: false,
    preferredName: false,
    password: false,
    dob: false,
  });

  const cardRef = useRef<HTMLDivElement>(null);
  const hasMountedStep = useRef(false);

  useEffect(() => {
    if (!hasMountedStep.current) {
      hasMountedStep.current = true;
      return;
    }
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    cardRef.current?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
  }, [step]);

  const trimmedEmail = email.trim();
  const emailFormatValid = EMAIL_REGEX.test(trimmedEmail);
  const emailDomain = getEmailDomain(trimmedEmail.toLowerCase());
  const emailDisposable = emailFormatValid && DISPOSABLE_EMAIL_DOMAINS.has(emailDomain);
  const emailValid = emailFormatValid && !emailDisposable;
  const emailTypoSuggestion = emailValid ? COMMON_EMAIL_DOMAIN_TYPOS[emailDomain] : undefined;

  const passwordValid = password.length >= MIN_PASSWORD_LENGTH;
  const canProceedStep0 = emailValid && preferredName.trim() !== "" && passwordValid;
  const canProceedStep1 = dob !== "";

  const emailInvalid = touched.email && !emailValid;
  const nameInvalid = touched.preferredName && preferredName.trim() === "";
  const passwordInvalid = touched.password && !passwordValid;
  const dobInvalid = touched.dob && dob === "";

  function goBack() {
    setStep((s) => Math.max(s - 1, 0));
  }

  function attemptNext() {
    if (step === 0 && !canProceedStep0) {
      setTouched((t) => ({ ...t, email: true, preferredName: true, password: true }));
      return;
    }
    if (step === 1 && !canProceedStep1) {
      setTouched((t) => ({ ...t, dob: true }));
      return;
    }
    setStep((s) => Math.min(s + 1, TOTAL_STEPS - 1));
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const signInEmail = String(data.get("email") ?? "");
    const signInPassword = String(data.get("password") ?? "");

    if (!signInTurnstileToken) {
      setSignInError("Please complete the verification check below.");
      return;
    }
    setSignInError(null);
    setSignInSubmitting(true);
    try {
      const { error } = await signInWithPassword(signInEmail, signInPassword, signInTurnstileToken);
      if (error) {
        setSignInError(error);
        return;
      }
      router.push("/profile");
    } finally {
      setSignInSubmitting(false);
    }
  }

  async function handleCreateAccountSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (underage) return;
    if (!consentChecked) {
      setCreateError("Please check the box to confirm you understand how your responses will be used.");
      return;
    }
    if (!createTurnstileToken) {
      setCreateError("Please complete the verification check below.");
      return;
    }

    setCreateError(null);
    setCreateSubmitting(true);
    try {
      // Every survey input lives in this one form (inactive steps are only
      // hidden), so the answers can be read in a single pass.
      // Only the birth year is kept from the date of birth.
      const survey = collectSurvey(new FormData(e.currentTarget), dob);
      const { error, needsEmailConfirmation } = await signUp(
        email,
        password,
        preferredName,
        createTurnstileToken,
        survey
      );
      if (error) {
        setCreateError(error);
        return;
      }
      if (needsEmailConfirmation) {
        setConfirmEmailSent(true);
        return;
      }
      router.push("/profile");
    } finally {
      setCreateSubmitting(false);
    }
  }

  function handleFormKeyDown(e: React.KeyboardEvent<HTMLFormElement>) {
    if (e.key === "Enter" && step < TOTAL_STEPS - 1) {
      e.preventDefault();
      attemptNext();
    }
  }

  return (
    <main>
      <section className={styles.authSection}>
        <div className={`wrap ${styles.authCardOuter}`}>
          <div className={styles.authIntro}>
            <div className="eyebrow" style={{ justifyContent: "center" }}>
              Your account
            </div>
            <h1 style={{ fontSize: "clamp(24px, 7vw, 32px)" }}>Sign in, or create an account</h1>
            <p className="lede" style={{ margin: "12px auto 0", textAlign: "center" }}>
              An account lets you bring tapering data from different sources, like
              spreadsheets, PDFs, and past notes, into one place, and keep track of
              what you&apos;ve donated over time.
            </p>
          </div>

          <div className={styles.authTabs} role="group" aria-label="Sign in or create an account">
            <button
              type="button"
              className={tab === "signin" ? styles.active : ""}
              aria-pressed={tab === "signin"}
              onClick={() => setTab("signin")}
            >
              Sign In
            </button>
            <button
              type="button"
              className={tab === "create" ? styles.active : ""}
              aria-pressed={tab === "create"}
              onClick={() => setTab("create")}
            >
              Create Account
            </button>
          </div>

          {tab === "signin" ? (
            <div className={`card ${styles.authCard}`}>
              <h2>Welcome back</h2>
              <p className={styles.authSub}>Sign in to pick up right where you left off.</p>

              <form onSubmit={handleSubmit}>
                <div className={styles.field}>
                  <label htmlFor={ids.signInEmail}>Email</label>
                  <input
                    id={ids.signInEmail}
                    type="email"
                    name="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    required
                  />
                </div>
                <div className={styles.field}>
                  <label htmlFor={ids.signInPassword}>Password</label>
                  <input
                    id={ids.signInPassword}
                    type="password"
                    name="password"
                    autoComplete="current-password"
                    placeholder="••••••••"
                    required
                  />
                </div>
                <Link href="/forgot-password" className={styles.forgotLink}>
                  Forgot password?
                </Link>
                <div className="mt-16">
                  <Turnstile onVerify={setSignInTurnstileToken} />
                </div>
                {signInError && (
                  <p className={styles.errorText} role="alert">
                    {signInError}
                  </p>
                )}
                <button
                  type="submit"
                  className="btn btn-primary"
                  style={{ width: "100%" }}
                  disabled={signInSubmitting || !signInTurnstileToken}
                >
                  {signInSubmitting ? "Signing in…" : "Sign In"}
                </button>
              </form>

              <div className={styles.authFooterLink}>
                New to Cascade?{" "}
                <button type="button" onClick={() => setTab("create")}>
                  Create an account
                </button>
              </div>
              <div className={styles.guestInline}>
                <Link href="/upload" className="btn btn-secondary btn-sm">
                  Continue as Guest instead
                </Link>
              </div>
            </div>
          ) : (
            <div className={`card ${styles.authCard}`} ref={cardRef}>
              <h2>Create your account</h2>
              <p className={styles.authSub}>
                A few basics, then some background and tapering-related questions.
              </p>

              <div className={styles.infoNote}>
                <strong>Why we ask:</strong>{" "}
                these optional questions help researchers understand who&apos;s contributing and let us
                compare your background with the tapering data you submit over time. Your answers are
                saved to your account, and your name, email, and account ID are removed before
                research use. We use your date of birth to confirm you&apos;re 18 or older and save only
                your birth year, never the full date. See our{" "}
                <Link href="/privacy" className="link-underline">
                  Privacy Policy
                </Link>{" "}
                for details.
              </div>

              <ProgressBar step={step} total={TOTAL_STEPS} />

              {confirmEmailSent ? (
                <div className={styles.infoNote} role="status">
                  Almost there — check <strong>{email}</strong> for a confirmation link, then come
                  back and sign in.
                </div>
              ) : (
              <form onSubmit={handleCreateAccountSubmit} onKeyDown={handleFormKeyDown}>
                <div style={{ display: step === 0 ? "block" : "none" }}>
                  <div className={styles.stepHeading}>
                    <h3>Create your account</h3>
                    <p>Email, preferred name, and password are required.</p>
                  </div>

                  <div className={styles.field}>
                    <label htmlFor={ids.email}>
                      Email <span className={styles.hint}>(required)</span>
                    </label>
                    <input
                      id={ids.email}
                      type="email"
                      name="email"
                      autoComplete="email"
                      placeholder="you@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      onBlur={() => setTouched((t) => ({ ...t, email: true }))}
                      className={emailInvalid ? styles.inputError : ""}
                      aria-required="true"
                      aria-invalid={emailInvalid}
                      aria-describedby={emailInvalid ? ids.emailError : undefined}
                    />
                    {emailInvalid && (
                      <p className={styles.errorText} id={ids.emailError} role="alert">
                        {trimmedEmail === ""
                          ? "Email is required."
                          : emailDisposable
                            ? "Please use a permanent email address, not a disposable one."
                            : "Enter a valid email address."}
                      </p>
                    )}
                    {!emailInvalid && emailTypoSuggestion && (
                      <p className={styles.fieldHint}>
                        Did you mean{" "}
                        <button
                          type="button"
                          className={styles.inlineTextButton}
                          onClick={() =>
                            setEmail(`${trimmedEmail.slice(0, trimmedEmail.lastIndexOf("@"))}@${emailTypoSuggestion}`)
                          }
                        >
                          {trimmedEmail.slice(0, trimmedEmail.lastIndexOf("@"))}@{emailTypoSuggestion}
                        </button>
                        ?
                      </p>
                    )}
                  </div>
                  <div className={styles.field}>
                    <label htmlFor={ids.name}>
                      Preferred name <span className={styles.hint}>(required)</span>
                    </label>
                    <input
                      id={ids.name}
                      type="text"
                      autoComplete="nickname"
                      placeholder="What should we call you?"
                      value={preferredName}
                      onChange={(e) => setPreferredName(e.target.value)}
                      onBlur={() => setTouched((t) => ({ ...t, preferredName: true }))}
                      className={nameInvalid ? styles.inputError : ""}
                      aria-required="true"
                      aria-invalid={nameInvalid}
                      aria-describedby={nameInvalid ? ids.nameError : undefined}
                    />
                    {nameInvalid && (
                      <p className={styles.errorText} id={ids.nameError} role="alert">
                        Preferred name is required.
                      </p>
                    )}
                  </div>
                  <div className={styles.field}>
                    <label htmlFor={ids.password}>
                      Password <span className={styles.hint}>(required)</span>
                    </label>
                    <div className={styles.passwordWrap}>
                      <input
                        id={ids.password}
                        type={showPassword ? "text" : "password"}
                        autoComplete="new-password"
                        placeholder="Create a password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        onBlur={() => setTouched((t) => ({ ...t, password: true }))}
                        className={passwordInvalid ? styles.inputError : ""}
                        aria-required="true"
                        aria-invalid={passwordInvalid}
                        aria-describedby={passwordInvalid ? `${ids.passwordError} ${ids.passwordHint}` : ids.passwordHint}
                      />
                      <button
                        type="button"
                        className={styles.passwordToggle}
                        onClick={() => setShowPassword((s) => !s)}
                        aria-label={showPassword ? "Hide password" : "Show password"}
                        aria-pressed={showPassword}
                      >
                        {showPassword ? <EyeOffIcon /> : <EyeIcon />}
                      </button>
                    </div>
                    {passwordInvalid && (
                      <p className={styles.errorText} id={ids.passwordError} role="alert">
                        {password === ""
                          ? "Password is required."
                          : `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`}
                      </p>
                    )}
                    <p className={styles.fieldHint} id={ids.passwordHint}>
                      Must be at least {MIN_PASSWORD_LENGTH} characters.
                    </p>
                  </div>
                </div>

                <div style={{ display: step === 1 ? "block" : "none" }}>
                  <div className={styles.stepHeading}>
                    <h3>Basic health background</h3>
                    <p>All fields are optional except date of birth.</p>
                  </div>

                  <div className={styles.fieldRow}>
                    <div className={styles.field}>
                      <label htmlFor={ids.dob}>
                        Date of birth <span className={styles.hint}>(required)</span>
                      </label>
                      <input
                        id={ids.dob}
                        type="date"
                        autoComplete="bday"
                        value={dob}
                        onChange={(e) => setDob(e.target.value)}
                        className={dobInvalid || underage ? styles.inputError : ""}
                        aria-required="true"
                        aria-invalid={dobInvalid || underage}
                        aria-describedby={dobInvalid || underage ? ids.dobError : undefined}
                      />
                      {dobInvalid && (
                        <p className={styles.errorText} id={ids.dobError} role="alert">
                          Date of birth is required.
                        </p>
                      )}
                      {!dobInvalid && underage && (
                        <p className={styles.errorText} id={ids.dobError} role="alert">
                          {MINIMUM_AGE_DISCLAIMER}
                        </p>
                      )}
                    </div>
                    <SelectField
                      label="Gender"
                      name="gender"
                      options={["Female", "Male", "Non-binary", "Prefer to self-describe", "Prefer not to say"]}
                    />
                  </div>
                  <div className={styles.fieldRow}>
                    <SelectField
                      label="Race"
                      name="race"
                      options={[
                        "American Indian or Alaska Native",
                        "Asian",
                        "Black or African American",
                        "Native Hawaiian or Other Pacific Islander",
                        "White",
                        "Two or more races",
                        "Prefer not to say",
                      ]}
                    />
                    <SelectField
                      label="Highest level of education"
                      name="education"
                      options={[
                        "Less than high school",
                        "High school diploma or GED",
                        "Some college",
                        "Associate degree",
                        "Bachelor's degree",
                        "Graduate or professional degree",
                        "Prefer not to say",
                      ]}
                    />
                  </div>
                  <div className={styles.fieldRow}>
                    <SelectField
                      label="Current employment status"
                      name="employment_status"
                      options={[
                        "Employed full-time",
                        "Employed part-time",
                        "Self-employed",
                        "Unemployed",
                        "Student",
                        "Retired",
                        "Unable to work",
                        "Prefer not to say",
                      ]}
                    />
                    <SelectField
                      label="Annual household income"
                      name="household_income"
                      options={[
                        "Under $25,000",
                        "$25,000–$49,999",
                        "$50,000–$74,999",
                        "$75,000–$99,999",
                        "$100,000–$149,999",
                        "$150,000 or more",
                        "Prefer not to say",
                      ]}
                    />
                  </div>
                </div>

                <div style={{ display: step === 2 ? "block" : "none" }}>
                  <div className={styles.stepHeading}>
                    <h3>About your medication</h3>
                    <p>All fields in this section are optional.</p>
                  </div>

                  <MedicationAutocomplete name="medication" placeholder="e.g., Sertraline (Zoloft)" />

                  <PrescribedConditionQuestion />

                  <SelectField
                    label="How long have you been taking the medication you're currently reducing or stopping?"
                    name="time_on_medication"
                    options={[
                      "Less than 6 months",
                      "6 months to 1 year",
                      "1-2 years",
                      "3-5 years",
                      "6-10 years",
                      "More than 10 years",
                      "Not sure",
                    ]}
                  />

                  <SelectField
                    label="Have you tried reducing or stopping this medication before?"
                    name="previous_taper_attempts"
                    options={[
                      "No, this is my first time",
                      "Yes, I've made 1–2 previous attempts",
                      "Yes, I've made 3–4 previous attempts",
                      "Yes, I've made 5 or more previous attempts",
                      "Yes, I've made multiple attempts but don't remember how many",
                      "Not sure",
                    ]}
                  />

                  <SelectField
                    label="How long have you been reducing or stopping this medication?"
                    name="current_taper_duration"
                    options={["Less than 1 month", "1–2 months", "3–6 months", "7–11 months", "1–2 years", "More than 2 years"]}
                  />

                  <fieldset className={styles.surveyQ}>
                    <legend className={styles.surveyLabel}>
                      Are you currently working with a healthcare provider to taper your
                      psychiatric medication?
                    </legend>
                    <SegmentedYesNo name="working_with_provider" />
                  </fieldset>
                </div>

                <div style={{ display: step === 3 ? "block" : "none" }}>
                  <div className={styles.stepHeading}>
                    <h3>Tracking your withdrawal symptoms</h3>
                    <p>Part 1 of 3 · Optional. Helps us understand how you track your taper.</p>
                  </div>

                  <MultiSelectQuestion
                    label="What prompted you to track your withdrawal symptoms?"
                    name="tracking_motivations"
                    options={[
                      "Curiosity about my own patterns",
                      "A recommendation from a healthcare provider",
                      "Wanting to share information with my doctor",
                      "Difficulty remembering symptoms day-to-day",
                      "Preparing for a taper or dose change",
                      "Something else",
                    ]}
                  />

                  <SelectField
                    label="How often do you track withdrawal symptoms?"
                    name="tracking_frequency"
                    options={["Daily", "A few times a week", "Weekly", "Occasionally", "Only when symptoms are severe", "I don't track regularly"]}
                  />

                  <MultiSelectQuestion
                    label="What do you track when recording withdrawal symptoms?"
                    name="tracking_items"
                    options={[
                      "Physical symptoms",
                      "Emotional or mood changes",
                      "Sleep patterns",
                      "Energy levels",
                      "Appetite changes",
                      "Cognitive changes (focus, memory)",
                      "Other",
                    ]}
                  />
                </div>

                <div style={{ display: step === 4 ? "block" : "none" }}>
                  <div className={styles.stepHeading}>
                    <h3>Tracking your withdrawal symptoms</h3>
                    <p>Part 2 of 3 · Optional. Helps us understand how you track your taper.</p>
                  </div>

                  <MultiSelectQuestion
                    label="When you record withdrawal symptoms, what kind of information do you typically include?"
                    name="tracking_info_included"
                    options={[
                      "Severity or intensity",
                      "Time of day",
                      "Duration",
                      "Possible triggers",
                      "Medication dose at the time",
                      "Free-text notes",
                      "Other",
                    ]}
                  />

                  <MultiSelectQuestion
                    label="What tools or methods do you use to keep track of your withdrawal symptoms?"
                    name="tracking_tools"
                    options={[
                      "Written notes / journal",
                      "Spreadsheet or app",
                      "Calendar",
                      "Digital tools (step counter, sleep tracker, etc.)",
                      "Voice memos",
                      "Other",
                    ]}
                  />

                  <MultiSelectQuestion
                    label="What other aspects of your life and experiences, if any, do you record while keeping track of withdrawal symptoms?"
                    name="tracking_other_aspects"
                    options={[
                      "Sleep quality",
                      "Diet or nutrition",
                      "Exercise or physical activity",
                      "Stress levels",
                      "Social interactions",
                      "Work or school performance",
                      "Other",
                    ]}
                  />
                </div>

                <div style={{ display: step === 5 ? "block" : "none" }}>
                  <div className={styles.stepHeading}>
                    <h3>Tracking your withdrawal symptoms</h3>
                    <p>Part 3 of 3 · Optional. Helps us understand how you track your taper.</p>
                  </div>

                  <MultiSelectQuestion
                    label="What challenges, if any, have you faced when trying to track your symptoms?"
                    name="tracking_challenges"
                    options={[
                      "Forgetting to log entries",
                      "Not knowing what to track",
                      "Symptoms feeling hard to put into words",
                      "Not having enough time",
                      "Inconsistent tools or formats",
                      "No real challenges so far",
                      "Other",
                    ]}
                  />

                  <MultiSelectQuestion
                    label="How do you use the information you record or keep track of?"
                    name="tracking_info_use"
                    hint="e.g., symptoms, dosage, sleep. Select all that apply"
                    options={[
                      "To share with my healthcare provider",
                      "To notice patterns over time",
                      "To help decide taper pace or timing",
                      "For my own personal reflection",
                      "To contribute to research like this platform",
                      "Other",
                    ]}
                  />

                  <label className={styles.consentBox} htmlFor={ids.consent}>
                    <input
                      id={ids.consent}
                      type="checkbox"
                      checked={consentChecked}
                      onChange={(e) => {
                        setConsentChecked(e.target.checked);
                        if (e.target.checked) setCreateError(null);
                      }}
                    />
                    <span>
                      I understand that my survey answers and the tapering data I contribute are stored
                      with my account, and will be de-identified before they are used for research
                      purposes, per the{" "}
                      <Link href="/privacy" className="link-underline">
                        Privacy Policy
                      </Link>
                      .
                    </span>
                  </label>

                  <div className="mt-16">
                    <Turnstile onVerify={setCreateTurnstileToken} />
                  </div>
                </div>

                <div className={styles.wizardNav}>
                  {step > 0 && (
                    <button type="button" className="btn btn-secondary" onClick={goBack}>
                      Back
                    </button>
                  )}
                  {step < TOTAL_STEPS - 1 ? (
                    <button
                      type="button"
                      className={`btn btn-primary ${styles.wizardNavNext}`}
                      onClick={attemptNext}
                      aria-disabled={
                        (step === 0 && !canProceedStep0) || (step === 1 && !canProceedStep1)
                      }
                    >
                      Next
                    </button>
                  ) : (
                    <button
                      type="submit"
                      className={`btn btn-primary ${styles.wizardNavNext}`}
                      disabled={underage || createSubmitting || !createTurnstileToken}
                    >
                      {createSubmitting ? "Creating…" : "Create Account"}
                    </button>
                  )}
                </div>
                {createError && (
                  <p className={styles.errorText} role="alert">
                    {createError}
                  </p>
                )}
              </form>
              )}

              <div className={styles.authFooterLink}>
                Already have an account?{" "}
                <button type="button" onClick={() => setTab("signin")}>
                  Sign in
                </button>
              </div>
              <div className={styles.guestInline}>
                <Link href="/upload" className="btn btn-secondary btn-sm">
                  Continue as Guest instead
                </Link>
              </div>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
