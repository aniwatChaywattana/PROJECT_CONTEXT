import type { PreferredMode, QuestionType, SessionMode, SkillLevel } from "@prisma/client";

export const QUIZ_PASS_THRESHOLD = 70;
export const QUIZ_QUESTIONS_PER_ATTEMPT = 20;
export const QUIZ_TIME_LIMIT_SEC = 1500;
export const QUIZ_MAX_FAILED_ATTEMPTS_PER_WINDOW = 2;
export const QUIZ_COOLDOWN_HOURS = 24;

export interface QuizQuestionInput {
  id: string;
  questionType: QuestionType;
  correctAnswerJson: string;
  explanation: string;
}

export type QuizSubmittedAnswer = string | string[] | Record<string, string>;

export interface GradedQuestionResult {
  questionId: string;
  questionType: QuestionType;
  isCorrect: boolean;
  earnedPoints: number;
  correctAnswer: QuizSubmittedAnswer;
  submittedAnswer: QuizSubmittedAnswer | null;
  explanation: string;
}

export interface QuizGradingResult {
  totalQuestions: number;
  earnedPoints: number;
  scorePercent: number;
  passed: boolean;
  passThreshold: number;
  results: GradedQuestionResult[];
}

function safeJsonParse<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function normalizeStringSet(values: unknown): string[] {
  if (!Array.isArray(values)) return [];
  return Array.from(
    new Set(
      values
        .map((v) => String(v).trim())
        .filter((v) => v.length > 0)
    )
  ).sort();
}

/**
 * Pure deterministic auto-grader for SINGLE_CHOICE, MULTI_CHOICE, and MATCHING questions.
 * Auto-approves skill verification when scorePercent >= 70%.
 */
export function gradeQuizSubmission(
  questions: QuizQuestionInput[],
  submittedAnswers: Record<string, QuizSubmittedAnswer | undefined>
): QuizGradingResult {
  if (questions.length === 0) {
    return {
      totalQuestions: 0,
      earnedPoints: 0,
      scorePercent: 0,
      passed: false,
      passThreshold: QUIZ_PASS_THRESHOLD,
      results: [],
    };
  }

  let totalEarned = 0;
  const results: GradedQuestionResult[] = [];

  for (const q of questions) {
    const rawSubmitted = submittedAnswers[q.id] ?? null;
    const correctAnswer = safeJsonParse<QuizSubmittedAnswer>(
      q.correctAnswerJson,
      ""
    );

    let earnedPoints = 0;
    let isCorrect = false;

    if (q.questionType === "SINGLE_CHOICE") {
      const expected = String(correctAnswer).trim();
      const actual = typeof rawSubmitted === "string" ? rawSubmitted.trim() : "";
      isCorrect = expected.length > 0 && actual === expected;
      earnedPoints = isCorrect ? 1 : 0;
    } else if (q.questionType === "MULTI_CHOICE") {
      const expectedSet = normalizeStringSet(correctAnswer);
      const actualSet = normalizeStringSet(rawSubmitted);
      isCorrect =
        expectedSet.length > 0 &&
        expectedSet.length === actualSet.length &&
        expectedSet.every((item, idx) => item === actualSet[idx]);
      earnedPoints = isCorrect ? 1 : 0;
    } else if (q.questionType === "MATCHING") {
      const expectedMap =
        correctAnswer &&
        typeof correctAnswer === "object" &&
        !Array.isArray(correctAnswer)
          ? (correctAnswer as Record<string, string>)
          : {};
      const actualMap =
        rawSubmitted &&
        typeof rawSubmitted === "object" &&
        !Array.isArray(rawSubmitted)
          ? (rawSubmitted as Record<string, string>)
          : {};

      const keys = Object.keys(expectedMap);
      if (keys.length > 0) {
        let matched = 0;
        for (const leftKey of keys) {
          if (
            actualMap[leftKey] &&
            String(actualMap[leftKey]).trim() === String(expectedMap[leftKey]).trim()
          ) {
            matched += 1;
          }
        }
        earnedPoints = Number((matched / keys.length).toFixed(4));
        isCorrect = matched === keys.length;
      }
    }

    totalEarned += earnedPoints;
    results.push({
      questionId: q.id,
      questionType: q.questionType,
      isCorrect,
      earnedPoints,
      correctAnswer,
      submittedAnswer: rawSubmitted,
      explanation: q.explanation,
    });
  }

  const scorePercent = Math.round((totalEarned / questions.length) * 100);

  return {
    totalQuestions: questions.length,
    earnedPoints: Number(totalEarned.toFixed(2)),
    scorePercent,
    passed: scorePercent >= QUIZ_PASS_THRESHOLD,
    passThreshold: QUIZ_PASS_THRESHOLD,
    results,
  };
}

export interface MentorCandidateInput {
  targetSkillMatched: boolean;
  mentorSkillLevel: SkillLevel;
  isVerified: boolean;
  verifiedScore: number | null;
  mentorSlots: string[];
  mentorPreferredMode: PreferredMode;
  avgRating: number;
  punctualityScore: number;
  reviewCount: number;
}

