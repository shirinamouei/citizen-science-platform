"use client";

import dynamic from "next/dynamic";
import { useAuth } from "@/lib/auth-context";
import { deleteUpload, useUploads, type UploadEntry } from "@/lib/upload-store";
import styles from "./profile.module.css";

// chart.js is a heavy dependency (~200KB) only needed once uploads exist —
// deferring it keeps it out of this page's initial JS parse/execute cost.
const ContributionChart = dynamic(() => import("./ContributionChart"), { ssr: false });

function buildContributionSeries(uploads: UploadEntry[]) {
  const chronological = [...uploads].reverse();
  const labels: string[] = [];
  const data: number[] = [];
  let cumulative = 0;
  chronological.forEach((upload) => {
    cumulative += 1;
    if (labels[labels.length - 1] === upload.date) {
      data[data.length - 1] = cumulative;
    } else {
      labels.push(upload.date);
      data.push(cumulative);
    }
  });
  return { labels, data };
}

function buildStats(totalUploads: number, lastUpload: string) {
  return [
    {
      background: "var(--lavender)",
      value: String(totalUploads),
      label: "Total uploads",
      icon: (
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
          <path d="M4 19V10M9 19V5M14 19v-7M19 19V8" stroke="#112845" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      ),
    },
    {
      background: "var(--blue)",
      value: lastUpload,
      label: "Last upload",
      icon: (
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
          <rect x="3" y="4" width="18" height="16" rx="2" stroke="#112845" strokeWidth="1.6" />
          <path d="M3 9h18" stroke="#112845" strokeWidth="1.6" />
        </svg>
      ),
    },
    {
      background: "#e6f6ec",
      value: "Private",
      label: "Only you can see your entries",
      icon: (
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
          <path d="M9 12l2 2 4-4" stroke="#146c3b" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="12" cy="12" r="9" stroke="#146c3b" strokeWidth="1.4" />
        </svg>
      ),
    },
  ];
}

function buildMilestones(totalUploads: number) {
  return [
    { label: "First upload", done: totalUploads >= 1 },
    { label: "10 uploads", done: totalUploads >= 10 },
    { label: "7-day streak", done: false },
    { label: "50 uploads", done: totalUploads >= 50 },
    { label: "90-day streak", done: false },
  ];
}

function StatCard({
  icon,
  background,
  value,
  label,
}: {
  icon: React.ReactNode;
  background: string;
  value: string;
  label: string;
}) {
  return (
    <div className={`card ${styles.statCard}`}>
      <div className={styles.statIcon} style={{ background }}>
        {icon}
      </div>
      <div className={styles.statValue}>{value}</div>
      <div className={styles.statLabel}>{label}</div>
    </div>
  );
}

function Milestone({ label, done }: { label: string; done: boolean }) {
  return (
    <li className={`${styles.milestone} ${done ? styles.milestoneDone : ""}`}>
      <span className={styles.dot} aria-hidden="true"></span>
      <span>
        {label}
        <span className="sr-only">{done ? " (completed)" : " (not yet reached)"}</span>
      </span>
    </li>
  );
}

