import { NextResponse } from "next/server";
import {
  PreferredMode,
  ReportStatus,
  SessionStatus,
  SkillDirection,
  SkillLevel,
} from "@prisma/client";
import { getCurrentUser, sanitizeUser } from "@/lib/auth";
import { composeDisplayName, splitBilingualName } from "@/lib/i18n";
import { prisma } from "@/lib/prisma";
import { AVAILABILITY_SLOTS, SESSION_DURATION_OPTIONS } from "@/lib/skills";

interface PortfolioItemInput {
  title?: string;
  url?: string;
  description?: string;
}

interface UserSkillInput {
  skillTagId?: string;
  level?: SkillLevel;
  portfolioNote?: string;
}

interface UpdateProfileBody {
  displayName?: string;
  displayNameTh?: string | null;
  displayNameEn?: string | null;
  studentCode?: string | null;
  major?: string;
  yearLevel?: number | string;
  bio?: string;
  preferredMode?: PreferredMode;
  availableSlots?: string[];
  sessionDurationPref?: number | string;
  portfolioUrl?: string | null;
  portfolioItems?: PortfolioItemInput[];
  teachSkills?: UserSkillInput[];
  learnSkills?: UserSkillInput[];
}

const VALID_SLOT_IDS = new Set(AVAILABILITY_SLOTS.map((slot) => slot.id));
const VALID_DURATIONS = new Set<number>(
  SESSION_DURATION_OPTIONS.map((option) => option.minutes)
);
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

async function loadUserProfilePayload(userId: string) {
  const [fullUser, completedSessionGroups, openReportsCount] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      include: {
        userSkills: {
          include: {
            skillTag: {
              include: {
                category: true,
              },
            },
          },
          orderBy: [{ direction: "asc" }, { createdAt: "asc" }],
        },
        quizAttempts: {
          include: {
            skillTag: true,
          },
          orderBy: { submittedAt: "desc" },
          take: 10,
        },
      },
    }),
    prisma.matchSession.groupBy({
      by: ["skillTagId"],
      where: {
        mentorId: userId,
        status: SessionStatus.COMPLETED,
      },
      _count: { _all: true },
    }),
    prisma.report.count({
      where: {
        targetUserId: userId,
        status: ReportStatus.OPEN,
      },
    }),
  ]);

  if (!fullUser || fullUser.isSuspended) {
    return null;
  }

  const completedSessionsBySkill: Record<string, number> = {};
  for (const row of completedSessionGroups) {
    completedSessionsBySkill[row.skillTagId] = row._count._all;
  }

  const quizAttempts = fullUser.quizAttempts.map((attempt) => ({
    id: attempt.id,
    skillTagId: attempt.skillTagId,
    skillTag: {
      id: attempt.skillTag.id,
      slug: attempt.skillTag.slug,
      name: attempt.skillTag.name,
      nameTh: attempt.skillTag.nameTh,
    },
    scorePercent: attempt.scorePercent,
    passed: attempt.passed,
    durationSec: attempt.durationSec,
    submittedAt: attempt.submittedAt,
  }));

  return {
    ...sanitizeUser(fullUser),
    userSkills: fullUser.userSkills,
    quizAttempts,
    completedSessionsBySkill,
    openReportsCount,
  };
}

