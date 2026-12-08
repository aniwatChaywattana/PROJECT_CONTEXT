import { NextRequest, NextResponse } from "next/server";
import { QuestionType, SkillDirection, SkillLevel } from "@prisma/client";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  QUIZ_PASS_THRESHOLD,
  gradeQuizSubmission,
  type QuizSubmittedAnswer,
} from "@/lib/rules";

const QUIZ_TIME_LIMIT_SEC = 420; // 7 minutes (5-10 min survey preference)
const MAX_QUESTIONS_PER_ATTEMPT = 5;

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

/**
 * Picks up to 5 questions while ensuring coverage of SINGLE_CHOICE,
 * MULTI_CHOICE, and MATCHING question types whenever available.
 */
function selectBalancedQuestions<
  T extends { id: string; questionType: QuestionType },
>(allQuestions: T[]): T[] {
  if (allQuestions.length <= MAX_QUESTIONS_PER_ATTEMPT) {
    return shuffleArray(allQuestions);
  }

  const targetTypes: QuestionType[] = [
    QuestionType.SINGLE_CHOICE,
    QuestionType.MULTI_CHOICE,
    QuestionType.MATCHING,
  ];

  const pickedIds = new Set<string>();
  const picked: T[] = [];

  for (const type of targetTypes) {
    const candidates = shuffleArray(
      allQuestions.filter((q) => q.questionType === type && !pickedIds.has(q.id))
    );
    if (candidates.length > 0 && picked.length < MAX_QUESTIONS_PER_ATTEMPT) {
      picked.push(candidates[0]);
      pickedIds.add(candidates[0].id);
    }
  }

  const remaining = shuffleArray(
    allQuestions.filter((q) => !pickedIds.has(q.id))
  );
  while (picked.length < MAX_QUESTIONS_PER_ATTEMPT && remaining.length > 0) {
    const next = remaining.shift();
    if (next) {
      picked.push(next);
      pickedIds.add(next.id);
    }
  }

  return shuffleArray(picked);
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
        { error: "No quiz questions are available for this skill yet." },
        { status: 404 }
      );
    }

    const selectedQuestions = selectBalancedQuestions(skillTag.quizQuestions);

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
      timeLimitSec: QUIZ_TIME_LIMIT_SEC,
      passThreshold: QUIZ_PASS_THRESHOLD,
      totalPoolCount: skillTag.quizQuestions.length,
      existingVerification: existingUserSkill,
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
      questionIds?: unknown;
      answers?: unknown;
      durationSec?: unknown;
    };
    try {
      body = (await request.json()) as {
        questionIds?: unknown;
        answers?: unknown;
        durationSec?: unknown;
      };
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON payload." },
        { status: 400 }
      );
    }

    if (
      !Array.isArray(body.questionIds) ||
      body.questionIds.length === 0 ||
      body.questionIds.some((id) => typeof id !== "string" || id.trim() === "")
    ) {
      return NextResponse.json(
        { error: "questionIds must be a non-empty array of question IDs." },
        { status: 400 }
      );
    }

    const orderedQuestionIds = Array.from(
      new Set(body.questionIds.map((id) => String(id).trim()))
    );

    const dbQuestions = await prisma.quizQuestion.findMany({
      where: {
        id: { in: orderedQuestionIds },
        skillTagId: skillTag.id,
      },
    });

    if (dbQuestions.length !== orderedQuestionIds.length) {
      return NextResponse.json(
        { error: "One or more submitted questionIds are invalid for this skill." },
        { status: 400 }
      );
    }

    const questionById = new Map(dbQuestions.map((q) => [q.id, q]));
    const orderedQuestions = orderedQuestionIds
      .map((id) => questionById.get(id))
      .filter((q): q is NonNullable<typeof q> => Boolean(q));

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

    const rawDuration = Number(body.durationSec);
    const durationSec = Number.isFinite(rawDuration)
      ? Math.max(0, Math.min(QUIZ_TIME_LIMIT_SEC, Math.round(rawDuration)))
      : 0;

    const gradingResult = gradeQuizSubmission(
      orderedQuestions.map((q) => ({
        id: q.id,
        questionType: q.questionType,
        correctAnswerJson: q.correctAnswerJson,
        explanation: q.explanation,
      })),
      normalizedAnswers
    );

    const submittedAt = new Date();
    const startedAt = new Date(submittedAt.getTime() - durationSec * 1000);

    const attempt = await prisma.quizAttempt.create({
      data: {
        userId: user.id,
        skillTagId: skillTag.id,
        questionIdsJson: JSON.stringify(orderedQuestionIds),
        answersJson: JSON.stringify(normalizedAnswers),
        scorePercent: gradingResult.scorePercent,
        passed: gradingResult.passed,
        startedAt,
        submittedAt,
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
          verifiedAt: submittedAt,
        },
        create: {
          userId: user.id,
          skillTagId: skillTag.id,
          direction: SkillDirection.TEACH,
          level: SkillLevel.INTERMEDIATE,
          isVerified: true,
          verifiedScore: gradingResult.scorePercent,
          verifiedAt: submittedAt,
        },
      });
    }

    return NextResponse.json({
      attempt: {
        id: attempt.id,
        skillTagId: attempt.skillTagId,
        scorePercent: attempt.scorePercent,
        passed: attempt.passed,
        durationSec: attempt.durationSec,
        startedAt: attempt.startedAt,
        submittedAt: attempt.submittedAt,
      },
      gradingResult,
      autoApproved: gradingResult.passed,
      userSkill: updatedUserSkill,
    });
  } catch (error) {
    console.error("POST /api/quiz/[slug] error:", error);
    return NextResponse.json(
      { error: "Failed to grade quiz submission." },
      { status: 500 }
    );
  }
}
