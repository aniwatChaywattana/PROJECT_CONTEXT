"use client";

import { use, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  Award,
  CheckCircle2,
  Clock,
  GraduationCap,
  Layers,
  Lock,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  XCircle,
} from "lucide-react";
import { usePreferences } from "@/components/PreferencesProvider";
import {
  QUIZ_COOLDOWN_HOURS,
  QUIZ_MAX_FAILED_ATTEMPTS_PER_WINDOW,
  QUIZ_QUESTIONS_PER_ATTEMPT,
  QUIZ_TIME_LIMIT_SEC,
  type QuizCooldownEvaluation,
  type QuizSubmittedAnswer,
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
  questionsPerAttempt?: number;
  totalBankCount?: number;
  reserveCount?: number;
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
  nowMs: number,
  lang: "th" | "en",
  t: (th: string, en: string) => string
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
  const countdownText = t(
    `${hours} ชม. ${String(mins).padStart(2, "0")} นาที ${String(secs).padStart(2, "0")} วินาที`,
    `${hours}h ${String(mins).padStart(2, "0")}m ${String(secs).padStart(2, "0")}s`
  );
  const retryDateText = new Date(targetMs).toLocaleString(
    lang === "en" ? "en-US" : "th-TH",
    {
      dateStyle: "medium",
      timeStyle: "short",
    }
  );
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
  value: QuizSubmittedAnswer | null,
  t: (th: string, en: string) => string
): string {
  if (value === null || value === undefined) {
    return t("ไม่ได้ตอบ", "Unanswered");
  }

  if (q.questionType === "SINGLE_CHOICE" && Array.isArray(q.options)) {
    const id = String(value);
    const found = q.options.find((o) => o.id === id);
    return found ? `${found.id.toUpperCase()}. ${found.label}` : id;
  }

  if (q.questionType === "MULTI_CHOICE" && Array.isArray(q.options)) {
    const choiceOptions = q.options;
    const ids = Array.isArray(value) ? value : [];
    if (ids.length === 0) return t("ไม่ได้เลือก", "None selected");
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
      return `${l.label} → ${rightOpt ? rightOpt.label : t("ยังไม่ได้จับคู่", "Not matched")}`;
    });
    return pairs.join(" • ");
  }

  return String(value);
}

function getQuestionTypeLabel(
  questionType: QuestionType,
  t: (th: string, en: string) => string
): string {
  if (questionType === "SINGLE_CHOICE") {
    return t("เลือกคำตอบเดียว (1 คะแนน)", "Single Choice (1 pt)");
  }
  if (questionType === "MULTI_CHOICE") {
    return t("เลือกได้หลายข้อ (1 คะแนน)", "Multi Choice (1 pt)");
  }
  return t("จับคู่แนวคิด (คะแนนตามสัดส่วน)", "Concept Matching (Proportional)");
}

function getDifficultyLabel(
  difficulty: QuizQuestionClient["difficulty"],
  t: (th: string, en: string) => string
): string {
  if (difficulty === "EASY") return t("ระดับ: ง่าย", "Difficulty: Easy");
  if (difficulty === "HARD") return t("ระดับ: ยาก", "Difficulty: Hard");
  return t("ระดับ: ปานกลาง", "Difficulty: Medium");
}

