import { NextRequest, NextResponse } from "next/server";
import {
  QuestionType,
  QuizAttemptStatus,
  SkillDirection,
  SkillLevel,
} from "@prisma/client";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  QUIZ_COOLDOWN_HOURS,
  QUIZ_PASS_THRESHOLD,
  QUIZ_QUESTIONS_PER_ATTEMPT,
  QUIZ_TIME_LIMIT_SEC,
  evaluateQuizCooldown,
  gradeQuizSubmission,
  type QuizSubmittedAnswer,
} from "@/lib/rules";

const SUBMIT_GRACE_MS = 15_000;

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

function safeParseOptions(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

function safeParseQuestionIds(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item) => String(item).trim())
      .filter((item) => item.length > 0);
  } catch {
    return [];
  }
}

/**
 * Picks up to QUIZ_QUESTIONS_PER_ATTEMPT (20) questions while ensuring balanced
 * coverage across SINGLE_CHOICE, MULTI_CHOICE (up to 4), and MATCHING (up to 4),
 * filling the rest randomly up to 20 from the question pool.
 */
function selectBalancedQuestions<
  T extends { id: string; questionType: QuestionType },
>(allQuestions: T[]): T[] {
  const targetCount = Math.min(QUIZ_QUESTIONS_PER_ATTEMPT, allQuestions.length);
  if (allQuestions.length <= QUIZ_QUESTIONS_PER_ATTEMPT) {
    return shuffleArray(allQuestions);
  }

  const pickedIds = new Set<string>();
  const picked: T[] = [];

  const addUpTo = (type: QuestionType, maxForType: number) => {
    const candidates = shuffleArray(
      allQuestions.filter((q) => q.questionType === type && !pickedIds.has(q.id))
    );
    let countForType = 0;
    for (const candidate of candidates) {
      if (picked.length >= targetCount || countForType >= maxForType) {
        break;
      }
      picked.push(candidate);
      pickedIds.add(candidate.id);
      countForType += 1;
    }
  };

  addUpTo(QuestionType.MULTI_CHOICE, 4);
  addUpTo(QuestionType.MATCHING, 4);
  addUpTo(
    QuestionType.SINGLE_CHOICE,
    Math.max(1, targetCount - picked.length)
  );

  const remaining = shuffleArray(
    allQuestions.filter((q) => !pickedIds.has(q.id))
  );
  for (const next of remaining) {
    if (picked.length >= targetCount) break;
    picked.push(next);
    pickedIds.add(next.id);
  }

  return shuffleArray(picked);
}

