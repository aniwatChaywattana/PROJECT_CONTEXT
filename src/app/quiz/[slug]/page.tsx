"use client";

import { use, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  CheckCircle2,
  Clock,
  Lock,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  XCircle,
} from "lucide-react";
import type {
  QuizCooldownEvaluation,
  QuizSubmittedAnswer,
} from "@/lib/rules";

type QuestionType = "SINGLE_CHOICE" | "MULTI_CHOICE" | "MATCHING";

interface ChoiceOption {
  id: string;
  label: string;
}

interface MatchingOptions {
  left: ChoiceOption[];
  right: ChoiceOption[];
}

interface QuizQuestionClient {
  id: string;
  skillTagId: string;
  questionType: QuestionType;
  prompt: string;
  options: ChoiceOption[] | MatchingOptions;
  difficulty: "EASY" | "MEDIUM" | "HARD";
}

interface ClientGradedQuestionResult {
  questionId: string;
  questionType: QuestionType;
  isCorrect: boolean;
  earnedPoints: number;
  correctAnswer: QuizSubmittedAnswer | null;
  submittedAnswer: QuizSubmittedAnswer | null;
  explanation: string;
}

interface ClientQuizGradingResult {
  totalQuestions: number;
  earnedPoints: number;
  scorePercent: number;
  passed: boolean;
  passThreshold: number;
  results: ClientGradedQuestionResult[];
}

interface QuizLoadPayload {
  attemptId: string;
  skillTag: {
    id: string;
    slug: string;
    name: string;
    nameTh: string | null;
    description: string;
    category: {
      id: string;
      slug: string;
      name: string;
      nameTh: string | null;
    };
  };
  timeLimitSec: number;
  timeLeftSec: number;
  passThreshold: number;
  totalPoolCount: number;
  existingVerification: {
    id: string;
    level: string;
    isVerified: boolean;
    verifiedScore: number | null;
    verifiedAt: string | null;
  } | null;
  cooldown?: QuizCooldownEvaluation;
  questions: QuizQuestionClient[];
}

interface QuizSubmitResponse {
  attempt: {
    id: string;
    scorePercent: number;
    passed: boolean;
    durationSec: number;
    submittedAt: string;
  };
  gradingResult: ClientQuizGradingResult;
  autoApproved: boolean;
  cooldown?: QuizCooldownEvaluation;
}

