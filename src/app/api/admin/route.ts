import { NextRequest, NextResponse } from "next/server";
import {
  DifficultyLevel,
  QuestionType,
  ReportStatus,
  SkillRequestStatus,
} from "@prisma/client";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { SKILL_REQUEST_ADMIN_THRESHOLD } from "@/lib/skills";

const SAFE_ADMIN_USER_SELECT = {
  id: true,
  email: true,
  displayName: true,
  displayNameTh: true,
  displayNameEn: true,
  studentCode: true,
  major: true,
  yearLevel: true,
  avgRating: true,
  punctualityScore: true,
  reviewCount: true,
  isFlagged: true,
  flagReason: true,
  isSuspended: true,
  role: true,
  createdAt: true,
  updatedAt: true,
} as const;

const REPORT_STATUS_ORDER: Record<ReportStatus, number> = {
  OPEN: 0,
  RESOLVED: 1,
  DISMISSED: 2,
};

const SKILL_REQUEST_STATUS_ORDER: Record<SkillRequestStatus, number> = {
  PENDING: 0,
  APPROVED: 1,
  MERGED: 2,
  REJECTED: 3,
};

interface ValidatedQuestionRecord {
  questionType: QuestionType;
  difficulty: DifficultyLevel;
  prompt: string;
  optionsJson: string;
  correctAnswerJson: string;
  explanation: string;
}

interface OptionItem {
  id: string;
  label: string;
}

function parseOptionList(raw: unknown): OptionItem[] | null {
  if (!Array.isArray(raw) || raw.length < 2) return null;
  const items: OptionItem[] = [];
  const seenIds = new Set<string>();

  for (const entry of raw) {
    if (!entry || typeof entry !== "object") return null;
    const obj = entry as Record<string, unknown>;
    const id = typeof obj.id === "string" ? obj.id.trim() : "";
    const label = typeof obj.label === "string" ? obj.label.trim() : "";
    if (!id || !label || seenIds.has(id)) return null;
    seenIds.add(id);
    items.push({ id, label });
  }

  return items;
}