export default function ProfilePage() {
  const { isSignedIn, email, preferredName, signOut } = useAuth();
  const isGuest = !isSignedIn;
  const displayName = preferredName || email;
  const uploads = useUploads();
  const stats = buildStats(uploads.length, uploads[0]?.date ?? "—");
  const milestones = buildMilestones(uploads.length);
  const contributionSeries = buildContributionSeries(uploads);

  return (
    <>
      <main>
        <section className={styles.profileHero}>
          <div className="wrap">
            <div className={styles.profileHeader}>
              <div className={styles.avatar} aria-hidden="true">
                {isSignedIn && displayName ? (
                  displayName[0].toUpperCase()
                ) : (
                  <svg viewBox="0 0 24 24" fill="none" width="28" height="28" aria-hidden="true" focusable="false">
                    <circle cx="12" cy="8" r="4" stroke="#112845" strokeWidth="1.6" />
                    <path d="M4 20c0-4 3.5-6 8-6s8 2 8 6" stroke="#112845" strokeWidth="1.6" strokeLinecap="round" />
                  </svg>
                )}
              </div>
              <div>
                <div className={styles.profileNameRow}>
                  <h1 className={styles.profileName}>{isSignedIn && displayName ? displayName : "Guest"}</h1>
                  {isGuest && (
                    <span className="guest-pill" style={{ display: "inline-flex" }}>
                      <svg viewBox="0 0 24 24" fill="none" width="12" height="12" aria-hidden="true" focusable="false">
                        <path d="M12 9v4M12 16.5v.01" stroke="#8f4a00" strokeWidth="2" strokeLinecap="round" />
                        <circle cx="12" cy="12" r="9" stroke="#8f4a00" strokeWidth="1.4" />
                      </svg>
                      Guest, information not saved
                    </span>
                  )}
                </div>
                <div className={styles.profileSub}>
                  {isGuest
                    ? "Sign in to save your history across visits"
                    : uploads.length > 0
                      ? `${uploads.length} upload${uploads.length === 1 ? "" : "s"} so far`
                      : "No uploads yet"}
                </div>
              </div>
              {isSignedIn && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ marginLeft: "auto" }}
                  onClick={async () => {
                    await signOut();
                  }}
                >
                  Sign out
                </button>
              )}
            </div>

            <div className={styles.statRow}>
              {stats.map((stat) => (
                <StatCard key={stat.label} {...stat} />
              ))}
            </div>

            <div className={styles.chartSection}>
              <div className={`card ${styles.chartCard}`}>
                <div className={styles.chartCardHead}>
                  <h2 className="heading-sm">Your contributions over time</h2>
                </div>
                {uploads.length > 0 ? (
                  <div className={styles.chartCanvas}>
                    <ContributionChart labels={contributionSeries.labels} data={contributionSeries.data} />
                  </div>
                ) : (
                  <div className={styles.chartEmpty}>
                    <svg viewBox="0 0 24 24" fill="none" width="32" height="32" aria-hidden="true" focusable="false">
                      <path d="M4 19V10M9 19V5M14 19v-7M19 19V8" stroke="#6f7f9b" strokeWidth="1.8" strokeLinecap="round" />
                    </svg>
                    <strong>No contributions yet</strong>
                    <span>Upload your first entry to start tracking your progress here.</span>
                  </div>
                )}
              </div>

              <div className={`card ${styles.streakCard}`}>
                <div className={styles.streakFlame}>
                  <svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true" focusable="false">
                    <path
                      d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"
                      stroke="white"
                      strokeWidth="1.7"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>
                <h2 className="heading-sm">Milestones</h2>
                <ul className={styles.milestoneList}>
                  {milestones.map((milestone) => (
                    <Milestone key={milestone.label} {...milestone} />
                  ))}
                </ul>
              </div>
            </div>

            <div className={`card ${styles.historyCard}`}>
              <h2 className="heading-sm mb-16">Upload history</h2>
              {uploads.length > 0 ? (
                <div className={styles.tableScroll} role="region" aria-label="Upload history table" tabIndex={0}>
                  <table className={styles.history}>
                    <thead>
                      <tr>
                        <th scope="col">Date</th>
                        <th scope="col">Medication</th>
                        <th scope="col">Dose</th>
                        <th scope="col">Notes</th>
                        <th scope="col">Status</th>
                        {isSignedIn && (
                          <th scope="col">
                            <span className="sr-only">Actions</span>
                          </th>
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {uploads.map((upload) => (
                        <tr key={upload.id}>
                          <td>{upload.date}</td>
                          <td>{upload.med}</td>
                          <td>{upload.dose}</td>
                          <td>{upload.notes}</td>
                          <td>
                            <span
                              className={`${styles.statusChip} ${
                                upload.status === "synced" ? styles.statusChipSynced : styles.statusChipPending
                              }`}
                            >
                              {upload.status === "synced" ? "Synced" : "Processing"}
                            </span>
                          </td>
                          {isSignedIn && (
                            <td>
                              <button
                                type="button"
                                className={styles.deleteBtn}
                                aria-label={`Delete entry for ${upload.med} from ${upload.date}`}
                                onClick={() => {
                                  if (
                                    window.confirm(
                                      "Delete this entry? This removes it from your account and from future research use, and can't be undone. If you attached a file, email privacy@cascade.app to have it removed too."
                                    )
                                  ) {
                                    deleteUpload(upload.id).catch((err) =>
                                      window.alert(err instanceof Error ? err.message : "Couldn't delete this entry.")
                                    );
                                  }
                                }}
                              >
                                Delete
                              </button>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className={styles.historyEmpty}>
                  <span>Your uploads will show up here once you submit your first entry.</span>
                </div>
              )}
            </div>
          </div>
        </section>
      </main>
    </>
  );
}
