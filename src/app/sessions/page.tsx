"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  MapPin,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  Star,
  UserCheck,
  Users,
  Video,
  XCircle,
} from "lucide-react";
import { ACADEMIC_INTEGRITY_PLEDGE, BRAND_NAME } from "@/lib/skills";

type SessionStatus =
  | "PENDING"
  | "ACCEPTED"
  | "COMPLETED"
  | "CANCELLED"
  | "NO_SHOW";

type FilterTab =
  | "ALL"
  | "PENDING"
  | "ACCEPTED"
  | "COMPLETED"
  | "CANCELLED_OR_NO_SHOW";

interface ParticipantSummary {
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
}

interface SessionItem {
  id: string;
  requesterId: string;
  mentorId: string;
  mode: "ONLINE" | "ONSITE";
  scheduledStart: string;
  durationMin: number;
  locationOrLink: string;
  topicNote: string;
  learningAgreementAccepted: boolean;
  status: SessionStatus;
  requesterCheckedIn: boolean;
  mentorCheckedIn: boolean;
  myRole: "MENTOR" | "LEARNER";
  hasReviewed: boolean;
  requester: ParticipantSummary;
  mentor: ParticipantSummary;
  skillTag: {
    id: string;
    slug: string;
    name: string;
    nameTh: string | null;
  };
  latestMessage: {
    id: string;
    content: string;
    createdAt: string;
    sender: {
      id: string;
      displayName: string;
    };
  } | null;
}

const STATUS_BADGE_MAP: Record<
  SessionStatus,
  { label: string; labelTh: string; className: string }
> = {
  PENDING: {
    label: "Pending",
    labelTh: "รอยืนยัน",
    className: "border-amber-200 bg-amber-50 text-amber-800",
  },
  ACCEPTED: {
    label: "Accepted",
    labelTh: "ยืนยันแล้ว",
    className: "border-blue-200 bg-blue-50 text-blue-800",
  },
  COMPLETED: {
    label: "Completed",
    labelTh: "เสร็จสิ้น",
    className: "border-emerald-200 bg-emerald-50 text-emerald-800",
  },
  CANCELLED: {
    label: "Cancelled",
    labelTh: "ยกเลิก",
    className: "border-slate-200 bg-slate-100 text-slate-600",
  },
  NO_SHOW: {
    label: "No-Show",
    labelTh: "ไม่มาตามนัด",
    className: "border-rose-200 bg-rose-50 text-rose-700",
  },
};

