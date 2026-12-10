"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  Award,
  CheckCircle2,
  CircleDot,
  Flag,
  MessageSquare,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Star,
  ThumbsUp,
  X,
} from "lucide-react";
import { usePreferences } from "@/components/PreferencesProvider";
import type { AppLanguage } from "@/lib/i18n";
import { detectsHomeworkForHireText } from "@/lib/rules";
import { ACADEMIC_INTEGRITY_PLEDGE, BRAND_NAME } from "@/lib/skills";

interface VerifiedSkillBadge {
  skillTagId: string;
  isVerified: boolean;
  verifiedScore: number | null;
  level: string;
}

interface CommentItem {
  id: string;
  postId: string;
  authorId: string;
  body: string;
  isHelpful: boolean;
  createdAt: string;
  author: {
    id: string;
    displayName: string;
    major: string;
    yearLevel: number;
    avgRating: number;
    userSkills: VerifiedSkillBadge[];
  };
}

interface PostDetail {
  id: string;
  authorId: string;
  skillTagId: string;
  title: string;
  body: string;
  isResolved: boolean;
  createdAt: string;
  updatedAt: string;
  author: {
    id: string;
    displayName: string;
    major: string;
    yearLevel: number;
    avgRating: number;
  };
  skillTag: {
    id: string;
    slug: string;
    name: string;
    nameTh: string | null;
  };
  comments: CommentItem[];
}

interface CurrentUserSummary {
  id: string;
  displayName: string;
  role: "STUDENT" | "ADMIN";
}

