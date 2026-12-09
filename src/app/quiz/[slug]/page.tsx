"use client";

import { use, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  CheckCircle2,
  Clock,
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
  const { lang, t } = usePreferences();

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
        <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center shadow-[var(--card-shadow)]">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-50 text-amber-700">
            <Lock className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-xl font-bold text-[var(--text-primary)]">
            {t(
              "กรุณาเข้าสู่ระบบก่อนทำแบบทดสอบยืนยันทักษะ",
              "Please log in before starting a skill verification quiz"
            )}
          </h1>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            {t(
              "ระบบต้องเชื่อมโยงผลคะแนนกับบัญชีนักศึกษา RMUTP ของคุณเพื่อออกป้าย Verified Skill แบบอัตโนมัติ (Auto-Approve)",
              "Your score must be linked to your RMUTP student account to award your Verified Skill badge automatically."
            )}
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/login"
              className="rounded-xl bg-[var(--accent-primary)] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[var(--accent-primary-hover)]"
            >
              {t("เข้าสู่ระบบ", "Log In")}
            </Link>
            <Link
              href="/register"
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-5 py-2.5 text-sm font-semibold text-[var(--text-primary)] transition hover:bg-[var(--bg-elevated)]"
            >
              {t("สมัครสมาชิก", "Sign Up")}
            </Link>
            <Link
              href="/quiz"
              className="rounded-xl px-4 py-2.5 text-sm font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              {t("← กลับหน้าศูนย์ทดสอบ", "← Back to Quiz Hub")}
            </Link>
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
        <div className="rounded-3xl border border-amber-200 bg-[var(--bg-surface)] p-8 shadow-[var(--card-shadow)]">
          <div className="flex items-start gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-amber-800">
              <Lock className="h-6 w-6" />
            </div>
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-amber-800">
                {t(
                  `ระบบป้องกันการปั่นคะแนน • Cooldown ${QUIZ_COOLDOWN_HOURS} ชม.`,
                  `Anti-Farming Quiz Cooldown (${QUIZ_COOLDOWN_HOURS} Hours)`
                )}
              </div>
              <h1 className="mt-1 text-xl font-bold text-[var(--text-primary)]">
                {t(cooldownBlocked.messageTh, cooldownBlocked.messageEn)}
              </h1>
              <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
                {t(
                  `คุณใช้สิทธิ์สอบไม่ผ่านครบ ${cooldownBlocked.cooldown.failedCountInWindow} ครั้งภายในรอบ ${QUIZ_COOLDOWN_HOURS} ชั่วโมงสำหรับทักษะ ${slug} ระบบจึงล็อกการสอบซ้ำชั่วคราวเพื่อให้ผู้เรียนได้ทบทวนเนื้อหาจริงก่อนลองใหม่`,
                  `You have reached ${cooldownBlocked.cooldown.failedCountInWindow} failed attempts within ${QUIZ_COOLDOWN_HOURS} hours for skill "${slug}". Retakes are paused so you can review the concepts before trying again.`
                )}
              </p>
            </div>
          </div>

          {cooldownBlocked.cooldown.nextRetryAt && (
            <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-semibold">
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
                  <span className="text-xs text-amber-800">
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

          <div className="mt-6 flex flex-wrap items-center gap-3">
            {cooldownFinished && (
              <button
                type="button"
                onClick={() => void loadQuiz()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[var(--accent-primary-hover)]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {t("เริ่มทำแบบทดสอบใหม่", "Start Fresh Quiz")}
              </button>
            )}
            <Link
              href="/quiz"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 py-2.5 text-xs font-semibold text-[var(--text-primary)] transition hover:bg-[var(--bg-elevated)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {t("กลับหน้าศูนย์ทดสอบทักษะ", "Back to Skill Verification Hub")}
            </Link>
            <Link
              href={`/match?skill=${encodeURIComponent(slug)}`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-semibold text-teal-900 transition hover:bg-teal-100"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {t("ไปหน้าจับคู่ติวเตอร์ (/match)", "Go to Mentor Matching (/match)")}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (error || !quiz) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
        <div className="rounded-3xl border border-rose-200 bg-rose-50 p-6 text-rose-900">
          <h1 className="text-lg font-bold">
            {t("ไม่สามารถโหลดแบบทดสอบได้", "Unable to load quiz")}
          </h1>
          <p className="mt-1 text-sm">
            {error || t("ไม่พบแบบทดสอบที่ต้องการ", "Quiz not found.")}
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <Link
              href="/quiz"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--bg-surface)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] shadow-sm hover:bg-[var(--bg-elevated)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {t("กลับไปที่ศูนย์ทดสอบทักษะ", "Back to Skill Verification Hub")}
            </Link>
            <Link
              href={`/match?skill=${encodeURIComponent(slug)}`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-4 py-2 text-xs font-semibold text-teal-900 hover:bg-teal-100"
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

        {/* Auto-Approve or Retry Banner */}
        <section
          className={`mt-4 rounded-3xl border p-6 shadow-[var(--card-shadow)] sm:p-8 ${
            autoApproved
              ? "border-teal-200 bg-teal-50/70"
              : "border-amber-200 bg-amber-50/70"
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
                <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {autoApproved
                    ? t(
                        "อนุมัติป้าย Verified Skill อัตโนมัติ",
                        "Auto-Approved Verified Skill Badge"
                      )
                    : t(
                        "ยังไม่ผ่านเกณฑ์การยืนยันทักษะ",
                        "Verification Threshold Not Met"
                      )}
                </div>
                <h1 className="mt-1 text-2xl font-bold text-[var(--text-primary)]">
                  {autoApproved
                    ? t(
                        `ยินดีด้วย! คุณผ่านการยืนยันทักษะ ${skillDisplayName} แล้ว`,
                        `Congratulations! You verified ${skillDisplayName}`
                      )
                    : t(
                        `ยังไม่ผ่านเกณฑ์ ${quiz.passThreshold}% สำหรับ ${skillDisplayName}`,
                        `Score below ${quiz.passThreshold}% threshold for ${skillDisplayName}`
                      )}
                </h1>
                <p className="mt-1 text-sm text-[var(--text-secondary)]">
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
                  <p className="mt-1.5 text-xs font-semibold text-amber-800">
                    {t(
                      "* หมดเวลาทำแบบทดสอบ ระบบส่งคำตอบที่มีอยู่ให้อัตโนมัติ",
                      "* Time expired — your saved answers were submitted automatically."
                    )}
                  </p>
                )}
              </div>
            </div>

            <div className="shrink-0 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-4 text-center shadow-sm">
              <div className="text-xs font-medium text-[var(--text-muted)]">
                {t("คะแนนรวม", "Final Score")}
              </div>
              <div
                className={`mt-1 text-3xl font-extrabold ${
                  autoApproved ? "text-teal-700" : "text-rose-700"
                }`}
              >
                {gradingResult.scorePercent}%
              </div>
              <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                {t(
                  `${gradingResult.earnedPoints} / ${gradingResult.totalQuestions} คะแนน • ${formatTimer(attempt.durationSec)}`,
                  `${gradingResult.earnedPoints} / ${gradingResult.totalQuestions} pts • ${formatTimer(attempt.durationSec)}`
                )}
              </div>
            </div>
          </div>

          {!autoApproved && isCooldownActive && cooldown?.nextRetryAt && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-900">
              <span className="inline-flex items-center gap-1.5 font-semibold">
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

          <div className="mt-6 flex flex-wrap items-center gap-3">
            {!isCooldownActive ? (
              <button
                type="button"
                onClick={() => void loadQuiz()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[var(--accent-primary-hover)]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {t(
                  "ทำแบบทดสอบอีกครั้ง (สุ่มชุดใหม่)",
                  "Retake Quiz (New Random Set)"
                )}
              </button>
            ) : (
              <span className="inline-flex cursor-not-allowed items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 py-2.5 text-xs font-semibold text-[var(--text-muted)]">
                <Lock className="h-3.5 w-3.5" />
                {t(
                  `ติด Cooldown ${QUIZ_COOLDOWN_HOURS} ชม.`,
                  `Cooldown ${QUIZ_COOLDOWN_HOURS}h Active`
                )}
              </span>
            )}
            <Link
              href="/profile"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 text-xs font-semibold text-[var(--text-primary)] transition hover:bg-[var(--bg-elevated)]"
            >
              {t("ดูป้าย Verified ในโปรไฟล์", "View Badge on Profile")}
            </Link>
            <Link
              href={`/match?skill=${quiz.skillTag.slug}`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-semibold text-teal-900 transition hover:bg-teal-100"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {t("ไปหน้าจับคู่ติวเตอร์ (/match)", "Go to Mentor Matching (/match)")}
            </Link>
          </div>
        </section>

        {/* Per-question Breakdown */}
        <section className="mt-6 space-y-4">
          <h2 className="text-base font-bold text-[var(--text-primary)]">
            {autoApproved
              ? t(
                  "เฉลยและคำอธิบายรายข้อ (Question-by-Question Review)",
                  "Question-by-Question Answer Key & Explanations"
                )
              : t(
                  "ผลการตรวจและแนวทางทบทวนรายข้อ (Score Breakdown)",
                  "Question-by-Question Score Breakdown"
                )}
          </h2>
          {gradingResult.results.map((item, idx) => {
            const q = questionById.get(item.questionId);
            if (!q) return null;

            return (
              <div
                key={item.questionId}
                className={`rounded-2xl border bg-[var(--bg-surface)] p-5 shadow-[var(--card-shadow)] ${
                  item.isCorrect ? "border-teal-300/70" : "border-rose-300/70"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="rounded-md bg-[var(--bg-elevated)] px-2.5 py-0.5 text-xs font-bold text-[var(--text-primary)]">
                      {t(`ข้อที่ ${idx + 1}`, `Question ${idx + 1}`)}
                    </span>
                    <span className="rounded-md border border-[var(--border-subtle)] bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text-primary)]">
                      {getQuestionTypeLabel(item.questionType, t)}
                    </span>
                  </div>
                  {item.isCorrect ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-semibold text-teal-800">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {t(
                        `ถูกต้อง (+${item.earnedPoints})`,
                        `Correct (+${item.earnedPoints})`
                      )}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
                      <XCircle className="h-3.5 w-3.5" />
                      {t(
                        `ไม่ครบถ้วน (+${item.earnedPoints})`,
                        `Incomplete (+${item.earnedPoints})`
                      )}
                    </span>
                  )}
                </div>

                <p className="mt-3 text-sm font-semibold text-[var(--text-primary)]">
                  {q.prompt}
                </p>

                <div className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
                  <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3">
                    <div className="font-semibold text-[var(--text-muted)]">
                      {t("คำตอบของคุณ:", "Your answer:")}
                    </div>
                    <div className="mt-1 font-medium text-[var(--text-primary)]">
                      {formatReadableAnswer(q, item.submittedAnswer, t)}
                    </div>
                  </div>
                  {item.correctAnswer !== null ? (
                    <div className="rounded-xl border border-teal-200 bg-teal-50/70 p-3">
                      <div className="font-semibold text-teal-800">
                        {t("คำตอบที่ถูกต้อง:", "Correct answer:")}
                      </div>
                      <div className="mt-1 font-medium text-teal-950">
                        {formatReadableAnswer(q, item.correctAnswer, t)}
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3">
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

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      {/* Sticky Countdown & Progress Bar */}
      <div className="sticky top-[65px] z-30 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-glass)] p-4 shadow-[var(--card-shadow)] backdrop-blur-md">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/quiz"
                className="text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--accent-secondary)]"
              >
                {t("← ศูนย์ทดสอบทักษะ", "← Quiz Hub")}
              </Link>
              <span className="text-[var(--text-muted)]">/</span>
              <span className="text-xs font-semibold text-[var(--accent-secondary)]">
                {categoryDisplayName}
              </span>
            </div>
            <h1 className="mt-0.5 text-lg font-bold text-[var(--text-primary)] sm:text-xl">
              {skillDisplayName}
              {lang === "th" && quiz.skillTag.nameTh && (
                <span className="ml-2 text-sm font-medium text-[var(--text-muted)]">
                  ({quiz.skillTag.name})
                </span>
              )}
              {lang === "en" && quiz.skillTag.nameTh && (
                <span className="ml-2 text-sm font-medium text-[var(--text-muted)]">
                  ({quiz.skillTag.nameTh})
                </span>
              )}
            </h1>
            <div className="mt-1 inline-flex items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--accent-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-primary)]">
              <Layers className="h-3 w-3 text-[var(--accent-secondary)]" />
              {t(
                `${perAttemptCount} ข้อ / รอบ (คลัง ${totalBankCount} ข้อ • สำรอง ${reserveCount} ข้อ) • เวลา ${timeLimitMin} นาที`,
                `${perAttemptCount} questions / attempt (${totalBankCount} in bank • ${reserveCount} reserve) • ${timeLimitMin} min`
              )}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden text-right text-xs text-[var(--text-muted)] sm:block">
              <div>
                {t("ตอบแล้ว", "Answered")}{" "}
                <strong className="text-[var(--text-primary)]">
                  {answeredCount}/{quiz.questions.length}
                </strong>{" "}
                {t("ข้อ", "questions")}
              </div>
              <div>
                {t("เกณฑ์ผ่าน", "Pass mark")} &ge; {quiz.passThreshold}%
              </div>
            </div>

            <div
              className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-bold tabular-nums ${
                isCriticalTime
                  ? "animate-pulse border-rose-300 bg-rose-50 text-rose-700"
                  : isWarningTime
                    ? "border-amber-300 bg-amber-50 text-amber-800"
                    : "border-[var(--border-strong)] bg-[var(--accent-soft)] text-[var(--text-primary)]"
              }`}
              aria-live="polite"
            >
              <Clock className="h-4 w-4 text-[var(--accent-secondary)]" />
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
                    : "bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:bg-[var(--accent-soft-hover)]"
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

          return (
            <div
              key={q.id}
              id={`question-${idx + 1}`}
              className="scroll-mt-40 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[var(--card-shadow)] sm:p-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-lg bg-[var(--accent-primary)] px-2.5 py-1 text-xs font-bold text-white">
                    {t(`ข้อที่ ${idx + 1}`, `Question ${idx + 1}`)}
                  </span>
                  <span className="rounded-md border border-[var(--border-subtle)] bg-[var(--accent-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-primary)]">
                    {getQuestionTypeLabel(q.questionType, t)}
                  </span>
                </div>
                <span className="text-[11px] font-medium text-[var(--text-muted)]">
                  {getDifficultyLabel(q.difficulty, t)}
                </span>
              </div>

              <h2 className="mt-3 text-base font-semibold leading-snug text-[var(--text-primary)]">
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
                              ? "border-[var(--accent-primary-hover)] bg-[var(--accent-soft)] text-[var(--text-primary)] ring-1 ring-[var(--accent-primary-hover)]"
                              : "border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)]"
                          }`}
                        >
                          <input
                            type="radio"
                            name={`q-${q.id}`}
                            value={opt.id}
                            checked={selected}
                            onChange={() => handleSingleChoice(q.id, opt.id)}
                            className="mt-0.5 h-4 w-4 accent-[var(--accent-primary)]"
                          />
                          <span>
                            <strong className="mr-1.5 font-semibold uppercase text-[var(--text-muted)]">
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
                              ? "border-[var(--accent-primary-hover)] bg-[var(--accent-soft)] text-[var(--text-primary)] ring-1 ring-[var(--accent-primary-hover)]"
                              : "border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)]"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={selected}
                            onChange={() => handleMultiChoice(q.id, opt.id)}
                            className="mt-0.5 h-4 w-4 rounded accent-[var(--accent-primary)]"
                          />
                          <span>
                            <strong className="mr-1.5 font-semibold uppercase text-[var(--text-muted)]">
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
                      return (
                        <div
                          key={leftItem.id}
                          className="grid gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5 sm:grid-cols-12 sm:items-center"
                        >
                          <div className="sm:col-span-5">
                            <span className="mr-2 inline-block rounded bg-[var(--bg-surface)] px-1.5 py-0.5 text-[11px] font-bold text-[var(--text-muted)]">
                              {leftItem.id}
                            </span>
                            <span className="text-sm font-semibold text-[var(--text-primary)]">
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
                              className="w-full rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] px-3 py-2 text-xs font-medium text-[var(--input-text)] focus:border-[var(--accent-primary-hover)] focus:outline-none sm:text-sm"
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
        <div className="flex flex-col gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[var(--card-shadow)] sm:flex-row sm:items-center sm:justify-between">
          <div className="text-xs text-[var(--text-secondary)]">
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
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[var(--accent-primary-hover)] disabled:cursor-not-allowed disabled:opacity-60"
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
      </form>
    </div>
  );
}
