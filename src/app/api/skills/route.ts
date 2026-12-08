import { NextResponse } from "next/server";
import { SkillDirection } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const categories = await prisma.skillCategory.findMany({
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
    });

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
        quizQuestionCount: skill._count.quizQuestions,
        _count: {
          verifiedMentors: skill._count.userSkills,
          quizQuestions: skill._count.quizQuestions,
        },
      })),
    }));

    return NextResponse.json({ categories: formatted });
  } catch (error) {
    console.error("GET /api/skills error:", error);
    return NextResponse.json(
      { error: "Unable to load standardized skills." },
      { status: 500 }
    );
  }
}