export interface LearnerMatchCriteria {
  learnerSlots: string[];
  desiredMode?: SessionMode | PreferredMode;
  desiredLevel?: SkillLevel;
}

export interface MatchScoreBreakdown {
  totalScore: number;
  breakdown: {
    skillFit: number; // max 35
    scheduleFit: number; // max 25
    verificationBonus: number; // max 20
    reputationScore: number; // max 20
  };
  overlappingSlots: string[];
  isModeCompatible: boolean;
}

const LEVEL_RANK: Record<SkillLevel, number> = {
  BEGINNER: 1,
  INTERMEDIATE: 2,
  ADVANCED: 3,
};

export function checkModeCompatibility(
  mentorMode: PreferredMode,
  desiredMode?: SessionMode | PreferredMode
): boolean {
  if (!desiredMode || desiredMode === "BOTH" || mentorMode === "BOTH") {
    return true;
  }
  return mentorMode === desiredMode;
}

/**
 * Pure deterministic weighted matching algorithm (0-100 points):
 * - Skill Tag & Level Fit (35 pts)
 * - Schedule Slot Overlap & Mode Compatibility (25 pts)
 * - Verified Skill Quiz Score (20 pts)
 * - Peer Rating & Punctuality Score (20 pts)
 */
export function calculateMentorMatchScore(
  mentor: MentorCandidateInput,
  criteria: LearnerMatchCriteria
): MatchScoreBreakdown {
  // 1. Skill fit (max 35)
  let skillFit = mentor.targetSkillMatched ? 25 : 0;
  if (mentor.targetSkillMatched) {
    const mentorRank = LEVEL_RANK[mentor.mentorSkillLevel];
    const desiredRank = criteria.desiredLevel
      ? LEVEL_RANK[criteria.desiredLevel]
      : 2;
    if (mentorRank >= desiredRank) {
      skillFit += 10;
    } else if (mentorRank === desiredRank - 1) {
      skillFit += 5;
    } else {
      skillFit += 2;
    }
  }

  // 2. Schedule overlap & mode compatibility (max 25)
  const learnerSlotSet = new Set(criteria.learnerSlots);
  const overlappingSlots = mentor.mentorSlots.filter((slot) =>
    learnerSlotSet.has(slot)
  );
  const isModeCompatible = checkModeCompatibility(
    mentor.mentorPreferredMode,
    criteria.desiredMode
  );

  let overlapScore = 0;
  if (criteria.learnerSlots.length > 0) {
    const ratio = Math.min(1, overlappingSlots.length / Math.min(3, criteria.learnerSlots.length));
    overlapScore = Math.round(ratio * 20);
  } else if (mentor.mentorSlots.length > 0) {
    overlapScore = 10;
  }
  const modeScore = isModeCompatible ? 5 : 0;
  const scheduleFit = overlapScore + modeScore;

  // 3. Verified skill quiz bonus (max 20)
  let verificationBonus = 0;
  if (mentor.isVerified) {
    const score = Math.max(0, Math.min(100, mentor.verifiedScore ?? 70));
    verificationBonus = Math.round(10 + (score / 100) * 10);
  }

  // 4. Reputation & punctuality (max 20)
  const effectiveRating = mentor.reviewCount > 0 ? mentor.avgRating : 3.5;
  const ratingPoints = Math.round((Math.min(5, Math.max(0, effectiveRating)) / 5) * 12);
  const punctualityPoints = Math.round(
    (Math.min(100, Math.max(0, mentor.punctualityScore)) / 100) * 8
  );
  const reputationScore = ratingPoints + punctualityPoints;

  const totalScore = Math.min(
    100,
    skillFit + scheduleFit + verificationBonus + reputationScore
  );

  return {
    totalScore,
    breakdown: {
      skillFit,
      scheduleFit,
      verificationBonus,
      reputationScore,
    },
    overlappingSlots,
    isModeCompatible,
  };
}

export interface AutoFlagInput {
  reviewCount: number;
  avgRating: number;
  punctualityScore: number;
  openOrResolvedReportsCount: number;
  noShowCount: number;
}

export interface AutoFlagEvaluation {
  shouldFlag: boolean;
  severity: "NONE" | "WARNING" | "HIGH";
  reasons: string[];
}

/**
 * Pure deterministic moderation rule: automatically flags accounts with repeated
 * low reviews, low punctuality, multiple no-shows, or repeated valid/open reports.
 */
