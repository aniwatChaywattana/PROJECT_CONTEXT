import { NextRequest, NextResponse } from "next/server";
import {
  PreferredMode,
  ReportStatus,
  SessionStatus,
  SkillDirection,
  SkillLevel,
  type Prisma,
} from "@prisma/client";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  calculateMentorMatchScore,
  evaluateSkillTrustTier,
  type MatchScoreBreakdown,
  type SkillTrustTierEvaluation,
} from "@/lib/rules";
import { parseJsonArray } from "@/lib/skills";

interface PortfolioItem {
  title: string;
  url: string;
  description?: string;
}

const VALID_MODES = new Set<PreferredMode>([
  PreferredMode.ONLINE,
  PreferredMode.ONSITE,
  PreferredMode.BOTH,
]);

const VALID_LEVELS = new Set<SkillLevel>([
  SkillLevel.BEGINNER,
  SkillLevel.INTERMEDIATE,
  SkillLevel.ADVANCED,
]);

const LEVEL_WEIGHT: Record<SkillLevel, number> = {
  BEGINNER: 1,
  INTERMEDIATE: 2,
  ADVANCED: 3,
};

export async function GET(request: NextRequest) {
  try {
    const currentUser = await getCurrentUser();
    const { searchParams } = new URL(request.url);

    const skillSlug = searchParams.get("skill")?.trim() || "";
    const rawMode = searchParams.get("mode")?.trim().toUpperCase() || "";
    const desiredMode: PreferredMode = VALID_MODES.has(rawMode as PreferredMode)
      ? (rawMode as PreferredMode)
      : PreferredMode.BOTH;

    const rawLevel = searchParams.get("desiredLevel")?.trim().toUpperCase() || "";
    const desiredLevel: SkillLevel | undefined = VALID_LEVELS.has(
      rawLevel as SkillLevel
    )
      ? (rawLevel as SkillLevel)
      : undefined;

    const verifiedOnly = searchParams.get("verifiedOnly") === "true";

    const slotsParam = searchParams.get("slots");
    let learnerSlots: string[] = [];
    let usedProfileSlotsFallback = false;

    if (slotsParam !== null) {
      learnerSlots = Array.from(
        new Set(
          slotsParam
            .split(",")
            .map((s) => s.trim())
            .filter((s) => s.length > 0)
        )
      );
    } else if (currentUser) {
      learnerSlots = parseJsonArray<string>(currentUser.availableSlots, []);
      usedProfileSlotsFallback = true;
    }

    const teachSkillFilter: Prisma.UserSkillWhereInput = {
      direction: SkillDirection.TEACH,
      ...(verifiedOnly ? { isVerified: true } : {}),
      ...(skillSlug ? { skillTag: { slug: skillSlug } } : {}),
    };

    const candidates = await prisma.user.findMany({
      where: {
        isSuspended: false,
        ...(currentUser ? { id: { not: currentUser.id } } : {}),
        userSkills: {
          some: teachSkillFilter,
        },
      },
      select: {
        id: true,
        email: true,
        emailVerified: true,
        displayName: true,
        displayNameTh: true,
        displayNameEn: true,
        studentCode: true,
        major: true,
        yearLevel: true,
        bio: true,
        preferredMode: true,
        availableSlots: true,
        sessionDurationPref: true,
        portfolioUrl: true,
        portfolioItems: true,
        avgRating: true,
        punctualityScore: true,
        reviewCount: true,
        isFlagged: true,
        flagReason: true,
        role: true,
        createdAt: true,
        userSkills: {
          where: {
            direction: SkillDirection.TEACH,
            ...(verifiedOnly ? { isVerified: true } : {}),
          },
          include: {
            skillTag: {
              include: {
                category: true,
              },
            },
          },
          orderBy: [
            { isVerified: "desc" },
            { verifiedScore: "desc" },
            { createdAt: "asc" },
          ],
        },
        reviewsReceived: {
          take: 2,
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            rating: true,
            punctualityRating: true,
            comment: true,
            createdAt: true,
            reviewer: {
              select: {
                id: true,
                displayName: true,
                displayNameTh: true,
                displayNameEn: true,
                major: true,
                yearLevel: true,
              },
            },
            session: {
              select: {
                skillTag: {
                  select: {
                    slug: true,
                    name: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    const candidateIds = candidates.map((c) => c.id);

    const [completedSessionGroups, openReportGroups] = await Promise.all([
      candidateIds.length > 0
        ? prisma.matchSession.groupBy({
            by: ["mentorId", "skillTagId"],
            where: {
              mentorId: { in: candidateIds },
              status: SessionStatus.COMPLETED,
            },
            _count: { _all: true },
          })
        : Promise.resolve([]),
      candidateIds.length > 0
        ? prisma.report.groupBy({
            by: ["targetUserId"],
            where: {
              targetUserId: { in: candidateIds },
              status: ReportStatus.OPEN,
            },
            _count: { _all: true },
          })
        : Promise.resolve([]),
    ]);

    const completedSessionsMap = new Map<string, number>();
    for (const row of completedSessionGroups) {
      completedSessionsMap.set(
        `${row.mentorId}:${row.skillTagId}`,
        row._count._all
      );
    }

    const openReportsMap = new Map<string, number>();
    for (const row of openReportGroups) {
      if (row.targetUserId) {
        openReportsMap.set(row.targetUserId, row._count._all);
      }
    }

    interface RankedMentor {
      id: string;
      email: string;
      emailVerified: boolean;
      displayName: string;
      displayNameTh: string | null;
      displayNameEn: string | null;
      studentCode: string | null;
      major: string;
      yearLevel: number;
      bio: string;
      preferredMode: PreferredMode;
      availableSlots: string[];
      sessionDurationPref: number;
      portfolioUrl: string | null;
      portfolioItems: PortfolioItem[];
      avgRating: number;
      punctualityScore: number;
      reviewCount: number;
      isFlagged: boolean;
      flagReason: string | null;
      role: string;
      completedSkillSessions: number;
      trustTier: SkillTrustTierEvaluation;
      userSkill: {
        id: string;
        skillTagId: string;
        level: SkillLevel;
        isVerified: boolean;
        verifiedScore: number | null;
        verifiedAt: Date | null;
        portfolioNote: string | null;
        skillTag: {
          id: string;
          slug: string;
          name: string;
          nameTh: string | null;
          categoryName: string;
        };
      };
      teachSkills: Array<{
        id: string;
        skillTagId: string;
        level: SkillLevel;
        isVerified: boolean;
        verifiedScore: number | null;
        verifiedAt: Date | null;
        portfolioNote: string | null;
        skillTag: {
          id: string;
          slug: string;
          name: string;
          nameTh: string | null;
        };
      }>;
      matchScore: MatchScoreBreakdown;
      recentReviews: Array<{
        id: string;
        rating: number;
        punctualityRating: number;
        comment: string;
        createdAt: Date;
        skillName: string | null;
        reviewer: {
          id: string;
          displayName: string;
          displayNameTh: string | null;
          displayNameEn: string | null;
          major: string;
          yearLevel: number;
        };
      }>;
    }

    const scoredMentors: RankedMentor[] = [];

    for (const candidate of candidates) {
      const mentorSlots = parseJsonArray<string>(candidate.availableSlots, []);
      const portfolioItems = parseJsonArray<PortfolioItem>(
        candidate.portfolioItems,
        []
      );

      // Select the primary UserSkill to evaluate (exact skill match if requested, else best verified/highest TEACH skill)
      let primarySkill = skillSlug
        ? candidate.userSkills.find((us) => us.skillTag.slug === skillSlug)
        : undefined;

      if (!primarySkill && !skillSlug && candidate.userSkills.length > 0) {
        const sortedSkills = [...candidate.userSkills].sort((a, b) => {
          if (a.isVerified !== b.isVerified) return a.isVerified ? -1 : 1;
          const scoreDiff = (b.verifiedScore ?? 0) - (a.verifiedScore ?? 0);
          if (scoreDiff !== 0) return scoreDiff;
          return LEVEL_WEIGHT[b.level] - LEVEL_WEIGHT[a.level];
        });
        primarySkill = sortedSkills[0];
      }

      if (!primarySkill) continue;
      if (verifiedOnly && !primarySkill.isVerified) continue;

      const completedSkillSessions =
        completedSessionsMap.get(`${candidate.id}:${primarySkill.skillTagId}`) ??
        0;
      const openReportsCount = openReportsMap.get(candidate.id) ?? 0;
      const hasPortfolio =
        Boolean(candidate.portfolioUrl && candidate.portfolioUrl.trim().length > 0) ||
        portfolioItems.length > 0 ||
        Boolean(
          primarySkill.portfolioNote && primarySkill.portfolioNote.trim().length > 0
        );

      const trustTier = evaluateSkillTrustTier({
        isVerified: primarySkill.isVerified,
        hasPortfolio,
        completedSkillSessions,
        avgRating: candidate.avgRating,
        punctualityScore: candidate.punctualityScore,
        openReportsCount,
        isFlagged: candidate.isFlagged,
      });

      const matchScore = calculateMentorMatchScore(
        {
          targetSkillMatched: true,
          mentorSkillLevel: primarySkill.level,
          isVerified: primarySkill.isVerified,
          verifiedScore: primarySkill.verifiedScore,
          mentorSlots,
          mentorPreferredMode: candidate.preferredMode,
          avgRating: candidate.avgRating,
          punctualityScore: candidate.punctualityScore,
          reviewCount: candidate.reviewCount,
        },
        {
          learnerSlots,
          desiredMode,
          desiredLevel,
        }
      );

      scoredMentors.push({
        id: candidate.id,
        email: candidate.email,
        emailVerified: candidate.emailVerified,
        displayName: candidate.displayName,
        displayNameTh: candidate.displayNameTh,
        displayNameEn: candidate.displayNameEn,
        studentCode: candidate.studentCode,
        major: candidate.major,
        yearLevel: candidate.yearLevel,
        bio: candidate.bio,
        preferredMode: candidate.preferredMode,
        availableSlots: mentorSlots,
        sessionDurationPref: candidate.sessionDurationPref,
        portfolioUrl: candidate.portfolioUrl,
        portfolioItems,
        avgRating: candidate.avgRating,
        punctualityScore: candidate.punctualityScore,
        reviewCount: candidate.reviewCount,
        isFlagged: candidate.isFlagged,
        flagReason: candidate.flagReason,
        role: candidate.role,
        completedSkillSessions,
        trustTier,
        userSkill: {
          id: primarySkill.id,
          skillTagId: primarySkill.skillTagId,
          level: primarySkill.level,
          isVerified: primarySkill.isVerified,
          verifiedScore: primarySkill.verifiedScore,
          verifiedAt: primarySkill.verifiedAt,
          portfolioNote: primarySkill.portfolioNote,
          skillTag: {
            id: primarySkill.skillTag.id,
            slug: primarySkill.skillTag.slug,
            name: primarySkill.skillTag.name,
            nameTh: primarySkill.skillTag.nameTh,
            categoryName: primarySkill.skillTag.category.name,
          },
        },
        teachSkills: candidate.userSkills.map((us) => ({
          id: us.id,
          skillTagId: us.skillTagId,
          level: us.level,
          isVerified: us.isVerified,
          verifiedScore: us.verifiedScore,
          verifiedAt: us.verifiedAt,
          portfolioNote: us.portfolioNote,
          skillTag: {
            id: us.skillTag.id,
            slug: us.skillTag.slug,
            name: us.skillTag.name,
            nameTh: us.skillTag.nameTh,
          },
        })),
        matchScore,
        recentReviews: candidate.reviewsReceived.map((rev) => ({
          id: rev.id,
          rating: rev.rating,
          punctualityRating: rev.punctualityRating,
          comment: rev.comment,
          createdAt: rev.createdAt,
          skillName: rev.session?.skillTag?.name ?? null,
          reviewer: rev.reviewer,
        })),
      });
    }

    scoredMentors.sort((a, b) => {
      if (b.matchScore.totalScore !== a.matchScore.totalScore) {
        return b.matchScore.totalScore - a.matchScore.totalScore;
      }
      if (a.userSkill.isVerified !== b.userSkill.isVerified) {
        return a.userSkill.isVerified ? -1 : 1;
      }
      if (b.avgRating !== a.avgRating) {
        return b.avgRating - a.avgRating;
      }
      return b.punctualityScore - a.punctualityScore;
    });

    return NextResponse.json({
      mentors: scoredMentors,
      totalCandidates: scoredMentors.length,
      criteria: {
        skill: skillSlug || null,
        mode: desiredMode,
        slots: learnerSlots,
        usedProfileSlotsFallback,
        desiredLevel: desiredLevel ?? null,
        verifiedOnly,
      },
    });
  } catch (error) {
    console.error("GET /api/match error:", error);
    return NextResponse.json(
      { error: "Failed to run mentor matching." },
      { status: 500 }
    );
  }
}
