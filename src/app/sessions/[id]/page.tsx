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

function formatDateTime(iso: string, durationMin: number): {
  dateText: string;
  timeText: string;
} {
  const start = new Date(iso);
  const end = new Date(start.getTime() + durationMin * 60_000);
  const dateText = start.toLocaleDateString("en-GB", {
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

function formatMessageTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

function isHttpUrl(value: string): boolean {
  return /^https?:\/\//i.test(value.trim());
}

export default function SessionDetailPage() {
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
        setPageError(sessionData.error ?? "Failed to load session.");
        return;
      }

      setAuthState("ok");
      setSession(sessionData.session);
      setMessages(sessionData.session.messages ?? []);
      setAcceptLocationInput(sessionData.session.locationOrLink ?? "");
    } catch {
      setPageError("Network error while loading session room.");
    } finally {
      setLoading(false);
    }
  }, [sessionId]);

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
        setPageError(data.error ?? "Failed to perform action.");
        return;
      }

      setConfirmNoShow(false);
      setConfirmCancel(false);

      const messagesMap: Record<typeof action, string> = {
        ACCEPT: "Session accepted! Both participants can now check in when ready.",
        CANCEL: "Session has been cancelled.",
        CHECK_IN: "Check-in recorded successfully.",
        COMPLETE:
          "Session marked as completed! You can now submit your peer review below.",
        MARK_NO_SHOW: data.targetAutoFlagged
          ? "No-show recorded. Partner's punctuality score was updated and their account was auto-flagged for moderation review."
          : "No-show recorded and partner's punctuality score updated.",
      };
      setActionBanner(messagesMap[action]);
      await loadRoomData();
    } catch {
      setPageError("Network error while updating session.");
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
        setChatWarning(data.error ?? "Message could not be sent.");
        return;
      }

      setChatInput("");
      if (data.message) {
        setMessages((prev) => [...prev, data.message!]);
      } else {
        await fetchLatestMessages();
      }
    } catch {
      setChatWarning("Network error while sending message.");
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
        setReviewError(data.error ?? "Failed to submit review.");
        return;
      }

      setReviewSuccess(
        data.targetAutoFlagged
          ? "Review submitted! Thank you for helping keep RMUTP Sci-ExchengeSkill accountable (account flagged for admin review due to rating/punctuality thresholds)."
          : "Review submitted! Partner rating and punctuality score updated."
      );
      setReviewComment("");
      await loadRoomData();
    } catch {
      setReviewError("Network error while submitting review.");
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
        setReportError(data.error ?? "Failed to submit report.");
        return;
      }

      setReportResultMsg(
        data.autoFlagged
          ? "Report submitted. Our rule engine automatically flagged this user for moderator review."
          : "Report submitted to RMUTP moderators. Thank you for keeping our community safe."
      );
      setReportDetails("");
      setReportOpen(false);
      await loadRoomData();
    } catch {
      setReportError("Network error while submitting report.");
    } finally {
      setReportSubmitting(false);
    }
  }

  if (loading) {
    return (
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <div className="h-7 w-64 animate-pulse rounded bg-slate-200" />
          <div className="mt-6 grid gap-6 lg:grid-cols-12">
            <div className="h-72 animate-pulse rounded-xl bg-slate-100 lg:col-span-5" />
            <div className="h-72 animate-pulse rounded-xl bg-slate-100 lg:col-span-7" />
          </div>
        </div>
      </main>
    );
  }

  if (authState === "unauthenticated") {
    return (
      <main className="mx-auto max-w-2xl px-4 py-14 sm:px-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <ShieldAlert className="mx-auto h-12 w-12 text-blue-800" />
          <h1 className="mt-4 text-2xl font-bold text-slate-900">
            Sign in required
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            กรุณาเข้าสู่ระบบเพื่อเข้าห้องนัดหมาย แชท และเช็คอินใน {BRAND_NAME}
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link
              href="/login"
              className="rounded-xl bg-[#1e3a8a] px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-900"
            >
              Sign In
            </Link>
            <Link
              href="/sessions"
              className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Back to Sessions
            </Link>
          </div>
        </div>
      </main>
    );
  }

  if (authState === "forbidden" || authState === "not_found" || !session) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-14 sm:px-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <AlertTriangle className="mx-auto h-12 w-12 text-amber-600" />
          <h1 className="mt-4 text-2xl font-bold text-slate-900">
            {authState === "forbidden"
              ? "Access Restricted"
              : "Session Not Found"}
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            {pageError ??
              (authState === "forbidden"
                ? "Only the participating learner, mentor, or an admin can view this session room."
                : "This mentoring session does not exist or has been removed.")}
          </p>
          <div className="mt-6">
            <Link
              href="/sessions"
              className="inline-flex items-center gap-2 rounded-xl bg-[#1e3a8a] px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-900"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to My Sessions
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const statusInfo = STATUS_STYLE[session.status];
  const { dateText, timeText } = formatDateTime(
    session.scheduledStart,
    session.durationMin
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
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/sessions"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 transition hover:text-blue-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to My Sessions &amp; Calendar
        </Link>

        {isParticipant && partner && (
          <button
            type="button"
            onClick={() => {
              setReportError(null);
              setReportOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
          >
            <Flag className="h-3.5 w-3.5" />
            Report Issue / User
          </button>
        )}
      </div>

      {/* Header Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${statusInfo.className}`}
              >
                {statusInfo.label} · {statusInfo.labelTh}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700">
                {session.mode === "ONLINE" ? (
                  <Video className="h-3.5 w-3.5 text-blue-700" />
                ) : (
                  <MapPin className="h-3.5 w-3.5 text-teal-700" />
                )}
                {session.mode}
              </span>
              {myRole ? (
                <span className="inline-flex items-center rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800">
                  You are {myRole === "MENTOR" ? "Mentor (พี่เลี้ยง)" : "Learner (ผู้เรียน)"}
                </span>
              ) : (
                <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                  Admin Read-Only View
                </span>
              )}
            </div>

            <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900">
              {session.skillTag.name}
              {session.skillTag.nameTh && (
                <span className="ml-2 text-base font-medium text-slate-500">
                  ({session.skillTag.nameTh})
                </span>
              )}
            </h1>
            {session.skillTag.category && (
              <p className="mt-0.5 text-xs font-medium text-slate-500">
                Category: {session.skillTag.category.name}
              </p>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm">
            <div className="flex items-center gap-2 font-semibold text-slate-900">
              <Calendar className="h-4 w-4 text-blue-800" />
              {dateText}
            </div>
            <div className="mt-1 flex items-center gap-2 text-xs text-slate-600">
              <Clock className="h-3.5 w-3.5 text-teal-700" />
              {timeText} ({session.durationMin} minutes)
            </div>
          </div>
        </div>

        {/* Location / Link + Topic */}
        <div className="mt-5 grid gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              {session.mode === "ONLINE"
                ? "Online Meeting Link / ลิงก์ห้องเรียน"
                : "On-Campus Meeting Spot / จุดนัดพบบนวิทยาเขต"}
            </div>
            <div className="mt-1 text-sm font-medium text-slate-900">
              {session.locationOrLink ? (
                isHttpUrl(session.locationOrLink) ? (
                  <a
                    href={session.locationOrLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 break-all text-blue-800 underline hover:text-blue-950"
                  >
                    {session.locationOrLink}
                    <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                  </a>
                ) : (
                  <span>{session.locationOrLink}</span>
                )
              ) : (
                <span className="text-slate-500">
                  Not specified yet — coordinate in chat below.
                </span>
              )}
            </div>
          </div>

          <div>
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Learning Topic / หัวข้อที่ต้องการเรียนรู้
            </div>
            <p className="mt-1 text-sm text-slate-800">
              {session.topicNote || "Peer mentoring & concept walkthrough."}
            </p>
          </div>
        </div>

        {/* Learning-Only Integrity Pledge Banner */}
        <div className="mt-4 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 sm:text-sm">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <div>
            <span className="font-semibold">
              {BRAND_NAME} Learning-Only Agreement{" "}
              {session.learningAgreementAccepted ? "(Accepted ✓)" : ""}:{" "}
            </span>
            {ACADEMIC_INTEGRITY_PLEDGE}
          </div>
        </div>
      </section>

      {pageError && (
        <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {pageError}
        </div>
      )}

      {actionBanner && (
        <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {actionBanner}
        </div>
      )}

      {reportResultMsg && (
        <div className="mt-4 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900">
          {reportResultMsg}
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        {/* Left Column: Participants, Status/Check-in Controls, Review Form */}
        <div className="space-y-6 lg:col-span-5">
          {/* Participants & Check-in Status */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-base font-semibold text-slate-900">
              Participants &amp; Check-In Status
            </h2>

            <div className="mt-4 space-y-3">
              {[
                {
                  roleLabel: "Mentor (พี่เลี้ยง)",
                  person: session.mentor,
                  checkedIn: session.mentorCheckedIn,
                },
                {
                  roleLabel: "Learner (ผู้เรียน)",
                  person: session.requester,
                  checkedIn: session.requesterCheckedIn,
                },
              ].map(({ roleLabel, person, checkedIn }) => (
                <div
                  key={person.id}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                        {roleLabel}
                        {currentUser?.id === person.id ? " · You" : ""}
                      </div>
                      <div className="mt-0.5 text-sm font-bold text-slate-900">
                        {person.displayName}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-600">
                        {person.major} · Year {person.yearLevel}
                      </div>
                      <div className="mt-1 flex items-center gap-2 text-xs text-slate-600">
                        <span>★ {person.avgRating.toFixed(1)}</span>
                        <span>·</span>
                        <span>
                          {Math.round(person.punctualityScore)}% punctual
                        </span>
                        {person.isFlagged && (
                          <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-semibold text-rose-700">
                            Flagged
                          </span>
                        )}
                      </div>
                    </div>

                    <span
                      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                        checkedIn
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-slate-200 text-slate-600"
                      }`}
                    >
                      <UserCheck className="h-3 w-3" />
                      {checkedIn ? "Checked In" : "Pending Check-In"}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Session Controls */}
          {isParticipant && (
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-base font-semibold text-slate-900">
                Session &amp; Check-In Controls
              </h2>

              {session.status === "PENDING" && (
                <div className="mt-4 space-y-3">
                  {myRole === "MENTOR" ? (
                    <>
                      <div>
                        <label
                          htmlFor="acceptLocation"
                          className="block text-xs font-semibold text-slate-700"
                        >
                          Confirm / Update{" "}
                          {session.mode === "ONLINE"
                            ? "Meeting Link (Google Meet / Zoom)"
                            : "Campus Spot"}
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
                          className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-blue-700 focus:outline-none"
                        />
                        {session.mode === "ONSITE" && (
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {ONSITE_CAMPUS_SPOTS.map((spot) => (
                              <button
                                key={spot}
                                type="button"
                                onClick={() => setAcceptLocationInput(spot)}
                                className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] text-slate-700 hover:bg-slate-100"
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
                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:opacity-50"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        {actionBusy ? "Processing..." : "Accept Session"}
                      </button>
                    </>
                  ) : (
                    <p className="rounded-xl bg-amber-50 p-3 text-xs text-amber-900">
                      Waiting for {session.mentor.displayName} to accept this
                      appointment. You can message them in the chat panel while
                      waiting.
                    </p>
                  )}
                </div>
              )}

              {session.status === "ACCEPTED" && (
                <div className="mt-4 space-y-2.5">
                  <button
                    type="button"
                    disabled={actionBusy || myCheckedIn}
                    onClick={() => void handleSessionAction("CHECK_IN")}
                    className={`flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
                      myCheckedIn
                        ? "cursor-default border border-emerald-200 bg-emerald-50 text-emerald-800"
                        : "bg-[#1e3a8a] text-white hover:bg-blue-900 disabled:opacity-50"
                    }`}
                  >
                    <UserCheck className="h-4 w-4" />
                    {myCheckedIn
                      ? "You Checked In ✓"
                      : actionBusy
                        ? "Checking In..."
                        : "Check In Now"}
                  </button>

                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => void handleSessionAction("COMPLETE")}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Mark Completed
                  </button>

                  {!confirmNoShow ? (
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() => setConfirmNoShow(true)}
                      className="flex w-full items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
                    >
                      <UserX className="h-4 w-4" />
                      Report No-Show
                    </button>
                  ) : (
                    <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900">
                      <p className="font-semibold">
                        Confirm partner did not show up? This updates their
                        punctuality score.
                      </p>
                      <div className="mt-2 flex gap-2">
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() =>
                            void handleSessionAction("MARK_NO_SHOW")
                          }
                          className="rounded-lg bg-rose-700 px-3 py-1.5 font-semibold text-white hover:bg-rose-800"
                        >
                          Confirm No-Show
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmNoShow(false)}
                          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-700"
                        >
                          Back
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {(session.status === "PENDING" ||
                session.status === "ACCEPTED") && (
                <div className="mt-3 border-t border-slate-100 pt-3">
                  {!confirmCancel ? (
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() => setConfirmCancel(true)}
                      className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                    >
                      <XCircle className="h-4 w-4 text-slate-500" />
                      Cancel Session
                    </button>
                  ) : (
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-800">
                      <p className="font-semibold">
                        Are you sure you want to cancel this session?
                      </p>
                      <div className="mt-2 flex gap-2">
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() => void handleSessionAction("CANCEL")}
                          className="rounded-lg bg-slate-800 px-3 py-1.5 font-semibold text-white hover:bg-slate-900"
                        >
                          Yes, Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmCancel(false)}
                          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-700"
                        >
                          Keep Session
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {(session.status === "COMPLETED" ||
                session.status === "CANCELLED" ||
                session.status === "NO_SHOW") && (
                <p className="mt-3 text-xs text-slate-500">
                  This session is finalized ({statusInfo.label}).
                </p>
              )}
            </section>
          )}

          {/* Post-Session Peer Review Form */}
          {session.status === "COMPLETED" && (
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
                <Star className="h-4 w-4 text-amber-500" />
                Peer Review &amp; Punctuality
              </h2>

              {reviewError && (
                <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                  {reviewError}
                </div>
              )}

              {reviewSuccess && (
                <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                  {reviewSuccess}
                </div>
              )}

              {isParticipant && !myExistingReview && (
                <form onSubmit={handleSubmitReview} className="mt-4 space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Mentoring / Learning Rating (1–5)
                    </label>
                    <div className="mt-1.5 flex items-center gap-1.5">
                      {[1, 2, 3, 4, 5].map((value) => (
                        <button
                          key={value}
                          type="button"
                          onClick={() => setRating(value)}
                          className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border text-sm font-semibold transition ${
                            value <= rating
                              ? "border-amber-300 bg-amber-50 text-amber-600"
                              : "border-slate-200 bg-white text-slate-400"
                          }`}
                          aria-label={`Rate ${value} stars`}
                        >
                          ★
                        </button>
                      ))}
                      <span className="ml-2 text-xs font-medium text-slate-600">
                        {rating}/5
                      </span>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Punctuality Rating (ความตรงต่อเวลา 1–5)
                    </label>
                    <div className="mt-1.5 flex items-center gap-1.5">
                      {[1, 2, 3, 4, 5].map((value) => (
                        <button
                          key={value}
                          type="button"
                          onClick={() => setPunctualityRating(value)}
                          className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border text-sm font-semibold transition ${
                            value <= punctualityRating
                              ? "border-teal-300 bg-teal-50 text-teal-700"
                              : "border-slate-200 bg-white text-slate-400"
                          }`}
                          aria-label={`Punctuality ${value} out of 5`}
                        >
                          {value}
                        </button>
                      ))}
                      <span className="ml-2 text-xs font-medium text-slate-600">
                        {punctualityRating}/5
                      </span>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="reviewComment"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Feedback Comment (ความคิดเห็นเพิ่มเติม)
                    </label>
                    <textarea
                      id="reviewComment"
                      rows={3}
                      value={reviewComment}
                      onChange={(e) => setReviewComment(e.target.value)}
                      placeholder="Share how this peer learning session went..."
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-blue-700 focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={reviewSubmitting}
                    className="w-full rounded-xl bg-[#1e3a8a] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-900 disabled:opacity-50"
                  >
                    {reviewSubmitting ? "Submitting..." : "Submit Peer Review"}
                  </button>
                </form>
              )}

              {session.reviews.length > 0 && (
                <div className="mt-4 space-y-2.5 border-t border-slate-100 pt-4">
                  <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Submitted Reviews ({session.reviews.length})
                  </div>
                  {session.reviews.map((rev) => (
                    <div
                      key={rev.id}
                      className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-900">
                          {rev.reviewer.displayName} →{" "}
                          {rev.targetUser.displayName}
                        </span>
                        <span className="font-semibold text-amber-600">
                          ★ {rev.rating}/5 · Punctuality {rev.punctualityRating}
                          /5
                        </span>
                      </div>
                      {rev.comment && (
                        <p className="mt-1 text-slate-700">{rev.comment}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
        </div>

        {/* Right Column: Live In-App Web Chat */}
        <section className="flex h-[600px] flex-col rounded-2xl border border-slate-200 bg-white shadow-sm lg:col-span-7">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <div className="flex items-center gap-2">
              <MessageSquare className="h-5 w-5 text-[#1e3a8a]" />
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  In-App Session Chat / แชทนัดหมายและแลกเปลี่ยนความรู้
                </h2>
                <p className="text-xs text-slate-500">
                  Auto-updates every 4 seconds · Protected by Academic Integrity
                  filter
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              Live
            </span>
          </div>

          {/* Messages List */}
          <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50/70 p-5">
            {messages.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center text-center text-slate-500">
                <MessageSquare className="h-10 w-10 text-slate-300" />
                <p className="mt-2 text-sm font-medium text-slate-700">
                  No messages yet
                </p>
                <p className="mt-1 max-w-xs text-xs text-slate-500">
                  Say hello, share study goals, or coordinate the meeting spot /
                  link with your peer.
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
                    <div className="mb-1 flex items-center gap-2 text-[11px] text-slate-500">
                      <span className="font-semibold text-slate-700">
                        {msg.sender.displayName}
                      </span>
                      <span>{formatMessageTime(msg.createdAt)}</span>
                    </div>
                    <div
                      className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-sm shadow-xs ${
                        isMine
                          ? "rounded-tr-xs bg-[#1e3a8a] text-white"
                          : "rounded-tl-xs border border-slate-200 bg-white text-slate-800"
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
                aria-label="Dismiss warning"
                className="text-rose-600 hover:text-rose-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* Chat Composer */}
          {isParticipant ? (
            <form
              onSubmit={handleSendMessage}
              className="border-t border-slate-200 bg-white p-4"
            >
              <div className="flex gap-2">
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Type a message (concept questions, schedule check-in, link)..."
                  disabled={chatSending}
                  className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-700 focus:outline-none disabled:bg-slate-50"
                />
                <button
                  type="submit"
                  disabled={chatSending || !chatInput.trim()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#1e3a8a] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-900 disabled:opacity-50"
                >
                  <Send className="h-4 w-4" />
                  {chatSending ? "Sending..." : "Send"}
                </button>
              </div>
            </form>
          ) : (
            <div className="border-t border-slate-200 bg-slate-50 px-5 py-3 text-xs text-slate-500">
              Chat composer is disabled in admin read-only view.
            </div>
          )}
        </section>
      </div>

      {/* Report Issue / User Modal */}
      {reportOpen && partner && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="report-modal-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id="report-modal-title"
                  className="flex items-center gap-2 text-lg font-bold text-slate-900"
                >
                  <Flag className="h-5 w-5 text-rose-600" />
                  Report Issue / User
                </h2>
                <p className="mt-0.5 text-xs text-slate-600">
                  Reporting participant:{" "}
                  <strong>{partner.displayName}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                aria-label="Close modal"
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {reportError && (
              <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                {reportError}
              </div>
            )}

            <form onSubmit={handleSubmitReport} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="reportReason"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Reason / สาเหตุที่แจ้ง
                </label>
                <select
                  id="reportReason"
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-700 focus:outline-none"
                >
                  <option value="NO_SHOW_OR_LATE">
                    No-Show or Repeated Lateness (ไม่มาตามนัด/มาสาย)
                  </option>
                  <option value="HOMEWORK_FOR_HIRE">
                    Homework-for-Hire / Academic Dishonesty (ชวนจ้างทำการบ้าน/ข้อสอบ)
                  </option>
                  <option value="INAPPROPRIATE_BEHAVIOR">
                    Inappropriate Behavior or Harassment (พฤติกรรมไม่เหมาะสม)
                  </option>
                  <option value="OTHER">Other Issue (ปัญหาอื่นๆ)</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="reportDetails"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Details / รายละเอียดเพิ่มเติม
                </label>
                <textarea
                  id="reportDetails"
                  rows={4}
                  required
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value)}
                  placeholder="Describe what happened so RMUTP moderators can review..."
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-blue-700 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setReportOpen(false)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={reportSubmitting}
                  className="rounded-xl bg-rose-700 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-800 disabled:opacity-50"
                >
                  {reportSubmitting ? "Submitting..." : "Submit Report"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