function validateQuizQuestionsInput(
  rawQuestions: unknown
): { ok: true; questions: ValidatedQuestionRecord[] } | { ok: false; error: string } {
  if (!Array.isArray(rawQuestions) || rawQuestions.length === 0) {
    return { ok: false, error: "questions must be a non-empty array." };
  }

  const validated: ValidatedQuestionRecord[] = [];

  for (let i = 0; i < rawQuestions.length; i += 1) {
    const item = rawQuestions[i];
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      return { ok: false, error: `Question #${i + 1} must be an object.` };
    }

    const q = item as Record<string, unknown>;
    const rawType = typeof q.questionType === "string" ? q.questionType.trim() : "";
    if (
      rawType !== "SINGLE_CHOICE" &&
      rawType !== "MULTI_CHOICE" &&
      rawType !== "MATCHING"
    ) {
      return {
        ok: false,
        error: `Question #${i + 1}: questionType must be SINGLE_CHOICE, MULTI_CHOICE, or MATCHING.`,
      };
    }

    const rawDifficulty =
      typeof q.difficulty === "string" ? q.difficulty.trim() : "MEDIUM";
    if (
      rawDifficulty !== "EASY" &&
      rawDifficulty !== "MEDIUM" &&
      rawDifficulty !== "HARD"
    ) {
      return {
        ok: false,
        error: `Question #${i + 1}: difficulty must be EASY, MEDIUM, or HARD.`,
      };
    }

    const prompt = typeof q.prompt === "string" ? q.prompt.trim() : "";
    if (!prompt) {
      return { ok: false, error: `Question #${i + 1}: prompt is required.` };
    }

    const explanation =
      typeof q.explanation === "string" ? q.explanation.trim() : "";

    if (rawType === "SINGLE_CHOICE") {
      const options = parseOptionList(q.options);
      if (!options) {
        return {
          ok: false,
          error: `Question #${i + 1}: SINGLE_CHOICE requires options as an array of at least 2 { id, label } items.`,
        };
      }
      const optionIds = new Set(options.map((o) => o.id));
      const answer =
        typeof q.correctAnswer === "string" ? q.correctAnswer.trim() : "";
      if (!answer || !optionIds.has(answer)) {
        return {
          ok: false,
          error: `Question #${i + 1}: SINGLE_CHOICE correctAnswer must match one of the option IDs.`,
        };
      }

      validated.push({
        questionType: QuestionType.SINGLE_CHOICE,
        difficulty: rawDifficulty as DifficultyLevel,
        prompt,
        optionsJson: JSON.stringify(options),
        correctAnswerJson: JSON.stringify(answer),
        explanation,
      });
    } else if (rawType === "MULTI_CHOICE") {
      const options = parseOptionList(q.options);
      if (!options) {
        return {
          ok: false,
          error: `Question #${i + 1}: MULTI_CHOICE requires options as an array of at least 2 { id, label } items.`,
        };
      }
      const optionIds = new Set(options.map((o) => o.id));
      if (!Array.isArray(q.correctAnswer) || q.correctAnswer.length === 0) {
        return {
          ok: false,
          error: `Question #${i + 1}: MULTI_CHOICE correctAnswer must be a non-empty array of option IDs.`,
        };
      }
      const answers = Array.from(
        new Set(
          q.correctAnswer
            .map((v) => (typeof v === "string" ? v.trim() : ""))
            .filter(Boolean)
        )
      );
      if (answers.length === 0 || answers.some((id) => !optionIds.has(id))) {
        return {
          ok: false,
          error: `Question #${i + 1}: all MULTI_CHOICE correctAnswer IDs must exist in options.`,
        };
      }

      validated.push({
        questionType: QuestionType.MULTI_CHOICE,
        difficulty: rawDifficulty as DifficultyLevel,
        prompt,
        optionsJson: JSON.stringify(options),
        correctAnswerJson: JSON.stringify(answers),
        explanation,
      });
    } else {
      const opts =
        q.options && typeof q.options === "object" && !Array.isArray(q.options)
          ? (q.options as Record<string, unknown>)
          : null;
      const left = opts ? parseOptionList(opts.left) : null;
      const right = opts ? parseOptionList(opts.right) : null;
      if (!left || !right) {
        return {
          ok: false,
          error: `Question #${i + 1}: MATCHING requires options.left and options.right arrays of at least 2 { id, label } items.`,
        };
      }

      const leftIds = new Set(left.map((l) => l.id));
      const rightIds = new Set(right.map((r) => r.id));
      const rawMap =
        q.correctAnswer &&
        typeof q.correctAnswer === "object" &&
        !Array.isArray(q.correctAnswer)
          ? (q.correctAnswer as Record<string, unknown>)
          : null;

      if (!rawMap) {
        return {
          ok: false,
          error: `Question #${i + 1}: MATCHING correctAnswer must be an object mapping left IDs to right IDs.`,
        };
      }

      const cleanMap: Record<string, string> = {};
      for (const leftId of leftIds) {
        const mapped = typeof rawMap[leftId] === "string" ? rawMap[leftId].trim() : "";
        if (!mapped || !rightIds.has(mapped)) {
          return {
            ok: false,
            error: `Question #${i + 1}: MATCHING correctAnswer must map every left ID ('${leftId}') to a valid right ID.`,
          };
        }
        cleanMap[leftId] = mapped;
      }

      validated.push({
        questionType: QuestionType.MATCHING,
        difficulty: rawDifficulty as DifficultyLevel,
        prompt,
        optionsJson: JSON.stringify({ left, right }),
        correctAnswerJson: JSON.stringify(cleanMap),
        explanation,
      });
    }
  }

  return { ok: true, questions: validated };
}

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "Authentication required. Please log in." },
        { status: 401 }
      );
    }

    if (user.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Forbidden: admin access required." },
        { status: 403 }
      );
    }

    const [
      totalUsers,
      verifiedSkillCount,
      autoApprovedAttempts,
      totalSessions,
      openReportsCount,
      flaggedUsersCount,
      suspendedUsersCount,
      flaggedUsers,
      rawReports,
      rawSkillRequests,
      categories,
      skillTags,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.userSkill.count({
        where: {
          direction: "TEACH",
          isVerified: true,
        },
      }),
      prisma.quizAttempt.count({
        where: { passed: true },
      }),
      prisma.matchSession.count(),
      prisma.report.count({
        where: { status: "OPEN" },
      }),
      prisma.user.count({
        where: { isFlagged: true },
      }),
      prisma.user.count({
        where: { isSuspended: true },
      }),
      prisma.user.findMany({
        where: {
          OR: [{ isFlagged: true }, { isSuspended: true }],
        },
        orderBy: [
          { isSuspended: "desc" },
          { isFlagged: "desc" },
          { updatedAt: "desc" },
        ],
        select: {
          ...SAFE_ADMIN_USER_SELECT,
          _count: {
            select: {
              reportsTargeted: true,
            },
          },
        },
      }),
      prisma.report.findMany({
        orderBy: { createdAt: "desc" },
        include: {
          reporter: {
            select: {
              id: true,
              displayName: true,
              displayNameTh: true,
              displayNameEn: true,
              email: true,
              major: true,
              yearLevel: true,
            },
          },
          targetUser: {
            select: {
              id: true,
              displayName: true,
              displayNameTh: true,
              displayNameEn: true,
              email: true,
              major: true,
              yearLevel: true,
              avgRating: true,
              punctualityScore: true,
              isFlagged: true,
              isSuspended: true,
            },
          },
          session: {
            select: {
              id: true,
              status: true,
              mode: true,
              scheduledStart: true,
              skillTag: {
                select: { id: true, name: true, slug: true },
              },
            },
          },
          post: {
            select: {
              id: true,
              title: true,
              isResolved: true,
              skillTag: {
                select: { id: true, name: true, slug: true },
              },
            },
          },
        },
      }),
      prisma.skillRequest.findMany({
        orderBy: [{ requestCount: "desc" }, { createdAt: "desc" }],
        include: {
          category: {
            select: {
              id: true,
              name: true,
              nameTh: true,
            },
          },
          createdBy: {
            select: {
              id: true,
              displayName: true,
              displayNameTh: true,
              displayNameEn: true,
              email: true,
            },
          },
        },
      }),
      prisma.skillCategory.findMany({
        orderBy: { sortOrder: "asc" },
      }),
      prisma.skillTag.findMany({
        orderBy: { name: "asc" },
        include: {
          category: {
            select: {
              id: true,
              name: true,
              nameTh: true,
            },
          },
          _count: {
            select: {
              quizQuestions: true,
            },
          },
        },
      }),
    ]);

    const reports = [...rawReports].sort((a, b) => {
      const statusDiff =
        REPORT_STATUS_ORDER[a.status] - REPORT_STATUS_ORDER[b.status];
      if (statusDiff !== 0) return statusDiff;
      return b.createdAt.getTime() - a.createdAt.getTime();
    });

    const skillRequests = [...rawSkillRequests].sort((a, b) => {
      const statusDiff =
        SKILL_REQUEST_STATUS_ORDER[a.status] -
        SKILL_REQUEST_STATUS_ORDER[b.status];
      if (statusDiff !== 0) return statusDiff;
      if (b.requestCount !== a.requestCount) {
        return b.requestCount - a.requestCount;
      }
      return b.createdAt.getTime() - a.createdAt.getTime();
    });

    const pendingHighDemandCount = skillRequests.filter(
      (req) =>
        req.status === "PENDING" &&
        req.requestCount >= SKILL_REQUEST_ADMIN_THRESHOLD
    ).length;

    return NextResponse.json({
      stats: {
        totalUsers,
        verifiedSkillCount,
        autoApprovedAttempts,
        totalSessions,
        openReportsCount,
        flaggedUsersCount,
        suspendedUsersCount,
        pendingHighDemandCount,
      },
      flaggedUsers,
      reports,
      skillRequests,
      categories,
      skillTags,
    });
  } catch (error) {
    console.error("GET /api/admin error:", error);
    return NextResponse.json(
      { error: "Failed to load admin moderation data." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "Authentication required. Please log in." },
        { status: 401 }
      );
    }

    if (user.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Forbidden: admin access required." },
        { status: 403 }
      );
    }

    let payload: Record<string, unknown>;
    try {
      payload = (await request.json()) as Record<string, unknown>;
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON payload." },
        { status: 400 }
      );
    }

    const type = typeof payload.type === "string" ? payload.type.trim() : "";
    const adminNote =
      typeof payload.adminNote === "string" ? payload.adminNote.trim() : undefined;

    if (type === "REPORT") {
      const reportId =
        typeof payload.reportId === "string" ? payload.reportId.trim() : "";
      const status =
        typeof payload.status === "string" ? payload.status.trim() : "";

      if (!reportId || (status !== "RESOLVED" && status !== "DISMISSED")) {
        return NextResponse.json(
          { error: "reportId and status ('RESOLVED' or 'DISMISSED') are required." },
          { status: 400 }
        );
      }

      const existingReport = await prisma.report.findUnique({
        where: { id: reportId },
        select: { id: true, adminNote: true },
      });

      if (!existingReport) {
        return NextResponse.json(
          { error: "Report not found." },
          { status: 404 }
        );
      }

      const updatedReport = await prisma.report.update({
        where: { id: reportId },
        data: {
          status,
          ...(adminNote !== undefined
            ? { adminNote: adminNote || null }
            : {}),
        },
      });

      return NextResponse.json({ report: updatedReport });
    }

    if (type === "USER") {
      const userId =
        typeof payload.userId === "string" ? payload.userId.trim() : "";
      const action =
        typeof payload.action === "string" ? payload.action.trim() : "";

      if (
        !userId ||
        (action !== "SUSPEND" &&
          action !== "UNSUSPEND" &&
          action !== "CLEAR_FLAG")
      ) {
        return NextResponse.json(
          {
            error:
              "userId and action ('SUSPEND', 'UNSUSPEND', or 'CLEAR_FLAG') are required.",
          },
          { status: 400 }
        );
      }

      if (userId === user.id && action === "SUSPEND") {
        return NextResponse.json(
          { error: "Admins cannot suspend their own account." },
          { status: 400 }
        );
      }

      const targetUser = await prisma.user.findUnique({
        where: { id: userId },
        select: { id: true, flagReason: true },
      });

      if (!targetUser) {
        return NextResponse.json(
          { error: "Target user not found." },
          { status: 404 }
        );
      }

      let updateData: {
        isSuspended?: boolean;
        isFlagged?: boolean;
        flagReason?: string | null;
      } = {};

      if (action === "SUSPEND") {
        updateData = {
          isSuspended: true,
          ...(adminNote ? { flagReason: adminNote } : {}),
        };
      } else if (action === "UNSUSPEND") {
        updateData = {
          isSuspended: false,
          ...(adminNote ? { flagReason: adminNote } : {}),
        };
      } else if (action === "CLEAR_FLAG") {
        updateData = {
          isFlagged: false,
          flagReason: null,
        };
      }

      const updatedUser = await prisma.user.update({
        where: { id: userId },
        data: updateData,
        select: SAFE_ADMIN_USER_SELECT,
      });

      return NextResponse.json({ user: updatedUser });
    }

    if (type === "SKILL_REQUEST") {
      const requestId =
        typeof payload.requestId === "string" ? payload.requestId.trim() : "";
      const action =
        typeof payload.action === "string" ? payload.action.trim() : "";

      if (
        !requestId ||
        (action !== "APPROVE" && action !== "MERGE" && action !== "REJECT")
      ) {
        return NextResponse.json(
          {
            error:
              "requestId and action ('APPROVE', 'MERGE', or 'REJECT') are required.",
          },
          { status: 400 }
        );
      }

      const existingRequest = await prisma.skillRequest.findUnique({
        where: { id: requestId },
      });

      if (!existingRequest) {
        return NextResponse.json(
          { error: "Skill request not found." },
          { status: 404 }
        );
      }

      if (action === "APPROVE") {
        let starterQuestions: ValidatedQuestionRecord[] = [];
        if (
          payload.questions !== undefined &&
          !(Array.isArray(payload.questions) && payload.questions.length === 0)
        ) {
          const check = validateQuizQuestionsInput(payload.questions);
          if (!check.ok) {
            return NextResponse.json({ error: check.error }, { status: 400 });
          }
          starterQuestions = check.questions;
        }

        const overrideCategoryId =
          typeof payload.categoryId === "string" && payload.categoryId.trim()
            ? payload.categoryId.trim()
            : existingRequest.categoryId;
        const overrideName =
          typeof payload.name === "string" && payload.name.trim()
            ? payload.name.trim()
            : existingRequest.displayName;
        const overrideNameTh =
          typeof payload.nameTh === "string"
            ? payload.nameTh.trim() || null
            : existingRequest.nameTh;
        const overrideDescription =
          typeof payload.description === "string"
            ? payload.description.trim()
            : existingRequest.description;

        const categoryExists = await prisma.skillCategory.findUnique({
          where: { id: overrideCategoryId },
          select: { id: true },
        });
        if (!categoryExists) {
          return NextResponse.json(
            { error: "Target skill category not found." },
            { status: 404 }
          );
        }

        const result = await prisma.$transaction(async (tx) => {
          let skillTag = await tx.skillTag.findUnique({
            where: { slug: existingRequest.normalizedSlug },
          });

          if (!skillTag) {
            skillTag = await tx.skillTag.create({
              data: {
                slug: existingRequest.normalizedSlug,
                name: overrideName,
                nameTh: overrideNameTh,
                categoryId: overrideCategoryId,
                description: overrideDescription,
                isCore: false,
              },
            });
          }

          if (starterQuestions.length > 0) {
            await tx.quizQuestion.createMany({
              data: starterQuestions.map((q) => ({
                skillTagId: skillTag.id,
                questionType: q.questionType,
                difficulty: q.difficulty,
                prompt: q.prompt,
                optionsJson: q.optionsJson,
                correctAnswerJson: q.correctAnswerJson,
                explanation: q.explanation,
              })),
            });
          }

          const updatedRequest = await tx.skillRequest.update({
            where: { id: existingRequest.id },
            data: {
              status: "APPROVED",
            },
          });

          return {
            skillRequest: updatedRequest,
            skillTag,
            createdQuestionsCount: starterQuestions.length,
          };
        });

        return NextResponse.json(result);
      }

      if (action === "MERGE") {
        const mergedSkillTagId =
          typeof payload.mergedSkillTagId === "string"
            ? payload.mergedSkillTagId.trim()
            : "";
        if (!mergedSkillTagId) {
          return NextResponse.json(
            { error: "mergedSkillTagId is required when merging a skill request." },
            { status: 400 }
          );
        }

        const targetTag = await prisma.skillTag.findUnique({
          where: { id: mergedSkillTagId },
          select: { id: true, slug: true, name: true, nameTh: true },
        });
        if (!targetTag) {
          return NextResponse.json(
            { error: "Target SkillTag for merge was not found." },
            { status: 404 }
          );
        }

        const updatedRequest = await prisma.skillRequest.update({
          where: { id: existingRequest.id },
          data: {
            status: "MERGED",
            mergedSkillTagId: targetTag.id,
          },
        });

        return NextResponse.json({
          skillRequest: updatedRequest,
          mergedSkillTag: targetTag,
        });
      }

      const rejectedRequest = await prisma.skillRequest.update({
        where: { id: existingRequest.id },
        data: {
          status: "REJECTED",
        },
      });

      return NextResponse.json({ skillRequest: rejectedRequest });
    }

    if (type === "ADD_QUIZ_QUESTIONS") {
      const skillTagId =
        typeof payload.skillTagId === "string" ? payload.skillTagId.trim() : "";
      if (!skillTagId) {
        return NextResponse.json(
          { error: "skillTagId is required." },
          { status: 400 }
        );
      }

      const targetTag = await prisma.skillTag.findUnique({
        where: { id: skillTagId },
        select: { id: true, slug: true, name: true },
      });
      if (!targetTag) {
        return NextResponse.json(
          { error: "Target SkillTag not found." },
          { status: 404 }
        );
      }

      const check = validateQuizQuestionsInput(payload.questions);
      if (!check.ok) {
        return NextResponse.json({ error: check.error }, { status: 400 });
      }

      await prisma.quizQuestion.createMany({
        data: check.questions.map((q) => ({
          skillTagId: targetTag.id,
          questionType: q.questionType,
          difficulty: q.difficulty,
          prompt: q.prompt,
          optionsJson: q.optionsJson,
          correctAnswerJson: q.correctAnswerJson,
          explanation: q.explanation,
        })),
      });

      const totalQuestions = await prisma.quizQuestion.count({
        where: { skillTagId: targetTag.id },
      });

      return NextResponse.json({
        skillTag: targetTag,
        createdCount: check.questions.length,
        totalQuestions,
      });
    }

    return NextResponse.json(
      {
        error:
          "Unsupported type. Expected 'REPORT', 'USER', 'SKILL_REQUEST', or 'ADD_QUIZ_QUESTIONS'.",
      },
      { status: 400 }
    );
  } catch (error) {
    console.error("PATCH /api/admin error:", error);
    return NextResponse.json(
      { error: "Failed to process moderation action." },
      { status: 500 }
    );
  }
}