function formatCooldownRemaining(
  nextRetryAt: string | null | undefined,
  nowMs: number
): {
  diffSec: number;
  countdownText: string;
  retryDateText: string | null;
} {
  if (!nextRetryAt) {
    return { diffSec: 0, countdownText: "", retryDateText: null };
  }
  const targetMs = new Date(nextRetryAt).getTime();
  if (Number.isNaN(targetMs)) {
    return { diffSec: 0, countdownText: "", retryDateText: null };
  }
  const diffSec = Math.max(0, Math.ceil((targetMs - nowMs) / 1000));
  const hours = Math.floor(diffSec / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  const secs = diffSec % 60;
  const countdownText = `${hours} ชม. ${String(mins).padStart(2, "0")} นาที ${String(secs).padStart(2, "0")} วินาที`;
  const retryDateText = new Date(targetMs).toLocaleString("th-TH", {
    dateStyle: "medium",
    timeStyle: "short",
  });
  return { diffSec, countdownText, retryDateText };
}

function formatTimer(seconds: number): string {
  const safe = Math.max(0, seconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function isMatchingOptions(
  options: ChoiceOption[] | MatchingOptions
): options is MatchingOptions {
  return (
    typeof options === "object" &&
    options !== null &&
    !Array.isArray(options) &&
    Array.isArray(options.left) &&
    Array.isArray(options.right)
  );
}

function isQuestionAnswered(
  q: QuizQuestionClient,
  answer: QuizSubmittedAnswer | undefined
): boolean {
  if (!answer) return false;
  if (q.questionType === "SINGLE_CHOICE") {
    return typeof answer === "string" && answer.trim().length > 0;
  }
  if (q.questionType === "MULTI_CHOICE") {
    return Array.isArray(answer) && answer.length > 0;
  }
  if (q.questionType === "MATCHING" && isMatchingOptions(q.options)) {
    if (typeof answer !== "object" || Array.isArray(answer)) return false;
    return q.options.left.every((item) => Boolean(answer[item.id]));
  }
  return false;
}

function formatReadableAnswer(
  q: QuizQuestionClient,
  value: QuizSubmittedAnswer | null
): string {
  if (value === null || value === undefined) return "ไม่ได้ตอบ (Unanswered)";

  if (q.questionType === "SINGLE_CHOICE" && Array.isArray(q.options)) {
    const id = String(value);
    const found = q.options.find((o) => o.id === id);
    return found ? `${found.id.toUpperCase()}. ${found.label}` : id;
  }

  if (q.questionType === "MULTI_CHOICE" && Array.isArray(q.options)) {
    const choiceOptions = q.options;
    const ids = Array.isArray(value) ? value : [];
    if (ids.length === 0) return "ไม่ได้เลือก (None selected)";
    return ids
      .map((id) => {
        const found = choiceOptions.find((o) => o.id === id);
        return found ? `${found.id.toUpperCase()}. ${found.label}` : id;
      })
      .join(" | ");
  }

  if (q.questionType === "MATCHING" && isMatchingOptions(q.options)) {
    const matchingOptions = q.options;
    const map =
      typeof value === "object" && !Array.isArray(value) ? value : {};
    const pairs = matchingOptions.left.map((l) => {
      const rightId = map[l.id];
      const rightOpt = matchingOptions.right.find((r) => r.id === rightId);
      return `${l.label} → ${rightOpt ? rightOpt.label : "ยังไม่ได้จับคู่"}`;
    });
    return pairs.join(" • ");
  }

  return String(value);
}

export default function TimedQuizRunnerPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);

  const [quiz, setQuiz] = useState<QuizLoadPayload | null>(null);
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [unauthenticated, setUnauthenticated] = useState(false);
  const [cooldownBlocked, setCooldownBlocked] = useState<{
    message: string;
    cooldown: QuizCooldownEvaluation;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const [answers, setAnswers] = useState<Record<string, QuizSubmittedAnswer>>({});
  const [timeLeftSec, setTimeLeftSec] = useState<number>(420);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submissionResult, setSubmissionResult] =
    useState<QuizSubmitResponse | null>(null);
  const [timedOutAutoSubmitted, setTimedOutAutoSubmitted] = useState(false);

  const answersRef = useRef(answers);
  answersRef.current = answers;

  const quizRef = useRef(quiz);
  quizRef.current = quiz;

  const attemptIdRef = useRef(attemptId);
  attemptIdRef.current = attemptId;

  const submittedRef = useRef(false);

  const loadQuiz = useCallback(async () => {
    setLoading(true);
    setError(null);
    setUnauthenticated(false);
    setCooldownBlocked(null);
    setSubmissionResult(null);
    setSubmitError(null);
    setTimedOutAutoSubmitted(false);
    setAnswers({});
    setAttemptId(null);
    submittedRef.current = false;

    try {
      const res = await fetch(`/api/quiz/${encodeURIComponent(slug)}`, {
        cache: "no-store",
      });

      if (res.status === 401) {
        setUnauthenticated(true);
        return;
      }

      if (res.status === 429) {
        const body = (await res.json().catch(() => ({}))) as {
          error?: string;
          cooldown?: QuizCooldownEvaluation;
        };
        setNowMs(Date.now());
        setCooldownBlocked({
          message:
            body.error ||
            "ถึงขีดจำกัดการสอบซ้ำชั่วคราว กรุณารอครบ Cooldown ก่อนลองใหม่",
          cooldown: body.cooldown ?? {
            allowed: false,
            failedCountInWindow: 2,
            nextRetryAt: null,
          },
        });
        return;
      }

      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || "Unable to load skill quiz.");
      }

      const payload = (await res.json()) as QuizLoadPayload;
      setQuiz(payload);
      setAttemptId(payload.attemptId);
      setTimeLeftSec(payload.timeLeftSec ?? payload.timeLimitSec);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load quiz.");
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    void loadQuiz();
  }, [loadQuiz]);

  const handleSubmit = useCallback(
    async (isAutoTimeout = false) => {
      const activeQuiz = quizRef.current;
      if (!activeQuiz || submittedRef.current) return;

      submittedRef.current = true;
      setSubmitting(true);
      setSubmitError(null);
      if (isAutoTimeout) {
        setTimedOutAutoSubmitted(true);
      }

      try {
        const res = await fetch(`/api/quiz/${encodeURIComponent(slug)}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            attemptId: attemptIdRef.current ?? activeQuiz.attemptId,
            answers: answersRef.current,
          }),
        });

        if (!res.ok) {
          const body = (await res.json().catch(() => ({}))) as {
            error?: string;
            expired?: boolean;
            cooldown?: QuizCooldownEvaluation;
          };
          if (body.expired && body.cooldown && !body.cooldown.allowed) {
            setNowMs(Date.now());
            setCooldownBlocked({
              message:
                body.error ||
                "หมดเวลาทำแบบทดสอบและครบโควตาการสอบในรอบ 24 ชม. แล้ว",
              cooldown: body.cooldown,
            });
            return;
          }
          if (body.expired) {
            setError(body.error || "หมดเวลาทำแบบทดสอบแล้ว กรุณาเริ่มทำแบบทดสอบใหม่");
            return;
          }
          throw new Error(body.error || "Failed to grade quiz submission.");
        }

        const result = (await res.json()) as QuizSubmitResponse;
        setNowMs(Date.now());
        setSubmissionResult(result);
        window.scrollTo({ top: 0, behavior: "smooth" });
      } catch (err) {
        submittedRef.current = false;
        setSubmitError(
          err instanceof Error ? err.message : "Submission failed."
        );
      } finally {
        setSubmitting(false);
      }
    },
    [slug]
  );

  // Live countdown timer for cooldown screen / post-submit cooldown
  const activeCooldownRetryAt =
    cooldownBlocked?.cooldown.nextRetryAt ??
    (submissionResult?.cooldown && !submissionResult.cooldown.allowed
      ? submissionResult.cooldown.nextRetryAt
      : null);

  useEffect(() => {
    if (!activeCooldownRetryAt) return;
    const interval = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(interval);
  }, [activeCooldownRetryAt]);

  // Live countdown timer
  useEffect(() => {
    if (!quiz || submissionResult || loading || unauthenticated || error) {
      return;
    }

    const interval = window.setInterval(() => {
      setTimeLeftSec((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          if (!submittedRef.current) {
            void handleSubmit(true);
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, [quiz, submissionResult, loading, unauthenticated, error, handleSubmit]);

  const answeredCount = useMemo(() => {
    if (!quiz) return 0;
    return quiz.questions.filter((q) => isQuestionAnswered(q, answers[q.id]))
      .length;
  }, [quiz, answers]);

  const handleSingleChoice = (questionId: string, optionId: string) => {
    setAnswers((prev) => ({ ...prev, [questionId]: optionId }));
  };

  const handleMultiChoice = (questionId: string, optionId: string) => {
    setAnswers((prev) => {
      const current = Array.isArray(prev[questionId])
        ? [...(prev[questionId] as string[])]
        : [];
      const exists = current.includes(optionId);
      const next = exists
        ? current.filter((id) => id !== optionId)
        : [...current, optionId];
      return { ...prev, [questionId]: next };
    });
  };

  const handleMatchingChange = (
    questionId: string,
    leftId: string,
    rightId: string
  ) => {
    setAnswers((prev) => {
      const existing =
        prev[questionId] &&
        typeof prev[questionId] === "object" &&
        !Array.isArray(prev[questionId])
          ? { ...(prev[questionId] as Record<string, string>) }
          : {};
      if (!rightId) {
        delete existing[leftId];
      } else {
        existing[leftId] = rightId;
      }
      return { ...prev, [questionId]: existing };
    });
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <div className="h-72 animate-pulse rounded-2xl border border-slate-200 bg-white p-8" />
      </div>
    );
  }

  if (unauthenticated) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-50 text-amber-700">
            <Lock className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-xl font-bold text-slate-900">
            กรุณาเข้าสู่ระบบก่อนทำแบบทดสอบยืนยันทักษะ
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            ระบบต้องเชื่อมโยงผลคะแนนกับบัญชีนักศึกษา RMUTP ของคุณเพื่อออกป้าย{" "}
            <span className="font-semibold text-teal-800">Verified Skill</span>{" "}
            แบบอัตโนมัติ (Auto-Approve)
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/login"
              className="rounded-xl bg-blue-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
            >
              เข้าสู่ระบบ (Login)
            </Link>
            <Link
              href="/register"
              className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              สมัครสมาชิก
            </Link>
            <Link
              href="/quiz"
              className="rounded-xl px-4 py-2.5 text-sm font-medium text-slate-500 hover:text-slate-800"
            >
              &larr; กลับหน้า Quiz Hub
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (cooldownBlocked) {
    const remaining = formatCooldownRemaining(
      cooldownBlocked.cooldown.nextRetryAt,
      nowMs
    );
    const cooldownFinished =
      Boolean(cooldownBlocked.cooldown.nextRetryAt) && remaining.diffSec === 0;

    return (
      <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
        <div className="rounded-2xl border border-amber-200 bg-white p-8 shadow-sm">
          <div className="flex items-start gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-amber-800">
              <Lock className="h-6 w-6" />
            </div>
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-amber-800">
                Anti-Farming Quiz Cooldown (24 Hours)
              </div>
              <h1 className="mt-1 text-xl font-bold text-slate-900">
                {cooldownBlocked.message}
              </h1>
              <p className="mt-1.5 text-sm text-slate-600">
                คุณใช้สิทธิ์สอบไม่ผ่านครบ{" "}
                <strong>
                  {cooldownBlocked.cooldown.failedCountInWindow} ครั้ง
                </strong>{" "}
                ภายในรอบ 24 ชั่วโมงสำหรับทักษะ{" "}
                <span className="font-semibold text-slate-900">{slug}</span>{" "}
                ระบบจึงล็อกการสอบซ้ำชั่วคราวเพื่อให้ผู้เรียนได้ทบทวนเนื้อหาจริงก่อนลองใหม่
              </p>
            </div>
          </div>

          {cooldownBlocked.cooldown.nextRetryAt && (
            <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <Clock className="h-4 w-4 text-amber-700" />
                  {cooldownFinished
                    ? "ครบกำหนด Cooldown แล้ว สามารถลองเริ่มแบบทดสอบใหม่ได้"
                    : `เหลือเวลาอีก ${remaining.countdownText}`}
                </span>
                {remaining.retryDateText && (
                  <span className="text-xs text-amber-800">
                    สอบใหม่ได้ตั้งแต่: {remaining.retryDateText}
                  </span>
                )}
              </div>
            </div>
          )}

          <p className="mt-4 rounded-xl bg-slate-50 px-4 py-3 text-xs leading-relaxed text-slate-600">
            หมายเหตุ: ระหว่างรอ Cooldown คุณยังสามารถเพิ่มพอร์ตโฟลิโอ (GitHub /
            Figma) ที่หน้าโปรไฟล์เพื่อแสดงป้าย{" "}
            <strong>Tier 1 Portfolio-Declared</strong> หรือค้นหาเพื่อนติวเตอร์ที่{" "}
            <strong>/match</strong> ได้ตามปกติ
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            {cooldownFinished && (
              <button
                type="button"
                onClick={() => void loadQuiz()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-800"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                เริ่มทำแบบทดสอบใหม่
              </button>
            )}
            <Link
              href="/quiz"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              กลับหน้า Skill Verification Hub
            </Link>
            <Link
              href={`/match?skill=${encodeURIComponent(slug)}`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-semibold text-teal-900 hover:bg-teal-100"
            >
              <Sparkles className="h-3.5 w-3.5" />
              ไปหน้าจับคู่ติวเตอร์ (/match)
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (error || !quiz) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-rose-900">
          <h1 className="text-lg font-bold">ไม่สามารถโหลดแบบทดสอบได้</h1>
          <p className="mt-1 text-sm">{error || "Quiz not found."}</p>
          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <Link
              href="/quiz"
              className="inline-flex items-center gap-1.5 rounded-lg bg-white px-4 py-2 text-xs font-semibold text-slate-800 shadow-sm hover:bg-slate-50"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              กลับไปที่ Skill Verification Hub
            </Link>
            <Link
              href={`/match?skill=${encodeURIComponent(slug)}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-4 py-2 text-xs font-semibold text-teal-900 hover:bg-teal-100"
            >
              ไปหน้าจับคู่ติวเตอร์ (/match)
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // ================= RESULT VIEW =================
  if (submissionResult) {
    const { gradingResult, autoApproved, attempt, cooldown } = submissionResult;
    const questionById = new Map(quiz.questions.map((q) => [q.id, q]));
    const isCooldownActive = Boolean(cooldown && !cooldown.allowed);
    const cooldownRemaining = formatCooldownRemaining(
      cooldown?.nextRetryAt,
      nowMs
    );

    return (
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <Link
          href="/quiz"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-blue-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          กลับไปหน้า Skill Verification Hub
        </Link>

        {/* Auto-Approve or Retry Banner */}
        <section
          className={`mt-4 rounded-2xl border p-6 shadow-sm sm:p-8 ${
            autoApproved
              ? "border-teal-200 bg-gradient-to-br from-teal-50 via-white to-emerald-50"
              : "border-amber-200 bg-gradient-to-br from-amber-50 via-white to-rose-50"
          }`}
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3.5">
              <div
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${
                  autoApproved
                    ? "bg-teal-700 text-white"
                    : "bg-amber-600 text-white"
                }`}
              >
                {autoApproved ? (
                  <Award className="h-6 w-6" />
                ) : (
                  <AlertTriangle className="h-6 w-6" />
                )}
              </div>
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-600">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {autoApproved
                    ? "Auto-Approved Verified Skill Badge"
                    : "Verification Threshold Not Met"}
                </div>
                <h1 className="mt-1 text-2xl font-bold text-slate-900">
                  {autoApproved
                    ? `ยินดีด้วย! คุณผ่านการยืนยันทักษะ ${quiz.skillTag.name} แล้ว`
                    : `ยังไม่ผ่านเกณฑ์ ${quiz.passThreshold}% สำหรับ ${quiz.skillTag.name}`}
                </h1>
                <p className="mt-1 text-sm text-slate-700">
                  {autoApproved
                    ? "ระบบอนุมัติป้าย Verified Skill (TEACH) ให้อัตโนมัติทันทีโดยไม่ต้องรอแอดมิน และโปรไฟล์ของคุณจะได้รับคะแนนโบนัสในการจับคู่ติวเตอร์"
                    : isCooldownActive
                      ? `คุณได้ ${gradingResult.scorePercent}% (เกณฑ์ผ่านคือ ${quiz.passThreshold}%) และครบโควตาสอบไม่ผ่าน 2 ครั้งใน 24 ชม. แล้ว กรุณารอครบ Cooldown ก่อนลองใหม่`
                      : `คุณได้ ${gradingResult.scorePercent}% (เกณฑ์ผ่านคือ ${quiz.passThreshold}%) สามารถทบทวนแนวคิดด้านล่างแล้วกดทำแบบทดสอบใหม่ได้ (เหลือโอกาสอีก ${Math.max(0, 2 - (cooldown?.failedCountInWindow ?? 1))} ครั้งในรอบ 24 ชม.)`}
                </p>
                {timedOutAutoSubmitted && (
                  <p className="mt-1.5 text-xs font-semibold text-amber-800">
                    * หมดเวลาทำแบบทดสอบ ระบบส่งคำตอบที่มีอยู่ให้อัตโนมัติ
                  </p>
                )}
              </div>
            </div>

            <div className="shrink-0 rounded-2xl border border-slate-200 bg-white px-6 py-4 text-center shadow-xs">
              <div className="text-xs font-medium text-slate-500">
                Final Score
              </div>
              <div
                className={`mt-1 text-3xl font-extrabold ${
                  autoApproved ? "text-teal-700" : "text-rose-700"
                }`}
              >
                {gradingResult.scorePercent}%
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500">
                {gradingResult.earnedPoints} / {gradingResult.totalQuestions} pts •{" "}
                {formatTimer(attempt.durationSec)}
              </div>
            </div>
          </div>

          {!autoApproved && isCooldownActive && cooldown?.nextRetryAt && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-900">
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <Lock className="h-3.5 w-3.5" />
                ติด Cooldown 24 ชม. — เหลือเวลา {cooldownRemaining.countdownText}
              </span>
              {cooldownRemaining.retryDateText && (
                <span>ลองใหม่ได้ตั้งแต่: {cooldownRemaining.retryDateText}</span>
              )}
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center gap-3">
            {!isCooldownActive ? (
              <button
                type="button"
                onClick={() => void loadQuiz()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-800"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                ทำแบบทดสอบอีกครั้ง (สุ่มชุดใหม่)
              </button>
            ) : (
              <span className="inline-flex cursor-not-allowed items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-100 px-4 py-2.5 text-xs font-semibold text-slate-500">
                <Lock className="h-3.5 w-3.5" />
                ติด Cooldown 24 ชม.
              </span>
            )}
            <Link
              href="/profile"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              ดูป้าย Verified ในโปรไฟล์
            </Link>
            <Link
              href={`/match?skill=${quiz.skillTag.slug}`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-semibold text-teal-900 hover:bg-teal-100"
            >
              <Sparkles className="h-3.5 w-3.5" />
              ไปหน้าจับคู่ติวเตอร์ (/match)
            </Link>
          </div>
        </section>

        {/* Per-question Breakdown */}
        <section className="mt-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900">
            {autoApproved
              ? "เฉลยและคำอธิบายรายข้อ (Question-by-Question Review)"
              : "ผลการตรวจและแนวทางทบทวนรายข้อ (Score Breakdown)"}
          </h2>
          {gradingResult.results.map((item, idx) => {
            const q = questionById.get(item.questionId);
            if (!q) return null;

            return (
              <div
                key={item.questionId}
                className={`rounded-2xl border bg-white p-5 shadow-xs ${
                  item.isCorrect ? "border-teal-200" : "border-rose-200"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-700">
                      ข้อที่ {idx + 1}
                    </span>
                    <span className="rounded-md bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-800">
                      {item.questionType}
                    </span>
                  </div>
                  {item.isCorrect ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-semibold text-teal-800">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      ถูกต้อง (+{item.earnedPoints})
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
                      <XCircle className="h-3.5 w-3.5" />
                      ไม่ครบถ้วน (+{item.earnedPoints})
                    </span>
                  )}
                </div>

                <p className="mt-3 text-sm font-semibold text-slate-900">
                  {q.prompt}
                </p>

                <div className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <div className="font-semibold text-slate-500">
                      คำตอบของคุณ:
                    </div>
                    <div className="mt-1 font-medium text-slate-900">
                      {formatReadableAnswer(q, item.submittedAnswer)}
                    </div>
                  </div>
                  {item.correctAnswer !== null ? (
                    <div className="rounded-xl border border-teal-200 bg-teal-50/70 p-3">
                      <div className="font-semibold text-teal-800">
                        คำตอบที่ถูกต้อง:
                      </div>
                      <div className="mt-1 font-medium text-teal-950">
                        {formatReadableAnswer(q, item.correctAnswer)}
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3">
                      <div className="flex items-center gap-1.5 font-semibold text-amber-900">
                        <Lock className="h-3.5 w-3.5" />
                        คำตอบที่ถูกต้อง:
                      </div>
                      <div className="mt-1 font-medium text-amber-800">
                        ซ่อนเฉลยคำตอบที่ถูกต้องเพื่อป้องกันการจำคำตอบไปสอบซ้ำ
                      </div>
                    </div>
                  )}
                </div>

                {item.explanation && (
                  <p className="mt-3 rounded-xl bg-blue-50/70 px-3.5 py-2.5 text-xs leading-relaxed text-blue-950">
                    <strong className="font-semibold">
                      {item.correctAnswer !== null
                        ? "คำอธิบาย:"
                        : "แนวทางทบทวน:"}
                    </strong>{" "}
                    {item.explanation}
                  </p>
                )}
              </div>
            );
          })}
        </section>
      </div>
    );
  }

  // ================= ACTIVE QUIZ VIEW =================
  const isCriticalTime = timeLeftSec <= 20;
  const isWarningTime = timeLeftSec <= 60 && timeLeftSec > 20;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      {/* Sticky Countdown & Progress Bar */}
      <div className="sticky top-[65px] z-30 rounded-2xl border border-slate-200 bg-white/95 p-4 shadow-sm backdrop-blur">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Link
                href="/quiz"
                className="text-xs font-semibold text-slate-500 hover:text-blue-900"
              >
                &larr; Quiz Hub
              </Link>
              <span className="text-slate-300">/</span>
              <span className="text-xs font-semibold text-blue-900">
                {quiz.skillTag.category.name}
              </span>
            </div>
            <h1 className="mt-0.5 text-lg font-bold text-slate-900 sm:text-xl">
              {quiz.skillTag.name}
              {quiz.skillTag.nameTh && (
                <span className="ml-2 text-sm font-medium text-slate-500">
                  ({quiz.skillTag.nameTh})
                </span>
              )}
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden text-right text-xs text-slate-500 sm:block">
              <div>
                ตอบแล้ว{" "}
                <strong className="text-slate-900">
                  {answeredCount}/{quiz.questions.length}
                </strong>{" "}
                ข้อ
              </div>
              <div>เกณฑ์ผ่าน &ge; {quiz.passThreshold}%</div>
            </div>

            <div
              className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-bold tabular-nums ${
                isCriticalTime
                  ? "animate-pulse border-rose-300 bg-rose-50 text-rose-700"
                  : isWarningTime
                    ? "border-amber-300 bg-amber-50 text-amber-800"
                    : "border-blue-200 bg-blue-50 text-blue-900"
              }`}
              aria-live="polite"
            >
              <Clock className="h-4 w-4" />
              {formatTimer(timeLeftSec)}
            </div>
          </div>
        </div>

        {/* Question completion pills */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {quiz.questions.map((q, idx) => {
            const done = isQuestionAnswered(q, answers[q.id]);
            return (
              <a
                key={q.id}
                href={`#question-${idx + 1}`}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition ${
                  done
                    ? "bg-teal-100 text-teal-900"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                Q{idx + 1}
                {done && <CheckCircle2 className="h-3 w-3" />}
              </a>
            );
          })}
        </div>
      </div>

      {quiz.existingVerification?.isVerified && (
        <div className="mt-4 flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-xs text-teal-900">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-700" />
          <span>
            คุณได้รับป้าย Verified สำหรับทักษะนี้แล้ว (คะแนนเดิม{" "}
            <strong>{quiz.existingVerification.verifiedScore ?? 70}%</strong>) —
            การทำแบบทดสอบใหม่จะอัปเดตคะแนนเมื่อสอบผ่าน &ge; {quiz.passThreshold}%
          </span>
        </div>
      )}

      {submitError && (
        <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
          {submitError}
        </div>
      )}

      {/* Questions List */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleSubmit(false);
        }}
        className="mt-6 space-y-6"
      >
        {quiz.questions.map((q, idx) => {
          const currentAnswer = answers[q.id];

          return (
            <div
              key={q.id}
              id={`question-${idx + 1}`}
              className="scroll-mt-36 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="rounded-lg bg-blue-900 px-2.5 py-1 text-xs font-bold text-white">
                    Question {idx + 1}
                  </span>
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                    {q.questionType === "SINGLE_CHOICE"
                      ? "Single Choice (เลือก 1 ข้อ)"
                      : q.questionType === "MULTI_CHOICE"
                        ? "Multi Choice (เลือกได้หลายข้อ)"
                        : "Concept Matching (จับคู่แนวคิด)"}
                  </span>
                </div>
                <span className="text-[11px] font-medium text-slate-500">
                  Difficulty: {q.difficulty}
                </span>
              </div>

              <h2 className="mt-3 text-base font-semibold leading-snug text-slate-900">
                {q.prompt}
              </h2>

              {/* SINGLE_CHOICE */}
              {q.questionType === "SINGLE_CHOICE" &&
                Array.isArray(q.options) && (
                  <div className="mt-4 space-y-2.5">
                    {q.options.map((opt) => {
                      const selected = currentAnswer === opt.id;
                      return (
                        <label
                          key={opt.id}
                          className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 text-sm transition ${
                            selected
                              ? "border-blue-800 bg-blue-50/70 text-slate-900 ring-1 ring-blue-800"
                              : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                          }`}
                        >
                          <input
                            type="radio"
                            name={`q-${q.id}`}
                            value={opt.id}
                            checked={selected}
                            onChange={() => handleSingleChoice(q.id, opt.id)}
                            className="mt-0.5 h-4 w-4 accent-blue-900"
                          />
                          <span>
                            <strong className="mr-1.5 font-semibold uppercase text-slate-500">
                              {opt.id}.
                            </strong>
                            {opt.label}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                )}

              {/* MULTI_CHOICE */}
              {q.questionType === "MULTI_CHOICE" &&
                Array.isArray(q.options) && (
                  <div className="mt-4 space-y-2.5">
                    <p className="text-xs font-medium text-slate-500">
                      เลือกคำตอบที่ถูกต้องทั้งหมด (Select all that apply)
                    </p>
                    {q.options.map((opt) => {
                      const selectedIds = Array.isArray(currentAnswer)
                        ? currentAnswer
                        : [];
                      const selected = selectedIds.includes(opt.id);
                      return (
                        <label
                          key={opt.id}
                          className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 text-sm transition ${
                            selected
                              ? "border-blue-800 bg-blue-50/70 text-slate-900 ring-1 ring-blue-800"
                              : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={selected}
                            onChange={() => handleMultiChoice(q.id, opt.id)}
                            className="mt-0.5 h-4 w-4 rounded accent-blue-900"
                          />
                          <span>
                            <strong className="mr-1.5 font-semibold uppercase text-slate-500">
                              {opt.id}.
                            </strong>
                            {opt.label}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                )}

              {/* MATCHING */}
              {q.questionType === "MATCHING" &&
                isMatchingOptions(q.options) && (
                  <div className="mt-4 space-y-3">
                    <p className="text-xs font-medium text-slate-500">
                      จับคู่หัวข้อด้านซ้ายให้ตรงกับคำอธิบายที่ถูกต้องด้านขวา
                    </p>
                    {q.options.left.map((leftItem) => {
                      const mapVal =
                        currentAnswer &&
                        typeof currentAnswer === "object" &&
                        !Array.isArray(currentAnswer)
                          ? currentAnswer[leftItem.id] || ""
                          : "";
                      return (
                        <div
                          key={leftItem.id}
                          className="grid gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 sm:grid-cols-12 sm:items-center"
                        >
                          <div className="sm:col-span-5">
                            <span className="mr-2 inline-block rounded bg-white px-1.5 py-0.5 text-[11px] font-bold text-slate-500">
                              {leftItem.id}
                            </span>
                            <span className="text-sm font-semibold text-slate-900">
                              {leftItem.label}
                            </span>
                          </div>
                          <div className="sm:col-span-7">
                            <select
                              value={mapVal}
                              onChange={(e) =>
                                handleMatchingChange(
                                  q.id,
                                  leftItem.id,
                                  e.target.value
                                )
                              }
                              aria-label={`Match for ${leftItem.label}`}
                              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-blue-800 focus:outline-none sm:text-sm"
                            >
                              <option value="">
                                -- เลือกคำอธิบายที่ตรงกัน --
                              </option>
                              {isMatchingOptions(q.options) &&
                                q.options.right.map((rightItem) => (
                                  <option
                                    key={rightItem.id}
                                    value={rightItem.id}
                                  >
                                    {rightItem.id}: {rightItem.label}
                                  </option>
                                ))}
                            </select>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
            </div>
          );
        })}

        {/* Submit Footer */}
        <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <div className="text-xs text-slate-600">
            ตอบครบ{" "}
            <strong className="text-slate-900">
              {answeredCount} จาก {quiz.questions.length} ข้อ
            </strong>{" "}
            • เมื่อกดส่งระบบจะตรวจคะแนนและอนุมัติ Verified Skill ให้อัตโนมัติหากได้ &ge;{" "}
            {quiz.passThreshold}%
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-900 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Send className="h-4 w-4" />
            {submitting
              ? "กำลังตรวจคำตอบ..."
              : "ส่งคำตอบ (Submit & Auto-Grade)"}
          </button>
        </div>
      </form>
    </div>
  );
}
