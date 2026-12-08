import { NextRequest, NextResponse } from "next/server";
import { ReportStatus } from "@prisma/client";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const SAFE_ADMIN_USER_SELECT = {
  id: true,
  email: true,
  displayName: true,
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
              email: true,
              major: true,
              yearLevel: true,
            },
          },
          targetUser: {
            select: {
              id: true,
              displayName: true,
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
    ]);

    const reports = [...rawReports].sort((a, b) => {
      const statusDiff =
        REPORT_STATUS_ORDER[a.status] - REPORT_STATUS_ORDER[b.status];
      if (statusDiff !== 0) return statusDiff;
      return b.createdAt.getTime() - a.createdAt.getTime();
    });

    return NextResponse.json({
      stats: {
        totalUsers,
        verifiedSkillCount,
        autoApprovedAttempts,
        totalSessions,
        openReportsCount,
        flaggedUsersCount,
        suspendedUsersCount,
      },
      flaggedUsers,
      reports,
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

    return NextResponse.json(
      { error: "Unsupported type. Expected 'REPORT' or 'USER'." },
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
