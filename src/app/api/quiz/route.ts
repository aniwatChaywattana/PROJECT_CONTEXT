import { NextResponse } from "next/server";
import { QuizAttemptStatus, SkillDirection } from "@prisma/client";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  QUIZ_COOLDOWN_HOURS,
  QUIZ_PASS_THRESHOLD,
  QUIZ_QUESTIONS_PER_ATTEMPT,
  QUIZ_TIME_LIMIT_SEC,
  evaluateQuizCooldown,
} from "@/lib/rules";

export async function GET() {
  try {
    const currentUser = await getCurrentUser();
    const now = new Date();
    const cooldownWindowStart = new Date(
      now.getTime() - QUIZ_COOLDOWN_HOURS * 60 * 60 * 1000
    );

    const [skillTags, userTeachSkills, recentAttempts, cooldownAttempts] =
      await Promise.all([
        prisma.skillTag.findMany({
          include: {
            category: true,
            _count: {
              select: {
                quizQuestions: true,
                userSkills: {
                  where: {
                    direction: SkillDirection.TEACH,
                    isVerified: true,
                    user: { isSuspended: false },
                  },
                },
              },
            },
          },
          orderBy: [
            { category: { sortOrder: "asc" } },
            { isCore: "desc" },
            { name: "asc" },
          ],
        }),
        currentUser
          ? prisma.userSkill.findMany({
              where: {
                userId: currentUser.id,
                direction: SkillDirection.TEACH,
              },
            })
          : Promise.resolve([]),
        currentUser
          ? prisma.quizAttempt.findMany({
              where: {
                userId: currentUser.id,
                status: { not: QuizAttemptStatus.IN_PROGRESS },
              },
              include: {
                skillTag: {
                  select: {
                    id: true,
                    slug: true,
                    name: true,
                    nameTh: true,
                  },
                },
              },
              orderBy: { submittedAt: "desc" },
              take: 15,
            })
          : Promise.resolve([]),
        currentUser
          ? prisma.quizAttempt.findMany({
              where: {
                userId: currentUser.id,
                OR: [
                  { submittedAt: { gte: cooldownWindowStart } },
                  { expiresAt: { gte: cooldownWindowStart } },
                ],
              },
              select: {
                skillTagId: true,
                passed: true,
                status: true,
                submittedAt: true,
                expiresAt: true,
              },
            })
          : Promise.resolve([]),
      ]);

    const teachSkillMap = new Map(
      userTeachSkills.map((us) => [us.skillTagId, us])
    );

    const latestAttemptBySkill = new Map<
      string,
      {
        id: string;
        scorePercent: number;
        passed: boolean;
        durationSec: number;
        submittedAt: Date;
      }
    >();

    for (const attempt of recentAttempts) {
      if (!latestAttemptBySkill.has(attempt.skillTagId)) {
        latestAttemptBySkill.set(attempt.skillTagId, {
          id: attempt.id,
          scorePercent: attempt.scorePercent,
          passed: attempt.passed,
          durationSec: attempt.durationSec,
          submittedAt: attempt.submittedAt,
        });
      }
    }

    const cooldownAttemptsBySkill = new Map<
      string,
      Array<{ passed: boolean; submittedAt: Date; status?: string }>
    >();

    for (const attempt of cooldownAttempts) {
      const normalized =
        attempt.status === QuizAttemptStatus.IN_PROGRESS &&
        attempt.expiresAt &&
        attempt.expiresAt <= now
          ? {
              passed: false,
              submittedAt: attempt.expiresAt,
              status: QuizAttemptStatus.EXPIRED,
            }
          : {
              passed: attempt.passed,
              submittedAt: attempt.submittedAt,
              status: attempt.status,
            };

      const list = cooldownAttemptsBySkill.get(attempt.skillTagId) ?? [];
      list.push(normalized);
      cooldownAttemptsBySkill.set(attempt.skillTagId, list);
    }

    const enrichedSkills = skillTags.map((tag) => {
      const userSkill = teachSkillMap.get(tag.id) ?? null;
      const latestAttempt = latestAttemptBySkill.get(tag.id) ?? null;
      const cooldown = currentUser
        ? evaluateQuizCooldown(
            cooldownAttemptsBySkill.get(tag.id) ?? [],
            now
          )
        : null;
      const questionCount = tag._count.quizQuestions;
      const canMatchWithoutQuiz = !tag.isCore && questionCount === 0;

      return {
        id: tag.id,
        slug: tag.slug,
        name: tag.name,
        nameTh: tag.nameTh,
        description: tag.description,
        isCore: tag.isCore,
        category: {
          id: tag.category.id,
          slug: tag.category.slug,
          name: tag.category.name,
          nameTh: tag.category.nameTh,
          sortOrder: tag.category.sortOrder,
        },
        questionCount,
        reserveCount: Math.max(0, questionCount - QUIZ_QUESTIONS_PER_ATTEMPT),
        verifiedMentorCount: tag._count.userSkills,
        canMatchWithoutQuiz,
        matchingNote: canMatchWithoutQuiz
          ? "ทักษะเสริม (Non-Core) ที่ยังไม่มีคลังข้อสอบสามารถจับคู่ได้ทันทีผ่าน Tier 1 Portfolio & Peer Reviews บนหน้า /match"
          : null,
        cooldown,
        userVerification: userSkill
          ? {
              userSkillId: userSkill.id,
              level: userSkill.level,
              isVerified: userSkill.isVerified,
              verifiedScore: userSkill.verifiedScore,
              verifiedAt: userSkill.verifiedAt,
            }
          : null,
        latestAttempt,
      };
    });

    const formattedAttempts = recentAttempts.map((attempt) => ({
      id: attempt.id,
      skillTagId: attempt.skillTagId,
      skillTag: attempt.skillTag,
      scorePercent: attempt.scorePercent,
      passed: attempt.passed,
      status: attempt.status,
      durationSec: attempt.durationSec,
      startedAt: attempt.startedAt,
      submittedAt: attempt.submittedAt,
    }));

    return NextResponse.json({
      authenticated: Boolean(currentUser),
      questionsPerAttempt: QUIZ_QUESTIONS_PER_ATTEMPT,
      timeLimitSec: QUIZ_TIME_LIMIT_SEC,
      passThreshold: QUIZ_PASS_THRESHOLD,
      peerExchangeNote:
        "ทักษะเสริม (isCore: false) ที่ยังไม่มีข้อสอบสามารถเลือกสอน/เรียนและจับคู่ผ่าน Tier 1 Portfolio & Peer Reviews ได้ทันทีโดยไม่ต้องรอคลังข้อสอบ",
      skillTags: enrichedSkills,
      recentAttempts: formattedAttempts,
    });
  } catch (error) {
    console.error("GET /api/quiz error:", error);
    return NextResponse.json(
      { error: "Failed to load skill verification quizzes." },
      { status: 500 }
    );
  }
}
