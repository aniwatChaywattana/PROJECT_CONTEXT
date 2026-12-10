"use client";

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  Flag,
  MapPin,
  MessageSquare,
  Send,
  ShieldAlert,
  ShieldCheck,
  Star,
  UserCheck,
  UserX,
  Video,
  X,
  XCircle,
} from "lucide-react";
import { usePreferences } from "@/components/PreferencesProvider";
import type { AppLanguage } from "@/lib/i18n";
import {
  ACADEMIC_INTEGRITY_PLEDGE,
  BRAND_NAME,
  ONSITE_CAMPUS_SPOTS,
} from "@/lib/skills";

type SessionStatus =
  | "PENDING"
  | "ACCEPTED"
  | "COMPLETED"
  | "CANCELLED"
  | "NO_SHOW";

interface Participant {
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
  role: "STUDENT" | "ADMIN";
}

interface ChatMessageItem {
  id: string;
  sessionId: string;
  senderId: string;
  content: string;
  createdAt: string;
  sender: {
    id: string;
    displayName: string;
  };
}

interface ReviewItem {
  id: string;
  sessionId: string;
  reviewerId: string;
  targetUserId: string;
  rating: number;
  punctualityRating: number;
  comment: string;
  createdAt: string;
  reviewer: {
    id: string;
    displayName: string;
  };
  targetUser: {
    id: string;
    displayName: string;
  };
}

interface SessionDetail {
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
  requester: Participant;
  mentor: Participant;
  skillTag: {
    id: string;
    slug: string;
    name: string;
    nameTh: string | null;
    category?: {
      name: string;
      nameTh: string | null;
    };
  };
  messages: ChatMessageItem[];
  reviews: ReviewItem[];
}

interface CurrentUserSummary {
  id: string;
  displayName: string;
  role: "STUDENT" | "ADMIN";
}

const STATUS_STYLE: Record<
  SessionStatus,
  { label: string; labelTh: string; className: string }
> = {
  PENDING: {
    label: "Pending Mentor Approval",
    labelTh: "รอพี่เลี้ยงยืนยัน",
    className: "border-amber-200 bg-amber-50 text-amber-800",
  },
  ACCEPTED: {
    label: "Accepted & Scheduled",
    labelTh: "ยืนยันนัดหมายแล้ว",
    className: "border-blue-200 bg-blue-50 text-blue-800",
  },
  COMPLETED: {
    label: "Completed",
    labelTh: "เสร็จสิ้นแล้ว",
    className: "border-emerald-200 bg-emerald-50 text-emerald-800",
  },
  CANCELLED: {
    label: "Cancelled",
    labelTh: "ยกเลิกแล้ว",
    className: "border-slate-200 bg-slate-100 text-slate-600",
  },
  NO_SHOW: {
    label: "No-Show Reported",
    labelTh: "ไม่มาตามนัด",
    className: "border-rose-200 bg-rose-50 text-rose-700",
  },
};

