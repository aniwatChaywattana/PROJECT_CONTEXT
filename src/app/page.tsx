import {
  ReportStatus,
  SessionStatus,
  SkillDirection,
  SkillRequestStatus,
} from "@prisma/client";
import HomeClient, {
  type HomeMentorSkillItem,
  type HomePendingSkillRequestItem,
  type HomeSkillTagItem,
  type HomeStatsData,
  type HomeTopMentorItem,
} from "@/components/HomeClient";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  evaluateSkillTrustTier,
  type SkillTrustTierEvaluation,
} from "@/lib/rules";
import { parseJsonArray } from "@/lib/skills";

export const dynamic = "force-dynamic";

const TRUST_TIER_PRIORITY: Record<SkillTrustTierEvaluation["tier"], number> = {
  PEER_PROVEN: 3,
  QUIZ_VERIFIED: 2,
  PORTFOLIO_DECLARED: 1,
};

export default async function HomePage() {
  const [
    currentUser,
    verifiedMentorsCount,
    skillsCount,
    qnaPostsCount,
    completedSessionsCount,
    pendingSkillRequestsCount,
    pendingSkillRequestsRaw,
    skillTagsRaw,
    topMentorsRaw,
  ] = await Promise.all([
    getCurrentUser(),
    prisma.user.count({
      where: {
        isSuspended: false,
        userSkills: {
          some: {
            direction: SkillDirection.TEACH,
            isVerified: true,
          },
        },
      },
    }),
    prisma.skillTag.count(),
    prisma.qnAPost.count(),
    prisma.matchSession.count({
      where: { status: SessionStatus.COMPLETED },
    }),
    prisma.skillRequest.count({
      where: { status: SkillRequestStatus.PENDING },
    }),
    prisma.skillRequest.findMany({
      where: { status: SkillRequestStatus.PENDING },
      include: { category: true },
      orderBy: [{ requestCount: "desc" }, { createdAt: "desc" }],
      take: 4,
    }),
    prisma.skillTag.findMany({
      orderBy: [
        { isCore: "desc" },
        { category: { sortOrder: "asc" } },
        { name: "asc" },
      ],
      include: {
        category: true,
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
    }),
    prisma.user.findMany({
      where: {
        isSuspended: false,
        userSkills: {
          some: {
            direction: SkillDirection.TEACH,
          },
        },
      },
      orderBy: [
        { avgRating: "desc" },
        { punctualityScore: "desc" },
        { reviewCount: "desc" },
      ],
      take: 6,
      select: {
        id: true,
        displayName: true,
        displayNameTh: true,
        displayNameEn: true,
        major: true,
        yearLevel: true,
        bio: true,
        preferredMode: true,
        availableSlots: true,
        portfolioUrl: true,
        portfolioItems: true,
        avgRating: true,
        punctualityScore: true,
        reviewCount: true,
        isFlagged: true,
        userSkills: {
          where: { direction: SkillDirection.TEACH },
          include: { skillTag: true },
          orderBy: [{ isVerified: "desc" }, { verifiedScore: "desc" }],
        },
      },
    }),
  ]);

  const topMentorIds = topMentorsRaw.map((mentor) => mentor.id);

  const [completedSessionGroups, openReportGroups] = await Promise.all([
    topMentorIds.length > 0
      ? prisma.matchSession.groupBy({
          by: ["mentorId", "skillTagId"],
          where: {
            mentorId: { in: topMentorIds },
            status: SessionStatus.COMPLETED,
          },
          _count: { _all: true },
        })
      : Promise.resolve([]),
    topMentorIds.length > 0
      ? prisma.report.groupBy({
          by: ["targetUserId"],
          where: {
            targetUserId: { in: topMentorIds },
            status: ReportStatus.OPEN,
          },
          _count: { _all: true },
        })
      : Promise.resolve([]),
  ]);

  const completedSessionsBySkill = new Map<string, number>();
  for (const row of completedSessionGroups) {
    completedSessionsBySkill.set(
      `${row.mentorId}:${row.skillTagId}`,
      row._count._all
    );
  }

  const openReportsByMentor = new Map<string, number>();
  for (const row of openReportGroups) {
    if (row.targetUserId) {
      openReportsByMentor.set(row.targetUserId, row._count._all);
    }
  }

  const stats: HomeStatsData = {
    verifiedMentorsCount,
    skillsCount,
    qnaPostsCount,
    completedSessionsCount,
    pendingSkillRequestsCount,
  };

  const pendingSkillRequests: HomePendingSkillRequestItem[] =
    pendingSkillRequestsRaw.map((req) => ({
      id: req.id,
      displayName: req.displayName,
      nameTh: req.nameTh,
      categoryName: req.category.name,
      categoryNameTh: req.category.nameTh,
      requestCount: req.requestCount,
    }));

  const skillTags: HomeSkillTagItem[] = skillTagsRaw.map((tag) => ({
    id: tag.id,
    slug: tag.slug,
    name: tag.name,
    nameTh: tag.nameTh,
    description: tag.description,
    isCore: tag.isCore,
    categoryName: tag.category.name,
    categoryNameTh: tag.category.nameTh,
    verifiedMentorCount: tag._count.userSkills,
    quizQuestionCount: tag._count.quizQuestions,
  }));

  const topMentors: HomeTopMentorItem[] = topMentorsRaw.map((mentor) => {
    const slots = parseJsonArray<string>(mentor.availableSlots);
    const portfolioItems = parseJsonArray<unknown>(mentor.portfolioItems, []);
    const hasAccountPortfolio =
      Boolean(mentor.portfolioUrl && mentor.portfolioUrl.trim().length > 0) ||
      portfolioItems.length > 0;
    const openReportsCount = openReportsByMentor.get(mentor.id) ?? 0;

    const skillsWithTier: HomeMentorSkillItem[] = mentor.userSkills
      .map((us) => {
        const completedSkillSessions =
          completedSessionsBySkill.get(`${mentor.id}:${us.skillTagId}`) ?? 0;
        const hasPortfolio =
          hasAccountPortfolio ||
          Boolean(us.portfolioNote && us.portfolioNote.trim().length > 0);
        const trustTier = evaluateSkillTrustTier({
          isVerified: us.isVerified,
          hasPortfolio,
          completedSkillSessions,
          avgRating: mentor.avgRating,
          punctualityScore: mentor.punctualityScore,
          openReportsCount,
          isFlagged: mentor.isFlagged,
        });
        return {
          id: us.id,
          skillSlug: us.skillTag.slug,
          skillName: us.skillTag.name,
          skillNameTh: us.skillTag.nameTh,
          isVerified: us.isVerified,
          verifiedScore: us.verifiedScore,
          trustTier,
        };
      })
      .sort((a, b) => {
        const tierDiff =
          TRUST_TIER_PRIORITY[b.trustTier.tier] -
          TRUST_TIER_PRIORITY[a.trustTier.tier];
        if (tierDiff !== 0) return tierDiff;
        if (a.isVerified !== b.isVerified) return a.isVerified ? -1 : 1;
        return (b.verifiedScore ?? 0) - (a.verifiedScore ?? 0);
      });

    const primarySkill = skillsWithTier[0];

    return {
      id: mentor.id,
      displayName: mentor.displayName,
      displayNameTh: mentor.displayNameTh,
      displayNameEn: mentor.displayNameEn,
      major: mentor.major,
      yearLevel: mentor.yearLevel,
      bio: mentor.bio,
      preferredMode: mentor.preferredMode,
      slots,
      avgRating: mentor.avgRating,
      punctualityScore: mentor.punctualityScore,
      reviewCount: mentor.reviewCount,
      primaryTrustTier: primarySkill?.trustTier ?? null,
      primarySkillSlug: primarySkill?.skillSlug ?? "",
      skills: skillsWithTier,
    };
  });

  return (
    <HomeClient
      isLoggedIn={Boolean(currentUser)}
      stats={stats}
      pendingSkillRequests={pendingSkillRequests}
      skillTags={skillTags}
      topMentors={topMentors}
    />
  );
}
