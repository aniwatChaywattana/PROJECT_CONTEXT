import { NextResponse } from "next/server";
import { SkillDirection } from "@prisma/client";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { QUIZ_PASS_THRESHOLD } from "@/lib/rules";

const QUIZ_TIME_LIMIT_SEC = 420; // 7 minutes

export async function GET() {
  try {
    const currentUser = await getCurrentUser();

    const [skillTags, userTeachSkills, recentAttempts] = await Promise.all([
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
            where: { userId: currentUser.id },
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

    const enrichedSkills = skillTags.map((tag) => {
      const userSkill = teachSkillMap.get(tag.id) ?? null;
      const latestAttempt = latestAttemptBySkill.get(tag.id) ?? null;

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
        questionCount: tag._count.quizQuestions,
        verifiedMentorCount: tag._count.userSkills,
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
      durationSec: attempt.durationSec,
      startedAt: attempt.startedAt,
      submittedAt: attempt.submittedAt,
    }));

    return NextResponse.json({
      authenticated: Boolean(currentUser),
      timeLimitSec: QUIZ_TIME_LIMIT_SEC,
      passThreshold: QUIZ_PASS_THRESHOLD,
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
