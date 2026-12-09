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
import { usePreferences } from "@/components/PreferencesProvider";
import type { AppLanguage } from "@/lib/i18n";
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

function formatDateHeader(dateKey: string, lang: AppLanguage): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const date = new Date(y, (m || 1) - 1, d || 1);
  return date.toLocaleDateString(lang === "th" ? "th-TH" : "en-GB", {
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

export default function SessionsPage() {
  const { lang, t } = usePreferences();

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

  const weekdayHeaders =
    lang === "th"
      ? ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"]
      : ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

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
        setError(
          data.error ??
            t("ไม่สามารถโหลดรายการนัดหมายได้", "Unable to load sessions.")
        );
        return;
      }
      setUnauthenticated(false);
      setSessions(data.sessions ?? []);
    } catch {
      setError(
        t(
          "เกิดข้อผิดพลาดเครือข่ายขณะโหลดตารางนัดหมาย",
          "Network error while loading your sessions."
        )
      );
    } finally {
      setLoading(false);
    }
  }, [t]);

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
        setError(
          data.error ??
            t("ไม่สามารถอัปเดตสถานะนัดหมายได้", "Failed to update session.")
        );
        return;
      }
      setActionMessage(
        action === "ACCEPT"
          ? t(
              "ยืนยันนัดหมายแล้ว! สามารถเข้าห้องแชทและเช็คอินได้ทันที",
              "Session confirmed! Check-in and chat are now active."
            )
          : t("ยกเลิกนัดหมายเรียบร้อยแล้ว", "Session cancelled.")
      );
      await loadSessions();
    } catch {
      setError(
        t(
          "เกิดข้อผิดพลาดเครือข่ายขณะอัปเดตนัดหมาย",
          "Network error while updating session."
        )
      );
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
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 shadow-[var(--card-shadow)]">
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
        <div className="rmutp-banner-pop rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center shadow-[var(--card-shadow)]">
          <div className="rmutp-float mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-secondary)] shadow-sm">
            <Calendar className="h-7 w-7" />
          </div>
          <h1 className="mt-4 text-2xl font-bold text-[var(--text-primary)]">
            {t("ตารางนัดหมาย & ปฏิทินการเรียน", "My Sessions & Schedule Calendar")}
          </h1>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            {t(
              `เข้าสู่ระบบด้วยบัญชีนักศึกษา RMUTP เพื่อดูตารางนัดหมายพี่สอนน้อง แชท เช็คอิน และให้คะแนนรีวิวใน ${BRAND_NAME}`,
              `Sign in with your RMUTP student account to manage peer mentoring sessions, live chat, check-ins, and reviews on ${BRAND_NAME}.`
            )}
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/login"
              className="rmutp-btn-pop relative inline-flex items-center gap-2 overflow-hidden rounded-xl bg-[var(--accent-primary)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--accent-primary-hover)]"
            >
              {t("เข้าสู่ระบบ", "Sign In")}
            </Link>
            <Link
              href="/register"
              className="rmutp-pill-pop inline-flex items-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-5 py-2.5 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
            >
              {t("สมัครสมาชิก", "Create Account")}
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const tabs: Array<{ id: FilterTab; label: string; count: number }> = [
    { id: "ALL", label: t("ทั้งหมด", "All"), count: counts.ALL },
    { id: "PENDING", label: t("รอยืนยัน", "Pending"), count: counts.PENDING },
    {
      id: "ACCEPTED",
      label: t("ยืนยันแล้ว", "Upcoming / Accepted"),
      count: counts.ACCEPTED,
    },
    { id: "COMPLETED", label: t("เสร็จสิ้น", "Completed"), count: counts.COMPLETED },
    {
      id: "CANCELLED_OR_NO_SHOW",
      label: t("ยกเลิก / ไม่มาตามนัด", "Cancelled / No-Show"),
      count: counts.CANCELLED_OR_NO_SHOW,
    },
  ];

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      {/* Header */}
      <div className="rmutp-banner-pop relative overflow-hidden rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-[var(--card-shadow)] sm:p-7">
        <div className="pointer-events-none absolute -right-20 -top-20 h-56 w-56 rounded-full bg-violet-600/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 left-1/3 h-48 w-48 rounded-full bg-teal-500/10 blur-3xl" />

        <div className="relative flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--accent-soft)] px-3 py-1 text-xs font-semibold text-[var(--text-secondary)] shadow-xs">
                <Calendar className="h-3.5 w-3.5 text-[var(--accent-secondary)]" />
                {t(`ตารางนัดหมาย ${BRAND_NAME}`, `${BRAND_NAME} Schedule`)}
              </div>
              <span className="rmutp-float inline-flex items-center gap-1.5 rounded-full border border-teal-400/40 bg-teal-500/12 px-3 py-1 text-xs font-bold text-teal-600 shadow-sm">
                <Clock className="h-3.5 w-3.5" />
                {t(
                  `${counts.ACCEPTED} กำลังจะถึง • ${counts.PENDING} รอยืนยัน`,
                  `${counts.ACCEPTED} Upcoming • ${counts.PENDING} Pending`
                )}
              </span>
            </div>
            <h1 className="mt-2.5 text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
              {t("ตารางนัดหมายของฉัน", "My Sessions & Calendar")}
            </h1>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              {t(
                "จัดการนัดหมายเรียนรู้ร่วมกัน ยืนยันการเช็คอิน แชทนัดหมาย และประเมินผลหลังเรียน",
                "Manage peer learning appointments, confirm check-ins, coordinate in chat, and submit post-session reviews."
              )}
            </p>
          </div>

          <Link
            href="/match"
            className="rmutp-btn-pop group relative inline-flex shrink-0 items-center justify-center gap-2 overflow-hidden rounded-xl bg-[var(--accent-primary)] px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-violet-600/25 hover:bg-[var(--accent-primary-hover)]"
          >
            <Sparkles className="h-4 w-4 transition-transform group-hover:rotate-12" />
            {t("ค้นหาและนัดหมายติวเตอร์", "Find & Book Mentor")}
          </Link>
        </div>
      </div>

      {/* Academic Integrity Banner */}
      <div className="mt-4 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 sm:text-sm">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
        <div>
          <span className="font-semibold">
            {t(
              "คำมั่นสัญญาความซื่อสัตย์ทางวิชาการ (Learning-Only): ",
              "Learning-Only Integrity Pledge: "
            )}
          </span>
          {t(
            "เพื่อการเรียนรู้และแนะแนวร่วมกันเท่านั้น — ห้ามรับจ้างทำการบ้าน โกงข้อสอบ หรือทำชิ้นงานแทนกัน",
            ACADEMIC_INTEGRITY_PLEDGE
          )}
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
          <section className="rmutp-card-3d rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                {calendarCursor.toLocaleDateString(
                  lang === "th" ? "th-TH" : "en-US",
                  {
                    month: "long",
                    year: "numeric",
                  }
                )}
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
                  aria-label={t("เดือนก่อนหน้า", "Previous month")}
                  className="rmutp-pill-pop rounded-lg border border-[var(--border-subtle)] p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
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
                  aria-label={t("เดือนถัดไป", "Next month")}
                  className="rmutp-pill-pop rounded-lg border border-[var(--border-subtle)] p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-7 gap-1 text-center text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              {weekdayHeaders.map((wd) => (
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
                        ? "bg-[var(--accent-primary)] text-white"
                        : isToday
                          ? "border border-[var(--border-strong)] bg-[var(--accent-soft)] text-[var(--text-primary)]"
                          : hasAny
                            ? "bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                            : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                    }`}
                  >
                    <span>{cell.dayNumber}</span>
                    {hasAny && (
                      <span className="mt-0.5 flex items-center gap-0.5">
                        {hasAccepted && (
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              isSelected ? "bg-teal-300" : "bg-teal-500"
                            }`}
                          />
                        )}
                        {hasPending && (
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              isSelected ? "bg-amber-300" : "bg-amber-400"
                            }`}
                          />
                        )}
                        {!hasAccepted && !hasPending && (
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              isSelected
                                ? "bg-white/80"
                                : "bg-[var(--text-muted)]"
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
              <div className="mt-3 flex items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--accent-soft)] px-3 py-2 text-xs text-[var(--text-primary)]">
                <span>
                  {t("กรองวันที่:", "Filtered:")}{" "}
                  {formatDateHeader(selectedDateKey, lang)}
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedDateKey(null)}
                  className="font-semibold text-[var(--accent-secondary)] underline hover:text-[var(--accent-primary-hover)]"
                >
                  {t("ล้างตัวกรอง", "Clear")}
                </button>
              </div>
            )}
          </section>

          {/* Upcoming Schedule grouped by date/time */}
          <section className="rmutp-card-3d rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
            <h2 className="flex items-center gap-2 text-base font-semibold text-[var(--text-primary)]">
              <Clock className="h-4 w-4 text-teal-600" />
              {t("ตารางนัดหมายที่กำลังจะถึง", "Upcoming Schedule")}
            </h2>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              {t(
                "นัดหมายที่รอยืนยันและยืนยันแล้ว แยกตามวันเวลา",
                "Pending & accepted sessions grouped by date"
              )}
            </p>

            {groupedSchedule.length === 0 ? (
              <p className="mt-4 rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4 text-center text-xs text-[var(--text-muted)]">
                {t(
                  "ยังไม่มีนัดหมายที่รอยืนยันหรือกำลังจะถึง",
                  "No upcoming pending or accepted sessions."
                )}
              </p>
            ) : (
              <div className="mt-4 space-y-4">
                {groupedSchedule.map(([dateKey, items]) => (
                  <div key={dateKey}>
                    <div className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                      {formatDateHeader(dateKey, lang)}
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
                            className="block rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3 transition hover:border-[var(--border-strong)] hover:bg-[var(--accent-soft)]"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-[var(--text-primary)]">
                                {formatTimeRange(
                                  item.scheduledStart,
                                  item.durationMin
                                )}
                              </span>
                              <span
                                className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${statusInfo.className}`}
                              >
                                {lang === "th"
                                  ? statusInfo.labelTh
                                  : statusInfo.label}
                              </span>
                            </div>
                            <div className="mt-1 text-xs font-medium text-[var(--text-secondary)]">
                              {lang === "th" && item.skillTag.nameTh
                                ? `${item.skillTag.nameTh} (${item.skillTag.name})`
                                : item.skillTag.name}
                            </div>
                            <div className="mt-0.5 flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
                              <span className="truncate">
                                {t("กับ", "with")} {partner.displayName}
                              </span>
                              <span className="ml-2 shrink-0 font-medium text-[var(--text-muted)]">
                                {item.mode === "ONLINE"
                                  ? t("ออนไลน์", "ONLINE")
                                  : t("ออนไซต์", "ONSITE")}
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
          <div className="flex flex-wrap gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 shadow-[var(--card-shadow)]">
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`rmutp-pill-pop inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold sm:text-sm ${
                    active
                      ? "bg-[var(--accent-primary)] text-white shadow-sm shadow-violet-600/25"
                      : "bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] ${
                      active
                        ? "bg-white/20 text-white"
                        : "bg-[var(--bg-elevated)] text-[var(--text-primary)]"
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
            <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] p-10 text-center shadow-[var(--card-shadow)]">
              <Users className="mx-auto h-10 w-10 text-[var(--text-muted)]" />
              <h3 className="mt-3 text-base font-semibold text-[var(--text-primary)]">
                {t("ไม่พบนัดหมายที่ตรงกับตัวกรอง", "No sessions match this filter")}
              </h3>
              <p className="mt-1 text-sm text-[var(--text-muted)]">
                {selectedDateKey
                  ? t(
                      "ลองล้างตัวกรองวันที่บนปฏิทิน หรือสลับแท็บสถานะด้านบน",
                      "Try clearing the selected calendar date or switch status tabs."
                    )
                  : t(
                      "ค้นหาติวเตอร์ที่ผ่านการยืนยันทักษะและนัดหมายเรียนครั้งแรกได้เลย",
                      "Browse verified CS mentors and book your first peer learning session."
                    )}
              </p>
              <div className="mt-5 flex justify-center gap-3">
                {selectedDateKey && (
                  <button
                    type="button"
                    onClick={() => setSelectedDateKey(null)}
                    className="rmutp-pill-pop rounded-xl border border-[var(--border-strong)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                  >
                    {t("ล้างตัวกรองวันที่", "Clear Date Filter")}
                  </button>
                )}
                <Link
                  href="/match"
                  className="rmutp-btn-pop relative overflow-hidden rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--accent-primary-hover)]"
                >
                  {t("ค้นหาติวเตอร์", "Browse Mentors")}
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
                    className="rmutp-card-3d rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusMeta.className}`}
                          >
                            {lang === "th"
                              ? statusMeta.labelTh
                              : statusMeta.label}
                          </span>

                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                              session.myRole === "MENTOR"
                                ? "border-teal-200 bg-teal-50 text-teal-800"
                                : "border-indigo-200 bg-indigo-50 text-indigo-800"
                            }`}
                          >
                            {session.myRole === "MENTOR"
                              ? t("บทบาท: พี่เลี้ยง (Mentor)", "Role: Mentor")
                              : t("บทบาท: ผู้เรียน (Learner)", "Role: Learner")}
                          </span>

                          <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-0.5 text-xs font-medium text-[var(--text-secondary)]">
                            {session.mode === "ONLINE" ? (
                              <Video className="h-3.5 w-3.5 text-[var(--accent-secondary)]" />
                            ) : (
                              <MapPin className="h-3.5 w-3.5 text-teal-600" />
                            )}
                            {session.mode === "ONLINE"
                              ? t("ออนไลน์ (Online)", "ONLINE")
                              : t("ออนไซต์ (On-Site)", "ONSITE")}
                          </span>
                        </div>

                        <h3 className="pt-1 text-lg font-bold text-[var(--text-primary)]">
                          {lang === "th" && session.skillTag.nameTh
                            ? session.skillTag.nameTh
                            : session.skillTag.name}
                          {session.skillTag.nameTh && (
                            <span className="ml-2 text-sm font-normal text-[var(--text-muted)]">
                              ({lang === "th"
                                ? session.skillTag.name
                                : session.skillTag.nameTh})
                            </span>
                          )}
                        </h3>
                      </div>

                      <div className="text-right text-xs text-[var(--text-secondary)]">
                        <div className="font-semibold text-[var(--text-primary)]">
                          {formatDateHeader(
                            toDateKey(session.scheduledStart),
                            lang
                          )}
                        </div>
                        <div className="mt-0.5 flex items-center justify-end gap-1">
                          <Clock className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                          {formatTimeRange(
                            session.scheduledStart,
                            session.durationMin
                          )}{" "}
                          ({session.durationMin} {t("นาที", "m")})
                        </div>
                      </div>
                    </div>

                    {/* Partner & Location Details */}
                    <div className="mt-4 grid gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5 text-xs sm:grid-cols-2">
                      <div>
                        <div className="font-medium text-[var(--text-muted)]">
                          {session.myRole === "MENTOR"
                            ? t("ผู้ขอเรียน (Learner)", "Learner")
                            : t("พี่เลี้ยง (Mentor)", "Mentor")}
                        </div>
                        <div className="mt-0.5 font-semibold text-[var(--text-primary)]">
                          {partner.displayName}
                        </div>
                        <div className="mt-0.5 text-[var(--text-secondary)]">
                          {partner.major} · {t("ชั้นปีที่", "Year")}{" "}
                          {partner.yearLevel} · ★ {partner.avgRating.toFixed(1)}{" "}
                          ({Math.round(partner.punctualityScore)}%{" "}
                          {t("ตรงต่อเวลา", "punctual")})
                        </div>
                      </div>

                      <div>
                        <div className="font-medium text-[var(--text-muted)]">
                          {session.mode === "ONLINE"
                            ? t("ลิงก์ห้องเรียนออนไลน์", "Meeting Link")
                            : t("สถานที่นัดพบบนวิทยาเขต", "Campus Spot")}
                        </div>
                        <div className="mt-0.5 break-all font-medium text-[var(--text-primary)]">
                          {session.locationOrLink ||
                            t(
                              "รอตกลงเพิ่มเติมในห้องแชท",
                              "To be confirmed in room"
                            )}
                        </div>
                      </div>
                    </div>

                    {session.topicNote && (
                      <p className="mt-3 text-sm text-[var(--text-secondary)]">
                        <span className="font-semibold text-[var(--text-primary)]">
                          {t("หัวข้อที่เรียน:", "Topic:")}{" "}
                        </span>
                        {session.topicNote}
                      </p>
                    )}

                    {/* Check-in status & latest chat */}
                    <div className="mt-3 flex flex-wrap items-center gap-4 text-xs">
                      {session.status === "ACCEPTED" ||
                      session.status === "COMPLETED" ? (
                        <div className="inline-flex items-center gap-2 text-[var(--text-secondary)]">
                          <UserCheck className="h-3.5 w-3.5 text-teal-600" />
                          <span>
                            {t("คุณ:", "You:")}{" "}
                            <strong
                              className={
                                myCheckedIn
                                  ? "text-emerald-600"
                                  : "text-[var(--text-muted)]"
                              }
                            >
                              {myCheckedIn
                                ? t("เช็คอินแล้ว ✓", "Checked In ✓")
                                : t("ยังไม่เช็คอิน", "Not yet")}
                            </strong>
                          </span>
                          <span>·</span>
                          <span>
                            {t("คู่เรียน:", "Partner:")}{" "}
                            <strong
                              className={
                                partnerCheckedIn
                                  ? "text-emerald-600"
                                  : "text-[var(--text-muted)]"
                              }
                            >
                              {partnerCheckedIn
                                ? t("เช็คอินแล้ว ✓", "Checked In ✓")
                                : t("ยังไม่เช็คอิน", "Not yet")}
                            </strong>
                          </span>
                        </div>
                      ) : null}

                      {session.latestMessage && (
                        <div className="inline-flex max-w-full items-center gap-1.5 truncate text-[var(--text-muted)]">
                          <MessageSquare className="h-3.5 w-3.5 shrink-0 text-[var(--accent-secondary)]" />
                          <span className="truncate">
                            <strong className="text-[var(--text-secondary)]">
                              {session.latestMessage.sender.displayName}:
                            </strong>{" "}
                            {session.latestMessage.content}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Action Footer */}
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
                      <div className="flex flex-wrap items-center gap-2">
                        {session.status === "PENDING" &&
                          session.myRole === "MENTOR" && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                void handleQuickAction(session.id, "ACCEPT")
                              }
                              className="rmutp-btn-pop relative inline-flex items-center gap-1.5 overflow-hidden rounded-xl bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-500 disabled:opacity-50"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              {isBusy
                                ? t("กำลังอัปเดต...", "Updating...")
                                : t("ตอบรับนัดหมาย", "Accept Session")}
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
                            className="rmutp-pill-pop inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] disabled:opacity-50"
                          >
                            <XCircle className="h-3.5 w-3.5 text-rose-500" />
                            {t("ยกเลิกนัดหมาย", "Cancel")}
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
                              ? t("ส่งรีวิวแล้ว", "Review Submitted")
                              : t("พร้อมให้คะแนนรีวิว", "Ready for Review")}
                          </span>
                        )}
                      </div>

                      <Link
                        href={`/sessions/${session.id}`}
                        className="rmutp-btn-pop group relative inline-flex items-center gap-1.5 overflow-hidden rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-white shadow-sm shadow-violet-600/25 hover:bg-[var(--accent-primary-hover)]"
                      >
                        <span>
                          {t("เข้าห้องนัดหมาย & แชท", "Open Room & Chat")}
                        </span>
                        <ExternalLink className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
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
