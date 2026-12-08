"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Award,
  Ban,
  CheckCircle2,
  Clock,
  ExternalLink,
  Flag,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Star,
  UserCheck,
  Users,
  XCircle,
} from "lucide-react";
import { BRAND_NAME } from "@/lib/skills";

interface AdminStats {
  totalUsers: number;
  verifiedSkillCount: number;
  autoApprovedAttempts: number;
  totalSessions: number;
  openReportsCount: number;
  flaggedUsersCount: number;
  suspendedUsersCount: number;
}

interface FlaggedUserItem {
  id: string;
  email: string;
  displayName: string;
  studentCode: string | null;
  major: string;
  yearLevel: number;
  avgRating: number;
  punctualityScore: number;
  reviewCount: number;
  isFlagged: boolean;
  flagReason: string | null;
  isSuspended: boolean;
  role: "STUDENT" | "ADMIN";
  _count?: {
    reportsTargeted: number;
  };
}

interface ReportItem {
  id: string;
  reason: string;
  details: string;
  status: "OPEN" | "RESOLVED" | "DISMISSED";
  adminNote: string | null;
  createdAt: string;
  reporter: {
    id: string;
    displayName: string;
    email: string;
    major: string;
    yearLevel: number;
  };
  targetUser: {
    id: string;
    displayName: string;
    email: string;
    major: string;
    yearLevel: number;
    avgRating: number;
    punctualityScore: number;
    isFlagged: boolean;
    isSuspended: boolean;
  } | null;
  session: {
    id: string;
    status: string;
    mode: string;
    scheduledStart: string;
    skillTag: {
      id: string;
      name: string;
      slug: string;
    };
  } | null;
  post: {
    id: string;
    title: string;
    isResolved: boolean;
    skillTag: {
      id: string;
      name: string;
      slug: string;
    };
  } | null;
}

function formatDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString("th-TH", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

export default function AdminModerationPage() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [flaggedUsers, setFlaggedUsers] = useState<FlaggedUserItem[]>([]);
  const [reports, setReports] = useState<ReportItem[]>([]);

  const [loading, setLoading] = useState<boolean>(true);
  const [accessDenied, setAccessDenied] = useState<"unauthenticated" | "forbidden" | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [actionBanner, setActionBanner] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<"flagged" | "reports">("flagged");
  const [reportFilter, setReportFilter] = useState<"ALL" | "OPEN" | "RESOLVED" | "DISMISSED">("ALL");

  const [userNotes, setUserNotes] = useState<Record<string, string>>({});
  const [reportNotes, setReportNotes] = useState<Record<string, string>>({});
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const loadAdminData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    setAccessDenied(null);

    try {
      const res = await fetch("/api/admin", { cache: "no-store" });
      if (res.status === 401) {
        setAccessDenied("unauthenticated");
        return;
      }
      if (res.status === 403) {
        setAccessDenied("forbidden");
        return;
      }

      const data = (await res.json()) as {
        stats?: AdminStats;
        flaggedUsers?: FlaggedUserItem[];
        reports?: ReportItem[];
        error?: string;
      };

      if (!res.ok || !data.stats) {
        setErrorMsg(data.error ?? "Failed to load admin console.");
        return;
      }

      setStats(data.stats);
      setFlaggedUsers(data.flaggedUsers ?? []);
      setReports(data.reports ?? []);

      const initialReportNotes: Record<string, string> = {};
      for (const r of data.reports ?? []) {
        if (r.adminNote) initialReportNotes[r.id] = r.adminNote;
      }
      setReportNotes((prev) => ({ ...initialReportNotes, ...prev }));
    } catch {
      setErrorMsg("Network error while loading moderation console.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAdminData();
  }, [loadAdminData]);

  const filteredReports = useMemo(() => {
    if (reportFilter === "ALL") return reports;
    return reports.filter((r) => r.status === reportFilter);
  }, [reports, reportFilter]);

  async function handleUserAction(
    userId: string,
    action: "SUSPEND" | "UNSUSPEND" | "CLEAR_FLAG"
  ) {
    setBusyKey(`user-${userId}-${action}`);
    setErrorMsg(null);
    setActionBanner(null);

    try {
      const res = await fetch("/api/admin", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "USER",
          userId,
          action,
          adminNote: userNotes[userId]?.trim() || undefined,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setErrorMsg(data.error ?? "Failed to update user moderation status.");
        return;
      }

      setActionBanner(`Account moderation action (${action}) saved.`);
      await loadAdminData();
    } catch {
      setErrorMsg("Network error while updating user status.");
    } finally {
      setBusyKey(null);
    }
  }

  async function handleReportAction(
    reportId: string,
    status: "RESOLVED" | "DISMISSED"
  ) {
    setBusyKey(`report-${reportId}-${status}`);
    setErrorMsg(null);
    setActionBanner(null);

    try {
      const res = await fetch("/api/admin", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "REPORT",
          reportId,
          status,
          adminNote: reportNotes[reportId]?.trim() ?? "",
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setErrorMsg(data.error ?? "Failed to update report.");
        return;
      }

      setActionBanner(`Report marked as ${status}.`);
      await loadAdminData();
    } catch {
      setErrorMsg("Network error while updating report.");
    } finally {
      setBusyKey(null);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
            />
          ))}
        </div>
        <div className="mt-6 h-80 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      </div>
    );
  }

  if (accessDenied) {
    return (
      <div className="mx-auto max-w-xl px-4 py-14 sm:px-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <Lock className="mx-auto h-12 w-12 text-blue-900" />
          <h1 className="mt-4 text-2xl font-bold text-slate-900">
            Admin access required
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            {accessDenied === "unauthenticated"
              ? `Please sign in with an RMUTP Administrator account to access the ${BRAND_NAME} Moderation Console.`
              : `Your current account is a student account. Only ${BRAND_NAME} administrators can review escalated disputes and flagged accounts.`}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              href="/login"
              className="rounded-xl bg-[#1e3a8a] px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-900"
            >
              Sign In as Admin
            </Link>
            <Link
              href="/"
              className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Return Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      {/* Header & Low-Admin Architecture Callout */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-900">
              <ShieldAlert className="h-3.5 w-3.5" />
              {BRAND_NAME} · Minimal Admin Moderation Console
            </div>
            <h1 className="mt-2.5 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Exception-Based Moderation &amp; Dispute Queue
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Human admins only review rule-flagged accounts and escalated reports — skill verifications are 100% automated by the quiz engine.
            </p>
          </div>

          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900">
            <div className="flex items-center gap-1.5 font-bold">
              <Sparkles className="h-4 w-4 text-emerald-700" />
              0 Manual Skill Approvals Needed
            </div>
            <p className="mt-0.5 text-emerald-800">
              Automated 70%+ quiz engine verified{" "}
              <strong>{stats?.verifiedSkillCount ?? 0}</strong> mentor skills automatically.
            </p>
          </div>
        </div>
      </section>

      {errorMsg && (
        <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {errorMsg}
        </div>
      )}

      {actionBanner && (
        <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {actionBanner}
        </div>
      )}

      {/* Stats Grid */}
      {stats && (
        <section className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-teal-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-teal-700">
              <span>Verified Skills Auto-Approved</span>
              <Award className="h-4 w-4" />
            </div>
            <div className="mt-2 text-3xl font-bold text-slate-900">
              {stats.verifiedSkillCount}
            </div>
            <p className="mt-1 text-xs text-slate-600">
              {stats.autoApprovedAttempts} passed quizzes · 0 manual reviews
            </p>
          </div>

          <div className="rounded-2xl border border-amber-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-amber-700">
              <span>Open Reports</span>
              <Flag className="h-4 w-4" />
            </div>
            <div className="mt-2 text-3xl font-bold text-slate-900">
              {stats.openReportsCount}
            </div>
            <p className="mt-1 text-xs text-slate-600">
              {reports.length} total reports logged
            </p>
          </div>

          <div className="rounded-2xl border border-rose-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-rose-700">
              <span>Flagged Accounts</span>
              <AlertTriangle className="h-4 w-4" />
            </div>
            <div className="mt-2 text-3xl font-bold text-slate-900">
              {stats.flaggedUsersCount}
            </div>
            <p className="mt-1 text-xs text-slate-600">
              {stats.suspendedUsersCount} currently suspended
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-slate-500">
              <span>Platform Activity</span>
              <Users className="h-4 w-4" />
            </div>
            <div className="mt-2 text-3xl font-bold text-slate-900">
              {stats.totalUsers}
            </div>
            <p className="mt-1 text-xs text-slate-600">
              Users · {stats.totalSessions} mentoring sessions
            </p>
          </div>
        </section>
      )}

      {/* Queue Tabs */}
      <div className="mt-6 flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setActiveTab("flagged")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
            activeTab === "flagged"
              ? "bg-[#1e3a8a] text-white shadow-sm"
              : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          }`}
        >
          <ShieldAlert className="h-4 w-4" />
          Flagged Accounts (Rule-based)
          <span className="rounded-full bg-white/20 px-2 py-0.5 text-xs">
            {flaggedUsers.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("reports")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
            activeTab === "reports"
              ? "bg-[#1e3a8a] text-white shadow-sm"
              : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          }`}
        >
          <Flag className="h-4 w-4" />
          Dispute &amp; Report Queue
          <span className="rounded-full bg-white/20 px-2 py-0.5 text-xs">
            {reports.filter((r) => r.status === "OPEN").length} open
          </span>
        </button>
      </div>

      {/* Tab 1: Flagged Accounts */}
      {activeTab === "flagged" && (
        <section className="mt-5 space-y-4">
          {flaggedUsers.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <ShieldCheck className="mx-auto h-10 w-10 text-emerald-600" />
              <h2 className="mt-3 text-base font-semibold text-slate-900">
                No flagged or suspended accounts
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Accounts automatically appear here when rule thresholds trigger (repeated low reviews, no-shows, or multiple reports).
              </p>
            </div>
          ) : (
            flaggedUsers.map((u) => (
              <div
                key={u.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-bold text-slate-900">
                        {u.displayName}
                      </h2>
                      {u.isFlagged && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          Rule-Flagged
                        </span>
                      )}
                      {u.isSuspended && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-800">
                          <Ban className="h-3.5 w-3.5" />
                          Suspended
                        </span>
                      )}
                    </div>

                    <div className="text-xs text-slate-600">
                      {u.email} · {u.major} (Year {u.yearLevel})
                      {u.studentCode ? ` · ID: ${u.studentCode}` : ""}
                    </div>

                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-700">
                      <span className="inline-flex items-center gap-1 font-medium">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                        Rating: {u.avgRating.toFixed(1)}/5 ({u.reviewCount} reviews)
                      </span>
                      <span className="inline-flex items-center gap-1 font-medium">
                        <Clock className="h-3.5 w-3.5 text-teal-700" />
                        Punctuality: {Math.round(u.punctualityScore)}%
                      </span>
                      {u._count && (
                        <span className="inline-flex items-center gap-1 font-medium text-rose-700">
                          <Flag className="h-3.5 w-3.5" />
                          Reports against user: {u._count.reportsTargeted}
                        </span>
                      )}
                    </div>

                    {u.flagReason && (
                      <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2 text-xs text-amber-950">
                        <strong>Flag Reason:</strong> {u.flagReason}
                      </div>
                    )}
                  </div>

                  <div className="w-full space-y-2.5 lg:w-80">
                    <input
                      type="text"
                      value={userNotes[u.id] ?? ""}
                      onChange={(e) =>
                        setUserNotes((prev) => ({
                          ...prev,
                          [u.id]: e.target.value,
                        }))
                      }
                      placeholder="Optional admin note for suspension..."
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-blue-800 focus:outline-none"
                    />
                    <div className="flex flex-wrap gap-2">
                      {u.isSuspended ? (
                        <button
                          type="button"
                          onClick={() => handleUserAction(u.id, "UNSUSPEND")}
                          disabled={busyKey === `user-${u.id}-UNSUSPEND`}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                        >
                          <UserCheck className="h-3.5 w-3.5" />
                          Unsuspend
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleUserAction(u.id, "SUSPEND")}
                          disabled={busyKey === `user-${u.id}-SUSPEND`}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-rose-700 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-800 disabled:opacity-50"
                        >
                          <Ban className="h-3.5 w-3.5" />
                          Suspend
                        </button>
                      )}

                      {u.isFlagged && (
                        <button
                          type="button"
                          onClick={() => handleUserAction(u.id, "CLEAR_FLAG")}
                          disabled={busyKey === `user-${u.id}-CLEAR_FLAG`}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
                          Clear Flag
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </section>
      )}

      {/* Tab 2: Dispute & Report Queue */}
      {activeTab === "reports" && (
        <section className="mt-5 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {(["ALL", "OPEN", "RESOLVED", "DISMISSED"] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setReportFilter(status)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  reportFilter === status
                    ? "bg-slate-900 text-white"
                    : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                {status}
              </button>
            ))}
          </div>

          {filteredReports.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-600">
              No reports matching this status filter.
            </div>
          ) : (
            filteredReports.map((report) => {
              const statusBadge =
                report.status === "OPEN"
                  ? "border-amber-200 bg-amber-50 text-amber-800"
                  : report.status === "RESOLVED"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-slate-200 bg-slate-100 text-slate-600";

              return (
                <div
                  key={report.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                >
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusBadge}`}
                        >
                          {report.status}
                        </span>
                        <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-800">
                          {report.reason}
                        </span>
                        <span className="text-xs text-slate-400">
                          {formatDateTime(report.createdAt)}
                        </span>
                      </div>

                      <p className="text-sm text-slate-800">
                        {report.details || "No additional details provided."}
                      </p>

                      <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-600">
                        <span>
                          <strong>Reporter:</strong> {report.reporter.displayName} (
                          {report.reporter.email})
                        </span>
                        {report.targetUser && (
                          <span>
                            <strong>Reported User:</strong>{" "}
                            {report.targetUser.displayName} (
                            {report.targetUser.email})
                            {report.targetUser.isFlagged ? " · Flagged" : ""}
                            {report.targetUser.isSuspended ? " · Suspended" : ""}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-3 text-xs">
                        {report.session && (
                          <Link
                            href={`/sessions/${report.session.id}`}
                            className="inline-flex items-center gap-1 font-semibold text-blue-900 hover:underline"
                          >
                            View Session ({report.session.skillTag.name})
                            <ExternalLink className="h-3 w-3" />
                          </Link>
                        )}
                        {report.post && (
                          <Link
                            href={`/qna/${report.post.id}`}
                            className="inline-flex items-center gap-1 font-semibold text-blue-900 hover:underline"
                          >
                            View Q&amp;A Post: {report.post.title}
                            <ExternalLink className="h-3 w-3" />
                          </Link>
                        )}
                      </div>
                    </div>

                    <div className="w-full space-y-2.5 lg:w-80">
                      <textarea
                        rows={2}
                        value={reportNotes[report.id] ?? ""}
                        onChange={(e) =>
                          setReportNotes((prev) => ({
                            ...prev,
                            [report.id]: e.target.value,
                          }))
                        }
                        placeholder="Moderator resolution note..."
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-blue-800 focus:outline-none"
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => handleReportAction(report.id, "RESOLVED")}
                          disabled={busyKey === `report-${report.id}-RESOLVED`}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0f766e] px-3 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Resolve
                        </button>
                        <button
                          type="button"
                          onClick={() => handleReportAction(report.id, "DISMISSED")}
                          disabled={busyKey === `report-${report.id}-DISMISSED`}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Dismiss
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </section>
      )}
    </div>
  );
}