export default function TimedQuizRunnerPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  const { lang, theme, t } = usePreferences();
  const isWhitePurple = theme === "white-purple";

  const [quiz, setQuiz] = useState<QuizLoadPayload | null>(null);
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [unauthenticated, setUnauthenticated] = useState(false);
  const [cooldownBlocked, setCooldownBlocked] = useState<{
    messageTh: string;
    messageEn: string;
    cooldown: QuizCooldownEvaluation;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const [answers, setAnswers] = useState<Record<string, QuizSubmittedAnswer>>({});
  const [timeLeftSec, setTimeLeftSec] = useState<number>(QUIZ_TIME_LIMIT_SEC);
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
          messageTh:
            body.error ||
            "ถึงขีดจำกัดการสอบซ้ำชั่วคราว กรุณารอครบ Cooldown ก่อนลองใหม่",
          messageEn:
            "Retake limit reached temporarily. Please wait until the cooldown period ends before trying again.",
          cooldown: body.cooldown ?? {
            allowed: false,
            failedCountInWindow: QUIZ_MAX_FAILED_ATTEMPTS_PER_WINDOW,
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
              messageTh:
                body.error ||
                `หมดเวลาทำแบบทดสอบและครบโควตาการสอบในรอบ ${QUIZ_COOLDOWN_HOURS} ชม. แล้ว`,
              messageEn: `Quiz timer expired and the ${QUIZ_COOLDOWN_HOURS}-hour attempt quota has been reached.`,
              cooldown: body.cooldown,
            });
            return;
          }
          if (body.expired) {
            setError(
              body.error || "หมดเวลาทำแบบทดสอบแล้ว กรุณาเริ่มทำแบบทดสอบใหม่"
            );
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
        <div className="h-72 animate-pulse rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8" />
      </div>
    );
  }

  if (unauthenticated) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
        <div
          className={`rmutp-banner-pop relative overflow-hidden rounded-3xl border shadow-[var(--card-shadow)] ${
            isWhitePurple
              ? "border-[var(--border-subtle)]"
              : "border-[#d8ba8e]/25"
          }`}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden"
          >
            <img
              src="/images/twilight-lounge.jpg"
              alt=""
              className="h-full w-full scale-[1.03] object-cover object-center"
            />
            {isWhitePurple ? (
              <>
                <div className="absolute inset-0 bg-gradient-to-b from-[#faf8ff]/90 via-[#f4efff]/84 to-[#faf8ff]/96" />
                <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(109,40,217,0.12)_0%,rgba(250,248,255,0.28)_68%)]" />
              </>
            ) : (
              <>
                <div className="absolute inset-0 bg-gradient-to-b from-[#0a0614]/86 via-[#120b24]/70 to-[#090612]/94" />
                <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(124,58,237,0.18)_0%,rgba(9,6,18,0.5)_70%)]" />
              </>
            )}
          </div>

          <div className="relative z-10 p-8 text-center sm:p-10">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-200 bg-amber-50 text-amber-700 shadow-sm">
              <Lock className="h-6 w-6" />
            </div>
            <div className="mt-4 flex justify-center">
              <span className="rmutp-eyebrow inline-flex items-center gap-1.5">
                <GraduationCap className="h-3.5 w-3.5" />
                <span>
                  {t(
                    "RMUTP VERIFIED ASSESSMENT • AUTHENTICATION REQUIRED",
                    "RMUTP VERIFIED ASSESSMENT • AUTHENTICATION REQUIRED"
                  )}
                </span>
              </span>
            </div>
            <h1
              className={`rmutp-heading-editorial mt-2.5 text-2xl sm:text-3xl ${
                isWhitePurple ? "text-[var(--text-primary)]" : "text-white"
              }`}
            >
              <span className="font-light">
                {t("กรุณาเข้าสู่ระบบ ", "Please Log In ")}
              </span>
              <span
                className={`font-semibold ${
                  isWhitePurple ? "text-[#5b21b6]" : "text-white"
                }`}
              >
                {t(
                  "ก่อนทำแบบทดสอบยืนยันทักษะ",
                  "Before Starting a Skill Quiz"
                )}
              </span>
            </h1>
            <p
              className={`mx-auto mt-2.5 max-w-md text-sm leading-relaxed ${
                isWhitePurple ? "text-[var(--text-secondary)]" : "text-white/80"
              }`}
            >
              {t(
                "ระบบต้องเชื่อมโยงผลคะแนนกับบัญชีนักศึกษา RMUTP ของคุณเพื่อออกป้าย Verified Skill แบบอัตโนมัติ (Auto-Approve)",
                "Your score must be linked to your RMUTP student account to award your Verified Skill badge automatically."
              )}
            </p>
            <div
              className={`rmutp-hairline mx-auto my-6 max-w-xs ${
                isWhitePurple ? "" : "!bg-white/15"
              }`}
            />
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/login"
                className="rmutp-btn-gold inline-flex items-center rounded-full px-6 py-2.5 text-sm font-semibold"
              >
                {t("เข้าสู่ระบบ", "Log In")}
              </Link>
              <Link
                href="/register"
                className={`rmutp-pill-pop rounded-full border px-5 py-2.5 text-sm font-semibold backdrop-blur-md ${
                  isWhitePurple
                    ? "border-[var(--border-strong)] bg-white/86 text-[var(--text-primary)] hover:bg-white"
                    : "border-[#d8ba8e]/35 bg-[#120c22]/75 text-white hover:border-[#d8ba8e]/65"
                }`}
              >
                {t("สมัครสมาชิก", "Sign Up")}
              </Link>
              <Link
                href="/quiz"
                className={`rounded-full px-4 py-2.5 text-sm font-medium ${
                  isWhitePurple
                    ? "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    : "text-white/70 hover:text-white"
                }`}
              >
                {t("← กลับหน้าศูนย์ทดสอบ", "← Back to Quiz Hub")}
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (cooldownBlocked) {
    const remaining = formatCooldownRemaining(
      cooldownBlocked.cooldown.nextRetryAt,
      nowMs,
      lang,
      t
    );
    const cooldownFinished =
      Boolean(cooldownBlocked.cooldown.nextRetryAt) && remaining.diffSec === 0;

    return (
      <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
        <div
          className={`rmutp-banner-pop overflow-hidden rounded-3xl border bg-[var(--bg-surface)] shadow-[var(--card-shadow)] ${
            isWhitePurple
              ? "border-[var(--border-strong)]"
              : "border-[#d8ba8e]/30"
          }`}
        >
          {/* Editorial Atmospheric Cooldown Header */}
          <div className="relative overflow-hidden p-6 sm:p-8">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 overflow-hidden"
            >
              <img
                src="/images/twilight-lounge.jpg"
                alt=""
                className="h-full w-full scale-[1.03] object-cover object-center"
              />
              {isWhitePurple ? (
                <>
                  <div className="absolute inset-0 bg-gradient-to-b from-[#faf8ff]/90 via-[#f4efff]/84 to-[#faf8ff]/96" />
                  <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(109,40,217,0.12)_0%,rgba(250,248,255,0.28)_68%)]" />
                </>
              ) : (
                <>
                  <div className="absolute inset-0 bg-gradient-to-b from-[#0a0614]/86 via-[#120b24]/70 to-[#090612]/94" />
                  <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(124,58,237,0.18)_0%,rgba(9,6,18,0.5)_70%)]" />
                </>
              )}
            </div>

            <div className="relative z-10 flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-amber-300 bg-amber-50 text-amber-800 shadow-sm">
                <Lock className="h-6 w-6" />
              </div>
              <div>
                <div className="rmutp-eyebrow">
                  {t(
                    `ANTI-FARMING GUARD • COOLDOWN ${QUIZ_COOLDOWN_HOURS} ชม.`,
                    `ANTI-FARMING GUARD • ${QUIZ_COOLDOWN_HOURS}H COOLDOWN`
                  )}
                </div>
                <h1
                  className={`rmutp-heading-editorial mt-1.5 text-xl sm:text-2xl ${
                    isWhitePurple ? "text-[var(--text-primary)]" : "text-white"
                  }`}
                >
                  <span className="font-semibold">
                    {t(cooldownBlocked.messageTh, cooldownBlocked.messageEn)}
                  </span>
                </h1>
                <p
                  className={`mt-2 text-sm leading-relaxed ${
                    isWhitePurple
                      ? "text-[var(--text-secondary)]"
                      : "text-white/80"
                  }`}
                >
                  {t(
                    `คุณใช้สิทธิ์สอบไม่ผ่านครบ ${cooldownBlocked.cooldown.failedCountInWindow} ครั้งภายในรอบ ${QUIZ_COOLDOWN_HOURS} ชั่วโมงสำหรับทักษะ ${slug} ระบบจึงล็อกการสอบซ้ำชั่วคราวเพื่อให้ผู้เรียนได้ทบทวนเนื้อหาจริงก่อนลองใหม่`,
                    `You have reached ${cooldownBlocked.cooldown.failedCountInWindow} failed attempts within ${QUIZ_COOLDOWN_HOURS} hours for skill "${slug}". Retakes are paused so you can review the concepts before trying again.`
                  )}
                </p>
              </div>
            </div>
          </div>

          <div className="rmutp-hairline" />

          <div className="p-6 sm:p-8">
            {cooldownBlocked.cooldown.nextRetryAt && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-semibold tabular-nums">
                    <Clock className="h-4 w-4 text-amber-700" />
                    {cooldownFinished
                      ? t(
                          "ครบกำหนด Cooldown แล้ว สามารถลองเริ่มแบบทดสอบใหม่ได้",
                          "Cooldown complete! You can start a new quiz attempt now."
                        )
                      : t(
                          `เหลือเวลาอีก ${remaining.countdownText}`,
                          `Time remaining: ${remaining.countdownText}`
                        )}
                  </span>
                  {remaining.retryDateText && (
                    <span className="text-xs font-medium text-amber-800">
                      {t(
                        `สอบใหม่ได้ตั้งแต่: ${remaining.retryDateText}`,
                        `Available at: ${remaining.retryDateText}`
                      )}
                    </span>
                  )}
                </div>
              </div>
            )}

            <p className="mt-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 py-3 text-xs leading-relaxed text-[var(--text-secondary)]">
              {t(
                "หมายเหตุ: ระหว่างรอ Cooldown คุณยังสามารถเพิ่มพอร์ตโฟลิโอ (GitHub / Figma) ที่หน้าโปรไฟล์เพื่อแสดงป้าย Tier 1 Portfolio-Declared หรือค้นหาเพื่อนติวเตอร์ที่ /match ได้ตามปกติ",
                "Note: While waiting for cooldown, you can still add portfolio links (GitHub / Figma) on your Profile for a Tier 1 Portfolio-Declared badge or browse peer mentors on /match."
              )}
            </p>

            <div className="rmutp-hairline my-5" />

            <div className="flex flex-wrap items-center gap-3">
              {cooldownFinished && (
                <button
                  type="button"
                  onClick={() => void loadQuiz()}
                  className="rmutp-btn-gold inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-xs font-semibold"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {t("เริ่มทำแบบทดสอบใหม่", "Start Fresh Quiz")}
                </button>
              )}
              <Link
                href="/quiz"
                className="rmutp-pill-pop inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 py-2.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                {t("กลับหน้าศูนย์ทดสอบทักษะ", "Back to Skill Verification Hub")}
              </Link>
              <div className="flex items-center gap-2">
                <Link
                  href={`/match?skill=${encodeURIComponent(slug)}`}
                  className="rmutp-pill-pop inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-semibold text-teal-900 hover:bg-teal-100"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {t("ไปหน้าจับคู่ติวเตอร์ (/match)", "Go to Mentor Matching (/match)")}
                </Link>
                <Link
                  href={`/match?skill=${encodeURIComponent(slug)}`}
                  aria-label={t("ไปหน้าจับคู่ติวเตอร์", "Go to Mentor Matching")}
                  className="rmutp-circle-arrow shrink-0"
                >
                  <ArrowUpRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error || !quiz) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
        <div className="rmutp-card-3d rounded-3xl border border-rose-200 bg-rose-50 p-7 text-rose-900">
          <div className="rmutp-eyebrow !text-rose-700">
            {t("QUIZ LOAD ERROR", "QUIZ LOAD ERROR")}
          </div>
          <h1 className="rmutp-heading-editorial mt-1 text-xl font-semibold">
            {t("ไม่สามารถโหลดแบบทดสอบได้", "Unable to load quiz")}
          </h1>
          <p className="mt-1.5 text-sm">
            {error || t("ไม่พบแบบทดสอบที่ต้องการ", "Quiz not found.")}
          </p>
          <div className="rmutp-hairline my-5" />
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/quiz"
              className="rmutp-pill-pop inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] shadow-sm hover:bg-[var(--bg-elevated)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {t("กลับไปที่ศูนย์ทดสอบทักษะ", "Back to Skill Verification Hub")}
            </Link>
            <Link
              href={`/match?skill=${encodeURIComponent(slug)}`}
              className="rmutp-pill-pop inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-4 py-2 text-xs font-semibold text-teal-900 hover:bg-teal-100"
            >
              {t("ไปหน้าจับคู่ติวเตอร์ (/match)", "Go to Mentor Matching (/match)")}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const skillDisplayName =
    lang === "en"
      ? quiz.skillTag.name
      : quiz.skillTag.nameTh || quiz.skillTag.name;
  const categoryDisplayName =
    lang === "en"
      ? quiz.skillTag.category.name
      : quiz.skillTag.category.nameTh || quiz.skillTag.category.name;

  const totalBankCount = quiz.totalBankCount ?? quiz.totalPoolCount ?? quiz.questions.length;
  const perAttemptCount = quiz.questions.length || (quiz.questionsPerAttempt ?? QUIZ_QUESTIONS_PER_ATTEMPT);
  const reserveCount =
    quiz.reserveCount ?? Math.max(0, totalBankCount - perAttemptCount);
  const timeLimitMin = Math.round(quiz.timeLimitSec / 60);

  // ================= RESULT VIEW =================
  if (submissionResult) {
    const { gradingResult, autoApproved, attempt, cooldown } = submissionResult;
    const questionById = new Map(quiz.questions.map((q) => [q.id, q]));
    const isCooldownActive = Boolean(cooldown && !cooldown.allowed);
    const cooldownRemaining = formatCooldownRemaining(
      cooldown?.nextRetryAt,
      nowMs,
      lang,
      t
    );
    const remainingRetries = Math.max(
      0,
      QUIZ_MAX_FAILED_ATTEMPTS_PER_WINDOW - (cooldown?.failedCountInWindow ?? 1)
    );

    return (
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <Link
          href="/quiz"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--accent-secondary)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {t("กลับไปหน้าศูนย์ทดสอบยืนยันทักษะ", "Back to Skill Verification Hub")}
        </Link>

        {/* Auto-Approve or Retry Editorial Hero Banner */}
        <section
          className={`rmutp-banner-pop relative mt-4 overflow-hidden rounded-3xl border shadow-[var(--card-shadow)] ${
            autoApproved
              ? isWhitePurple
                ? "border-teal-300"
                : "border-teal-400/35"
              : isWhitePurple
                ? "border-amber-300"
                : "border-[#d8ba8e]/35"
          }`}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden"
          >
            <img
              src="/images/twilight-lounge.jpg"
              alt=""
              className="h-full w-full scale-[1.03] object-cover object-center"
            />
            {isWhitePurple ? (
              <>
                <div className="absolute inset-0 bg-gradient-to-b from-[#faf8ff]/90 via-[#f4efff]/84 to-[#faf8ff]/96" />
                <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(109,40,217,0.12)_0%,rgba(250,248,255,0.28)_68%)]" />
              </>
            ) : (
              <>
                <div className="absolute inset-0 bg-gradient-to-b from-[#0a0614]/86 via-[#120b24]/68 to-[#090612]/94" />
                <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(124,58,237,0.18)_0%,rgba(9,6,18,0.48)_70%)]" />
              </>
            )}
          </div>

          <div className="relative z-10 p-6 sm:p-8">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-4">
                <div
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl shadow-md ${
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
                  <div className="rmutp-eyebrow inline-flex items-center gap-1.5">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    <span>
                      {autoApproved
                        ? t(
                            "AUTO-APPROVED VERIFIED SKILL BADGE",
                            "AUTO-APPROVED VERIFIED SKILL BADGE"
                          )
                        : t(
                            "VERIFICATION THRESHOLD NOT MET",
                            "VERIFICATION THRESHOLD NOT MET"
                          )}
                    </span>
                  </div>
                  <h1
                    className={`rmutp-heading-editorial mt-1.5 text-2xl sm:text-3xl ${
                      isWhitePurple ? "text-[var(--text-primary)]" : "text-white"
                    }`}
                  >
                    {autoApproved ? (
                      <>
                        <span className="font-light">
                          {t("ยินดีด้วย! คุณผ่านการยืนยัน ", "Congratulations! You verified ")}
                        </span>
                        <span
                          className={`font-semibold ${
                            isWhitePurple ? "text-[#5b21b6]" : "text-white"
                          }`}
                        >
                          {skillDisplayName}
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="font-light">
                          {t(
                            `ยังไม่ผ่านเกณฑ์ ${quiz.passThreshold}% สำหรับ `,
                            `Score below ${quiz.passThreshold}% for `
                          )}
                        </span>
                        <span
                          className={`font-semibold ${
                            isWhitePurple ? "text-[#5b21b6]" : "text-white"
                          }`}
                        >
                          {skillDisplayName}
                        </span>
                      </>
                    )}
                  </h1>
                  <p
                    className={`mt-2 text-sm leading-relaxed ${
                      isWhitePurple
                        ? "text-[var(--text-secondary)]"
                        : "text-white/80"
                    }`}
                  >
                    {autoApproved
                      ? t(
                          "ระบบอนุมัติป้าย Verified Skill (TEACH) ให้อัตโนมัติทันทีโดยไม่ต้องรอแอดมิน และโปรไฟล์ของคุณจะได้รับคะแนนโบนัสในการจับคู่ติวเตอร์",
                          "Your TEACH skill is now Verified automatically without admin review, and your profile receives a mentor matching score bonus."
                        )
                      : isCooldownActive
                        ? t(
                            `คุณได้ ${gradingResult.scorePercent}% (เกณฑ์ผ่านคือ ${quiz.passThreshold}%) และครบโควตาสอบไม่ผ่าน ${QUIZ_MAX_FAILED_ATTEMPTS_PER_WINDOW} ครั้งใน ${QUIZ_COOLDOWN_HOURS} ชม. แล้ว กรุณารอครบ Cooldown ก่อนลองใหม่`,
                            `You scored ${gradingResult.scorePercent}% (pass threshold: ${quiz.passThreshold}%) and reached ${QUIZ_MAX_FAILED_ATTEMPTS_PER_WINDOW} failed attempts in ${QUIZ_COOLDOWN_HOURS}h. Please wait for cooldown before retrying.`
                          )
                        : t(
                            `คุณได้ ${gradingResult.scorePercent}% (เกณฑ์ผ่านคือ ${quiz.passThreshold}%) สามารถทบทวนแนวคิดด้านล่างแล้วกดทำแบบทดสอบใหม่ได้ (เหลือโอกาสอีก ${remainingRetries} ครั้งในรอบ ${QUIZ_COOLDOWN_HOURS} ชม.)`,
                            `You scored ${gradingResult.scorePercent}% (pass threshold: ${quiz.passThreshold}%). Review the explanations below and try a fresh randomized set (${remainingRetries} attempt remaining in this ${QUIZ_COOLDOWN_HOURS}h window).`
                          )}
                  </p>
                  {timedOutAutoSubmitted && (
                    <p
                      className={`mt-2 text-xs font-semibold ${
                        isWhitePurple ? "text-amber-800" : "text-amber-300"
                      }`}
                    >
                      {t(
                        "* หมดเวลาทำแบบทดสอบ ระบบส่งคำตอบที่มีอยู่ให้อัตโนมัติ",
                        "* Time expired — your saved answers were submitted automatically."
                      )}
                    </p>
                  )}
                </div>
              </div>

              <div
                className={`rmutp-card-3d shrink-0 rounded-2xl border px-6 py-4 text-center backdrop-blur-md ${
                  isWhitePurple
                    ? "border-[var(--border-strong)] bg-white/88 shadow-sm"
                    : "border-[#d8ba8e]/30 bg-[#120c22]/80 shadow-xl"
                }`}
              >
                <div
                  className={`text-[11px] font-semibold uppercase tracking-[0.1em] ${
                    isWhitePurple ? "text-[var(--text-muted)]" : "text-[#e5cb9f]"
                  }`}
                >
                  {t("คะแนนรวม", "Final Score")}
                </div>
                <div
                  className={`mt-1 text-3xl font-extrabold tabular-nums ${
                    autoApproved
                      ? isWhitePurple
                        ? "text-teal-700"
                        : "text-teal-300"
                      : isWhitePurple
                        ? "text-rose-700"
                        : "text-rose-300"
                  }`}
                >
                  {gradingResult.scorePercent}%
                </div>
                <div
                  className={`mt-0.5 text-[11px] ${
                    isWhitePurple ? "text-[var(--text-muted)]" : "text-white/70"
                  }`}
                >
                  {t(
                    `${gradingResult.earnedPoints} / ${gradingResult.totalQuestions} คะแนน • ${formatTimer(attempt.durationSec)}`,
                    `${gradingResult.earnedPoints} / ${gradingResult.totalQuestions} pts • ${formatTimer(attempt.durationSec)}`
                  )}
                </div>
              </div>
            </div>

            {!autoApproved && isCooldownActive && cooldown?.nextRetryAt && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-900">
                <span className="inline-flex items-center gap-1.5 font-semibold tabular-nums">
                  <Lock className="h-3.5 w-3.5" />
                  {t(
                    `ติด Cooldown ${QUIZ_COOLDOWN_HOURS} ชม. — เหลือเวลา ${cooldownRemaining.countdownText}`,
                    `Cooldown ${QUIZ_COOLDOWN_HOURS}h active — ${cooldownRemaining.countdownText} remaining`
                  )}
                </span>
                {cooldownRemaining.retryDateText && (
                  <span>
                    {t(
                      `ลองใหม่ได้ตั้งแต่: ${cooldownRemaining.retryDateText}`,
                      `Retry available: ${cooldownRemaining.retryDateText}`
                    )}
                  </span>
                )}
              </div>
            )}

            <div
              className={`rmutp-hairline my-5 ${
                isWhitePurple ? "" : "!bg-white/15"
              }`}
            />

            <div className="flex flex-wrap items-center gap-3">
              {!isCooldownActive ? (
                <button
                  type="button"
                  onClick={() => void loadQuiz()}
                  className="rmutp-btn-gold inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-xs font-semibold"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {t(
                    "ทำแบบทดสอบอีกครั้ง (สุ่มชุดใหม่)",
                    "Retake Quiz (New Random Set)"
                  )}
                </button>
              ) : (
                <span className="inline-flex cursor-not-allowed items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 py-2.5 text-xs font-semibold text-[var(--text-muted)]">
                  <Lock className="h-3.5 w-3.5" />
                  {t(
                    `ติด Cooldown ${QUIZ_COOLDOWN_HOURS} ชม.`,
                    `Cooldown ${QUIZ_COOLDOWN_HOURS}h Active`
                  )}
                </span>
              )}
              <Link
                href="/profile"
                className={`rmutp-pill-pop inline-flex items-center gap-1.5 rounded-full border px-4 py-2.5 text-xs font-semibold backdrop-blur-md ${
                  isWhitePurple
                    ? "border-[var(--border-strong)] bg-white/88 text-[var(--text-primary)] hover:bg-white"
                    : "border-[#d8ba8e]/35 bg-[#120c22]/75 text-white hover:border-[#d8ba8e]/65"
                }`}
              >
                {t("ดูป้าย Verified ในโปรไฟล์", "View Badge on Profile")}
              </Link>
              <div className="flex items-center gap-2">
                <Link
                  href={`/match?skill=${quiz.skillTag.slug}`}
                  className="rmutp-pill-pop inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-semibold text-teal-900 hover:bg-teal-100"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {t("ไปหน้าจับคู่ติวเตอร์ (/match)", "Go to Mentor Matching (/match)")}
                </Link>
                <Link
                  href={`/match?skill=${quiz.skillTag.slug}`}
                  aria-label={t("ไปหน้าจับคู่ติวเตอร์", "Go to Mentor Matching")}
                  className="rmutp-circle-arrow shrink-0"
                >
                  <ArrowUpRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Per-question Breakdown */}
        <section className="mt-8 space-y-4">
          <div>
            <span className="rmutp-eyebrow">
              {autoApproved
                ? t("VERIFIED ANSWER KEY", "VERIFIED ANSWER KEY")
                : t("ANTI-FARMING REVIEW MODE", "ANTI-FARMING REVIEW MODE")}
            </span>
            <h2 className="rmutp-heading-editorial mt-1 text-xl text-[var(--text-primary)]">
              {autoApproved ? (
                <>
                  <span className="font-light">
                    {t("เฉลยและคำอธิบายรายข้อ ", "Question-by-Question ")}
                  </span>
                  <span className="font-semibold">
                    {t("(Question-by-Question Review)", "Answer Key & Explanations")}
                  </span>
                </>
              ) : (
                <>
                  <span className="font-light">
                    {t("ผลการตรวจและแนวทางทบทวน ", "Question-by-Question ")}
                  </span>
                  <span className="font-semibold">
                    {t("รายข้อ (Score Breakdown)", "Score Breakdown")}
                  </span>
                </>
              )}
            </h2>
          </div>
          {gradingResult.results.map((item, idx) => {
            const q = questionById.get(item.questionId);
            if (!q) return null;

            return (
              <div
                key={item.questionId}
                className={`rmutp-card-3d rounded-2xl border bg-[var(--bg-surface)] p-5 sm:p-6 ${
                  item.isCorrect ? "border-teal-300/70" : "border-rose-300/70"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="rounded-lg bg-[var(--bg-elevated)] px-2.5 py-0.5 text-xs font-bold text-[var(--text-primary)]">
                      {t(`ข้อที่ ${idx + 1}`, `Question ${idx + 1}`)}
                    </span>
                    <span className="rounded-md border border-[var(--border-subtle)] bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text-primary)]">
                      {getQuestionTypeLabel(item.questionType, t)}
                    </span>
                  </div>
                  {item.isCorrect ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-xs font-semibold text-teal-800">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {t(
                        `ถูกต้อง (+${item.earnedPoints})`,
                        `Correct (+${item.earnedPoints})`
                      )}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
                      <XCircle className="h-3.5 w-3.5" />
                      {t(
                        `ไม่ครบถ้วน (+${item.earnedPoints})`,
                        `Incomplete (+${item.earnedPoints})`
                      )}
                    </span>
                  )}
                </div>

                <p className="mt-3 text-sm font-semibold leading-relaxed text-[var(--text-primary)]">
                  {q.prompt}
                </p>

                <div className="rmutp-hairline my-3.5" />

                <div className="grid gap-2.5 text-xs sm:grid-cols-2">
                  <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5">
                    <div className="font-semibold text-[var(--text-muted)]">
                      {t("คำตอบของคุณ:", "Your answer:")}
                    </div>
                    <div className="mt-1 font-medium text-[var(--text-primary)]">
                      {formatReadableAnswer(q, item.submittedAnswer, t)}
                    </div>
                  </div>
                  {item.correctAnswer !== null ? (
                    <div className="rounded-xl border border-teal-200 bg-teal-50 p-3.5">
                      <div className="font-semibold text-teal-800">
                        {t("คำตอบที่ถูกต้อง:", "Correct answer:")}
                      </div>
                      <div className="mt-1 font-medium text-teal-950">
                        {formatReadableAnswer(q, item.correctAnswer, t)}
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5">
                      <div className="flex items-center gap-1.5 font-semibold text-amber-900">
                        <Lock className="h-3.5 w-3.5" />
                        {t("คำตอบที่ถูกต้อง:", "Correct answer:")}
                      </div>
                      <div className="mt-1 font-medium text-amber-800">
                        {t(
                          "ซ่อนเฉลยคำตอบที่ถูกต้องเพื่อป้องกันการจำคำตอบไปสอบซ้ำ",
                          "Answer key is hidden on failed attempts to prevent memorization."
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {item.explanation && (
                  <p className="mt-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--accent-soft)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--text-primary)]">
                    <strong className="font-semibold">
                      {item.correctAnswer !== null
                        ? t("คำอธิบาย:", "Explanation:")
                        : t("แนวทางทบทวน:", "Review Hint:")}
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
  const isCriticalTime = timeLeftSec <= 60;
  const isWarningTime = timeLeftSec <= 300 && timeLeftSec > 60;
  const progressPercent =
    quiz.questions.length > 0
      ? Math.round((answeredCount / quiz.questions.length) * 100)
      : 0;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      {/* Editorial Atmospheric Top Banner */}
      <section
        className={`rmutp-banner-pop relative mb-5 overflow-hidden rounded-3xl border shadow-[var(--card-shadow)] ${
          isWhitePurple
            ? "border-[var(--border-subtle)]"
            : "border-[#d8ba8e]/25"
        }`}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          <img
            src="/images/twilight-lounge.jpg"
            alt=""
            className="h-full w-full scale-[1.03] object-cover object-center"
          />
          {isWhitePurple ? (
            <>
              <div className="absolute inset-0 bg-gradient-to-b from-[#faf8ff]/90 via-[#f4efff]/82 to-[#faf8ff]/96" />
              <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(109,40,217,0.12)_0%,rgba(250,248,255,0.28)_68%)]" />
            </>
          ) : (
            <>
              <div className="absolute inset-0 bg-gradient-to-b from-[#0a0614]/86 via-[#120b24]/68 to-[#090612]/94" />
              <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(124,58,237,0.18)_0%,rgba(9,6,18,0.48)_70%)]" />
            </>
          )}
        </div>

        <div className="relative z-10 p-5 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Link
              href="/quiz"
              className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                isWhitePurple
                  ? "text-[var(--text-secondary)] hover:text-[#5b21b6]"
                  : "text-white/75 hover:text-[#ead6b7]"
              }`}
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {t("ศูนย์ทดสอบทักษะ", "Quiz Hub")}
            </Link>
            <span className="rmutp-eyebrow inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>
                {categoryDisplayName} •{" "}
                {t("TIMED ASSESSMENT", "TIMED ASSESSMENT")}
              </span>
            </span>
          </div>

          <h1
            className={`rmutp-heading-editorial mt-2.5 text-2xl sm:text-3xl ${
              isWhitePurple ? "text-[var(--text-primary)]" : "text-white"
            }`}
          >
            <span className="font-light">
              {t("แบบทดสอบยืนยันทักษะ ", "Skill Verification • ")}
            </span>
            <span
              className={`font-semibold ${
                isWhitePurple ? "text-[#5b21b6]" : "text-white"
              }`}
            >
              {skillDisplayName}
            </span>
            {lang === "th" && quiz.skillTag.nameTh && (
              <span
                className={`ml-2 text-sm font-normal ${
                  isWhitePurple ? "text-[var(--text-muted)]" : "text-white/70"
                }`}
              >
                ({quiz.skillTag.name})
              </span>
            )}
            {lang === "en" && quiz.skillTag.nameTh && (
              <span
                className={`ml-2 text-sm font-normal ${
                  isWhitePurple ? "text-[var(--text-muted)]" : "text-white/70"
                }`}
              >
                ({quiz.skillTag.nameTh})
              </span>
            )}
          </h1>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold backdrop-blur-md ${
                isWhitePurple
                  ? "border-[#b89460]/55 bg-white/88 text-[#1e1338]"
                  : "border-[#d8ba8e]/50 bg-[#120c22]/75 text-[#f5e7cf]"
              }`}
            >
              <Layers
                className={`h-3 w-3 ${
                  isWhitePurple ? "text-[#9a743f]" : "text-[#ead6b7]"
                }`}
              />
              {t(
                `${perAttemptCount} ข้อ / รอบ (คลัง ${totalBankCount} ข้อ • สำรอง ${reserveCount} ข้อ) • เวลา ${timeLimitMin} นาที`,
                `${perAttemptCount} questions / attempt (${totalBankCount} in bank • ${reserveCount} reserve) • ${timeLimitMin} min`
              )}
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-[11px] font-semibold backdrop-blur-md ${
                isWhitePurple
                  ? "border-[var(--border-strong)] bg-white/82 text-[#5b21b6]"
                  : "border-[#a78bfa]/40 bg-[#1b1730]/75 text-[#ddd6fe]"
              }`}
            >
              <Award className="h-3 w-3" />
              {t(
                `เกณฑ์ผ่านอัตโนมัติ ≥ ${quiz.passThreshold}%`,
                `Auto-Approve ≥ ${quiz.passThreshold}%`
              )}
            </span>
          </div>
        </div>
      </section>

      {/* Sticky Editorial Countdown & Progress Bar */}
      <div
        className={`sticky top-[65px] z-30 rounded-2xl border p-4 shadow-[var(--card-shadow)] backdrop-blur-md ${
          isWhitePurple
            ? "border-[var(--border-strong)] bg-white/92"
            : "border-[#d8ba8e]/30 bg-[#131122]/92"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="rmutp-eyebrow">
              {t("LIVE SERVER-LOCKED TIMER", "LIVE SERVER-LOCKED TIMER")}
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
              <span>
                {t("ตอบแล้ว", "Answered")}{" "}
                <strong className="text-[var(--text-primary)]">
                  {answeredCount}/{quiz.questions.length}
                </strong>{" "}
                {t("ข้อ", "questions")} ({progressPercent}%)
              </span>
              <span className="text-[var(--text-muted)]">•</span>
              <span>
                {t("เกณฑ์ผ่าน", "Pass mark")} &ge; {quiz.passThreshold}%
              </span>
            </div>
          </div>

          <div
            className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-bold tabular-nums shadow-xs ${
              isCriticalTime
                ? "animate-pulse border-rose-300 bg-rose-50 text-rose-700"
                : isWarningTime
                  ? "border-amber-300 bg-amber-50 text-amber-800"
                  : isWhitePurple
                    ? "border-[#b89460]/60 bg-[#faf8ff] text-[#1e1338]"
                    : "border-[#d8ba8e]/50 bg-[#1b1730] text-[#f5e7cf]"
            }`}
            aria-live="polite"
          >
            <Clock
              className={`h-4 w-4 ${
                isCriticalTime
                  ? "text-rose-600"
                  : isWarningTime
                    ? "text-amber-600"
                    : isWhitePurple
                      ? "text-[#9a743f]"
                      : "text-[#ead6b7]"
              }`}
            />
            {formatTimer(timeLeftSec)}
          </div>
        </div>

        {/* Thin Editorial Progress Track */}
        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{
              width: `${progressPercent}%`,
              background:
                "linear-gradient(90deg, var(--accent-primary) 0%, var(--gold-start) 100%)",
            }}
          />
        </div>

        {/* Question completion pills */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {quiz.questions.map((q, idx) => {
            const done = isQuestionAnswered(q, answers[q.id]);
            return (
              <a
                key={q.id}
                href={`#question-${idx + 1}`}
                className={`rmutp-pill-pop inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                  done
                    ? "border-teal-200 bg-teal-50 text-teal-800"
                    : "border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                }`}
              >
                {t(`ข้อ ${idx + 1}`, `Q${idx + 1}`)}
                {done && <CheckCircle2 className="h-3 w-3" />}
              </a>
            );
          })}
        </div>
      </div>

      {quiz.existingVerification?.isVerified && (
        <div className="mt-4 flex items-center gap-2 rounded-2xl border border-teal-200 bg-teal-50 px-4 py-3 text-xs text-teal-900">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-700" />
          <span>
            {t(
              `คุณได้รับป้าย Verified สำหรับทักษะนี้แล้ว (คะแนนเดิม ${quiz.existingVerification.verifiedScore ?? 70}%) — การทำแบบทดสอบใหม่จะอัปเดตคะแนนเมื่อสอบผ่าน ≥ ${quiz.passThreshold}%`,
              `You already hold a Verified badge for this skill (previous score: ${quiz.existingVerification.verifiedScore ?? 70}%). Retaking will update your score when you pass ≥ ${quiz.passThreshold}%.`
            )}
          </span>
        </div>
      )}

      {submitError && (
        <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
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
          const answered = isQuestionAnswered(q, currentAnswer);

          return (
            <div
              key={q.id}
              id={`question-${idx + 1}`}
              className="rmutp-card-3d scroll-mt-44 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-bold ${
                      answered
                        ? "bg-teal-700 text-white"
                        : "bg-[var(--accent-primary)] text-white"
                    }`}
                  >
                    {t(`ข้อที่ ${idx + 1}`, `Question ${idx + 1}`)}
                  </span>
                  <span className="rounded-full border border-[var(--border-strong)] bg-[var(--accent-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-primary)]">
                    {getQuestionTypeLabel(q.questionType, t)}
                  </span>
                </div>
                <span className="rmutp-eyebrow !text-[10px]">
                  {getDifficultyLabel(q.difficulty, t)}
                </span>
              </div>

              <h2 className="mt-3.5 text-base font-semibold leading-relaxed text-[var(--text-primary)]">
                {q.prompt}
              </h2>

              <div className="rmutp-hairline my-4" />

              {/* SINGLE_CHOICE */}
              {q.questionType === "SINGLE_CHOICE" &&
                Array.isArray(q.options) && (
                  <div className="space-y-2.5">
                    {q.options.map((opt) => {
                      const selected = currentAnswer === opt.id;
                      return (
                        <label
                          key={opt.id}
                          className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 text-sm transition ${
                            selected
                              ? isWhitePurple
                                ? "border-[#6d28d9] bg-[#f3effe] text-[#1e1338] ring-1 ring-[#6d28d9]/35"
                                : "border-[#d8ba8e] bg-[#231b3c] text-[#f5f3ff] ring-1 ring-[#d8ba8e]/45"
                              : "border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)]"
                          }`}
                        >
                          <input
                            type="radio"
                            name={`q-${q.id}`}
                            value={opt.id}
                            checked={selected}
                            onChange={() => handleSingleChoice(q.id, opt.id)}
                            className="mt-1 h-4 w-4 shrink-0 accent-[var(--accent-primary)]"
                          />
                          <span className="flex items-start gap-2.5 leading-relaxed">
                            <span
                              className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[11px] font-bold uppercase ${
                                selected
                                  ? isWhitePurple
                                    ? "bg-[#6d28d9] text-white"
                                    : "bg-[#d8ba8e] text-[#1a1228]"
                                  : "border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
                              }`}
                            >
                              {opt.id}
                            </span>
                            <span className="font-medium">{opt.label}</span>
                          </span>
                        </label>
                      );
                    })}
                  </div>
                )}

              {/* MULTI_CHOICE */}
              {q.questionType === "MULTI_CHOICE" &&
                Array.isArray(q.options) && (
                  <div className="space-y-2.5">
                    <p className="text-xs font-medium text-[var(--text-muted)]">
                      {t(
                        "เลือกคำตอบที่ถูกต้องทั้งหมด (สามารถเลือกได้มากกว่า 1 ข้อ)",
                        "Select all that apply"
                      )}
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
                              ? isWhitePurple
                                ? "border-[#6d28d9] bg-[#f3effe] text-[#1e1338] ring-1 ring-[#6d28d9]/35"
                                : "border-[#d8ba8e] bg-[#231b3c] text-[#f5f3ff] ring-1 ring-[#d8ba8e]/45"
                              : "border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)]"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={selected}
                            onChange={() => handleMultiChoice(q.id, opt.id)}
                            className="mt-1 h-4 w-4 shrink-0 rounded accent-[var(--accent-primary)]"
                          />
                          <span className="flex items-start gap-2.5 leading-relaxed">
                            <span
                              className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[11px] font-bold uppercase ${
                                selected
                                  ? isWhitePurple
                                    ? "bg-[#6d28d9] text-white"
                                    : "bg-[#d8ba8e] text-[#1a1228]"
                                  : "border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
                              }`}
                            >
                              {opt.id}
                            </span>
                            <span className="font-medium">{opt.label}</span>
                          </span>
                        </label>
                      );
                    })}
                  </div>
                )}

              {/* MATCHING */}
              {q.questionType === "MATCHING" &&
                isMatchingOptions(q.options) && (
                  <div className="space-y-3">
                    <p className="text-xs font-medium text-[var(--text-muted)]">
                      {t(
                        "จับคู่หัวข้อด้านซ้ายให้ตรงกับคำอธิบายที่ถูกต้องด้านขวา",
                        "Match each concept on the left with its correct description on the right"
                      )}
                    </p>
                    {q.options.left.map((leftItem) => {
                      const mapVal =
                        currentAnswer &&
                        typeof currentAnswer === "object" &&
                        !Array.isArray(currentAnswer)
                          ? currentAnswer[leftItem.id] || ""
                          : "";
                      const isMatched = Boolean(mapVal);
                      return (
                        <div
                          key={leftItem.id}
                          className={`grid gap-2.5 rounded-xl border p-3.5 transition sm:grid-cols-12 sm:items-center ${
                            isMatched
                              ? isWhitePurple
                                ? "border-[#6d28d9]/50 bg-[#f3effe]/75"
                                : "border-[#d8ba8e]/50 bg-[#231b3c]/80"
                              : "border-[var(--border-subtle)] bg-[var(--bg-subtle)]"
                          }`}
                        >
                          <div className="flex items-start gap-2 sm:col-span-5">
                            <span
                              className={`mt-0.5 inline-flex h-6 min-w-6 shrink-0 items-center justify-center rounded-md px-1.5 text-[11px] font-bold ${
                                isMatched
                                  ? isWhitePurple
                                    ? "bg-[#6d28d9] text-white"
                                    : "bg-[#d8ba8e] text-[#1a1228]"
                                  : "border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
                              }`}
                            >
                              {leftItem.id}
                            </span>
                            <span className="text-sm font-semibold leading-snug text-[var(--text-primary)]">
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
                              aria-label={t(
                                `จับคู่สำหรับ ${leftItem.label}`,
                                `Match for ${leftItem.label}`
                              )}
                              className="w-full rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] px-3 py-2.5 text-xs font-medium text-[var(--input-text)] focus:border-[var(--accent-primary-hover)] focus:outline-none sm:text-sm"
                            >
                              <option value="">
                                {t(
                                  "-- เลือกคำอธิบายที่ตรงกัน --",
                                  "-- Select matching description --"
                                )}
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
        <div className="rmutp-card-3d rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="rmutp-eyebrow">
                {t("FINAL SUBMISSION • AUTO-GRADE", "FINAL SUBMISSION • AUTO-GRADE")}
              </div>
              <div className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                {t("ตอบครบ", "Completed")}{" "}
                <strong className="text-[var(--text-primary)]">
                  {t(
                    `${answeredCount} จาก ${quiz.questions.length} ข้อ`,
                    `${answeredCount} of ${quiz.questions.length} questions`
                  )}
                </strong>{" "}
                •{" "}
                {t(
                  `เมื่อกดส่งระบบจะตรวจคะแนนและอนุมัติ Verified Skill ให้อัตโนมัติหากได้ ≥ ${quiz.passThreshold}%`,
                  `Submitting auto-grades immediately and grants Verified Skill status if you score ≥ ${quiz.passThreshold}%.`
                )}
              </div>
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="rmutp-btn-gold inline-flex shrink-0 items-center justify-center gap-2 rounded-full px-7 py-3 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Send className="h-4 w-4" />
              {submitting
                ? t("กำลังตรวจคำตอบ...", "Grading answers...")
                : t(
                    "ส่งคำตอบและตรวจผลทันที",
                    "Submit & Auto-Grade"
                  )}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