async function getSkillCooldown(userId: string, skillTagId: string, now: Date) {
  const windowStart = new Date(
    now.getTime() - QUIZ_COOLDOWN_HOURS * 60 * 60 * 1000
  );
  const recentAttempts = await prisma.quizAttempt.findMany({
    where: {
      userId,
      skillTagId,
      status: { not: QuizAttemptStatus.IN_PROGRESS },
      submittedAt: { gte: windowStart },
    },
    select: {
      passed: true,
      submittedAt: true,
      status: true,
    },
  });

  return evaluateQuizCooldown(recentAttempts, now);
}

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "Authentication required. Please log in to start a skill quiz." },
        { status: 401 }
      );
    }

    const { slug } = await context.params;
    const skillTag = await prisma.skillTag.findUnique({
      where: { slug },
      include: {
        category: true,
        quizQuestions: true,
      },
    });

    if (!skillTag) {
      return NextResponse.json(
        { error: "Skill tag not found." },
        { status: 404 }
      );
    }

    if (skillTag.quizQuestions.length === 0) {
      return NextResponse.json(
        {
          error: skillTag.isCore
            ? "No quiz questions are available for this skill yet."
            : "ทักษะเสริมนี้ยังไม่มีคลังข้อสอบ แต่สามารถจับคู่ได้ทันทีผ่าน Tier 1 Portfolio & Peer Reviews บนหน้า /match",
        },
        { status: 404 }
      );
    }

    const now = new Date();

    // Expire any timed-out IN_PROGRESS attempts so abandoned quizzes cannot bypass cooldown
    const inProgressAttempts = await prisma.quizAttempt.findMany({
      where: {
        userId: user.id,
        skillTagId: skillTag.id,
        status: QuizAttemptStatus.IN_PROGRESS,
      },
      orderBy: { startedAt: "desc" },
    });

    let reusableAttempt: (typeof inProgressAttempts)[number] | null = null;
    for (const attempt of inProgressAttempts) {
      const effectiveExpiresAt =
        attempt.expiresAt ??
        new Date(attempt.startedAt.getTime() + QUIZ_TIME_LIMIT_SEC * 1000);

      if (effectiveExpiresAt <= now) {
        await prisma.quizAttempt.update({
          where: { id: attempt.id },
          data: {
            status: QuizAttemptStatus.EXPIRED,
            passed: false,
            submittedAt: effectiveExpiresAt,
            durationSec: QUIZ_TIME_LIMIT_SEC,
          },
        });
      } else if (!reusableAttempt) {
        reusableAttempt = attempt;
      }
    }

    const cooldown = await getSkillCooldown(user.id, skillTag.id, now);
    if (!cooldown.allowed) {
      return NextResponse.json(
        {
          error: "ถึงขีดจำกัดการสอบซ้ำชั่วคราว กรุณารอครบ Cooldown ก่อนลองใหม่",
          cooldown,
        },
        { status: 429 }
      );
    }

    const questionById = new Map(skillTag.quizQuestions.map((q) => [q.id, q]));
    let activeAttempt = reusableAttempt;
    let selectedQuestions: typeof skillTag.quizQuestions = [];

    const expectedAttemptCount = Math.min(
      QUIZ_QUESTIONS_PER_ATTEMPT,
      skillTag.quizQuestions.length
    );

    if (activeAttempt) {
      const lockedIds = safeParseQuestionIds(activeAttempt.questionIdsJson);
      selectedQuestions = lockedIds
        .map((id) => questionById.get(id))
        .filter((q): q is NonNullable<typeof q> => Boolean(q));

      if (selectedQuestions.length < expectedAttemptCount) {
        await prisma.quizAttempt.update({
          where: { id: activeAttempt.id },
          data: {
            status: QuizAttemptStatus.EXPIRED,
            passed: false,
            submittedAt: now,
          },
        });
        activeAttempt = null;
        selectedQuestions = [];
      }
    }

    let timeLeftSec = QUIZ_TIME_LIMIT_SEC;
    if (activeAttempt) {
      const expiresAt =
        activeAttempt.expiresAt ??
        new Date(activeAttempt.startedAt.getTime() + QUIZ_TIME_LIMIT_SEC * 1000);
      timeLeftSec = Math.max(
        1,
        Math.min(
          QUIZ_TIME_LIMIT_SEC,
          Math.floor((expiresAt.getTime() - now.getTime()) / 1000)
        )
      );
    } else {
      selectedQuestions = selectBalancedQuestions(skillTag.quizQuestions);
      const expiresAt = new Date(now.getTime() + QUIZ_TIME_LIMIT_SEC * 1000);
      activeAttempt = await prisma.quizAttempt.create({
        data: {
          userId: user.id,
          skillTagId: skillTag.id,
          questionIdsJson: JSON.stringify(selectedQuestions.map((q) => q.id)),
          answersJson: "{}",
          scorePercent: 0,
          passed: false,
          status: QuizAttemptStatus.IN_PROGRESS,
          startedAt: now,
          expiresAt,
          submittedAt: now,
          durationSec: 0,
        },
      });
    }

    const existingUserSkill = await prisma.userSkill.findUnique({
      where: {
        userId_skillTagId_direction: {
          userId: user.id,
          skillTagId: skillTag.id,
          direction: SkillDirection.TEACH,
        },
      },
      select: {
        id: true,
        level: true,
        isVerified: true,
        verifiedScore: true,
        verifiedAt: true,
      },
    });

    // Omit correctAnswerJson and explanation from quiz delivery
    const safeQuestions = selectedQuestions.map((q) => ({
      id: q.id,
      skillTagId: q.skillTagId,
      questionType: q.questionType,
      prompt: q.prompt,
      options: safeParseOptions(q.optionsJson),
      difficulty: q.difficulty,
    }));

    return NextResponse.json({
      attemptId: activeAttempt.id,
      skillTag: {
        id: skillTag.id,
        slug: skillTag.slug,
        name: skillTag.name,
        nameTh: skillTag.nameTh,
        description: skillTag.description,
        category: {
          id: skillTag.category.id,
          slug: skillTag.category.slug,
          name: skillTag.category.name,
          nameTh: skillTag.category.nameTh,
        },
      },
      questionsPerAttempt: QUIZ_QUESTIONS_PER_ATTEMPT,
      totalBankCount: skillTag.quizQuestions.length,
      reserveCount: Math.max(
        0,
        skillTag.quizQuestions.length - selectedQuestions.length
      ),
      timeLimitSec: QUIZ_TIME_LIMIT_SEC,
      timeLeftSec,
      passThreshold: QUIZ_PASS_THRESHOLD,
      totalPoolCount: skillTag.quizQuestions.length,
      existingVerification: existingUserSkill,
      cooldown,
      questions: safeQuestions,
    });
  } catch (error) {
    console.error("GET /api/quiz/[slug] error:", error);
    return NextResponse.json(
      { error: "Failed to load skill quiz." },
      { status: 500 }
    );
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "Authentication required. Please log in to submit quiz answers." },
        { status: 401 }
      );
    }

    const { slug } = await context.params;
    const skillTag = await prisma.skillTag.findUnique({
      where: { slug },
      select: { id: true, slug: true, name: true, nameTh: true },
    });

    if (!skillTag) {
      return NextResponse.json(
        { error: "Skill tag not found." },
        { status: 404 }
      );
    }

    let body: {
      attemptId?: unknown;
      answers?: unknown;
    };
    try {
      body = (await request.json()) as {
        attemptId?: unknown;
        answers?: unknown;
      };
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON payload." },
        { status: 400 }
      );
    }

    const attemptId =
      typeof body.attemptId === "string" ? body.attemptId.trim() : "";

    const attempt = attemptId
      ? await prisma.quizAttempt.findFirst({
          where: {
            id: attemptId,
            userId: user.id,
            skillTagId: skillTag.id,
          },
        })
      : await prisma.quizAttempt.findFirst({
          where: {
            userId: user.id,
            skillTagId: skillTag.id,
            status: QuizAttemptStatus.IN_PROGRESS,
          },
          orderBy: { startedAt: "desc" },
        });

    if (!attempt) {
      return NextResponse.json(
        { error: "ไม่พบประวัติการทำแบบทดสอบที่กำลังดำเนินการอยู่" },
        { status: 404 }
      );
    }

    if (attempt.status !== QuizAttemptStatus.IN_PROGRESS) {
      return NextResponse.json(
        { error: "แบบทดสอบนี้ถูกส่งคำตอบหรือหมดเวลาไปแล้ว" },
        { status: 400 }
      );
    }

    const now = new Date();
    const durationSec = Math.max(
      1,
      Math.round((now.getTime() - attempt.startedAt.getTime()) / 1000)
    );

    if (
      attempt.expiresAt &&
      now.getTime() > attempt.expiresAt.getTime() + SUBMIT_GRACE_MS
    ) {
      await prisma.quizAttempt.update({
        where: { id: attempt.id },
        data: {
          status: QuizAttemptStatus.EXPIRED,
          passed: false,
          submittedAt: now,
          durationSec,
        },
      });
      const cooldown = await getSkillCooldown(user.id, skillTag.id, now);
      return NextResponse.json(
        { error: "หมดเวลาทำแบบทดสอบแล้ว", expired: true, cooldown },
        { status: 400 }
      );
    }

    // Load ONLY server-locked questionIds from the QuizAttempt record
    const orderedQuestionIds = safeParseQuestionIds(attempt.questionIdsJson);
    if (orderedQuestionIds.length === 0) {
      return NextResponse.json(
        { error: "Invalid question set locked on quiz attempt." },
        { status: 400 }
      );
    }

    const dbQuestions = await prisma.quizQuestion.findMany({
      where: {
        id: { in: orderedQuestionIds },
        skillTagId: skillTag.id,
      },
    });

    const questionById = new Map(dbQuestions.map((q) => [q.id, q]));
    const orderedQuestions = orderedQuestionIds
      .map((id) => questionById.get(id))
      .filter((q): q is NonNullable<typeof q> => Boolean(q));

    if (orderedQuestions.length === 0) {
      return NextResponse.json(
        { error: "Questions for this attempt are no longer available." },
        { status: 404 }
      );
    }

    const rawAnswers =
      body.answers &&
      typeof body.answers === "object" &&
      !Array.isArray(body.answers)
        ? (body.answers as Record<string, unknown>)
        : {};

    const normalizedAnswers: Record<string, QuizSubmittedAnswer | undefined> = {};
    for (const q of orderedQuestions) {
      const val = rawAnswers[q.id];
      if (typeof val === "string") {
        normalizedAnswers[q.id] = val;
      } else if (Array.isArray(val)) {
        normalizedAnswers[q.id] = val.map((item) => String(item));
      } else if (val && typeof val === "object") {
        const record: Record<string, string> = {};
        for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
          if (typeof v === "string" && v.trim().length > 0) {
            record[k] = v.trim();
          }
        }
        normalizedAnswers[q.id] = record;
      }
    }

    const gradingResult = gradeQuizSubmission(
      orderedQuestions.map((q) => ({
        id: q.id,
        questionType: q.questionType,
        correctAnswerJson: q.correctAnswerJson,
        explanation: q.explanation,
      })),
      normalizedAnswers
    );

    const updatedAttempt = await prisma.quizAttempt.update({
      where: { id: attempt.id },
      data: {
        status: QuizAttemptStatus.SUBMITTED,
        answersJson: JSON.stringify(normalizedAnswers),
        scorePercent: gradingResult.scorePercent,
        passed: gradingResult.passed,
        submittedAt: now,
        durationSec,
      },
    });

    let updatedUserSkill = null;
    if (gradingResult.passed) {
      updatedUserSkill = await prisma.userSkill.upsert({
        where: {
          userId_skillTagId_direction: {
            userId: user.id,
            skillTagId: skillTag.id,
            direction: SkillDirection.TEACH,
          },
        },
        update: {
          isVerified: true,
          verifiedScore: gradingResult.scorePercent,
          verifiedAt: now,
        },
        create: {
          userId: user.id,
          skillTagId: skillTag.id,
          direction: SkillDirection.TEACH,
          level: SkillLevel.INTERMEDIATE,
          isVerified: true,
          verifiedScore: gradingResult.scorePercent,
          verifiedAt: now,
        },
      });
    }

    const cooldown = await getSkillCooldown(user.id, skillTag.id, now);

    // Anti-farming: strip correctAnswer when failed so users cannot memorize answer keys
    const sanitizedGradingResult = gradingResult.passed
      ? gradingResult
      : {
          ...gradingResult,
          results: gradingResult.results.map((item) => ({
            ...item,
            correctAnswer: null,
          })),
        };

    return NextResponse.json({
      attempt: {
        id: updatedAttempt.id,
        skillTagId: updatedAttempt.skillTagId,
        scorePercent: updatedAttempt.scorePercent,
        passed: updatedAttempt.passed,
        status: updatedAttempt.status,
        durationSec: updatedAttempt.durationSec,
        startedAt: updatedAttempt.startedAt,
        submittedAt: updatedAttempt.submittedAt,
      },
      gradingResult: sanitizedGradingResult,
      autoApproved: gradingResult.passed,
      userSkill: updatedUserSkill,
      cooldown,
    });
  } catch (error) {
    console.error("POST /api/quiz/[slug] error:", error);
    return NextResponse.json(
      { error: "Failed to grade quiz submission." },
      { status: 500 }
    );
  }
}
