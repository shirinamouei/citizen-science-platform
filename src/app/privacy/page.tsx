import type { Metadata } from "next";
import { formatLongDate, getLastModified } from "@/lib/last-modified";
import styles from "./privacy.module.css";

export const metadata: Metadata = {
  title: "Privacy",
  description: "How Cascade anonymizes, stores, and protects the tapering data you donate.",
};

export default function PrivacyPage() {
  // Refreshes automatically on each build from this file's last edit.
  const lastUpdated = getLastModified("src/app/privacy/page.tsx");

  return (
    <main>
      <section className="page-hero">
        <div className="wrap">
          <h1>How we handle your data</h1>
          <p className="lede mt-16">
            Your tapering data is used to help with academic research on tapering psychiatric medications.
            Guest submissions aren&apos;t tied to any account, signed-in submissions are de-identified
            before they&apos;re used for research, and your data is never sold to third parties.
          </p>
        </div>
      </section>

      <section className="section-tight" style={{ paddingTop: "32px" }}>
        <div className="wrap">
          <div className={styles.legalBody}>
            <span className={`pill ${styles.updatedPill}`}>
              {/* The pill is a flex container with a gap, so keep the text and date in one child. */}
              <span>
                Last updated <time dateTime={lastUpdated}>{formatLongDate(lastUpdated)}</time>
              </span>
            </span>

            <h2 id="what-we-collect">What we collect</h2>
            <p>
              When you choose to contribute, we collect the tapering information you enter:
              medication name, dose amounts, schedule dates, taper method, and any optional
              notes about symptoms or experience. If you create an account, you can also answer
              optional questions about your background (gender, race, education, employment, and
              income) along with your birth year, your medication and taper history, and how you track symptoms. If you attach a file, it is stored exactly as
              you uploaded it. We don&apos;t extract or redact anything from it, so it may contain
              identifying details such as your name or prescriber.
            </p>
            <div className={styles.tableScroll} role="region" aria-label="What data we collect" tabIndex={0}>
              <table className={styles.dataTable}>
                <thead>
                  <tr>
                    <th scope="col">Data type</th>
                    <th scope="col">Collected?</th>
                    <th scope="col">Linked to your identity?</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Medication &amp; dose schedule</td>
                    <td>Yes</td>
                    <td>If signed in: yes, while stored, so you can see and delete it. Guests: no. Removed before research use.</td>
                  </tr>
                  <tr>
                    <td>Symptom notes</td>
                    <td>Only if you add them</td>
                    <td>If signed in: yes, while stored. Guests: no. Removed before research use.</td>
                  </tr>
                  <tr>
                    <td>Attached file</td>
                    <td>Only if you attach one</td>
                    <td>If signed in: yes, while stored. Guests: no.</td>
                  </tr>
                  <tr>
                    <td>Account survey answers</td>
                    <td>Only if you answer them when creating an account</td>
                    <td>Yes, saved to your account profile. Your account ID is replaced by a random research ID before research use.</td>
                  </tr>
                  <tr>
                    <td>Name / email</td>
                    <td>Only for your login</td>
                    <td>Held in your account record. Your entries point to it by an internal ID, not by name or email.</td>
                  </tr>
                  <tr>
                    <td>Date of birth</td>
                    <td>Required to confirm you&apos;re 18 or older</td>
                    <td>Only your birth year is kept, saved to your account profile. The full date is never stored. Guests&apos; dates of birth aren&apos;t stored at all.</td>
                  </tr>
                  <tr>
                    <td>Device / location</td>
                    <td>No location or device details. A one-way hash of your IP address is kept for about an hour to limit repeat submissions. It isn&apos;t linked to your entry or account.</td>
                    <td>No. The hash can&apos;t be turned back into your IP address.</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className={styles.accordion}>
              <details className={styles.item}>
                <summary className={styles.summary}>
                  <h2 id="why">Why we collect it</h2>
                </summary>
                <div className={styles.itemBody}>
                  <p>
                    Tapering off prescription medication is often poorly documented in clinical
                    literature. Real-world schedules, including cases that didn&apos;t go smoothly,
                    help researchers and clinicians understand what safer tapering actually looks
                    like. Your data, de-identified and combined with others&apos;, becomes part of that
                    evidence base.
                  </p>
                </div>
              </details>
              <details className={styles.item}>
                <summary className={styles.summary}>
                  <h2 id="anonymization">How we de-identify your data</h2>
                </summary>
                <div className={styles.itemBody}>
                  <p>When data is prepared for research, we remove:</p>
                  <ul>
                    <li>Your name, email, and the account ID that links an entry to you</li>
                    <li>Your free-text notes and any attached files</li>
                    <li>The free-text &ldquo;please specify&rdquo; answer to the survey&apos;s medication-condition question</li>
                  </ul>
                  <p>
                    We replace your account ID with a random research ID. This lets researchers see
                    that several entries and survey answers come from the same person, so your
                    background can be compared with your tapering data over time, without your name,
                    email, or account. The research ID can&apos;t be traced back to your account
                    without a secret kept by the project administrators. Entry dates are reduced to
                    the month, and your birth year is kept so research can account for age.
                  </p>
                  <p>
                    Because we don&apos;t automatically screen free-text notes or attached files for
                    identifying details, they are left out of research data entirely. Please still
                    avoid including names, locations, or provider details in your notes.
                  </p>
                  <div className={styles.callout}>
                    Your profile page still shows your <em>own</em> history (medications, doses,
                    notes, and status) so you can track your progress. Entries stay linked to your
                    account until they are prepared for research.
                  </div>
                </div>
              </details>
              <details className={styles.item}>
                <summary className={styles.summary}>
                  <h2 id="storage">Storage &amp; security</h2>
                </summary>
                <div className={styles.itemBody}>
                  <p>
                    Data is encrypted in transit and at rest. It is stored with Supabase (database,
                    login, and file storage); attachments are kept in a private bucket and aren&apos;t
                    shown on the site. Account details and tapering entries live in the same
                    database, separated by access rules so signed-in users can only read their own
                    entries, and guests can&apos;t read anything back. Access to the database itself
                    is limited to the project&apos;s administrators. We also use Cloudflare Turnstile
                    to block spam, and the site is hosted on GitHub Pages.
                  </p>
                </div>
              </details>
              <details className={styles.item}>
                <summary className={styles.summary}>
                  <h2 id="sharing">Who sees it</h2>
                </summary>
                <div className={styles.itemBody}>
                  <p>
                    De-identified data (without your name, email, or account ID) may be shared with
                    qualified researchers and clinicians studying medication tapering. We do not sell data to advertisers,
                    insurers, or employers, and we never share identifiable information without your
                    explicit, separate consent.
                  </p>
                </div>
              </details>
              <details className={styles.item}>
                <summary className={styles.summary}>
                  <h2 id="control">Your controls</h2>
                </summary>
                <div className={styles.itemBody}>
                  <p>
                    If you&apos;re signed in, you can see everything you&apos;ve submitted on your profile and
                    delete any entry at any time. Deleting an entry removes it from future use, but
                    if it was already incorporated into a research dataset, it can&apos;t be pulled back
                    out of research that&apos;s already been conducted.
                  </p>
                  <p>
                    Exporting your data, editing past entries, viewing or changing your survey answers,
                    and removing an attached file aren&apos;t available from the site yet. Email <strong>privacy@cascade.app</strong> and we&apos;ll
                    handle it. Guest submissions aren&apos;t tied to you, so they can&apos;t be viewed or
                    deleted from the site, and we may not be able to find them later.
                  </p>
                </div>
              </details>
              <details className={styles.item}>
                <summary className={styles.summary}>
                  <h2 id="rights">Your rights</h2>
                </summary>
                <div className={styles.itemBody}>
                  <p>
                    Depending on where you live, you may have the right to access, correct, or delete
                    your personal data, and to withdraw consent at any time. Contact us at{" "}
                    <strong>privacy@cascade.app</strong> for any request.
                  </p>
                </div>
              </details>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