function formatDateTime(iso: string, lang: AppLanguage): string {
  try {
    return new Date(iso).toLocaleString(lang === "th" ? "th-TH" : "en-GB", {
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

export default function QnAThreadDetailPage() {
  const { lang, theme, t } = usePreferences();
  const isWhitePurple = theme === "white-purple";
  const params = useParams<{ id: string }>();
  const postId = params?.id ?? "";

  const [post, setPost] = useState<PostDetail | null>(null);
  const [currentUser, setCurrentUser] = useState<CurrentUserSummary | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [notFound, setNotFound] = useState<boolean>(false);
  const [pageError, setPageError] = useState<string | null>(null);

  // Reply state
  const [replyBody, setReplyBody] = useState<string>("");
  const [replySubmitting, setReplySubmitting] = useState<boolean>(false);
  const [replyError, setReplyError] = useState<string | null>(null);
  const [togglingResolved, setTogglingResolved] = useState<boolean>(false);
  const [togglingCommentId, setTogglingCommentId] = useState<string | null>(null);

  // Report modal state
  const [reportOpen, setReportOpen] = useState<boolean>(false);
  const [reportReason, setReportReason] = useState<string>("HOMEWORK_FOR_HIRE");
  const [reportDetails, setReportDetails] = useState<string>("");
  const [reportSubmitting, setReportSubmitting] = useState<boolean>(false);
  const [reportError, setReportError] = useState<string | null>(null);
  const [reportSuccess, setReportSuccess] = useState<string | null>(null);

  const liveReplyFlagged = useMemo(() => {
    const trimmed = replyBody.trim();
    return trimmed.length > 0 && detectsHomeworkForHireText(trimmed);
  }, [replyBody]);

  const loadThread = useCallback(async () => {
    if (!postId) return;
    setLoading(true);
    setPageError(null);
    setNotFound(false);

    try {
      const [postRes, meRes] = await Promise.all([
        fetch(`/api/qna/${postId}`, { cache: "no-store" }),
        fetch("/api/auth/me", { cache: "no-store" }),
      ]);

      if (meRes.ok) {
        const meData = (await meRes.json()) as {
          user?: CurrentUserSummary | null;
        };
        setCurrentUser(meData.user ?? null);
      }

      if (postRes.status === 404) {
        setNotFound(true);
        setPost(null);
        return;
      }

      const data = (await postRes.json()) as {
        post?: PostDetail;
        error?: string;
      };

      if (!postRes.ok || !data.post) {
        setPageError(
          data.error ??
            t("ไม่สามารถโหลดกระทู้ถาม-ตอบได้", "Failed to load Q&A thread.")
        );
        return;
      }

      setPost(data.post);
    } catch {
      setPageError(
        t(
          "เกิดข้อผิดพลาดเครือข่ายขณะโหลดกระทู้ถาม-ตอบ",
          "Network error while loading Q&A thread."
        )
      );
    } finally {
      setLoading(false);
    }
  }, [postId, t]);

  useEffect(() => {
    void loadThread();
  }, [loadThread]);

  const canModerateThread =
    Boolean(currentUser && post) &&
    (currentUser?.id === post?.authorId || currentUser?.role === "ADMIN");

  async function handleToggleResolved() {
    if (!post || !canModerateThread) return;
    setTogglingResolved(true);
    setPageError(null);
    try {
      const res = await fetch(`/api/qna/${post.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "TOGGLE_RESOLVED" }),
      });
      const data = (await res.json()) as { post?: PostDetail; error?: string };
      if (!res.ok || !data.post) {
        setPageError(
          data.error ??
            t("ไม่สามารถอัปเดตสถานะกระทู้ได้", "Failed to update resolved status.")
        );
        return;
      }
      setPost(data.post);
    } catch {
      setPageError(
        t(
          "เกิดข้อผิดพลาดเครือข่ายขณะอัปเดตสถานะกระทู้",
          "Network error while updating thread status."
        )
      );
    } finally {
      setTogglingResolved(false);
    }
  }

  async function handleToggleHelpful(commentId: string) {
    if (!post || !canModerateThread) return;
    setTogglingCommentId(commentId);
    setPageError(null);
    try {
      const res = await fetch(`/api/qna/${post.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "TOGGLE_HELPFUL", commentId }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setPageError(
          data.error ??
            t("ไม่สามารถอัปเดตสถานะคำตอบที่เป็นประโยชน์ได้", "Failed to update helpful mark.")
        );
        return;
      }
      await loadThread();
    } catch {
      setPageError(
        t(
          "เกิดข้อผิดพลาดเครือข่ายขณะอัปเดตคำตอบ",
          "Network error while updating reply."
        )
      );
    } finally {
      setTogglingCommentId(null);
    }
  }

  async function handlePostReply(e: FormEvent) {
    e.preventDefault();
    if (!post) return;
    setReplyError(null);

    if (!currentUser) {
      setReplyError(
        t("กรุณาเข้าสู่ระบบก่อนตอบคำถาม", "Please sign in to post a reply.")
      );
      return;
    }

    const trimmed = replyBody.trim();
    if (!trimmed) {
      setReplyError(
        t(
          "กรุณากรอกคำตอบของคุณก่อนส่ง",
          "Please enter your reply before submitting."
        )
      );
      return;
    }

    if (detectsHomeworkForHireText(trimmed)) {
      setReplyError(
        t(
          `ระบบตรวจสอบความซื่อสัตย์ทางวิชาการ: ${BRAND_NAME} มีไว้สำหรับแลกเปลี่ยนความรู้และการเรียนรู้ร่วมกันเท่านั้น ห้ามรับจ้างทำการบ้านหรือทำข้อสอบแทน`,
          `Academic integrity block: ${BRAND_NAME} is strictly for peer learning and mentoring — NOT homework-for-hire or paid assignment/exam completion.`
        )
      );
      return;
    }

    setReplySubmitting(true);
    try {
      const res = await fetch(`/api/qna/${post.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: trimmed }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setReplyError(
          data.error ?? t("ไม่สามารถส่งคำตอบได้", "Failed to submit reply.")
        );
        return;
      }
      setReplyBody("");
      await loadThread();
    } catch {
      setReplyError(
        t("เกิดข้อผิดพลาดเครือข่ายขณะส่งคำตอบ", "Network error while posting reply.")
      );
    } finally {
      setReplySubmitting(false);
    }
  }

  async function handleReportPost(e: FormEvent) {
    e.preventDefault();
    if (!post) return;
    setReportError(null);

    if (!currentUser) {
      setReportError(
        t("กรุณาเข้าสู่ระบบก่อนส่งรายงาน", "Please sign in to submit a report.")
      );
      return;
    }

    setReportSubmitting(true);
    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          postId: post.id,
          targetUserId: post.author.id !== currentUser.id ? post.author.id : undefined,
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
          data.error ?? t("ไม่สามารถส่งรายงานได้", "Failed to submit report.")
        );
        return;
      }

      setReportSuccess(
        data.autoFlagged
          ? t(
              "ส่งรายงานแล้ว ระบบกฎเกณฑ์ได้ตั้งค่าสถานะแจ้งเตือนบัญชีนี้เพื่อให้ผู้ดูแลระบบตรวจสอบโดยอัตโนมัติ",
              "Report submitted. Our rule engine automatically flagged the account for moderator review."
            )
          : t(
              "ส่งรายงานไปยังผู้ดูแลระบบ RMUTP เรียบร้อยแล้ว ขอบคุณที่ช่วยรักษาความซื่อสัตย์ทางวิชาการ",
              "Report submitted to RMUTP moderators. Thank you for maintaining academic integrity."
            )
      );
      setReportDetails("");
      setReportOpen(false);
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
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
        <div className="space-y-4">
          <div className="h-48 animate-pulse rounded-[1.5rem] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6" />
          <div className="h-36 animate-pulse rounded-[1.5rem] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6" />
        </div>
      </div>
    );
  }

  if (notFound || !post) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 sm:px-6">
        <div className="rmutp-card-3d rounded-[1.75rem] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-amber-400/40 bg-amber-500/12 text-amber-500">
            <AlertTriangle className="h-7 w-7" />
          </div>
          <p className="rmutp-eyebrow mt-5">
            {t("กระทู้ถาม-ตอบชุมชน", "COMMUNITY Q&A THREAD")}
          </p>
          <h1 className="rmutp-heading-editorial mt-2 text-2xl text-[var(--text-primary)]">
            <strong>{t("ไม่พบกระทู้ถาม-ตอบ", "Q&A Thread Not Found")}</strong>
          </h1>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            {pageError ??
              t(
                "คำถามนี้อาจถูกลบไปแล้วหรือลิงก์ไม่ถูกต้อง",
                "This question may have been removed or the link is invalid."
              )}
          </p>
          <div className="rmutp-hairline my-6" />
          <Link
            href="/qna"
            className="rmutp-btn-gold inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-sm font-semibold"
          >
            <ArrowLeft className="h-4 w-4" />
            {t("กลับไปบอร์ดถาม-ตอบ", "Back to Q&A Board")}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full overflow-x-clip">
      {/* =====================================================================
          EDITORIAL THREAD DETAIL HERO HEADER
         ===================================================================== */}
      <section className="relative w-full overflow-hidden border-b border-[var(--border-subtle)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          <img
            src="/images/hero-campus.jpg"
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

        <div className="relative z-10 mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-10">
          {/* Top Navigation Row */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link
              href="/qna"
              className={`rmutp-pill-pop inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold backdrop-blur-md transition ${
                isWhitePurple
                  ? "border-[var(--border-strong)] bg-white/85 text-[#4c1d95] hover:bg-white"
                  : "border-white/15 bg-[#120c22]/75 text-white/90 hover:border-[#d8ba8e]/50 hover:text-[#ead6b7]"
              }`}
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {t("กลับไปบอร์ดถาม-ตอบ", "Back to Q&A Board")}
            </Link>

            {currentUser && (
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
                {t("รายงานโพสต์", "Report Post")}
              </button>
            )}
          </div>

          {/* Eyebrow + Badges + Resolve Toggle */}
          <div className="mt-6 flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <p className="rmutp-eyebrow">
                {t(
                  `${BRAND_NAME} • กระทู้แลกเปลี่ยนแนวคิด`,
                  `${BRAND_NAME} • CONCEPT DISCUSSION THREAD`
                )}
              </p>

              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold backdrop-blur-md ${
                    isWhitePurple
                      ? "border-[#d8ba8e]/75 bg-[#fbf4e7]/95 text-[#7c5620]"
                      : "border-[#d8ba8e]/45 bg-[#d8ba8e]/18 text-[#f5e7cf]"
                  }`}
                >
                  {lang === "th" && post.skillTag.nameTh
                    ? `${post.skillTag.nameTh} (${post.skillTag.name})`
                    : `${post.skillTag.name}${
                        post.skillTag.nameTh ? ` (${post.skillTag.nameTh})` : ""
                      }`}
                </span>
                {post.isResolved ? (
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-semibold ${
                      isWhitePurple
                        ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                        : "border-emerald-400/40 bg-emerald-500/18 text-emerald-200"
                    }`}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {t("แก้ไขแล้ว", "Resolved")}
                  </span>
                ) : (
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-semibold ${
                      isWhitePurple
                        ? "border-amber-300 bg-amber-50 text-amber-800"
                        : "border-amber-400/40 bg-amber-500/18 text-amber-200"
                    }`}
                  >
                    <CircleDot className="h-3.5 w-3.5" />
                    {t("เปิดรับคำตอบ", "Open for Answers")}
                  </span>
                )}
              </div>

              <h1
                className={`rmutp-heading-editorial mt-3 text-2xl sm:text-3xl ${
                  isWhitePurple ? "text-[var(--text-primary)]" : "text-[#ffffff]"
                }`}
              >
                <strong
                  className={
                    isWhitePurple ? "text-[#1e1338]" : "text-[#ffffff]"
                  }
                >
                  {post.title}
                </strong>
              </h1>
            </div>

            {canModerateThread && (
              <button
                type="button"
                onClick={handleToggleResolved}
                disabled={togglingResolved}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition disabled:opacity-50 ${
                  post.isResolved
                    ? "rmutp-pill-pop border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                    : "rmutp-btn-gold"
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {togglingResolved
                  ? t("กำลังอัปเดต...", "Updating...")
                  : post.isResolved
                    ? t("เปิดคำถามอีกครั้ง", "Reopen Question")
                    : t("ทำเครื่องหมายว่าแก้ไขแล้ว", "Mark as Resolved")}
              </button>
            )}
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        {pageError && (
          <div className="mb-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            {pageError}
          </div>
        )}

        {reportSuccess && (
          <div className="mb-4 flex items-center justify-between rounded-2xl border border-[var(--border-strong)] bg-[var(--accent-soft)] px-4 py-3 text-sm text-[var(--text-primary)]">
            <span>{reportSuccess}</span>
            <button
              type="button"
              onClick={() => setReportSuccess(null)}
              aria-label={t("ปิดการแจ้งเตือน", "Dismiss notice")}
              className="text-[var(--accent-secondary)] hover:text-[var(--text-primary)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Question Body Card */}
        <article className="rmutp-card-3d rounded-[1.5rem] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
          <p className="rmutp-eyebrow">
            {t("รายละเอียดคำถาม", "QUESTION DETAILS")}
          </p>
          <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-[var(--text-primary)] sm:text-base">
            {post.body}
          </p>

          <div className="rmutp-hairline my-5" />

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-[var(--text-primary)]">
                {post.author.displayName}
              </span>
              <span>·</span>
              <span>
                {post.author.major} ({t("ชั้นปีที่", "Year")}{" "}
                {post.author.yearLevel})
              </span>
              {post.author.avgRating > 0 && (
                <>
                  <span>·</span>
                  <span className="inline-flex items-center gap-0.5 font-semibold text-amber-500">
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                    {post.author.avgRating.toFixed(1)}
                  </span>
                </>
              )}
            </div>
            <span>
              {t("โพสต์เมื่อ", "Posted")} {formatDateTime(post.createdAt, lang)}
            </span>
          </div>
        </article>

        {/* Replies Section */}
        <section className="mt-8">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="rmutp-eyebrow">
                {t("คำแนะนำจากชุมชนวิทย์คอม", "PEER & MENTOR RESPONSES")}
              </p>
              <h2 className="rmutp-heading-editorial mt-1 flex items-center gap-2 text-xl text-[var(--text-primary)]">
                <MessageSquare className="h-5 w-5 text-[var(--gold-eyebrow)]" />
                <span>{t("คำตอบและคำแนะนำ", "Peer Answers")}</span>
                <strong
                  className={isWhitePurple ? "text-[#5b21b6]" : "text-white"}
                >
                  ({post.comments.length})
                </strong>
              </h2>
            </div>

            <Link
              href={`/match?skill=${post.skillTag.slug}`}
              className="rmutp-pill-pop inline-flex items-center gap-1.5 rounded-full border border-[#d8ba8e]/50 bg-[var(--bg-surface)] px-3.5 py-1.5 text-xs font-semibold text-[var(--gold-eyebrow)] hover:border-[#d8ba8e]"
            >
              <span>
                {t(
                  `นัดหมายติวเตอร์ด้าน ${post.skillTag.nameTh || post.skillTag.name}`,
                  `Book a ${post.skillTag.name} Mentor`
                )}
              </span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {post.comments.length === 0 ? (
            <div className="rmutp-card-3d rounded-[1.5rem] border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] p-8 text-center text-sm text-[var(--text-secondary)]">
              {t(
                "ยังไม่มีคำตอบ เป็นเพื่อนหรือติวเตอร์ RMUTP คนแรกที่ร่วมแบ่งปันคำอธิบายได้เลย!",
                "No replies yet. Be the first RMUTP peer or verified mentor to share a helpful explanation!"
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {post.comments.map((comment) => {
                const verifiedSkill = comment.author.userSkills?.[0];
                const isVerifiedMentor = Boolean(verifiedSkill?.isVerified);

                return (
                  <div
                    key={comment.id}
                    className={`rmutp-card-3d rounded-[1.5rem] border p-5 sm:p-6 ${
                      comment.isHelpful
                        ? isWhitePurple
                          ? "border-emerald-300 bg-emerald-50/75"
                          : "border-emerald-400/45 bg-emerald-950/30"
                        : "border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-[var(--text-primary)]">
                          {comment.author.displayName}
                        </span>
                        <span className="text-xs text-[var(--text-muted)]">
                          {comment.author.major} ({t("ชั้นปีที่", "Year")}{" "}
                          {comment.author.yearLevel})
                        </span>

                        {isVerifiedMentor && (
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                              isWhitePurple
                                ? "border-[#d8ba8e]/85 bg-[#fbf4e7] text-[#7c5620]"
                                : "border-[#d8ba8e]/50 bg-[#d8ba8e]/18 text-[#f5e7cf]"
                            }`}
                          >
                            <Award className="h-3.5 w-3.5 text-[var(--gold-eyebrow)]" />
                            {t("ติวเตอร์ยืนยันทักษะแล้ว", "Verified Mentor")}
                            {verifiedSkill?.verifiedScore != null
                              ? ` (${verifiedSkill.verifiedScore}%)`
                              : ""}
                          </span>
                        )}

                        {comment.isHelpful && (
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                              isWhitePurple
                                ? "border-emerald-300 bg-emerald-100 text-emerald-900"
                                : "border-emerald-400/45 bg-emerald-500/20 text-emerald-200"
                            }`}
                          >
                            <Sparkles className="h-3.5 w-3.5" />
                            {t("คำตอบที่เป็นประโยชน์", "Helpful Answer")}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="text-xs text-[var(--text-muted)]">
                          {formatDateTime(comment.createdAt, lang)}
                        </span>
                        {canModerateThread && (
                          <button
                            type="button"
                            onClick={() => handleToggleHelpful(comment.id)}
                            disabled={togglingCommentId === comment.id}
                            className={`rmutp-pill-pop inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold transition disabled:opacity-50 ${
                              comment.isHelpful
                                ? isWhitePurple
                                  ? "border border-emerald-400 bg-white text-emerald-800 hover:bg-emerald-50"
                                  : "border border-emerald-400/45 bg-emerald-500/18 text-emerald-200 hover:bg-emerald-500/28"
                                : "border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)]"
                            }`}
                          >
                            <ThumbsUp className="h-3.5 w-3.5" />
                            {comment.isHelpful
                              ? t("เป็นประโยชน์ ✓", "Helpful ✓")
                              : t("ทำเครื่องหมายเป็นประโยชน์", "Mark Helpful")}
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="rmutp-hairline my-3.5" />

                    <p className="whitespace-pre-wrap text-sm leading-relaxed text-[var(--text-primary)]">
                      {comment.body}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Reply Composer */}
        <section className="rmutp-card-3d mt-8 rounded-[1.5rem] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
          <p className="rmutp-eyebrow">
            {t("แบ่งปันความรู้และคำอธิบาย", "SHARE YOUR EXPLANATION")}
          </p>
          <h3 className="rmutp-heading-editorial mt-1 text-lg text-[var(--text-primary)]">
            <span>{t("ร่วมตอบคำถาม", "Write a")}</span>{" "}
            <strong className={isWhitePurple ? "text-[#5b21b6]" : "text-white"}>
              {t("และแนะแนว", "Peer Explanation")}
            </strong>
          </h3>

          <div
            className={`mt-3 flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs ${
              isWhitePurple
                ? "border-[#d8ba8e]/65 bg-[#fbf6ec] text-[#5c3d12]"
                : "border-[#d8ba8e]/30 bg-[#d8ba8e]/10 text-[#f5e7cf]"
            }`}
          >
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--gold-eyebrow)]" />
            <span>
              {t(
                "เพื่อการเรียนรู้และแนะแนวร่วมกันเท่านั้น — ห้ามรับจ้างทำการบ้าน โกงข้อสอบ หรือทำชิ้นงานแทนกัน",
                ACADEMIC_INTEGRITY_PLEDGE
              )}
            </span>
          </div>

          <div className="rmutp-hairline my-4" />

          {!currentUser ? (
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-6 text-center">
              <p className="text-sm text-[var(--text-secondary)]">
                {t(
                  "เข้าสู่ระบบด้วยบัญชี RMUTP เพื่อร่วมแบ่งปันคำอธิบายหรือแนะแนวเพื่อนนักศึกษา",
                  "Sign in with your RMUTP account to share your explanation or guide this student."
                )}
              </p>
              <Link
                href="/login"
                className="rmutp-btn-gold mt-4 inline-flex items-center rounded-full px-5 py-2 text-sm font-semibold"
              >
                {t("เข้าสู่ระบบเพื่อตอบคำถาม", "Sign In to Reply")}
              </Link>
            </div>
          ) : (
            <form onSubmit={handlePostReply} className="space-y-4">
              {liveReplyFlagged && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-900"
                >
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
                  <span>
                    {t(
                      `ระบบความซื่อสัตย์ทางวิชาการ: ${BRAND_NAME} ไม่อนุญาตให้เสนอรับจ้างทำการบ้านหรือทำข้อสอบแทน`,
                      `Academic integrity block: ${BRAND_NAME} prohibits homework-for-hire or paid assignment offers.`
                    )}
                  </span>
                </div>
              )}

              {replyError && !liveReplyFlagged && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800"
                >
                  {replyError}
                </div>
              )}

              <textarea
                rows={4}
                required
                value={replyBody}
                onChange={(e) => setReplyBody(e.target.value)}
                placeholder={t(
                  "อธิบายแนวคิดทีละขั้นตอนเพื่อให้เพื่อนเข้าใจและนำไปแก้ปัญหาต่อได้ด้วยตนเอง...",
                  "Explain the concept step-by-step so your peer learns how to solve it..."
                )}
                className="w-full rounded-xl border border-[var(--input-border)] px-3.5 py-2.5 text-sm"
              />

              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-[var(--text-muted)]">
                  {t("กำลังตอบในชื่อ", "Replying as")}{" "}
                  <strong className="text-[var(--text-primary)]">
                    {currentUser.displayName}
                  </strong>
                </span>
                <button
                  type="submit"
                  disabled={replySubmitting || !replyBody.trim()}
                  className="rmutp-btn-gold inline-flex items-center gap-1.5 rounded-full px-6 py-2.5 text-sm font-semibold disabled:opacity-50"
                >
                  <Send className="h-4 w-4" />
                  <span>
                    {replySubmitting
                      ? t("กำลังโพสต์...", "Posting...")
                      : t("ส่งคำตอบ", "Post Answer")}
                  </span>
                </button>
              </div>
            </form>
          )}
        </section>
      </div>

      {/* Report Post Modal */}
      {reportOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="qna-report-title"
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
                  id="qna-report-title"
                  className="mt-1 flex items-center gap-2 text-lg font-bold text-[var(--text-primary)]"
                >
                  <Flag className="h-5 w-5 text-rose-500" />
                  {t("รายงานโพสต์ถาม-ตอบ", "Report Q&A Post")}
                </h2>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                  {t(
                    `แจ้งเนื้อหาต้องสงสัยว่าจ้างทำการบ้านหรือเนื้อหาไม่เหมาะสมเพื่อให้ผู้ดูแล ${BRAND_NAME} ตรวจสอบ`,
                    `Flag suspicious homework-for-hire requests or inappropriate content for ${BRAND_NAME} review.`
                  )}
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

            <form onSubmit={handleReportPost} className="space-y-4">
              <div>
                <label
                  htmlFor="qnaReportReason"
                  className="block text-xs font-semibold text-[var(--text-secondary)]"
                >
                  {t("สาเหตุที่แจ้งรายงาน", "Reason")}
                </label>
                <select
                  id="qnaReportReason"
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[var(--input-border)] px-3.5 py-2.5 text-sm"
                >
                  <option value="HOMEWORK_FOR_HIRE">
                    {t(
                      "จ้างทำการบ้าน/ข้อสอบ (ผิดจริยธรรมทางวิชาการ)",
                      "Homework-for-Hire / Academic Dishonesty"
                    )}
                  </option>
                  <option value="INAPPROPRIATE_BEHAVIOR">
                    {t(
                      "การคุกคามหรือเนื้อหาไม่เหมาะสม",
                      "Harassment or Inappropriate Content"
                    )}
                  </option>
                  <option value="SPAM_OR_OFF_TOPIC">
                    {t(
                      "สแปมหรือโฆษณานอกเรื่อง",
                      "Spam or Off-Topic Solicitation"
                    )}
                  </option>
                  <option value="OTHER">{t("ปัญหาอื่นๆ", "Other Issue")}</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="qnaReportDetails"
                  className="block text-xs font-semibold text-[var(--text-secondary)]"
                >
                  {t("รายละเอียดเพิ่มเติม", "Details")}
                </label>
                <textarea
                  id="qnaReportDetails"
                  rows={4}
                  required
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value)}
                  placeholder={t(
                    `อธิบายสาเหตุที่โพสต์นี้ละเมิดแนวทางของ ${BRAND_NAME}...`,
                    `Describe why this post violates ${BRAND_NAME} guidelines...`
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
    </div>
  );
}