export function evaluateUserAutoFlag(input: AutoFlagInput): AutoFlagEvaluation {
  const reasons: string[] = [];

  if (input.openOrResolvedReportsCount >= 2) {
    reasons.push(
      `${input.openOrResolvedReportsCount} active/resolved reports filed against user`
    );
  }

  if (input.reviewCount >= 2 && input.avgRating < 2.8) {
    reasons.push(
      `Low peer rating (${input.avgRating.toFixed(1)}/5 across ${input.reviewCount} reviews)`
    );
  }

  if (input.reviewCount >= 2 && input.punctualityScore < 65) {
    reasons.push(
      `Low punctuality score (${Math.round(input.punctualityScore)}%)`
    );
  }

  if (input.noShowCount >= 2) {
    reasons.push(`Repeated session no-shows (${input.noShowCount})`);
  }

  if (reasons.length === 0) {
    return { shouldFlag: false, severity: "NONE", reasons: [] };
  }

  const severity =
    reasons.length >= 2 || input.openOrResolvedReportsCount >= 3
      ? "HIGH"
      : "WARNING";

  return {
    shouldFlag: true,
    severity,
    reasons,
  };
}

const HOMEWORK_FOR_HIRE_PATTERNS: RegExp[] = [
  /รับทำการบ้าน/i,
  /จ้างทำการบ้าน/i,
  /รับทำโปรเจกต์/i,
  /จ้างทำโปรเจกต์/i,
  /ทำข้อสอบแทน/i,
  /do my homework/i,
  /homework for hire/i,
  /pay.*assignment/i,
  /complete my exam/i,
];

/**
 * Deterministic academic-integrity check to flag homework-for-hire phrasing.
 */
export function detectsHomeworkForHireText(text: string): boolean {
  return HOMEWORK_FOR_HIRE_PATTERNS.some((pattern) => pattern.test(text));
}

export interface QuizCooldownEvaluation {
  allowed: boolean;
  failedCountInWindow: number;
  nextRetryAt: string | null;
}

/**
 * Enforces a rolling 24-hour cooldown after QUIZ_MAX_FAILED_ATTEMPTS_PER_WINDOW
 * failed/expired attempts for a skill quiz.
 */
export function evaluateQuizCooldown(
  recentAttempts: Array<{ passed: boolean; submittedAt: Date; status?: string }>,
  now: Date = new Date()
): QuizCooldownEvaluation {
  const windowMs = QUIZ_COOLDOWN_HOURS * 60 * 60 * 1000;
  const nowMs = now.getTime();
  const windowStartMs = nowMs - windowMs;

  const failedInWindow = recentAttempts
    .filter((attempt) => {
      if (attempt.status === "IN_PROGRESS") return false;
      if (attempt.passed) return false;
      return attempt.submittedAt.getTime() >= windowStartMs;
    })
    .sort((a, b) => a.submittedAt.getTime() - b.submittedAt.getTime());

  const failedCountInWindow = failedInWindow.length;
  if (failedCountInWindow < QUIZ_MAX_FAILED_ATTEMPTS_PER_WINDOW) {
    return {
      allowed: true,
      failedCountInWindow,
      nextRetryAt: null,
    };
  }

  const expiringAttempt =
    failedInWindow[failedCountInWindow - QUIZ_MAX_FAILED_ATTEMPTS_PER_WINDOW];
  const nextRetryAt = new Date(
    expiringAttempt.submittedAt.getTime() + windowMs
  ).toISOString();

  return {
    allowed: false,
    failedCountInWindow,
    nextRetryAt,
  };
}

export type SkillTrustTier =
  | "PEER_PROVEN"
  | "QUIZ_VERIFIED"
  | "PORTFOLIO_DECLARED";

export interface SkillTrustTierInput {
  isVerified: boolean;
  hasPortfolio: boolean;
  completedSkillSessions: number;
  avgRating: number;
  punctualityScore: number;
  openReportsCount: number;
  isFlagged: boolean;
}

export interface SkillTrustTierEvaluation {
  tier: SkillTrustTier;
  label: string;
  labelTh: string;
}

/**
 * Computes a mentor's 3-tier trust badge deterministically and revokes/downgrades
 * higher trust tiers when an account is flagged.
 */
export function evaluateSkillTrustTier(
  input: SkillTrustTierInput
): SkillTrustTierEvaluation {
  if (
    !input.isFlagged &&
    input.openReportsCount === 0 &&
    input.completedSkillSessions >= 2 &&
    input.avgRating >= 4.0 &&
    input.punctualityScore >= 85
  ) {
    return {
      tier: "PEER_PROVEN",
      label: "Peer-Proven Mentor",
      labelTh: "ผู้สอนที่ผ่านการยืนยันจากเพื่อน",
    };
  }

  if (!input.isFlagged && input.isVerified) {
    return {
      tier: "QUIZ_VERIFIED",
      label: "Quiz-Verified",
      labelTh: "ผ่านแบบทดสอบทักษะแล้ว",
    };
  }

  return {
    tier: "PORTFOLIO_DECLARED",
    label: input.hasPortfolio ? "Portfolio-Declared" : "Self-Declared",
    labelTh: input.hasPortfolio ? "แนบพอร์ตโฟลิโอแล้ว" : "ระบุทักษะด้วยตนเอง",
  };
}
