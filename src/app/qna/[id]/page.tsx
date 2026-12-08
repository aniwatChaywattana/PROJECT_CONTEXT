"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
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

export default function QnAThreadDetailPage() {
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
        setPageError(data.error ?? "Failed to load Q&A thread.");
        return;
      }

      setPost(data.post);
    } catch {
      setPageError("Network error while loading Q&A thread.");
    } finally {
      setLoading(false);
    }
  }, [postId]);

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
        setPageError(data.error ?? "Failed to update resolved status.");
        return;
      }
      setPost(data.post);
    } catch {
      setPageError("Network error while updating thread status.");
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
        setPageError(data.error ?? "Failed to update helpful mark.");
        return;
      }
      await loadThread();
    } catch {
      setPageError("Network error while updating reply.");
    } finally {
      setTogglingCommentId(null);
    }
  }

  async function handlePostReply(e: FormEvent) {
    e.preventDefault();
    if (!post) return;
    setReplyError(null);

    if (!currentUser) {
      setReplyError("Please sign in to post a reply.");
      return;
    }

    const trimmed = replyBody.trim();
    if (!trimmed) {
      setReplyError("Please enter your reply before submitting.");
      return;
    }

    if (detectsHomeworkForHireText(trimmed)) {
      setReplyError(
        `Academic integrity block: ${BRAND_NAME} is strictly for peer learning and mentoring — NOT homework-for-hire or paid assignment/exam completion.`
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
        setReplyError(data.error ?? "Failed to submit reply.");
        return;
      }
      setReplyBody("");
      await loadThread();
    } catch {
      setReplyError("Network error while posting reply.");
    } finally {
      setReplySubmitting(false);
    }
  }

  async function handleReportPost(e: FormEvent) {
    e.preventDefault();
    if (!post) return;
    setReportError(null);

    if (!currentUser) {
      setReportError("Please sign in to submit a report.");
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
        setReportError(data.error ?? "Failed to submit report.");
        return;
      }

      setReportSuccess(
        data.autoFlagged
          ? "Report submitted. Our rule engine automatically flagged the account for moderator review."
          : "Report submitted to RMUTP moderators. Thank you for maintaining academic integrity."
      );
      setReportDetails("");
      setReportOpen(false);
    } catch {
      setReportError("Network error while submitting report.");
    } finally {
      setReportSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <div className="space-y-4">
          <div className="h-44 animate-pulse rounded-2xl border border-slate-200 bg-white p-6" />
          <div className="h-32 animate-pulse rounded-2xl border border-slate-200 bg-white p-6" />
        </div>
      </div>
    );
  }

  if (notFound || !post) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-14 sm:px-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <AlertTriangle className="mx-auto h-11 w-11 text-amber-600" />
          <h1 className="mt-4 text-xl font-bold text-slate-900">
            Q&amp;A Thread Not Found
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            {pageError ?? "This question may have been removed or the link is invalid."}
          </p>
          <Link
            href="/qna"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#1e3a8a] px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-900"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Q&amp;A Board
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/qna"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 transition hover:text-blue-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Q&amp;A Board
        </Link>

        {currentUser && (
          <button
            type="button"
            onClick={() => {
              setReportError(null);
              setReportOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
          >
            <Flag className="h-3.5 w-3.5" />
            Report Post
          </button>
        )}
      </div>

      {pageError && (
        <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {pageError}
        </div>
      )}

      {reportSuccess && (
        <div className="mb-4 flex items-center justify-between rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900">
          <span>{reportSuccess}</span>
          <button
            type="button"
            onClick={() => setReportSuccess(null)}
            className="text-blue-700 hover:text-blue-950"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Question Card */}
      <article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-900">
              {post.skillTag.name}
              {post.skillTag.nameTh ? ` (${post.skillTag.nameTh})` : ""}
            </span>
            {post.isResolved ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Resolved
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">
                <CircleDot className="h-3.5 w-3.5" />
                Open for Answers
              </span>
            )}
          </div>

          {canModerateThread && (
            <button
              type="button"
              onClick={handleToggleResolved}
              disabled={togglingResolved}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition disabled:opacity-50 ${
                post.isResolved
                  ? "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                  : "bg-[#0f766e] text-white hover:bg-teal-800"
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {togglingResolved
                ? "Updating..."
                : post.isResolved
                  ? "Reopen Question"
                  : "Mark as Resolved"}
            </button>
          )}
        </div>

        <h1 className="mt-4 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
          {post.title}
        </h1>

        <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-slate-700 sm:text-base">
          {post.body}
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 text-xs text-slate-500">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-slate-900">
              {post.author.displayName}
            </span>
            <span>·</span>
            <span>
              {post.author.major} (Year {post.author.yearLevel})
            </span>
            {post.author.avgRating > 0 && (
              <>
                <span>·</span>
                <span className="inline-flex items-center gap-0.5 font-medium text-amber-700">
                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                  {post.author.avgRating.toFixed(1)}
                </span>
              </>
            )}
          </div>
          <span>Posted {formatDateTime(post.createdAt)}</span>
        </div>
      </article>

      {/* Replies Section */}
      <section className="mt-6">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
            <MessageSquare className="h-5 w-5 text-teal-700" />
            Peer Answers &amp; Guidance ({post.comments.length})
          </h2>
          <Link
            href={`/match?skill=${post.skillTag.slug}`}
            className="text-xs font-semibold text-blue-900 hover:underline"
          >
            Book a {post.skillTag.name} Mentor →
          </Link>
        </div>

        {post.comments.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600">
            No replies yet. Be the first RMUTP peer or verified mentor to share a helpful explanation!
          </div>
        ) : (
          <div className="space-y-4">
            {post.comments.map((comment) => {
              const verifiedSkill = comment.author.userSkills?.[0];
              const isVerifiedMentor = Boolean(verifiedSkill?.isVerified);

              return (
                <div
                  key={comment.id}
                  className={`rounded-2xl border p-5 shadow-sm transition ${
                    comment.isHelpful
                      ? "border-emerald-300 bg-emerald-50/40"
                      : "border-slate-200 bg-white"
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-slate-900">
                        {comment.author.displayName}
                      </span>
                      <span className="text-xs text-slate-500">
                        {comment.author.major} (Year {comment.author.yearLevel})
                      </span>

                      {isVerifiedMentor && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-xs font-semibold text-teal-800">
                          <Award className="h-3.5 w-3.5" />
                          Verified Mentor
                          {verifiedSkill?.verifiedScore != null
                            ? ` (${verifiedSkill.verifiedScore}%)`
                            : ""}
                        </span>
                      )}

                      {comment.isHelpful && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                          <Sparkles className="h-3.5 w-3.5" />
                          Helpful Answer
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-xs text-slate-400">
                        {formatDateTime(comment.createdAt)}
                      </span>
                      {canModerateThread && (
                        <button
                          type="button"
                          onClick={() => handleToggleHelpful(comment.id)}
                          disabled={togglingCommentId === comment.id}
                          className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition disabled:opacity-50 ${
                            comment.isHelpful
                              ? "border border-emerald-300 bg-white text-emerald-800 hover:bg-emerald-50"
                              : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                          }`}
                        >
                          <ThumbsUp className="h-3.5 w-3.5" />
                          {comment.isHelpful ? "Helpful ✓" : "Mark Helpful"}
                        </button>
                      )}
                    </div>
                  </div>

                  <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-slate-800">
                    {comment.body}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Reply Composer */}
      <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h3 className="text-base font-bold text-slate-900">
          Write a Peer Explanation (ร่วมตอบคำถามและแนะแนว)
        </h3>
        <div className="mt-2 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <span>{ACADEMIC_INTEGRITY_PLEDGE}</span>
        </div>

        {!currentUser ? (
          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-5 text-center">
            <p className="text-sm text-slate-700">
              Sign in with your RMUTP account to share your explanation or guide this student.
            </p>
            <Link
              href="/login"
              className="mt-3 inline-flex items-center rounded-xl bg-[#1e3a8a] px-4 py-2 text-sm font-semibold text-white hover:bg-blue-900"
            >
              Sign In to Reply
            </Link>
          </div>
        ) : (
          <form onSubmit={handlePostReply} className="mt-4 space-y-3">
            {liveReplyFlagged && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-900"
              >
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
                <span>
                  Academic integrity block: {BRAND_NAME} prohibits homework-for-hire or paid assignment offers.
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
              placeholder="Explain the concept step-by-step so your peer learns how to solve it..."
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-800 focus:outline-none"
            />

            <div className="flex items-center justify-between gap-3">
              <span className="text-xs text-slate-500">
                Replying as <strong>{currentUser.displayName}</strong>
              </span>
              <button
                type="submit"
                disabled={replySubmitting || !replyBody.trim()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#1e3a8a] px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-900 disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
                {replySubmitting ? "Posting..." : "Post Answer"}
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Report Post Modal */}
      {reportOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="qna-report-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id="qna-report-title"
                  className="flex items-center gap-2 text-lg font-bold text-slate-900"
                >
                  <Flag className="h-5 w-5 text-rose-600" />
                  Report Q&amp;A Post
                </h2>
                <p className="mt-0.5 text-xs text-slate-600">
                  Flag suspicious homework-for-hire requests or inappropriate content for {BRAND_NAME} review.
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

            <form onSubmit={handleReportPost} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="qnaReportReason"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Reason / สาเหตุที่แจ้ง
                </label>
                <select
                  id="qnaReportReason"
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-800 focus:outline-none"
                >
                  <option value="HOMEWORK_FOR_HIRE">
                    Homework-for-Hire / Academic Dishonesty (จ้างทำการบ้าน/ข้อสอบ)
                  </option>
                  <option value="INAPPROPRIATE_BEHAVIOR">
                    Harassment or Inappropriate Content (เนื้อหาไม่เหมาะสม)
                  </option>
                  <option value="SPAM_OR_OFF_TOPIC">
                    Spam or Off-Topic Solicitation (สแปม/โฆษณา)
                  </option>
                  <option value="OTHER">Other Issue (อื่นๆ)</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="qnaReportDetails"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Details / รายละเอียดเพิ่มเติม
                </label>
                <textarea
                  id="qnaReportDetails"
                  rows={4}
                  required
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value)}
                  placeholder="Describe why this post violates RMUTP Sci-ExchengeSkill guidelines..."
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-blue-800 focus:outline-none"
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
    </div>
  );
}
