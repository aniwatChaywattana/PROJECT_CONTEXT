import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { evaluateUserAutoFlag } from "@/lib/rules";

const SAFE_PARTICIPANT_SELECT = {
  id: true,
  email: true,
  displayName: true,
  displayNameTh: true,
  displayNameEn: true,
  studentCode: true,
  major: true,
  yearLevel: true,
  preferredMode: true,
  avgRating: true,
  punctualityScore: true,
  reviewCount: true,
  isFlagged: true,
  isSuspended: true,
  role: true,
} as const;

type SessionAction =
  | "ACCEPT"
  | "CANCEL"
  | "CHECK_IN"
  | "COMPLETE"
  | "MARK_NO_SHOW";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "Authentication required. Please log in." },
        { status: 401 }
      );
    }

    const { id } = await params;

    const session = await prisma.matchSession.findUnique({
      where: { id },
      include: {
        requester: { select: SAFE_PARTICIPANT_SELECT },
        mentor: { select: SAFE_PARTICIPANT_SELECT },
        skillTag: {
          include: {
            category: true,
          },
        },
        messages: {
          orderBy: { createdAt: "asc" },
          include: {
            sender: {
              select: {
                id: true,
                displayName: true,
                displayNameTh: true,
                displayNameEn: true,
              },
            },
          },
        },
        reviews: {
          orderBy: { createdAt: "asc" },
          include: {
            reviewer: {
              select: {
                id: true,
                displayName: true,
                displayNameTh: true,
                displayNameEn: true,
              },
            },
            targetUser: {
              select: {
                id: true,
                displayName: true,
                displayNameTh: true,
                displayNameEn: true,
              },
            },
          },
        },
      },
    });

    if (!session) {
      return NextResponse.json({ error: "Session not found." }, { status: 404 });
    }

    const isParticipant =
      session.requesterId === user.id || session.mentorId === user.id;
    if (!isParticipant && user.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Forbidden: you are not a participant of this session." },
        { status: 403 }
      );
    }

    return NextResponse.json({ session });
  } catch (error) {
    console.error("GET /api/sessions/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to load session details." },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "Authentication required. Please log in." },
        { status: 401 }
      );
    }

    const { id } = await params;

    let body: Record<string, unknown>;
    try {
      body = (await request.json()) as Record<string, unknown>;
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON payload." },
        { status: 400 }
      );
    }

    const action = typeof body.action === "string" ? body.action.trim() : "";
    const locationOrLink =
      typeof body.locationOrLink === "string" ? body.locationOrLink.trim() : "";

    const existing = await prisma.matchSession.findUnique({
      where: { id },
    });

    if (!existing) {
      return NextResponse.json({ error: "Session not found." }, { status: 404 });
    }

    const isRequester = existing.requesterId === user.id;
    const isMentor = existing.mentorId === user.id;

    if (!isRequester && !isMentor) {
      return NextResponse.json(
        { error: "Forbidden: only session participants can update this session." },
        { status: 403 }
      );
    }

    let targetAutoFlagged = false;

    switch (action as SessionAction) {
      case "ACCEPT": {
        if (!isMentor) {
          return NextResponse.json(
            {
              error:
                "Only the mentor can accept a pending session. / เฉพาะพี่เลี้ยงเท่านั้นที่สามารถยืนยันนัดหมายได้",
            },
            { status: 403 }
          );
        }
        if (existing.status !== "PENDING") {
          return NextResponse.json(
            { error: "Only PENDING sessions can be accepted." },
            { status: 400 }
          );
        }

        const updated = await prisma.matchSession.update({
          where: { id },
          data: {
            status: "ACCEPTED",
            ...(locationOrLink ? { locationOrLink } : {}),
          },
          include: {
            requester: { select: SAFE_PARTICIPANT_SELECT },
            mentor: { select: SAFE_PARTICIPANT_SELECT },
            skillTag: { include: { category: true } },
          },
        });

        return NextResponse.json({ session: updated });
      }

      case "CANCEL": {
        if (existing.status !== "PENDING" && existing.status !== "ACCEPTED") {
          return NextResponse.json(
            { error: "Only PENDING or ACCEPTED sessions can be cancelled." },
            { status: 400 }
          );
        }

        const updated = await prisma.matchSession.update({
          where: { id },
          data: { status: "CANCELLED" },
          include: {
            requester: { select: SAFE_PARTICIPANT_SELECT },
            mentor: { select: SAFE_PARTICIPANT_SELECT },
            skillTag: { include: { category: true } },
          },
        });

        return NextResponse.json({ session: updated });
      }

      case "CHECK_IN": {
        if (existing.status !== "ACCEPTED") {
          return NextResponse.json(
            { error: "Check-in is only allowed when the session is ACCEPTED." },
            { status: 400 }
          );
        }

        const updated = await prisma.matchSession.update({
          where: { id },
          data: isRequester
            ? { requesterCheckedIn: true }
            : { mentorCheckedIn: true },
          include: {
            requester: { select: SAFE_PARTICIPANT_SELECT },
            mentor: { select: SAFE_PARTICIPANT_SELECT },
            skillTag: { include: { category: true } },
          },
        });

        return NextResponse.json({ session: updated });
      }

      case "COMPLETE": {
        if (existing.status !== "ACCEPTED") {
          return NextResponse.json(
            { error: "Only ACCEPTED sessions can be marked completed." },
            { status: 400 }
          );
        }

        const updated = await prisma.matchSession.update({
          where: { id },
          data: { status: "COMPLETED" },
          include: {
            requester: { select: SAFE_PARTICIPANT_SELECT },
            mentor: { select: SAFE_PARTICIPANT_SELECT },
            skillTag: { include: { category: true } },
          },
        });

        return NextResponse.json({ session: updated });
      }

      case "MARK_NO_SHOW": {
        if (existing.status !== "ACCEPTED") {
          return NextResponse.json(
            { error: "Only ACCEPTED sessions can be marked as no-show." },
            { status: 400 }
          );
        }

        const partnerId = isRequester ? existing.mentorId : existing.requesterId;

        const updated = await prisma.matchSession.update({
          where: { id },
          data: {
            status: "NO_SHOW",
            requesterCheckedIn: isRequester,
            mentorCheckedIn: isMentor,
          },
          include: {
            requester: { select: SAFE_PARTICIPANT_SELECT },
            mentor: { select: SAFE_PARTICIPANT_SELECT },
            skillTag: { include: { category: true } },
          },
        });

        const [receivedReviews, noShowCount, openOrResolvedReportsCount] =
          await Promise.all([
            prisma.review.findMany({
              where: { targetUserId: partnerId },
              select: { rating: true, punctualityRating: true },
            }),
            prisma.matchSession.count({
              where: {
                status: "NO_SHOW",
                OR: [
                  { requesterId: partnerId, requesterCheckedIn: false },
                  { mentorId: partnerId, mentorCheckedIn: false },
                ],
              },
            }),
            prisma.report.count({
              where: {
                targetUserId: partnerId,
                status: { in: ["OPEN", "RESOLVED"] },
              },
            }),
          ]);

        const reviewCount = receivedReviews.length;
        const avgRating =
          reviewCount > 0
            ? Number(
                (
                  receivedReviews.reduce((sum, r) => sum + r.rating, 0) /
                  reviewCount
                ).toFixed(2)
              )
            : 0;
        const basePunctuality =
          reviewCount > 0
            ? (receivedReviews.reduce((sum, r) => sum + r.punctualityRating, 0) /
                (reviewCount * 5)) *
              100
            : 100;
        const penaltyPerNoShow = reviewCount > 0 ? 15 : 20;
        const punctualityScore = Number(
          Math.max(
            0,
            Math.min(100, basePunctuality - noShowCount * penaltyPerNoShow)
          ).toFixed(1)
        );

        const evalResult = evaluateUserAutoFlag({
          reviewCount,
          avgRating,
          punctualityScore,
          openOrResolvedReportsCount,
          noShowCount,
        });

        targetAutoFlagged = evalResult.shouldFlag;

        await prisma.user.update({
          where: { id: partnerId },
          data: {
            punctualityScore,
            ...(evalResult.shouldFlag
              ? {
                  isFlagged: true,
                  flagReason: evalResult.reasons.join("; "),
                }
              : {}),
          },
        });

        return NextResponse.json({ session: updated, targetAutoFlagged });
      }

      default:
        return NextResponse.json(
          {
            error:
              "Unsupported action. Expected ACCEPT, CANCEL, CHECK_IN, COMPLETE, or MARK_NO_SHOW.",
          },
          { status: 400 }
        );
    }
  } catch (error) {
    console.error("PATCH /api/sessions/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to update session." },
      { status: 500 }
    );
  }
}
