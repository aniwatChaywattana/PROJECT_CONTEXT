import { NextResponse } from "next/server";
import { SkillDirection, SkillRequestStatus } from "@prisma/client";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  SKILL_REQUEST_ADMIN_THRESHOLD,
  SKILL_SUBTOPIC_PRESETS,
} from "@/lib/skills";

export async function GET() {
  try {
    const [currentUser, categories, pendingRequests] = await Promise.all([
      getCurrentUser(),
      prisma.skillCategory.findMany({
        orderBy: { sortOrder: "asc" },
        include: {
          skills: {
            orderBy: [{ isCore: "desc" }, { name: "asc" }],
            include: {
              _count: {
                select: {
                  userSkills: {
                    where: {
                      direction: SkillDirection.TEACH,
                      isVerified: true,
                      user: { isSuspended: false },
                    },
                  },
                  quizQuestions: true,
                },
              },
            },
          },
        },
      }),
      prisma.skillRequest.findMany({
        where: { status: SkillRequestStatus.PENDING },
        orderBy: [{ requestCount: "desc" }, { createdAt: "desc" }],
        include: {
          category: {
            select: {
              id: true,
              slug: true,
              name: true,
              nameTh: true,
            },
          },
        },
      }),
    ]);

    let votedRequestIds = new Set<string>();
    if (currentUser && pendingRequests.length > 0) {
      const votes = await prisma.skillRequestVote.findMany({
        where: {
          userId: currentUser.id,
          requestId: { in: pendingRequests.map((req) => req.id) },
        },
        select: { requestId: true },
      });
      votedRequestIds = new Set(votes.map((v) => v.requestId));
    }

    const formatted = categories.map((category) => ({
      id: category.id,
      slug: category.slug,
      name: category.name,
      nameTh: category.nameTh,
      description: category.description,
      sortOrder: category.sortOrder,
      skills: category.skills.map((skill) => ({
        id: skill.id,
        categoryId: skill.categoryId,
        slug: skill.slug,
        name: skill.name,
        nameTh: skill.nameTh,
        description: skill.description,
        isCore: skill.isCore,
        verifiedMentorCount: skill._count.userSkills,
        questionCount: skill._count.quizQuestions,
        quizQuestionCount: skill._count.quizQuestions,
        subtopicPresets: SKILL_SUBTOPIC_PRESETS[skill.slug] ?? [],
        _count: {
          verifiedMentors: skill._count.userSkills,
          quizQuestions: skill._count.quizQuestions,
        },
      })),
    }));

    const skillRequests = pendingRequests.map((req) => ({
      id: req.id,
      normalizedSlug: req.normalizedSlug,
      displayName: req.displayName,
      nameTh: req.nameTh,
      categoryId: req.categoryId,
      category: req.category,
      description: req.description,
      requestCount: req.requestCount,
      status: req.status,
      mergedSkillTagId: req.mergedSkillTagId,
      createdAt: req.createdAt,
      updatedAt: req.updatedAt,
      hasVoted: votedRequestIds.has(req.id),
      thresholdReached: req.requestCount >= SKILL_REQUEST_ADMIN_THRESHOLD,
    }));

    return NextResponse.json({
      categories: formatted,
      subtopicPresets: SKILL_SUBTOPIC_PRESETS,
      demandThreshold: SKILL_REQUEST_ADMIN_THRESHOLD,
      skillRequests,
    });
  } catch (error) {
    console.error("GET /api/skills error:", error);
    return NextResponse.json(
      { error: "Unable to load standardized skills." },
      { status: 500 }
    );
  }
}
