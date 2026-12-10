"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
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
  const { lang, theme, t } = usePreferences();
  const isWhitePurple = theme === "white-purple";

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
      <main className="w-full overflow-x-clip">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
          <div className="rmutp-card-3d rounded-[1.75rem] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8">
            <div className="h-3 w-36 animate-pulse rounded bg-slate-200" />
            <div className="mt-3 h-7 w-64 animate-pulse rounded bg-slate-200" />
            <div className="rmutp-hairline my-6" />
            <div className="grid gap-5 md:grid-cols-3">
              <div className="h-52 animate-pulse rounded-2xl bg-slate-100" />
              <div className="h-52 animate-pulse rounded-2xl bg-slate-100 md:col-span-2" />
            </div>
          </div>
        </div>
      </main>
    );
  }

  if (unauthenticated) {
    return (
      <main className="w-full overflow-x-clip">
        {/* Atmospheric Editorial Banner for Unauthenticated State */}
        <section
          className={`relative w-full overflow-hidden ${
            isWhitePurple ? "border-b border-[var(--border-subtle)]" : ""
          }`}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden"
          >
            <img
              src="/images/twilight-lounge.jpg"
              alt=""
              className="h-full w-full scale-[1.02] object-cover object-center"
            />
            {isWhitePurple ? (
              <>
                <div className="absolute inset-0 bg-gradient-to-b from-[#faf8ff]/90 via-[#f4efff]/82 to-[#faf8ff]/96" />
                <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(109,40,217,0.12)_0%,rgba(250,248,255,0.28)_68%)]" />
              </>
            ) : (
              <>
                <div className="absolute inset-0 bg-gradient-to-b from-[#0a0614]/85 via-[#120b24]/60 to-[#090612]/90" />
                <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(124,58,237,0.18)_0%,rgba(9,6,18,0.45)_70%)]" />
              </>
            )}
          </div>

          <div className="relative z-10 mx-auto max-w-3xl px-4 py-16 text-center sm:px-6 sm:py-20">
            <div
              className={`rmutp-card-3d rounded-[2rem] border p-8 backdrop-blur-xl sm:p-10 ${
                isWhitePurple
                  ? "border-[var(--border-strong)] bg-white/90"
                  : "border-[#d8ba8e]/25 bg-[#120c22]/80"
              }`}
            >
              <div className="rmutp-float mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#d8ba8e]/45 bg-[var(--accent-soft)] text-[var(--gold-eyebrow)] shadow-sm">
                <Calendar className="h-7 w-7" />
              </div>
              <p className="rmutp-eyebrow mt-5">
                {t(
                  `${BRAND_NAME} • ตารางนัดหมายและปฏิทิน`,
                  `${BRAND_NAME} • SESSIONS & SCHEDULE`
                )}
              </p>
              <h1 className="rmutp-heading-editorial mt-2 text-2xl text-[var(--text-primary)] sm:text-3xl">
                <span>{t("ตารางนัดหมาย", "My Sessions")}</span>{" "}
                <strong
                  className={
                    isWhitePurple ? "text-[#5b21b6]" : "text-[#ffffff]"
                  }
                >
                  {t("& ปฏิทินการเรียน", "& Campus Calendar")}
                </strong>
              </h1>
              <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-[var(--text-secondary)]">
                {t(
                  `เข้าสู่ระบบด้วยบัญชีนักศึกษา RMUTP เพื่อดูตารางนัดหมายพี่สอนน้อง แชท เช็คอิน และให้คะแนนรีวิวใน ${BRAND_NAME}`,
                  `Sign in with your RMUTP student account to manage peer mentoring sessions, live chat, check-ins, and reviews on ${BRAND_NAME}.`
                )}
              </p>
              <div className="rmutp-hairline my-6" />
              <div className="flex flex-wrap items-center justify-center gap-3">
                <Link
                  href="/login"
                  className="rmutp-btn-gold inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-sm font-semibold"
                >
                  {t("เข้าสู่ระบบ", "Sign In")}
                </Link>
                <Link
                  href="/register"
                  className="rmutp-pill-pop inline-flex items-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-6 py-2.5 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                >
                  {t("สมัครสมาชิก", "Create Account")}
                </Link>
              </div>
            </div>
          </div>
        </section>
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
    <main className="w-full overflow-x-clip">
      {/* =====================================================================
          EDITORIAL HERO BANNER (Twilight Lounge + Dual-Theme Scrim)
         ===================================================================== */}
      <section className="relative w-full overflow-hidden border-b border-[var(--border-subtle)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          <img
            src="/images/twilight-lounge.jpg"
            alt=""
            className="h-full w-full scale-[1.02] object-cover object-center"
          />
          {isWhitePurple ? (
            <>
              <div className="absolute inset-0 bg-gradient-to-b from-[#faf8ff]/90 via-[#f4efff]/82 to-[#faf8ff]/96" />
              <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(109,40,217,0.12)_0%,rgba(250,248,255,0.28)_68%)]" />
            </>
          ) : (
            <>
              <div className="absolute inset-0 bg-gradient-to-b from-[#0a0614]/85 via-[#120b24]/60 to-[#090612]/90" />
              <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(124,58,237,0.18)_0%,rgba(9,6,18,0.45)_70%)]" />
            </>
          )}
        </div>

        <div className="relative z-10 mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div className="max-w-2xl">
              <p className="rmutp-eyebrow flex items-center gap-2">
                <Calendar className="h-3.5 w-3.5" />
                <span>
                  {t(
                    `${BRAND_NAME} • ตารางนัดหมายและปฏิทินการเรียน`,
                    `${BRAND_NAME} • PEER SCHEDULE & CALENDAR`
                  )}
                </span>
              </p>

              <h1
                className={`rmutp-heading-editorial mt-3 text-3xl sm:text-4xl lg:text-[2.75rem] ${
                  isWhitePurple ? "text-[var(--text-primary)]" : "text-[#ffffff]"
                }`}
              >
                <span
                  className={
                    isWhitePurple ? "text-[var(--text-primary)]" : "text-white/95"
                  }
                >
                  {t("ตารางนัดหมาย", "My Sessions")}
                </span>{" "}
                <strong
                  className={
                    isWhitePurple ? "text-[#5b21b6]" : "text-[#ffffff]"
                  }
                >
                  {t("และปฏิทินการเรียนรู้", "& Mentoring Calendar")}
                </strong>
              </h1>

              <p
                className={`mt-3 text-sm leading-relaxed sm:text-base ${
                  isWhitePurple ? "text-[var(--text-secondary)]" : "text-white/80"
                }`}
              >
                {t(
                  "จัดการนัดหมายเรียนรู้ร่วมกัน ยืนยันการเช็คอิน แชทนัดหมาย และประเมินผลหลังเรียน",
                  "Manage peer learning appointments, confirm check-ins, coordinate in chat, and submit post-session reviews."
                )}
              </p>

              {/* Editorial Status Summary Chips */}
              <div className="mt-5 flex flex-wrap items-center gap-2.5">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold backdrop-blur-md ${
                    isWhitePurple
                      ? "border-[var(--border-strong)] bg-white/88 text-[#4c1d95] shadow-xs"
                      : "border-[#d8ba8e]/45 bg-[#120c22]/75 text-[#f5e7cf]"
                  }`}
                >
                  <Clock className="h-3.5 w-3.5 text-[var(--gold-eyebrow)]" />
                  {t(`${counts.ACCEPTED} กำลังจะถึง`, `${counts.ACCEPTED} Upcoming`)}
                </span>

                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold backdrop-blur-md ${
                    isWhitePurple
                      ? "border-amber-300/80 bg-amber-50/90 text-amber-900"
                      : "border-amber-400/35 bg-amber-500/15 text-amber-200"
                  }`}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {t(`${counts.PENDING} รอยืนยัน`, `${counts.PENDING} Pending`)}
                </span>

                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold backdrop-blur-md ${
                    isWhitePurple
                      ? "border-emerald-300/80 bg-emerald-50/90 text-emerald-900"
                      : "border-emerald-400/35 bg-emerald-500/15 text-emerald-200"
                  }`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {t(`${counts.COMPLETED} เสร็จสิ้น`, `${counts.COMPLETED} Completed`)}
                </span>
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-3">
              <Link
                href="/match"
                className="rmutp-btn-gold group inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-semibold"
              >
                <Sparkles className="h-4 w-4 transition-transform group-hover:rotate-12" />
                <span>{t("ค้นหาและนัดหมายติวเตอร์", "Find & Book Mentor")}</span>
                <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {/* Academic Integrity Banner */}
        <div
          className={`flex items-start gap-3 rounded-2xl border px-4 py-3.5 text-xs sm:text-sm ${
            isWhitePurple
              ? "border-[#d8ba8e]/65 bg-[#fbf6ec] text-[#5c3d12]"
              : "border-[#d8ba8e]/30 bg-[#d8ba8e]/10 text-[#f5e7cf]"
          }`}
        >
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--gold-eyebrow)]" />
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
          <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            {error}
          </div>
        )}

        {actionMessage && (
          <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            {actionMessage}
          </div>
        )}

        <div className="mt-7 grid gap-6 lg:grid-cols-12">
          {/* Left Sidebar: Mini Calendar + Upcoming Schedule grouped by date/time */}
          <aside className="space-y-6 lg:col-span-4">
            {/* Mini Calendar */}
            <section className="rmutp-card-3d rounded-[1.5rem] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="rmutp-eyebrow">
                    {t("ปฏิทินนัดหมาย", "CALENDAR")}
                  </p>
                  <h2 className="mt-0.5 text-base font-semibold text-[var(--text-primary)]">
                    {calendarCursor.toLocaleDateString(
                      lang === "th" ? "th-TH" : "en-US",
                      {
                        month: "long",
                        year: "numeric",
                      }
                    )}
                  </h2>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setCalendarCursor(
                        (prev) =>
                          new Date(prev.getFullYear(), prev.getMonth() - 1, 1)
                      )
                    }
                    aria-label={t("เดือนก่อนหน้า", "Previous month")}
                    className="rmutp-pill-pop rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-2 text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)]"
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
                    className="rmutp-pill-pop rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-2 text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)]"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="rmutp-hairline my-4" />

              <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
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
                      className={`relative flex h-9 flex-col items-center justify-center rounded-xl text-xs font-medium transition ${
                        isSelected
                          ? "rmutp-btn-gold font-bold"
                          : isToday
                            ? "border border-[#d8ba8e]/65 bg-[var(--accent-soft)] font-semibold text-[var(--text-primary)]"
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
                                isSelected ? "bg-[#1a1228]" : "bg-teal-500"
                              }`}
                            />
                          )}
                          {hasPending && (
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                isSelected ? "bg-[#5b21b6]" : "bg-amber-400"
                              }`}
                            />
                          )}
                          {!hasAccepted && !hasPending && (
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                isSelected
                                  ? "bg-[#1a1228]/70"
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
                <div className="mt-4 flex items-center justify-between rounded-xl border border-[var(--border-strong)] bg-[var(--accent-soft)] px-3 py-2 text-xs text-[var(--text-primary)]">
                  <span>
                    {t("กรองวันที่:", "Filtered:")}{" "}
                    <strong>{formatDateHeader(selectedDateKey, lang)}</strong>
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
            <section className="rmutp-card-3d rounded-[1.5rem] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
              <p className="rmutp-eyebrow">
                {t("กำหนดการถัดไป", "UPCOMING TIMELINE")}
              </p>
              <h2 className="mt-0.5 flex items-center gap-2 text-base font-semibold text-[var(--text-primary)]">
                <Clock className="h-4 w-4 text-[var(--gold-eyebrow)]" />
                {t("ตารางนัดหมายที่กำลังจะถึง", "Upcoming Schedule")}
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                {t(
                  "นัดหมายที่รอยืนยันและยืนยันแล้ว แยกตามวันเวลา",
                  "Pending & accepted sessions grouped by date"
                )}
              </p>

              <div className="rmutp-hairline my-4" />

              {groupedSchedule.length === 0 ? (
                <p className="rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4 text-center text-xs text-[var(--text-muted)]">
                  {t(
                    "ยังไม่มีนัดหมายที่รอยืนยันหรือกำลังจะถึง",
                    "No upcoming pending or accepted sessions."
                  )}
                </p>
              ) : (
                <div className="space-y-4">
                  {groupedSchedule.map(([dateKey, items], groupIdx) => (
                    <div key={dateKey}>
                      {groupIdx > 0 && <div className="rmutp-hairline mb-4" />}
                      <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--gold-eyebrow)]">
                        {formatDateHeader(dateKey, lang)}
                      </div>
                      <div className="mt-2 space-y-2">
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
                              className="group block rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3 transition hover:border-[var(--border-strong)] hover:bg-[var(--accent-soft)]"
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
                              <div className="mt-1 flex items-center justify-between gap-2 text-xs font-semibold text-[var(--text-primary)]">
                                <span className="truncate">
                                  {lang === "th" && item.skillTag.nameTh
                                    ? `${item.skillTag.nameTh} (${item.skillTag.name})`
                                    : item.skillTag.name}
                                </span>
                                <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[var(--gold-eyebrow)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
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
            <div className="rmutp-card-3d flex flex-wrap gap-2 rounded-[1.5rem] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
              {tabs.map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`rmutp-pill-pop inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold sm:text-sm ${
                      active
                        ? "rmutp-btn-gold"
                        : "border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)]"
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                        active
                          ? "bg-[#1a1228]/15 text-[#1a1228]"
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
              <div className="rmutp-card-3d rounded-[1.5rem] border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] p-10 text-center">
                <Users className="mx-auto h-10 w-10 text-[var(--gold-eyebrow)]" />
                <h3 className="mt-3 text-base font-semibold text-[var(--text-primary)]">
                  {t(
                    "ไม่พบนัดหมายที่ตรงกับตัวกรอง",
                    "No sessions match this filter"
                  )}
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
                <div className="mt-5 flex flex-wrap justify-center gap-3">
                  {selectedDateKey && (
                    <button
                      type="button"
                      onClick={() => setSelectedDateKey(null)}
                      className="rmutp-pill-pop rounded-full border border-[var(--border-strong)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                    >
                      {t("ล้างตัวกรองวันที่", "Clear Date Filter")}
                    </button>
                  )}
                  <Link
                    href="/match"
                    className="rmutp-btn-gold inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-sm font-semibold"
                  >
                    {t("ค้นหาติวเตอร์", "Browse Mentors")}
                    <ArrowUpRight className="h-4 w-4" />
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
                      className="rmutp-card-3d group rounded-[1.5rem] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6"
                    >
                      {/* Top Header Row */}
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0 flex-1 space-y-1.5">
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
                                  ? isWhitePurple
                                    ? "border-[#d8ba8e]/75 bg-[#fbf4e7] text-[#7c5620]"
                                    : "border-[#d8ba8e]/45 bg-[#d8ba8e]/15 text-[#f5e7cf]"
                                  : "border-[var(--border-strong)] bg-[var(--accent-soft)] text-[var(--text-secondary)]"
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
                                <MapPin className="h-3.5 w-3.5 text-[var(--gold-eyebrow)]" />
                              )}
                              {session.mode === "ONLINE"
                                ? t("ออนไลน์ (Online)", "ONLINE")
                                : t("ออนไซต์ (On-Site)", "ONSITE")}
                            </span>
                          </div>

                          <h3 className="pt-1 text-lg font-semibold tracking-tight text-[var(--text-primary)] sm:text-xl">
                            {lang === "th" && session.skillTag.nameTh
                              ? session.skillTag.nameTh
                              : session.skillTag.name}
                            {session.skillTag.nameTh && (
                              <span className="ml-2 text-sm font-normal text-[var(--text-muted)]">
                                (
                                {lang === "th"
                                  ? session.skillTag.name
                                  : session.skillTag.nameTh}
                                )
                              </span>
                            )}
                          </h3>
                        </div>

                        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3.5 py-2 text-right text-xs">
                          <div className="font-semibold text-[var(--text-primary)]">
                            {formatDateHeader(
                              toDateKey(session.scheduledStart),
                              lang
                            )}
                          </div>
                          <div className="mt-0.5 flex items-center justify-end gap-1 text-[var(--text-secondary)]">
                            <Clock className="h-3.5 w-3.5 text-[var(--gold-eyebrow)]" />
                            <span>
                              {formatTimeRange(
                                session.scheduledStart,
                                session.durationMin
                              )}{" "}
                              ({session.durationMin} {t("นาที", "m")})
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="rmutp-hairline my-4" />

                      {/* 3-Column Editorial Metadata Strip */}
                      <div className="grid grid-cols-1 divide-y divide-[var(--border-subtle)] rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                        {/* Column 1: Partner */}
                        <div className="p-3.5">
                          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--gold-eyebrow)]">
                            {session.myRole === "MENTOR"
                              ? t("ผู้ขอเรียน (LEARNER)", "LEARNER")
                              : t("พี่เลี้ยง (MENTOR)", "MENTOR")}
                          </p>
                          <p className="mt-1 truncate text-sm font-semibold text-[var(--text-primary)]">
                            {partner.displayName}
                          </p>
                          <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                            {partner.major} · {t("ปี", "Yr")}{" "}
                            {partner.yearLevel} · ★ {partner.avgRating.toFixed(1)}{" "}
                            ({Math.round(partner.punctualityScore)}%)
                          </p>
                        </div>

                        {/* Column 2: Location / Link */}
                        <div className="p-3.5">
                          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--gold-eyebrow)]">
                            {session.mode === "ONLINE"
                              ? t("ลิงก์ห้องเรียน", "MEETING LINK")
                              : t("จุดนัดพบวิทยาเขต", "CAMPUS SPOT")}
                          </p>
                          <p className="mt-1 line-clamp-2 break-all text-xs font-medium text-[var(--text-primary)]">
                            {session.locationOrLink ||
                              t(
                                "รอตกลงเพิ่มเติมในห้องแชท",
                                "To be confirmed in room"
                              )}
                          </p>
                        </div>

                        {/* Column 3: Check-in / Progress */}
                        <div className="p-3.5">
                          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--gold-eyebrow)]">
                            {t("สถานะเช็คอิน", "CHECK-IN STATUS")}
                          </p>
                          {session.status === "ACCEPTED" ||
                          session.status === "COMPLETED" ? (
                            <div className="mt-1 space-y-0.5 text-xs">
                              <div className="flex items-center gap-1.5 text-[var(--text-secondary)]">
                                <UserCheck className="h-3.5 w-3.5 shrink-0 text-teal-600" />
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
                                      : t("ยังไม่เช็คอิน", "Pending")}
                                  </strong>
                                </span>
                              </div>
                              <div className="pl-5 text-[11px] text-[var(--text-secondary)]">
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
                                    : t("ยังไม่เช็คอิน", "Pending")}
                                </strong>
                              </div>
                            </div>
                          ) : (
                            <p className="mt-1 text-xs font-medium text-[var(--text-muted)]">
                              {session.status === "PENDING"
                                ? t("เปิดเมื่อพี่เลี้ยงตอบรับ", "Unlocks once accepted")
                                : lang === "th"
                                  ? statusMeta.labelTh
                                  : statusMeta.label}
                            </p>
                          )}
                        </div>
                      </div>

                      {session.topicNote && (
                        <p className="mt-3.5 text-sm leading-relaxed text-[var(--text-secondary)]">
                          <span className="font-semibold text-[var(--text-primary)]">
                            {t("หัวข้อที่เรียน:", "Topic:")}{" "}
                          </span>
                          {session.topicNote}
                        </p>
                      )}

                      {session.latestMessage && (
                        <div className="mt-2.5 inline-flex max-w-full items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-1.5 text-xs text-[var(--text-muted)]">
                          <MessageSquare className="h-3.5 w-3.5 shrink-0 text-[var(--accent-secondary)]" />
                          <span className="truncate">
                            <strong className="text-[var(--text-primary)]">
                              {session.latestMessage.sender.displayName}:
                            </strong>{" "}
                            {session.latestMessage.content}
                          </span>
                        </div>
                      )}

                      <div className="rmutp-hairline my-4" />

                      {/* Action Footer */}
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2">
                          {session.status === "PENDING" &&
                            session.myRole === "MENTOR" && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  void handleQuickAction(session.id, "ACCEPT")
                                }
                                className="rmutp-btn-gold inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold disabled:opacity-50"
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
                              className="rmutp-pill-pop inline-flex items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] disabled:opacity-50"
                            >
                              <XCircle className="h-3.5 w-3.5 text-rose-500" />
                              {t("ยกเลิกนัดหมาย", "Cancel")}
                            </button>
                          )}

                          {session.status === "COMPLETED" && (
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold ${
                                session.hasReviewed
                                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                                  : "border-amber-200 bg-amber-50 text-amber-800"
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
                          className="inline-flex items-center gap-2.5 text-xs font-semibold text-[var(--text-primary)] transition hover:text-[var(--accent-secondary)]"
                        >
                          <span className="tracking-[0.04em]">
                            {t("เข้าห้องนัดหมาย & แชท", "Open Room & Chat")}
                          </span>
                          <span
                            aria-hidden="true"
                            className="rmutp-circle-arrow"
                          >
                            <ArrowUpRight className="h-4 w-4" />
                          </span>
                        </Link>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