function formatDateTime(
  iso: string,
  durationMin: number,
  lang: AppLanguage
): {
  dateText: string;
  timeText: string;
} {
  const start = new Date(iso);
  const end = new Date(start.getTime() + durationMin * 60_000);
  const dateText = start.toLocaleDateString(lang === "th" ? "th-TH" : "en-GB", {
    weekday: "long",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  const fmt = (d: Date) =>
    d.toLocaleTimeString("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
  return { dateText, timeText: `${fmt(start)} – ${fmt(end)}` };
}

function formatMessageTime(iso: string, lang: AppLanguage): string {
  return new Date(iso).toLocaleTimeString(lang === "th" ? "th-TH" : "en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

function isHttpUrl(value: string): boolean {
  return /^https?:\/\//i.test(value.trim());
}

export default function SessionDetailPage() {
  const { lang, theme, t } = usePreferences();
  const isWhitePurple = theme === "white-purple";
  const params = useParams<{ id: string }>();
  const sessionId = params?.id;

  const [currentUser, setCurrentUser] = useState<CurrentUserSummary | null>(
    null
  );
  const [session, setSession] = useState<SessionDetail | null>(null);
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [authState, setAuthState] = useState<
    "ok" | "unauthenticated" | "forbidden" | "not_found"
  >("ok");
  const [pageError, setPageError] = useState<string | null>(null);
  const [actionBanner, setActionBanner] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState(false);

  // Accept location/link input
  const [acceptLocationInput, setAcceptLocationInput] = useState("");
  const [confirmNoShow, setConfirmNoShow] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);

  // Chat state
  const [chatInput, setChatInput] = useState("");
  const [chatSending, setChatSending] = useState(false);
  const [chatWarning, setChatWarning] = useState<string | null>(null);
  const chatBottomRef = useRef<HTMLDivElement | null>(null);

  // Review state
  const [rating, setRating] = useState(5);
  const [punctualityRating, setPunctualityRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [reviewSuccess, setReviewSuccess] = useState<string | null>(null);

  // Report modal state
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState("NO_SHOW_OR_LATE");
  const [reportDetails, setReportDetails] = useState("");
  const [reportSubmitting, setReportSubmitting] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);
  const [reportResultMsg, setReportResultMsg] = useState<string | null>(null);

  const loadRoomData = useCallback(async () => {
    if (!sessionId) return;
    setLoading(true);
    setPageError(null);
    try {
      const [meRes, sessionRes] = await Promise.all([
        fetch("/api/auth/me", { cache: "no-store" }),
        fetch(`/api/sessions/${sessionId}`, { cache: "no-store" }),
      ]);

      if (meRes.ok) {
        const meData = (await meRes.json()) as {
          user?: CurrentUserSummary | null;
        };
        setCurrentUser(meData.user ?? null);
      }

      if (sessionRes.status === 401) {
        setAuthState("unauthenticated");
        return;
      }
      if (sessionRes.status === 403) {
        setAuthState("forbidden");
        return;
      }
      if (sessionRes.status === 404) {
        setAuthState("not_found");
        return;
      }

      const sessionData = (await sessionRes.json()) as {
        session?: SessionDetail;
        error?: string;
      };
      if (!sessionRes.ok || !sessionData.session) {
        setPageError(
          sessionData.error ??
            t("ไม่สามารถโหลดข้อมูลห้องนัดหมายได้", "Failed to load session.")
        );
        return;
      }

      setAuthState("ok");
      setSession(sessionData.session);
      setMessages(sessionData.session.messages ?? []);
      setAcceptLocationInput(sessionData.session.locationOrLink ?? "");
    } catch {
      setPageError(
        t(
          "เกิดข้อผิดพลาดเครือข่ายขณะโหลดห้องนัดหมาย",
          "Network error while loading session room."
        )
      );
    } finally {
      setLoading(false);
    }
  }, [sessionId, t]);

  useEffect(() => {
    void loadRoomData();
  }, [loadRoomData]);

  const isParticipant = useMemo(() => {
    if (!currentUser || !session) return false;
    return (
      currentUser.id === session.requesterId ||
      currentUser.id === session.mentorId
    );
  }, [currentUser, session]);

  const myRole = useMemo<"MENTOR" | "LEARNER" | null>(() => {
    if (!currentUser || !session) return null;
    if (currentUser.id === session.mentorId) return "MENTOR";
    if (currentUser.id === session.requesterId) return "LEARNER";
    return null;
  }, [currentUser, session]);

  const partner = useMemo<Participant | null>(() => {
    if (!session || !myRole) return null;
    return myRole === "MENTOR" ? session.requester : session.mentor;
  }, [session, myRole]);

  // Poll chat messages every 4 seconds for participants
  const fetchLatestMessages = useCallback(async () => {
    if (!sessionId || !isParticipant) return;
    try {
      const res = await fetch(`/api/sessions/${sessionId}/messages`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = (await res.json()) as { messages?: ChatMessageItem[] };
      if (Array.isArray(data.messages)) {
        setMessages(data.messages);
      }
    } catch {
      // Ignore transient polling errors
    }
  }, [sessionId, isParticipant]);

  useEffect(() => {
    if (!isParticipant || authState !== "ok") return;
    const interval = setInterval(() => {
      void fetchLatestMessages();
    }, 4000);
    return () => clearInterval(interval);
  }, [isParticipant, authState, fetchLatestMessages]);

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  async function handleSessionAction(
    action: "ACCEPT" | "CANCEL" | "CHECK_IN" | "COMPLETE" | "MARK_NO_SHOW"
  ) {
    if (!sessionId) return;
    setActionBusy(true);
    setPageError(null);
    setActionBanner(null);
    try {
      const res = await fetch(`/api/sessions/${sessionId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          ...(action === "ACCEPT" && acceptLocationInput.trim()
            ? { locationOrLink: acceptLocationInput.trim() }
            : {}),
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        targetAutoFlagged?: boolean;
      };
      if (!res.ok) {
        setPageError(
          data.error ??
            t("ไม่สามารถดำเนินการได้", "Failed to perform action.")
        );
        return;
      }

      setConfirmNoShow(false);
      setConfirmCancel(false);

      const messagesMap: Record<typeof action, string> = {
        ACCEPT: t(
          "ยืนยันนัดหมายแล้ว! ทั้งสองฝ่ายสามารถเช็คอินเมื่อพร้อมได้ทันที",
          "Session accepted! Both participants can now check in when ready."
        ),
        CANCEL: t("ยกเลิกนัดหมายเรียบร้อยแล้ว", "Session has been cancelled."),
        CHECK_IN: t("บันทึกการเช็คอินเรียบร้อยแล้ว", "Check-in recorded successfully."),
        COMPLETE: t(
          "บันทึกเสร็จสิ้นการเรียนแล้ว! สามารถให้คะแนนรีวิวเพื่อนร่วมเรียนได้ที่ด้านล่าง",
          "Session marked as completed! You can now submit your peer review below."
        ),
        MARK_NO_SHOW: data.targetAutoFlagged
          ? t(
              "บันทึกการไม่มาตามนัดแล้ว อัปเดตคะแนนความตรงต่อเวลาและตั้งค่าสถานะแจ้งเตือนบัญชีเพื่อให้ผู้ดูแลตรวจสอบโดยอัตโนมัติ",
              "No-show recorded. Partner's punctuality score was updated and their account was auto-flagged for moderation review."
            )
          : t(
              "บันทึกการไม่มาตามนัดและอัปเดตคะแนนความตรงต่อเวลาของคู่เรียนแล้ว",
              "No-show recorded and partner's punctuality score updated."
            ),
      };
      setActionBanner(messagesMap[action]);
      await loadRoomData();
    } catch {
      setPageError(
        t(
          "เกิดข้อผิดพลาดเครือข่ายขณะอัปเดตนัดหมาย",
          "Network error while updating session."
        )
      );
    } finally {
      setActionBusy(false);
    }
  }

  async function handleSendMessage(e: FormEvent) {
    e.preventDefault();
    if (!sessionId) return;
    const trimmed = chatInput.trim();
    if (!trimmed) return;

    setChatSending(true);
    setChatWarning(null);
    try {
      const res = await fetch(`/api/sessions/${sessionId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: trimmed }),
      });
      const data = (await res.json()) as {
        message?: ChatMessageItem;
        error?: string;
      };

      if (!res.ok) {
        setChatWarning(
          data.error ??
            t("ไม่สามารถส่งข้อความได้", "Message could not be sent.")
        );
        return;
      }

      setChatInput("");
      if (data.message) {
        setMessages((prev) => [...prev, data.message!]);
      } else {
        await fetchLatestMessages();
      }
    } catch {
      setChatWarning(
        t(
          "เกิดข้อผิดพลาดเครือข่ายขณะส่งข้อความ",
          "Network error while sending message."
        )
      );
    } finally {
      setChatSending(false);
    }
  }

  async function handleSubmitReview(e: FormEvent) {
    e.preventDefault();
    if (!sessionId) return;
    setReviewSubmitting(true);
    setReviewError(null);
    setReviewSuccess(null);

    try {
      const res = await fetch(`/api/sessions/${sessionId}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rating,
          punctualityRating,
          comment: reviewComment.trim(),
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        targetAutoFlagged?: boolean;
      };
      if (!res.ok) {
        setReviewError(
          data.error ??
            t("ไม่สามารถส่งรีวิวได้", "Failed to submit review.")
        );
        return;
      }

      setReviewSuccess(
        data.targetAutoFlagged
          ? t(
              `ส่งรีวิวเรียบร้อยแล้ว! ขอบคุณที่ช่วยดูแลความน่าเชื่อถือของ ${BRAND_NAME} (ระบบได้แจ้งเตือนบัญชีนี้ให้ผู้ดูแลตรวจสอบตามเกณฑ์คะแนน)`,
              `Review submitted! Thank you for helping keep ${BRAND_NAME} accountable (account flagged for admin review due to rating/punctuality thresholds).`
            )
          : t(
              "ส่งรีวิวเรียบร้อยแล้ว! อัปเดตคะแนนดาวและความตรงต่อเวลาของคู่เรียนแล้ว",
              "Review submitted! Partner rating and punctuality score updated."
            )
      );
      setReviewComment("");
      await loadRoomData();
    } catch {
      setReviewError(
        t(
          "เกิดข้อผิดพลาดเครือข่ายขณะส่งรีวิว",
          "Network error while submitting review."
        )
      );
    } finally {
      setReviewSubmitting(false);
    }
  }

  async function handleSubmitReport(e: FormEvent) {
    e.preventDefault();
    if (!session || !partner) return;
    setReportSubmitting(true);
    setReportError(null);

    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetUserId: partner.id,
          sessionId: session.id,
          reason: reportReason,
          details: reportDetails.trim(),
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        autoFlagged?: boolean;
      };
      if (!res.ok) {
        setReportError(
          data.error ??
            t("ไม่สามารถส่งรายงานได้", "Failed to submit report.")
        );
        return;
      }

      setReportResultMsg(
        data.autoFlagged
          ? t(
              "ส่งรายงานแล้ว ระบบกฎเกณฑ์ได้ตั้งค่าสถานะแจ้งเตือนผู้ใช้นี้ให้ผู้ดูแลตรวจสอบโดยอัตโนมัติ",
              "Report submitted. Our rule engine automatically flagged this user for moderator review."
            )
          : t(
              "ส่งรายงานไปยังผู้ดูแลระบบ RMUTP เรียบร้อยแล้ว ขอบคุณที่ช่วยดูแลความปลอดภัยของชุมชน",
              "Report submitted to RMUTP moderators. Thank you for keeping our community safe."
            )
      );
      setReportDetails("");
      setReportOpen(false);
      await loadRoomData();
    } catch {
      setReportError(
        t(
          "เกิดข้อผิดพลาดเครือข่ายขณะส่งรายงาน",
          "Network error while submitting report."
        )
      );
    } finally {
      setReportSubmitting(false);
    }
  }

  if (loading) {
    return (
      <main className="w-full overflow-x-clip">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
          <div className="rmutp-card-3d rounded-[1.75rem] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8">
            <div className="h-3 w-40 animate-pulse rounded bg-slate-200" />
            <div className="mt-3 h-7 w-72 animate-pulse rounded bg-slate-200" />
            <div className="rmutp-hairline my-6" />
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="h-72 animate-pulse rounded-2xl bg-slate-100 lg:col-span-5" />
              <div className="h-72 animate-pulse rounded-2xl bg-slate-100 lg:col-span-7" />
            </div>
          </div>
        </div>
      </main>
    );
  }

  if (authState === "unauthenticated") {
    return (
      <main className="mx-auto max-w-2xl px-4 py-16 sm:px-6">
        <div className="rmutp-card-3d rounded-[1.75rem] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#d8ba8e]/45 bg-[var(--accent-soft)] text-[var(--gold-eyebrow)]">
            <ShieldAlert className="h-7 w-7" />
          </div>
          <p className="rmutp-eyebrow mt-5">
            {t("สิทธิ์การเข้าถึงห้องนัดหมาย", "SESSION ROOM ACCESS")}
          </p>
          <h1 className="rmutp-heading-editorial mt-2 text-2xl text-[var(--text-primary)]">
            <span>{t("กรุณา", "Sign In")}</span>{" "}
            <strong className={isWhitePurple ? "text-[#5b21b6]" : "text-white"}>
              {t("เข้าสู่ระบบ", "Required")}
            </strong>
          </h1>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            {t(
              `กรุณาเข้าสู่ระบบเพื่อเข้าห้องนัดหมาย แชท และเช็คอินใน ${BRAND_NAME}`,
              `Please sign in to access this session room, chat, and check in on ${BRAND_NAME}.`
            )}
          </p>
          <div className="rmutp-hairline my-6" />
          <div className="flex flex-wrap justify-center gap-3">
            <Link
              href="/login"
              className="rmutp-btn-gold rounded-full px-6 py-2.5 text-sm font-semibold"
            >
              {t("เข้าสู่ระบบ", "Sign In")}
            </Link>
            <Link
              href="/sessions"
              className="rmutp-pill-pop rounded-full border border-[var(--border-strong)] px-6 py-2.5 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
            >
              {t("กลับไปหน้านัดหมาย", "Back to Sessions")}
            </Link>
          </div>
        </div>
      </main>
    );
  }

  if (authState === "forbidden" || authState === "not_found" || !session) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-16 sm:px-6">
        <div className="rmutp-card-3d rounded-[1.75rem] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-amber-400/40 bg-amber-500/12 text-amber-500">
            <AlertTriangle className="h-7 w-7" />
          </div>
          <p className="rmutp-eyebrow mt-5">
            {t("สถานะห้องนัดหมาย", "SESSION STATUS")}
          </p>
          <h1 className="rmutp-heading-editorial mt-2 text-2xl text-[var(--text-primary)]">
            <strong>
              {authState === "forbidden"
                ? t("จำกัดสิทธิ์การเข้าถึง", "Access Restricted")
                : t("ไม่พบข้อมูลนัดหมาย", "Session Not Found")}
            </strong>
          </h1>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            {pageError ??
              (authState === "forbidden"
                ? t(
                    "เฉพาะผู้เรียน พี่เลี้ยงที่ร่วมนัดหมาย หรือผู้ดูแลระบบเท่านั้นที่สามารถเข้าดูห้องนี้ได้",
                    "Only the participating learner, mentor, or an admin can view this session room."
                  )
                : t(
                    "ไม่พบนัดหมายนี้หรืออาจถูกลบออกจากระบบแล้ว",
                    "This mentoring session does not exist or has been removed."
                  ))}
          </p>
          <div className="rmutp-hairline my-6" />
          <Link
            href="/sessions"
            className="rmutp-btn-gold inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-sm font-semibold"
          >
            <ArrowLeft className="h-4 w-4" />
            {t("กลับไปตารางนัดหมาย", "Back to My Sessions")}
          </Link>
        </div>
      </main>
    );
  }

  const statusInfo = STATUS_STYLE[session.status];
  const { dateText, timeText } = formatDateTime(
    session.scheduledStart,
    session.durationMin,
    lang
  );
  const myCheckedIn =
    myRole === "MENTOR"
      ? session.mentorCheckedIn
      : myRole === "LEARNER"
        ? session.requesterCheckedIn
        : false;
  const myExistingReview = currentUser
    ? session.reviews.find((r) => r.reviewerId === currentUser.id)
    : undefined;

  return (
    <main className="w-full overflow-x-clip">
      {/* =====================================================================
          EDITORIAL SESSION ROOM HERO HEADER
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
              <div className="absolute inset-0 bg-gradient-to-b from-[#faf8ff]/92 via-[#f4efff]/86 to-[#faf8ff]/97" />
              <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(109,40,217,0.12)_0%,rgba(250,248,255,0.3)_68%)]" />
            </>
          ) : (
            <>
              <div className="absolute inset-0 bg-gradient-to-b from-[#0a0614]/88 via-[#120b24]/70 to-[#090612]/94" />
              <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(124,58,237,0.18)_0%,rgba(9,6,18,0.45)_70%)]" />
            </>
          )}
        </div>

        <div className="relative z-10 mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
          {/* Top Navigation Row */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link
              href="/sessions"
              className={`rmutp-pill-pop inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold backdrop-blur-md transition ${
                isWhitePurple
                  ? "border-[var(--border-strong)] bg-white/85 text-[#4c1d95] hover:bg-white"
                  : "border-white/15 bg-[#120c22]/75 text-white/90 hover:border-[#d8ba8e]/50 hover:text-[#ead6b7]"
              }`}
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {t("กลับไปตารางนัดหมาย & ปฏิทิน", "Back to My Sessions & Calendar")}
            </Link>

            {isParticipant && partner && (
              <button
                type="button"
                onClick={() => {
                  setReportError(null);
                  setReportOpen(true);
                }}
                className={`rmutp-pill-pop inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold backdrop-blur-md transition ${
                  isWhitePurple
                    ? "border-rose-300 bg-rose-50/90 text-rose-700 hover:bg-rose-100"
                    : "border-rose-400/35 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25"
                }`}
              >
                <Flag className="h-3.5 w-3.5" />
                {t("แจ้งปัญหา / รายงานผู้ใช้", "Report Issue / User")}
              </button>
            )}
          </div>

          {/* Editorial Title + Schedule Summary */}
          <div className="mt-6 flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
            <div className="min-w-0 flex-1">
              <p className="rmutp-eyebrow">
                {t(
                  `${BRAND_NAME} • ห้องเรียนรู้พี่สอนน้อง`,
                  `${BRAND_NAME} • PEER SESSION ROOM`
                )}
                {session.skillTag.category
                  ? ` · ${
                      lang === "th" && session.skillTag.category.nameTh
                        ? session.skillTag.category.nameTh
                        : session.skillTag.category.name
                    }`
                  : ""}
              </p>

              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${statusInfo.className}`}
                >
                  {lang === "th" ? statusInfo.labelTh : statusInfo.label}
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-semibold backdrop-blur-md ${
                    isWhitePurple
                      ? "border-[var(--border-strong)] bg-white/85 text-[var(--text-secondary)]"
                      : "border-white/15 bg-[#120c22]/75 text-white/90"
                  }`}
                >
                  {session.mode === "ONLINE" ? (
                    <Video className="h-3.5 w-3.5 text-[var(--accent-secondary)]" />
                  ) : (
                    <MapPin className="h-3.5 w-3.5 text-[var(--gold-eyebrow)]" />
                  )}
                  {session.mode === "ONLINE"
                    ? t("ออนไลน์ (Online)", "ONLINE")
                    : t("ออนไซต์ (On-Site)", "ONSITE")}
                </span>
                {myRole ? (
                  <span
                    className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${
                      myRole === "MENTOR"
                        ? isWhitePurple
                          ? "border-[#d8ba8e]/75 bg-[#fbf4e7] text-[#7c5620]"
                          : "border-[#d8ba8e]/45 bg-[#d8ba8e]/16 text-[#f5e7cf]"
                        : "border-teal-300/60 bg-teal-50 text-teal-800"
                    }`}
                  >
                    {myRole === "MENTOR"
                      ? t("คุณคือพี่เลี้ยง (Mentor)", "You are Mentor")
                      : t("คุณคือผู้เรียน (Learner)", "You are Learner")}
                  </span>
                ) : (
                  <span className="inline-flex items-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1 text-xs font-semibold text-[var(--text-secondary)]">
                    {t("มุมมองผู้ดูแลระบบ (อ่านอย่างเดียว)", "Admin Read-Only View")}
                  </span>
                )}
              </div>

              <h1
                className={`rmutp-heading-editorial mt-3 text-2xl sm:text-3xl lg:text-4xl ${
                  isWhitePurple ? "text-[var(--text-primary)]" : "text-[#ffffff]"
                }`}
              >
                <strong
                  className={
                    isWhitePurple ? "text-[#5b21b6]" : "text-[#ffffff]"
                  }
                >
                  {lang === "th" && session.skillTag.nameTh
                    ? session.skillTag.nameTh
                    : session.skillTag.name}
                </strong>
                {session.skillTag.nameTh && (
                  <span
                    className={`ml-2.5 text-lg font-light sm:text-2xl ${
                      isWhitePurple
                        ? "text-[var(--text-muted)]"
                        : "text-white/75"
                    }`}
                  >
                    (
                    {lang === "th"
                      ? session.skillTag.name
                      : session.skillTag.nameTh}
                    )
                  </span>
                )}
              </h1>
            </div>

            <div
              className={`shrink-0 rounded-2xl border px-4 py-3.5 text-sm backdrop-blur-md ${
                isWhitePurple
                  ? "border-[var(--border-strong)] bg-white/90 text-[var(--text-primary)] shadow-sm"
                  : "border-[#d8ba8e]/30 bg-[#120c22]/80 text-white"
              }`}
            >
              <div className="flex items-center gap-2 font-semibold">
                <Calendar className="h-4 w-4 text-[var(--gold-eyebrow)]" />
                <span>{dateText}</span>
              </div>
              <div
                className={`mt-1 flex items-center gap-2 text-xs ${
                  isWhitePurple
                    ? "text-[var(--text-secondary)]"
                    : "text-white/80"
                }`}
              >
                <Clock className="h-3.5 w-3.5 text-[var(--gold-eyebrow)]" />
                <span>
                  {timeText} ({session.durationMin} {t("นาที", "minutes")})
                </span>
              </div>
            </div>
          </div>

          <div className="rmutp-hairline my-6" />

          {/* Architectural Session Details Bar */}
          <div
            className={`grid gap-4 divide-y rounded-2xl border p-4 backdrop-blur-md sm:grid-cols-2 sm:divide-x sm:divide-y-0 ${
              isWhitePurple
                ? "divide-[var(--border-subtle)] border-[var(--border-subtle)] bg-white/88"
                : "divide-white/10 border-white/12 bg-[#120c22]/75"
            }`}
          >
            <div className="sm:pr-4">
              <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--gold-eyebrow)]">
                {session.mode === "ONLINE"
                  ? t("ลิงก์ห้องเรียนออนไลน์", "ONLINE MEETING LINK")
                  : t("จุดนัดพบบนวิทยาเขต", "ON-CAMPUS MEETING SPOT")}
              </div>
              <div
                className={`mt-1 text-sm font-medium ${
                  isWhitePurple ? "text-[var(--text-primary)]" : "text-white"
                }`}
              >
                {session.locationOrLink ? (
                  isHttpUrl(session.locationOrLink) ? (
                    <a
                      href={session.locationOrLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 break-all text-[var(--accent-secondary)] underline hover:text-[var(--accent-primary-hover)]"
                    >
                      {session.locationOrLink}
                      <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                    </a>
                  ) : (
                    <span>{session.locationOrLink}</span>
                  )
                ) : (
                  <span
                    className={
                      isWhitePurple
                        ? "text-[var(--text-muted)]"
                        : "text-white/60"
                    }
                  >
                    {t(
                      "ยังไม่ได้ระบุ — สามารถตกลงกันในแชทด้านล่าง",
                      "Not specified yet — coordinate in chat below."
                    )}
                  </span>
                )}
              </div>
            </div>

            <div className="pt-3 sm:pl-4 sm:pt-0">
              <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--gold-eyebrow)]">
                {t("หัวข้อที่ต้องการเรียนรู้", "LEARNING TOPIC")}
              </div>
              <p
                className={`mt-1 text-sm ${
                  isWhitePurple
                    ? "text-[var(--text-secondary)]"
                    : "text-white/85"
                }`}
              >
                {session.topicNote ||
                  t(
                    "ติวและแลกเปลี่ยนแนวคิดการเรียนรู้ร่วมกัน",
                    "Peer mentoring & concept walkthrough."
                  )}
              </p>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {/* Learning-Only Integrity Pledge Banner */}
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
                `ข้อตกลงเพื่อการเรียนรู้เท่านั้น (${BRAND_NAME})`,
                `${BRAND_NAME} Learning-Only Agreement`
              )}{" "}
              {session.learningAgreementAccepted
                ? t("(ยอมรับแล้ว ✓)", "(Accepted ✓)")
                : ""}
              :{" "}
            </span>
            {t(
              "เพื่อการเรียนรู้และแนะแนวร่วมกันเท่านั้น — ห้ามรับจ้างทำการบ้าน โกงข้อสอบ หรือทำชิ้นงานแทนกัน",
              ACADEMIC_INTEGRITY_PLEDGE
            )}
          </div>
        </div>

        {pageError && (
          <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            {pageError}
          </div>
        )}

        {actionBanner && (
          <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            {actionBanner}
          </div>
        )}

        {reportResultMsg && (
          <div className="mt-4 rounded-2xl border border-[var(--border-strong)] bg-[var(--accent-soft)] px-4 py-3 text-sm text-[var(--text-primary)]">
            {reportResultMsg}
          </div>
        )}

        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          {/* Left Column: Participants, Status/Check-in Controls, Review Form */}
          <div className="space-y-6 lg:col-span-5">
            {/* Participants & Check-in Status */}
            <section className="rmutp-card-3d rounded-[1.5rem] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
              <p className="rmutp-eyebrow">
                {t("คู่เรียนรู้", "SESSION PARTICIPANTS")}
              </p>
              <h2 className="mt-0.5 text-base font-semibold text-[var(--text-primary)]">
                {t("ผู้เข้าร่วม & สถานะการเช็คอิน", "Participants & Check-In Status")}
              </h2>

              <div className="rmutp-hairline my-4" />

              <div className="space-y-3">
                {[
                  {
                    roleLabel: t("พี่เลี้ยง (Mentor)", "Mentor"),
                    person: session.mentor,
                    checkedIn: session.mentorCheckedIn,
                  },
                  {
                    roleLabel: t("ผู้เรียน (Learner)", "Learner"),
                    person: session.requester,
                    checkedIn: session.requesterCheckedIn,
                  },
                ].map(({ roleLabel, person, checkedIn }) => (
                  <div
                    key={person.id}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--gold-eyebrow)]">
                          {roleLabel}
                          {currentUser?.id === person.id
                            ? t(" · คุณ", " · YOU")
                            : ""}
                        </div>
                        <div className="mt-0.5 text-sm font-bold text-[var(--text-primary)]">
                          {person.displayName}
                        </div>
                        <div className="mt-0.5 text-xs text-[var(--text-secondary)]">
                          {person.major} · {t("ชั้นปีที่", "Year")}{" "}
                          {person.yearLevel}
                        </div>
                        <div className="mt-1 flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                          <span className="font-semibold text-amber-500">
                            ★ {person.avgRating.toFixed(1)}
                          </span>
                          <span>·</span>
                          <span>
                            {Math.round(person.punctualityScore)}%{" "}
                            {t("ตรงต่อเวลา", "punctual")}
                          </span>
                          {person.isFlagged && (
                            <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-semibold text-rose-700">
                              {t("ถูกแจ้งเตือน", "Flagged")}
                            </span>
                          )}
                        </div>
                      </div>

                      <span
                        className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                          checkedIn
                            ? isWhitePurple
                              ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                              : "border-emerald-400/35 bg-emerald-500/18 text-emerald-200"
                            : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-muted)]"
                        }`}
                      >
                        <UserCheck className="h-3 w-3" />
                        {checkedIn
                          ? t("เช็คอินแล้ว", "Checked In")
                          : t("รอเช็คอิน", "Pending Check-In")}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Session Controls */}
            {isParticipant && (
              <section className="rmutp-card-3d rounded-[1.5rem] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
                <p className="rmutp-eyebrow">
                  {t("แผงควบคุมห้องเรียน", "ROOM CONTROLS")}
                </p>
                <h2 className="mt-0.5 text-base font-semibold text-[var(--text-primary)]">
                  {t("การจัดการนัดหมาย & เช็คอิน", "Session & Check-In Controls")}
                </h2>

                <div className="rmutp-hairline my-4" />

                {session.status === "PENDING" && (
                  <div className="space-y-3">
                    {myRole === "MENTOR" ? (
                      <>
                        <div>
                          <label
                            htmlFor="acceptLocation"
                            className="block text-xs font-semibold text-[var(--text-secondary)]"
                          >
                            {session.mode === "ONLINE"
                              ? t(
                                  "ยืนยัน / แก้ไขลิงก์ห้องเรียน (Google Meet / Zoom)",
                                  "Confirm / Update Meeting Link (Google Meet / Zoom)"
                                )
                              : t(
                                  "ยืนยัน / แก้ไขสถานที่นัดพบในวิทยาเขต",
                                  "Confirm / Update Campus Spot"
                                )}
                          </label>
                          <input
                            id="acceptLocation"
                            type="text"
                            value={acceptLocationInput}
                            onChange={(e) =>
                              setAcceptLocationInput(e.target.value)
                            }
                            placeholder={
                              session.mode === "ONLINE"
                                ? "https://meet.google.com/..."
                                : ONSITE_CAMPUS_SPOTS[0]
                            }
                            className="mt-1.5 w-full rounded-xl border border-[var(--input-border)] px-3.5 py-2.5 text-sm"
                          />
                          {session.mode === "ONSITE" && (
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {ONSITE_CAMPUS_SPOTS.map((spot) => (
                                <button
                                  key={spot}
                                  type="button"
                                  onClick={() => setAcceptLocationInput(spot)}
                                  className="rmutp-pill-pop rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)]"
                                >
                                  {spot.split("(")[0].trim()}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>

                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() => void handleSessionAction("ACCEPT")}
                          className="rmutp-btn-gold flex w-full items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold disabled:opacity-50"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          {actionBusy
                            ? t("กำลังดำเนินการ...", "Processing...")
                            : t("ตอบรับนัดหมาย", "Accept Session")}
                        </button>
                      </>
                    ) : (
                      <p className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-900">
                        {t(
                          `กำลังรอให้ ${session.mentor.displayName} ตอบรับนัดหมายนี้ คุณสามารถส่งข้อความคุยในกล่องแชทด้านข้างได้ระหว่างรอ`,
                          `Waiting for ${session.mentor.displayName} to accept this appointment. You can message them in the chat panel while waiting.`
                        )}
                      </p>
                    )}
                  </div>
                )}

                {session.status === "ACCEPTED" && (
                  <div className="space-y-2.5">
                    <button
                      type="button"
                      disabled={actionBusy || myCheckedIn}
                      onClick={() => void handleSessionAction("CHECK_IN")}
                      className={`flex w-full items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold transition ${
                        myCheckedIn
                          ? isWhitePurple
                            ? "cursor-default border border-emerald-300 bg-emerald-50 text-emerald-800"
                            : "cursor-default border border-emerald-400/40 bg-emerald-500/18 text-emerald-200"
                          : "rmutp-btn-gold disabled:opacity-50"
                      }`}
                    >
                      <UserCheck className="h-4 w-4" />
                      {myCheckedIn
                        ? t("คุณเช็คอินแล้ว ✓", "You Checked In ✓")
                        : actionBusy
                          ? t("กำลังเช็คอิน...", "Checking In...")
                          : t("เช็คอินเข้าเรียนตอนนี้", "Check In Now")}
                    </button>

                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() => void handleSessionAction("COMPLETE")}
                      className="rmutp-btn-pop flex w-full items-center justify-center gap-2 rounded-full bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-500 disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      {t("ยืนยันเสร็จสิ้นการเรียน", "Mark Completed")}
                    </button>

                    {!confirmNoShow ? (
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() => setConfirmNoShow(true)}
                        className="rmutp-pill-pop flex w-full items-center justify-center gap-2 rounded-full border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
                      >
                        <UserX className="h-4 w-4" />
                        {t("แจ้งไม่มาตามนัด (No-Show)", "Report No-Show")}
                      </button>
                    ) : (
                      <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-900">
                        <p className="font-semibold">
                          {t(
                            "ยืนยันว่าคู่เรียนไม่มาตามนัด? ระบบจะปรับลดคะแนนความตรงต่อเวลาของอีกฝ่าย",
                            "Confirm partner did not show up? This updates their punctuality score."
                          )}
                        </p>
                        <div className="mt-2.5 flex gap-2">
                          <button
                            type="button"
                            disabled={actionBusy}
                            onClick={() =>
                              void handleSessionAction("MARK_NO_SHOW")
                            }
                            className="rounded-full bg-rose-600 px-3.5 py-1.5 font-semibold text-white hover:bg-rose-500"
                          >
                            {t("ยืนยันไม่มาตามนัด", "Confirm No-Show")}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmNoShow(false)}
                            className="rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-1.5 font-semibold text-[var(--text-primary)]"
                          >
                            {t("ย้อนกลับ", "Back")}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {(session.status === "PENDING" ||
                  session.status === "ACCEPTED") && (
                  <div className="mt-4">
                    <div className="rmutp-hairline mb-4" />
                    {!confirmCancel ? (
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() => setConfirmCancel(true)}
                        className="rmutp-pill-pop flex w-full items-center justify-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] transition hover:bg-[var(--bg-elevated)]"
                      >
                        <XCircle className="h-4 w-4 text-[var(--text-muted)]" />
                        {t("ยกเลิกนัดหมาย", "Cancel Session")}
                      </button>
                    ) : (
                      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5 text-xs text-[var(--text-primary)]">
                        <p className="font-semibold">
                          {t(
                            "คุณแน่ใจหรือไม่ว่าต้องการยกเลิกนัดหมายนี้?",
                            "Are you sure you want to cancel this session?"
                          )}
                        </p>
                        <div className="mt-2.5 flex gap-2">
                          <button
                            type="button"
                            disabled={actionBusy}
                            onClick={() => void handleSessionAction("CANCEL")}
                            className="rounded-full bg-rose-600 px-3.5 py-1.5 font-semibold text-white hover:bg-rose-500"
                          >
                            {t("ยืนยันการยกเลิก", "Yes, Cancel")}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmCancel(false)}
                            className="rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-1.5 font-semibold text-[var(--text-primary)]"
                          >
                            {t("คงนัดหมายไว้", "Keep Session")}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {(session.status === "COMPLETED" ||
                  session.status === "CANCELLED" ||
                  session.status === "NO_SHOW") && (
                  <p className="text-xs text-[var(--text-muted)]">
                    {t("นัดหมายนี้สิ้นสุดสถานะแล้ว", "This session is finalized")} (
                    {lang === "th" ? statusInfo.labelTh : statusInfo.label}).
                  </p>
                )}
              </section>
            )}

            {/* Post-Session Peer Review Form */}
            {session.status === "COMPLETED" && (
              <section className="rmutp-card-3d rounded-[1.5rem] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
                <p className="rmutp-eyebrow">
                  {t("ประเมินผลการเรียนรู้", "POST-SESSION REVIEW")}
                </p>
                <h2 className="mt-0.5 flex items-center gap-2 text-base font-semibold text-[var(--text-primary)]">
                  <Star className="h-4 w-4 text-[var(--gold-eyebrow)]" />
                  {t("ให้คะแนนรีวิวและความตรงต่อเวลา", "Peer Review & Punctuality")}
                </h2>

                <div className="rmutp-hairline my-4" />

                {reviewError && (
                  <div className="mb-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                    {reviewError}
                  </div>
                )}

                {reviewSuccess && (
                  <div className="mb-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                    {reviewSuccess}
                  </div>
                )}

                {isParticipant && !myExistingReview && (
                  <form onSubmit={handleSubmitReview} className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                        {t(
                          "คะแนนการสอน / การเรียนรู้ร่วมกัน (1–5)",
                          "Mentoring / Learning Rating (1–5)"
                        )}
                      </label>
                      <div className="mt-2 flex items-center gap-1.5">
                        {[1, 2, 3, 4, 5].map((value) => (
                          <button
                            key={value}
                            type="button"
                            onClick={() => setRating(value)}
                            className={`rmutp-pill-pop inline-flex h-9 w-9 items-center justify-center rounded-xl border text-sm font-semibold transition ${
                              value <= rating
                                ? "border-[#d8ba8e] bg-[#d8ba8e]/20 text-amber-500"
                                : "border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-muted)]"
                            }`}
                            aria-label={t(`ให้ ${value} ดาว`, `Rate ${value} stars`)}
                          >
                            ★
                          </button>
                        ))}
                        <span className="ml-2 text-xs font-semibold text-[var(--text-primary)]">
                          {rating}/5
                        </span>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                        {t(
                          "คะแนนความตรงต่อเวลา (1–5)",
                          "Punctuality Rating (1–5)"
                        )}
                      </label>
                      <div className="mt-2 flex items-center gap-1.5">
                        {[1, 2, 3, 4, 5].map((value) => (
                          <button
                            key={value}
                            type="button"
                            onClick={() => setPunctualityRating(value)}
                            className={`rmutp-pill-pop inline-flex h-9 w-9 items-center justify-center rounded-xl border text-sm font-semibold transition ${
                              value <= punctualityRating
                                ? isWhitePurple
                                  ? "border-teal-400 bg-teal-50 text-teal-800"
                                  : "border-teal-400/50 bg-teal-500/20 text-teal-200"
                                : "border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-muted)]"
                            }`}
                            aria-label={t(
                              `ความตรงต่อเวลา ${value} จาก 5`,
                              `Punctuality ${value} out of 5`
                            )}
                          >
                            {value}
                          </button>
                        ))}
                        <span className="ml-2 text-xs font-semibold text-[var(--text-primary)]">
                          {punctualityRating}/5
                        </span>
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="reviewComment"
                        className="block text-xs font-semibold text-[var(--text-secondary)]"
                      >
                        {t("ความคิดเห็นเพิ่มเติม", "Feedback Comment")}
                      </label>
                      <textarea
                        id="reviewComment"
                        rows={3}
                        value={reviewComment}
                        onChange={(e) => setReviewComment(e.target.value)}
                        placeholder={t(
                          "แบ่งปันประสบการณ์การเรียนรู้ร่วมกันในครั้งนี้...",
                          "Share how this peer learning session went..."
                        )}
                        className="mt-1.5 w-full rounded-xl border border-[var(--input-border)] px-3.5 py-2.5 text-sm"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={reviewSubmitting}
                      className="rmutp-btn-gold w-full rounded-full px-5 py-2.5 text-sm font-semibold disabled:opacity-50"
                    >
                      {reviewSubmitting
                        ? t("กำลังส่งรีวิว...", "Submitting...")
                        : t("ส่งคะแนนรีวิว", "Submit Peer Review")}
                    </button>
                  </form>
                )}

                {session.reviews.length > 0 && (
                  <div className="mt-4 space-y-2.5">
                    <div className="rmutp-hairline mb-4" />
                    <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--gold-eyebrow)]">
                      {t("รีวิวที่ส่งแล้ว", "SUBMITTED REVIEWS")} (
                      {session.reviews.length})
                    </div>
                    {session.reviews.map((rev) => (
                      <div
                        key={rev.id}
                        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-[var(--text-primary)]">
                            {rev.reviewer.displayName} →{" "}
                            {rev.targetUser.displayName}
                          </span>
                          <span className="font-semibold text-amber-500">
                            ★ {rev.rating}/5 · {t("ตรงต่อเวลา", "Punctuality")}{" "}
                            {rev.punctualityRating}/5
                          </span>
                        </div>
                        {rev.comment && (
                          <p className="mt-1.5 leading-relaxed text-[var(--text-secondary)]">
                            {rev.comment}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}
          </div>

          {/* Right Column: Live In-App Web Chat */}
          <section className="rmutp-card-3d flex h-[620px] flex-col overflow-hidden rounded-[1.5rem] border border-[var(--border-subtle)] bg-[var(--bg-surface)] lg:col-span-7">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#d8ba8e]/40 bg-[var(--accent-soft)] text-[var(--gold-eyebrow)]">
                  <MessageSquare className="h-5 w-5" />
                </div>
                <div>
                  <p className="rmutp-eyebrow">
                    {t("ห้องสนทนาสด", "LIVE SESSION CHAT")}
                  </p>
                  <h2 className="text-base font-semibold text-[var(--text-primary)]">
                    {t(
                      "แชทนัดหมายและแลกเปลี่ยนความรู้",
                      "In-App Session Chat"
                    )}
                  </h2>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    {t(
                      "อัปเดตอัตโนมัติทุก 4 วินาที · ป้องกันโดยตัวกรองความซื่อสัตย์ทางวิชาการ",
                      "Auto-updates every 4 seconds · Protected by Academic Integrity filter"
                    )}
                  </p>
                </div>
              </div>
              <span
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold ${
                  isWhitePurple
                    ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                    : "border-emerald-400/35 bg-emerald-500/16 text-emerald-200"
                }`}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                {t("สด", "Live")}
              </span>
            </div>

            {/* Messages List */}
            <div
              className={`flex-1 space-y-3.5 overflow-y-auto p-5 ${
                isWhitePurple ? "bg-[#f6f3ff]/80" : "bg-[#0d0a1a]/90"
              }`}
            >
              {messages.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center text-[var(--text-muted)]">
                  <MessageSquare className="h-10 w-10 text-[var(--gold-eyebrow)] opacity-60" />
                  <p className="mt-2.5 text-sm font-semibold text-[var(--text-primary)]">
                    {t("ยังไม่มีข้อความในห้องแชท", "No messages yet")}
                  </p>
                  <p className="mt-1 max-w-xs text-xs text-[var(--text-secondary)]">
                    {t(
                      "ทักทาย แจ้งเป้าหมายการเรียน หรือนัดแนะลิงก์/สถานที่พบกับคู่เรียนได้เลย",
                      "Say hello, share study goals, or coordinate the meeting spot / link with your peer."
                    )}
                  </p>
                </div>
              ) : (
                messages.map((msg) => {
                  const isMine = currentUser?.id === msg.senderId;
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${
                        isMine ? "items-end" : "items-start"
                      }`}
                    >
                      <div className="mb-1 flex items-center gap-2 text-[11px] text-[var(--text-muted)]">
                        <span className="font-semibold text-[var(--text-secondary)]">
                          {msg.sender.displayName}
                        </span>
                        <span>{formatMessageTime(msg.createdAt, lang)}</span>
                      </div>
                      <div
                        className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed shadow-xs ${
                          isMine
                            ? isWhitePurple
                              ? "rounded-tr-xs bg-[#5b21b6] text-[#ffffff]"
                              : "rounded-tr-xs border border-violet-400/35 bg-[#6d28d9] text-[#faf8ff]"
                            : isWhitePurple
                              ? "rounded-tl-xs border border-[var(--border-strong)] bg-[#ffffff] text-[#1e1338]"
                              : "rounded-tl-xs border border-violet-300/20 bg-[#1f1a36] text-[#f5f3ff]"
                        }`}
                      >
                        <p className="whitespace-pre-wrap break-words">
                          {msg.content}
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={chatBottomRef} />
            </div>

            {/* Integrity Warning Banner if message blocked */}
            {chatWarning && (
              <div className="mx-4 mt-3 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
                <div className="flex-1">{chatWarning}</div>
                <button
                  type="button"
                  onClick={() => setChatWarning(null)}
                  aria-label={t("ปิดคำเตือน", "Dismiss warning")}
                  className="text-rose-600 hover:opacity-80"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            {/* Chat Composer */}
            {isParticipant ? (
              <form
                onSubmit={handleSendMessage}
                className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
              >
                <div className="flex items-center gap-2.5">
                  <input
                    type="text"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder={t(
                      "พิมพ์ข้อความ (ถามแนวคิด นัดหมายเช็คอิน หรือส่งลิงก์ห้องเรียน)...",
                      "Type a message (concept questions, schedule check-in, link)..."
                    )}
                    disabled={chatSending}
                    className="flex-1 rounded-full border border-[var(--input-border)] px-4 py-2.5 text-sm disabled:opacity-60"
                  />
                  <button
                    type="submit"
                    disabled={chatSending || !chatInput.trim()}
                    className="rmutp-btn-gold inline-flex shrink-0 items-center gap-1.5 rounded-full px-5 py-2.5 text-sm font-semibold disabled:opacity-50"
                  >
                    <Send className="h-4 w-4" />
                    <span>
                      {chatSending
                        ? t("กำลังส่ง...", "Sending...")
                        : t("ส่งข้อความ", "Send")}
                    </span>
                  </button>
                </div>
              </form>
            ) : (
              <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-5 py-3 text-xs text-[var(--text-muted)]">
                {t(
                  "ปิดการส่งข้อความในมุมมองผู้ดูแลระบบ (อ่านอย่างเดียว)",
                  "Chat composer is disabled in admin read-only view."
                )}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Report Issue / User Modal */}
      {reportOpen && partner && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="report-modal-title"
        >
          <div
            className={`w-full max-w-md rounded-[1.75rem] border p-6 shadow-2xl ${
              isWhitePurple
                ? "border-[var(--border-strong)] bg-[#ffffff] text-[#1e1338]"
                : "border-[var(--border-strong)] bg-[#151127] text-[#f5f3ff]"
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="rmutp-eyebrow">
                  {t("ความปลอดภัยและจริยธรรม", "SAFETY & INTEGRITY")}
                </p>
                <h2
                  id="report-modal-title"
                  className="mt-1 flex items-center gap-2 text-lg font-bold text-[var(--text-primary)]"
                >
                  <Flag className="h-5 w-5 text-rose-500" />
                  {t("แจ้งปัญหา / รายงานผู้ใช้", "Report Issue / User")}
                </h2>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                  {t("ผู้ถูกรายงาน:", "Reporting participant:")}{" "}
                  <strong className="text-[var(--text-primary)]">
                    {partner.displayName}
                  </strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                aria-label={t("ปิดหน้าต่าง", "Close modal")}
                className="rounded-full p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="rmutp-hairline my-4" />

            {reportError && (
              <div className="mb-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                {reportError}
              </div>
            )}

            <form onSubmit={handleSubmitReport} className="space-y-4">
              <div>
                <label
                  htmlFor="reportReason"
                  className="block text-xs font-semibold text-[var(--text-secondary)]"
                >
                  {t("สาเหตุที่แจ้งรายงาน", "Reason")}
                </label>
                <select
                  id="reportReason"
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[var(--input-border)] px-3.5 py-2.5 text-sm"
                >
                  <option value="NO_SHOW_OR_LATE">
                    {t(
                      "ไม่มาตามนัดหรือมาสายซ้ำซาก",
                      "No-Show or Repeated Lateness"
                    )}
                  </option>
                  <option value="HOMEWORK_FOR_HIRE">
                    {t(
                      "ชวนจ้างทำการบ้าน/ข้อสอบ (ผิดจริยธรรมทางวิชาการ)",
                      "Homework-for-Hire / Academic Dishonesty"
                    )}
                  </option>
                  <option value="INAPPROPRIATE_BEHAVIOR">
                    {t(
                      "พฤติกรรมไม่เหมาะสมหรือคุกคาม",
                      "Inappropriate Behavior or Harassment"
                    )}
                  </option>
                  <option value="OTHER">{t("ปัญหาอื่นๆ", "Other Issue")}</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="reportDetails"
                  className="block text-xs font-semibold text-[var(--text-secondary)]"
                >
                  {t("รายละเอียดเพิ่มเติม", "Details")}
                </label>
                <textarea
                  id="reportDetails"
                  rows={4}
                  required
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value)}
                  placeholder={t(
                    "อธิบายเหตุการณ์ที่เกิดขึ้นเพื่อให้ผู้ดูแลระบบ RMUTP ตรวจสอบ...",
                    "Describe what happened so RMUTP moderators can review..."
                  )}
                  className="mt-1.5 w-full rounded-xl border border-[var(--input-border)] px-3.5 py-2.5 text-sm"
                />
              </div>

              <div className="rmutp-hairline" />

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setReportOpen(false)}
                  className="rmutp-pill-pop rounded-full border border-[var(--border-strong)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                >
                  {t("ยกเลิก", "Cancel")}
                </button>
                <button
                  type="submit"
                  disabled={reportSubmitting}
                  className="rmutp-btn-pop rounded-full bg-rose-600 px-5 py-2 text-sm font-semibold text-white hover:bg-rose-500 disabled:opacity-50"
                >
                  {reportSubmitting
                    ? t("กำลังส่ง...", "Submitting...")
                    : t("ส่งรายงาน", "Submit Report")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