function toDateKey(dateInput: string | Date): string {
  const d = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatDateHeader(dateKey: string): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const date = new Date(y, (m || 1) - 1, d || 1);
  return date.toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatTimeRange(isoStart: string, durationMin: number): string {
  const start = new Date(isoStart);
  const end = new Date(start.getTime() + durationMin * 60_000);
  const fmt = (d: Date) =>
    d.toLocaleTimeString("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
  return `${fmt(start)} – ${fmt(end)}`;
}

const WEEKDAY_HEADERS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function SessionsPage() {
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [unauthenticated, setUnauthenticated] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<FilterTab>("ALL");
  const [selectedDateKey, setSelectedDateKey] = useState<string | null>(null);
  const [calendarCursor, setCalendarCursor] = useState<Date>(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [busySessionId, setBusySessionId] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  const loadSessions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/sessions", { cache: "no-store" });
      if (res.status === 401) {
        setUnauthenticated(true);
        setSessions([]);
        return;
      }
      const data = (await res.json()) as {
        sessions?: SessionItem[];
        error?: string;
      };
      if (!res.ok) {
        setError(data.error ?? "Unable to load sessions.");
        return;
      }
      setUnauthenticated(false);
      setSessions(data.sessions ?? []);
    } catch {
      setError("Network error while loading your sessions.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSessions();
  }, [loadSessions]);

  async function handleQuickAction(
    sessionId: string,
    action: "ACCEPT" | "CANCEL"
  ) {
    setBusySessionId(sessionId);
    setActionMessage(null);
    setError(null);
    try {
      const res = await fetch(`/api/sessions/${sessionId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Failed to update session.");
        return;
      }
      setActionMessage(
        action === "ACCEPT"
          ? "Session confirmed! Check-in and chat are now active."
          : "Session cancelled."
      );
      await loadSessions();
    } catch {
      setError("Network error while updating session.");
    } finally {
      setBusySessionId(null);
    }
  }

  const counts = useMemo(() => {
    return {
      ALL: sessions.length,
      PENDING: sessions.filter((s) => s.status === "PENDING").length,
      ACCEPTED: sessions.filter((s) => s.status === "ACCEPTED").length,
      COMPLETED: sessions.filter((s) => s.status === "COMPLETED").length,
      CANCELLED_OR_NO_SHOW: sessions.filter(
        (s) => s.status === "CANCELLED" || s.status === "NO_SHOW"
      ).length,
    };
  }, [sessions]);

  const filteredSessions = useMemo(() => {
    return sessions.filter((s) => {
      if (activeTab === "PENDING" && s.status !== "PENDING") return false;
      if (activeTab === "ACCEPTED" && s.status !== "ACCEPTED") return false;
      if (activeTab === "COMPLETED" && s.status !== "COMPLETED") return false;
      if (
        activeTab === "CANCELLED_OR_NO_SHOW" &&
        s.status !== "CANCELLED" &&
        s.status !== "NO_SHOW"
      ) {
        return false;
      }
      if (selectedDateKey && toDateKey(s.scheduledStart) !== selectedDateKey) {
        return false;
      }
      return true;
    });
  }, [sessions, activeTab, selectedDateKey]);

  const sessionsByDate = useMemo(() => {
    const map = new Map<string, SessionItem[]>();
    for (const s of sessions) {
      const key = toDateKey(s.scheduledStart);
      const list = map.get(key) ?? [];
      list.push(s);
      map.set(key, list);
    }
    return map;
  }, [sessions]);

  const groupedSchedule = useMemo(() => {
    const groups = new Map<string, SessionItem[]>();
    const upcomingOrActive = sessions.filter(
      (s) => s.status === "PENDING" || s.status === "ACCEPTED"
    );
    for (const s of upcomingOrActive) {
      const key = toDateKey(s.scheduledStart);
      const existing = groups.get(key) ?? [];
      existing.push(s);
      groups.set(key, existing);
    }
    return Array.from(groups.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [sessions]);

  const calendarDays = useMemo(() => {
    const year = calendarCursor.getFullYear();
    const month = calendarCursor.getMonth();
    const firstDayWeekday = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const cells: Array<{
      dateKey: string | null;
      dayNumber: number | null;
      daySessions: SessionItem[];
    }> = [];

    for (let i = 0; i < firstDayWeekday; i += 1) {
      cells.push({ dateKey: null, dayNumber: null, daySessions: [] });
    }
    for (let day = 1; day <= daysInMonth; day += 1) {
      const dateKey = `${year}-${String(month + 1).padStart(2, "0")}-${String(
        day
      ).padStart(2, "0")}`;
      cells.push({
        dateKey,
        dayNumber: day,
        daySessions: sessionsByDate.get(dateKey) ?? [],
      });
    }
    return cells;
  }, [calendarCursor, sessionsByDate]);

  const todayKey = toDateKey(new Date());

  if (loading) {
    return (
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <div className="h-6 w-56 animate-pulse rounded bg-slate-200" />
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            <div className="h-44 animate-pulse rounded-xl bg-slate-100" />
            <div className="h-44 animate-pulse rounded-xl bg-slate-100 md:col-span-2" />
          </div>
        </div>
      </main>
    );
  }

  if (unauthenticated) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-800">
            <Calendar className="h-7 w-7" />
          </div>
          <h1 className="mt-4 text-2xl font-bold text-slate-900">
            My Sessions &amp; Schedule Calendar
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            เข้าสู่ระบบด้วยบัญชีนักศึกษา RMUTP เพื่อดูตารางนัดหมายพี่สอนน้อง แชท
            เช็คอิน และให้คะแนนรีวิวใน {BRAND_NAME}
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/login"
              className="inline-flex items-center gap-2 rounded-xl bg-[#1e3a8a] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-900"
            >
              Sign In / เข้าสู่ระบบ
            </Link>
            <Link
              href="/register"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              Create Account
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const tabs: Array<{ id: FilterTab; label: string; count: number }> = [
    { id: "ALL", label: "All / ทั้งหมด", count: counts.ALL },
    { id: "PENDING", label: "Pending / รอยืนยัน", count: counts.PENDING },
    {
      id: "ACCEPTED",
      label: "Upcoming / Accepted",
      count: counts.ACCEPTED,
    },
    { id: "COMPLETED", label: "Completed / เสร็จสิ้น", count: counts.COMPLETED },
    {
      id: "CANCELLED_OR_NO_SHOW",
      label: "Cancelled / No-Show",
      count: counts.CANCELLED_OR_NO_SHOW,
    },
  ];

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-800">
            <Calendar className="h-3.5 w-3.5" />
            {BRAND_NAME} Schedule
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
            My Sessions &amp; Calendar / ตารางนัดหมายของฉัน
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            จัดการนัดหมายเรียนรู้ร่วมกัน ยืนยันการเช็คอิน แชทนัดหมาย และประเมินผลหลังเรียน
          </p>
        </div>

        <Link
          href="/match"
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#1e3a8a] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-900"
        >
          <Sparkles className="h-4 w-4" />
          Find &amp; Book Mentor
        </Link>
      </div>

      {/* Academic Integrity Banner */}
      <div className="mt-4 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 sm:text-sm">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
        <div>
          <span className="font-semibold">Learning-Only Integrity Pledge: </span>
          {ACADEMIC_INTEGRITY_PLEDGE}
        </div>
      </div>

      {error && (
        <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      )}

      {actionMessage && (
        <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {actionMessage}
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        {/* Left Sidebar: Mini Calendar + Upcoming Schedule grouped by date/time */}
        <aside className="space-y-6 lg:col-span-4">
          {/* Mini Calendar */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">
                {calendarCursor.toLocaleDateString("en-US", {
                  month: "long",
                  year: "numeric",
                })}
              </h2>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() =>
                    setCalendarCursor(
                      (prev) =>
                        new Date(prev.getFullYear(), prev.getMonth() - 1, 1)
                    )
                  }
                  aria-label="Previous month"
                  className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setCalendarCursor(
                      (prev) =>
                        new Date(prev.getFullYear(), prev.getMonth() + 1, 1)
                    )
                  }
                  aria-label="Next month"
                  className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-7 gap-1 text-center text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              {WEEKDAY_HEADERS.map((wd) => (
                <div key={wd} className="py-1">
                  {wd}
                </div>
              ))}
            </div>

            <div className="mt-1 grid grid-cols-7 gap-1">
              {calendarDays.map((cell, idx) => {
                if (!cell.dateKey || !cell.dayNumber) {
                  return <div key={`empty-${idx}`} className="h-9" />;
                }
                const isSelected = selectedDateKey === cell.dateKey;
                const isToday = cell.dateKey === todayKey;
                const hasPending = cell.daySessions.some(
                  (s) => s.status === "PENDING"
                );
                const hasAccepted = cell.daySessions.some(
                  (s) => s.status === "ACCEPTED"
                );
                const hasAny = cell.daySessions.length > 0;

                return (
                  <button
                    key={cell.dateKey}
                    type="button"
                    onClick={() =>
                      setSelectedDateKey((prev) =>
                        prev === cell.dateKey ? null : cell.dateKey
                      )
                    }
                    className={`relative flex h-9 flex-col items-center justify-center rounded-lg text-xs font-medium transition ${
                      isSelected
                        ? "bg-[#1e3a8a] text-white"
                        : isToday
                          ? "border border-blue-300 bg-blue-50 text-blue-900"
                          : hasAny
                            ? "bg-slate-50 text-slate-900 hover:bg-slate-100"
                            : "text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <span>{cell.dayNumber}</span>
                    {hasAny && (
                      <span className="mt-0.5 flex items-center gap-0.5">
                        {hasAccepted && (
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              isSelected ? "bg-teal-300" : "bg-teal-600"
                            }`}
                          />
                        )}
                        {hasPending && (
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              isSelected ? "bg-amber-300" : "bg-amber-500"
                            }`}
                          />
                        )}
                        {!hasAccepted && !hasPending && (
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              isSelected ? "bg-slate-200" : "bg-slate-400"
                            }`}
                          />
                        )}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {selectedDateKey && (
              <div className="mt-3 flex items-center justify-between rounded-lg bg-blue-50 px-3 py-2 text-xs text-blue-900">
                <span>Filtered: {formatDateHeader(selectedDateKey)}</span>
                <button
                  type="button"
                  onClick={() => setSelectedDateKey(null)}
                  className="font-semibold underline hover:text-blue-700"
                >
                  Clear
                </button>
              </div>
            )}
          </section>

          {/* Upcoming Schedule grouped by date/time */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
              <Clock className="h-4 w-4 text-teal-700" />
              Upcoming Schedule
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Pending &amp; accepted sessions grouped by date
            </p>

            {groupedSchedule.length === 0 ? (
              <p className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 text-center text-xs text-slate-500">
                No upcoming pending or accepted sessions.
              </p>
            ) : (
              <div className="mt-4 space-y-4">
                {groupedSchedule.map(([dateKey, items]) => (
                  <div key={dateKey}>
                    <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      {formatDateHeader(dateKey)}
                    </div>
                    <div className="mt-1.5 space-y-2">
                      {items.map((item) => {
                        const partner =
                          item.myRole === "MENTOR"
                            ? item.requester
                            : item.mentor;
                        const statusInfo = STATUS_BADGE_MAP[item.status];
                        return (
                          <Link
                            key={item.id}
                            href={`/sessions/${item.id}`}
                            className="block rounded-xl border border-slate-200 bg-slate-50 p-3 transition hover:border-blue-300 hover:bg-blue-50/40"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-slate-900">
                                {formatTimeRange(
                                  item.scheduledStart,
                                  item.durationMin
                                )}
                              </span>
                              <span
                                className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${statusInfo.className}`}
                              >
                                {statusInfo.label}
                              </span>
                            </div>
                            <div className="mt-1 text-xs font-medium text-blue-900">
                              {item.skillTag.name}
                            </div>
                            <div className="mt-0.5 flex items-center justify-between text-[11px] text-slate-600">
                              <span className="truncate">
                                with {partner.displayName}
                              </span>
                              <span className="ml-2 shrink-0 font-medium text-slate-500">
                                {item.mode}
                              </span>
                            </div>
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </aside>

        {/* Right Main Column: Status Filter Tabs + Session Cards */}
        <section className="space-y-4 lg:col-span-8">
          {/* Tabs */}
          <div className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
                    active
                      ? "bg-[#1e3a8a] text-white shadow-xs"
                      : "bg-slate-50 text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] ${
                      active
                        ? "bg-white/20 text-white"
                        : "bg-slate-200 text-slate-700"
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Session List */}
          {filteredSessions.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center shadow-sm">
              <Users className="mx-auto h-10 w-10 text-slate-400" />
              <h3 className="mt-3 text-base font-semibold text-slate-900">
                No sessions match this filter
              </h3>
              <p className="mt-1 text-sm text-slate-500">
                {selectedDateKey
                  ? "Try clearing the selected calendar date or switch status tabs."
                  : "Browse verified CS mentors and book your first peer learning session."}
              </p>
              <div className="mt-5 flex justify-center gap-3">
                {selectedDateKey && (
                  <button
                    type="button"
                    onClick={() => setSelectedDateKey(null)}
                    className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Clear Date Filter
                  </button>
                )}
                <Link
                  href="/match"
                  className="rounded-xl bg-[#1e3a8a] px-4 py-2 text-sm font-semibold text-white hover:bg-blue-900"
                >
                  Browse Mentors
                </Link>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredSessions.map((session) => {
                const statusMeta = STATUS_BADGE_MAP[session.status];
                const partner =
                  session.myRole === "MENTOR"
                    ? session.requester
                    : session.mentor;
                const isBusy = busySessionId === session.id;
                const myCheckedIn =
                  session.myRole === "MENTOR"
                    ? session.mentorCheckedIn
                    : session.requesterCheckedIn;
                const partnerCheckedIn =
                  session.myRole === "MENTOR"
                    ? session.requesterCheckedIn
                    : session.mentorCheckedIn;

                return (
                  <article
                    key={session.id}
                    className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-slate-300"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusMeta.className}`}
                          >
                            {statusMeta.label} · {statusMeta.labelTh}
                          </span>

                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                              session.myRole === "MENTOR"
                                ? "border-teal-200 bg-teal-50 text-teal-800"
                                : "border-indigo-200 bg-indigo-50 text-indigo-800"
                            }`}
                          >
                            {session.myRole === "MENTOR"
                              ? "Role: Mentor (พี่เลี้ยง)"
                              : "Role: Learner (ผู้เรียน)"}
                          </span>

                          <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                            {session.mode === "ONLINE" ? (
                              <Video className="h-3.5 w-3.5 text-blue-700" />
                            ) : (
                              <MapPin className="h-3.5 w-3.5 text-teal-700" />
                            )}
                            {session.mode}
                          </span>
                        </div>

                        <h3 className="pt-1 text-lg font-bold text-slate-900">
                          {session.skillTag.name}
                          {session.skillTag.nameTh && (
                            <span className="ml-2 text-sm font-normal text-slate-500">
                              ({session.skillTag.nameTh})
                            </span>
                          )}
                        </h3>
                      </div>

                      <div className="text-right text-xs text-slate-600">
                        <div className="font-semibold text-slate-900">
                          {formatDateHeader(toDateKey(session.scheduledStart))}
                        </div>
                        <div className="mt-0.5 flex items-center justify-end gap-1">
                          <Clock className="h-3.5 w-3.5 text-slate-400" />
                          {formatTimeRange(
                            session.scheduledStart,
                            session.durationMin
                          )}{" "}
                          ({session.durationMin}m)
                        </div>
                      </div>
                    </div>

                    {/* Partner & Location Details */}
                    <div className="mt-4 grid gap-3 rounded-xl bg-slate-50 p-3.5 text-xs sm:grid-cols-2">
                      <div>
                        <div className="font-medium text-slate-500">
                          {session.myRole === "MENTOR"
                            ? "Learner / ผู้ขอเรียน"
                            : "Mentor / พี่เลี้ยง"}
                        </div>
                        <div className="mt-0.5 font-semibold text-slate-900">
                          {partner.displayName}
                        </div>
                        <div className="mt-0.5 text-slate-600">
                          {partner.major} · Year {partner.yearLevel} · ★{" "}
                          {partner.avgRating.toFixed(1)} (
                          {Math.round(partner.punctualityScore)}% punctual)
                        </div>
                      </div>

                      <div>
                        <div className="font-medium text-slate-500">
                          {session.mode === "ONLINE"
                            ? "Meeting Link / ลิงก์ออนไลน์"
                            : "Campus Spot / สถานที่นัดพบ"}
                        </div>
                        <div className="mt-0.5 break-all font-medium text-slate-800">
                          {session.locationOrLink || "To be confirmed in room"}
                        </div>
                      </div>
                    </div>

                    {session.topicNote && (
                      <p className="mt-3 text-sm text-slate-700">
                        <span className="font-semibold text-slate-800">
                          Topic:{" "}
                        </span>
                        {session.topicNote}
                      </p>
                    )}

                    {/* Check-in status & latest chat */}
                    <div className="mt-3 flex flex-wrap items-center gap-4 text-xs">
                      {session.status === "ACCEPTED" ||
                      session.status === "COMPLETED" ? (
                        <div className="inline-flex items-center gap-2 text-slate-600">
                          <UserCheck className="h-3.5 w-3.5 text-teal-700" />
                          <span>
                            You:{" "}
                            <strong
                              className={
                                myCheckedIn
                                  ? "text-emerald-700"
                                  : "text-slate-500"
                              }
                            >
                              {myCheckedIn ? "Checked In ✓" : "Not yet"}
                            </strong>
                          </span>
                          <span>·</span>
                          <span>
                            Partner:{" "}
                            <strong
                              className={
                                partnerCheckedIn
                                  ? "text-emerald-700"
                                  : "text-slate-500"
                              }
                            >
                              {partnerCheckedIn ? "Checked In ✓" : "Not yet"}
                            </strong>
                          </span>
                        </div>
                      ) : null}

                      {session.latestMessage && (
                        <div className="inline-flex max-w-full items-center gap-1.5 truncate text-slate-500">
                          <MessageSquare className="h-3.5 w-3.5 shrink-0 text-blue-700" />
                          <span className="truncate">
                            <strong>
                              {session.latestMessage.sender.displayName}:
                            </strong>{" "}
                            {session.latestMessage.content}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Action Footer */}
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                      <div className="flex flex-wrap items-center gap-2">
                        {session.status === "PENDING" &&
                          session.myRole === "MENTOR" && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                void handleQuickAction(session.id, "ACCEPT")
                              }
                              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-teal-800 disabled:opacity-50"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              {isBusy ? "Updating..." : "Accept Session"}
                            </button>
                          )}

                        {(session.status === "PENDING" ||
                          session.status === "ACCEPTED") && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void handleQuickAction(session.id, "CANCEL")
                            }
                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                          >
                            <XCircle className="h-3.5 w-3.5 text-rose-600" />
                            Cancel
                          </button>
                        )}

                        {session.status === "COMPLETED" && (
                          <span
                            className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold ${
                              session.hasReviewed
                                ? "bg-emerald-50 text-emerald-800"
                                : "bg-amber-50 text-amber-800"
                            }`}
                          >
                            <Star className="h-3.5 w-3.5" />
                            {session.hasReviewed
                              ? "Review Submitted"
                              : "Ready for Review"}
                          </span>
                        )}
                      </div>

                      <Link
                        href={`/sessions/${session.id}`}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#1e3a8a] px-4 py-2 text-xs font-semibold text-white transition hover:bg-blue-900"
                      >
                        Open Room &amp; Chat
                        <ExternalLink className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