export async function GET() {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json(
        { user: null, recentQuizAttempts: [] },
        { status: 200 }
      );
    }

    const user = await loadUserProfilePayload(currentUser.id);
    return NextResponse.json(
      { user, recentQuizAttempts: user?.quizAttempts ?? [] },
      { status: 200 }
    );
  } catch (error) {
    console.error("GET /api/auth/me error:", error);
    return NextResponse.json(
      { error: "Unable to load profile." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json(
        { error: "กรุณาเข้าสู่ระบบ (Authentication required)." },
        { status: 401 }
      );
    }

    const body = (await request.json()) as UpdateProfileBody;
    const updateData: {
      displayName?: string;
      displayNameTh?: string | null;
      displayNameEn?: string | null;
      studentCode?: string | null;
      major?: string;
      yearLevel?: number;
      bio?: string;
      preferredMode?: PreferredMode;
      availableSlots?: string;
      sessionDurationPref?: number;
      portfolioUrl?: string | null;
      portfolioItems?: string;
    } = {};

    const hasExplicitBilingual =
      body.displayNameTh !== undefined || body.displayNameEn !== undefined;

    if (hasExplicitBilingual) {
      const nextTh =
        body.displayNameTh !== undefined
          ? typeof body.displayNameTh === "string"
            ? body.displayNameTh.trim()
            : ""
          : currentUser.displayNameTh?.trim() ?? "";
      const nextEn =
        body.displayNameEn !== undefined
          ? typeof body.displayNameEn === "string"
            ? body.displayNameEn.trim()
            : ""
          : currentUser.displayNameEn?.trim() ?? "";

      if (nextTh.length > 0 && nextTh.length < 2) {
        return NextResponse.json(
          {
            error:
              "ชื่อภาษาไทยต้องมีความยาวอย่างน้อย 2 ตัวอักษร (Thai name must be at least 2 characters).",
          },
          { status: 400 }
        );
      }

      if (nextEn.length > 0 && nextEn.length < 2) {
        return NextResponse.json(
          {
            error:
              "ชื่อภาษาอังกฤษต้องมีความยาวอย่างน้อย 2 ตัวอักษร (English name must be at least 2 characters).",
          },
          { status: 400 }
        );
      }

      if (nextTh.length < 2 && nextEn.length < 2) {
        return NextResponse.json(
          {
            error:
              "กรุณากรอกชื่อภาษาไทยหรือภาษาอังกฤษอย่างน้อย 2 ตัวอักษร (Please enter a Thai or English name of at least 2 characters).",
          },
          { status: 400 }
        );
      }

      updateData.displayNameTh = nextTh || null;
      updateData.displayNameEn = nextEn || null;
      updateData.displayName = composeDisplayName(
        nextTh,
        nextEn,
        typeof body.displayName === "string"
          ? body.displayName
          : currentUser.displayName
      );
    } else if (typeof body.displayName === "string") {
      const trimmed = body.displayName.trim();
      if (trimmed.length < 2) {
        return NextResponse.json(
          { error: "Display name must be at least 2 characters." },
          { status: 400 }
        );
      }
      const split = splitBilingualName(trimmed);
      updateData.displayNameTh = split.nameTh || null;
      updateData.displayNameEn = split.nameEn || null;
      updateData.displayName = composeDisplayName(
        split.nameTh,
        split.nameEn,
        trimmed
      );
    }

    if (body.studentCode !== undefined) {
      updateData.studentCode =
        typeof body.studentCode === "string" && body.studentCode.trim().length > 0
          ? body.studentCode.trim()
          : null;
    }

    if (typeof body.major === "string" && body.major.trim().length > 0) {
      updateData.major = body.major.trim();
    }

    if (body.yearLevel !== undefined) {
      const parsedYear = Number(body.yearLevel);
      if (!Number.isInteger(parsedYear) || parsedYear < 1 || parsedYear > 6) {
        return NextResponse.json(
          { error: "Year level must be between 1 and 6." },
          { status: 400 }
        );
      }
      updateData.yearLevel = parsedYear;
    }

    if (typeof body.bio === "string") {
      updateData.bio = body.bio.trim().slice(0, 1000);
    }

    if (body.preferredMode !== undefined) {
      if (!VALID_MODES.has(body.preferredMode)) {
        return NextResponse.json(
          { error: "Invalid preferredMode value." },
          { status: 400 }
        );
      }
      updateData.preferredMode = body.preferredMode;
    }

    if (body.availableSlots !== undefined) {
      if (!Array.isArray(body.availableSlots)) {
        return NextResponse.json(
          { error: "availableSlots must be an array of slot IDs." },
          { status: 400 }
        );
      }
      const cleanedSlots = Array.from(
        new Set(
          body.availableSlots
            .map((s) => String(s).trim())
            .filter((s) => VALID_SLOT_IDS.has(s))
        )
      );
      updateData.availableSlots = JSON.stringify(cleanedSlots);
    }

    if (body.sessionDurationPref !== undefined) {
      const duration = Number(body.sessionDurationPref);
      if (!VALID_DURATIONS.has(duration)) {
        return NextResponse.json(
          { error: "Session duration must be 60, 90, or 120 minutes." },
          { status: 400 }
        );
      }
      updateData.sessionDurationPref = duration;
    }

    if (body.portfolioUrl !== undefined) {
      const trimmedUrl =
        typeof body.portfolioUrl === "string" ? body.portfolioUrl.trim() : "";
      updateData.portfolioUrl = trimmedUrl.length > 0 ? trimmedUrl : null;
    }

    if (body.portfolioItems !== undefined) {
      if (!Array.isArray(body.portfolioItems)) {
        return NextResponse.json(
          { error: "portfolioItems must be an array." },
          { status: 400 }
        );
      }
      const sanitizedItems = body.portfolioItems
        .map((item) => ({
          title: typeof item.title === "string" ? item.title.trim() : "",
          url: typeof item.url === "string" ? item.url.trim() : "",
          description:
            typeof item.description === "string" ? item.description.trim() : "",
        }))
        .filter((item) => item.title.length > 0 && item.url.length > 0);
      updateData.portfolioItems = JSON.stringify(sanitizedItems);
    }

    // Validate skill tags if teachSkills or learnSkills are submitted
    const hasTeachUpdate = Array.isArray(body.teachSkills);
    const hasLearnUpdate = Array.isArray(body.learnSkills);

    let validTagIds: Set<string> | null = null;
    if (hasTeachUpdate || hasLearnUpdate) {
      const allTags = await prisma.skillTag.findMany({
        select: { id: true },
      });
      validTagIds = new Set(allTags.map((t) => t.id));
    }

    const normalizeSkillsInput = (items: UserSkillInput[]) => {
      const deduped = new Map<
        string,
        { skillTagId: string; level: SkillLevel; portfolioNote: string | null }
      >();

      for (const entry of items) {
        const skillTagId =
          typeof entry.skillTagId === "string" ? entry.skillTagId.trim() : "";
        if (!skillTagId || !validTagIds?.has(skillTagId)) {
          continue;
        }
        const level =
          entry.level && VALID_LEVELS.has(entry.level)
            ? entry.level
            : SkillLevel.INTERMEDIATE;
        const portfolioNote =
          typeof entry.portfolioNote === "string" &&
          entry.portfolioNote.trim().length > 0
            ? entry.portfolioNote.trim().slice(0, 400)
            : null;
        deduped.set(skillTagId, { skillTagId, level, portfolioNote });
      }
      return Array.from(deduped.values());
    };

    const nextTeachSkills = hasTeachUpdate
      ? normalizeSkillsInput(body.teachSkills ?? [])
      : null;
    const nextLearnSkills = hasLearnUpdate
      ? normalizeSkillsInput(body.learnSkills ?? [])
      : null;

    await prisma.$transaction(async (tx) => {
      if (Object.keys(updateData).length > 0) {
        await tx.user.update({
          where: { id: currentUser.id },
          data: updateData,
        });
      }

      if (nextTeachSkills !== null) {
        const keepIds = nextTeachSkills.map((s) => s.skillTagId);
        await tx.userSkill.deleteMany({
          where: {
            userId: currentUser.id,
            direction: SkillDirection.TEACH,
            ...(keepIds.length > 0 ? { skillTagId: { notIn: keepIds } } : {}),
          },
        });

        // Upsert without touching isVerified / verifiedScore / verifiedAt on existing TEACH skills
        for (const item of nextTeachSkills) {
          await tx.userSkill.upsert({
            where: {
              userId_skillTagId_direction: {
                userId: currentUser.id,
                skillTagId: item.skillTagId,
                direction: SkillDirection.TEACH,
              },
            },
            update: {
              level: item.level,
              portfolioNote: item.portfolioNote,
            },
            create: {
              userId: currentUser.id,
              skillTagId: item.skillTagId,
              direction: SkillDirection.TEACH,
              level: item.level,
              portfolioNote: item.portfolioNote,
              isVerified: false,
              verifiedScore: null,
              verifiedAt: null,
            },
          });
        }
      }

      if (nextLearnSkills !== null) {
        const keepIds = nextLearnSkills.map((s) => s.skillTagId);
        await tx.userSkill.deleteMany({
          where: {
            userId: currentUser.id,
            direction: SkillDirection.LEARN,
            ...(keepIds.length > 0 ? { skillTagId: { notIn: keepIds } } : {}),
          },
        });

        for (const item of nextLearnSkills) {
          await tx.userSkill.upsert({
            where: {
              userId_skillTagId_direction: {
                userId: currentUser.id,
                skillTagId: item.skillTagId,
                direction: SkillDirection.LEARN,
              },
            },
            update: {
              level: item.level,
              portfolioNote: item.portfolioNote,
            },
            create: {
              userId: currentUser.id,
              skillTagId: item.skillTagId,
              direction: SkillDirection.LEARN,
              level: item.level,
              portfolioNote: item.portfolioNote,
              isVerified: false,
            },
          });
        }
      }
    });

    const updatedUser = await loadUserProfilePayload(currentUser.id);
    return NextResponse.json({ user: updatedUser });
  } catch (error) {
    console.error("PATCH /api/auth/me error:", error);
    return NextResponse.json(
      { error: "Unable to update profile." },
      { status: 500 }
    );
  }
}
