import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { evaluateUserAutoFlag } from "@/lib/rules";

export async function POST(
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

    const session = await prisma.matchSession.findUnique({
      where: { id },
      select: {
        id: true,
        requesterId: true,
        mentorId: true,
        status: true,
      },
    });

    if (!session) {
      return NextResponse.json({ error: "Session not found." }, { status: 404 });
    }

    const isRequester = session.requesterId === user.id;
    const isMentor = session.mentorId === user.id;
    if (!isRequester && !isMentor) {
      return NextResponse.json(
        { error: "Forbidden: only session participants can submit a review." },
        { status: 403 }
      );
    }

    if (session.status !== "COMPLETED") {
      return NextResponse.json(
        {
          error:
            "Reviews can only be submitted after the session is marked COMPLETED. / สามารถให้คะแนนได้เฉพาะนัดหมายที่เสร็จสิ้นแล้วเท่านั้น",
        },
        { status: 400 }
      );
    }

    let body: Record<string, unknown>;
    try {
      body = (await request.json()) as Record<string, unknown>;
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON payload." },
        { status: 400 }
      );
    }

    const rating = Number(body.rating);
    const punctualityRating = Number(body.punctualityRating);
    const comment = typeof body.comment === "string" ? body.comment.trim() : "";

    if (
      !Number.isInteger(rating) ||
      rating < 1 ||
      rating > 5 ||
      !Number.isInteger(punctualityRating) ||
      punctualityRating < 1 ||
      punctualityRating > 5
    ) {
      return NextResponse.json(
        {
          error:
            "Both rating and punctualityRating must be integers from 1 to 5.",
        },
        { status: 400 }
      );
    }

    const existingReview = await prisma.review.findUnique({
      where: {
        sessionId_reviewerId: {
          sessionId: id,
          reviewerId: user.id,
        },
      },
    });

    if (existingReview) {
      return NextResponse.json(
        {
          error:
            "You have already submitted a review for this session. / คุณได้รีวิวนัดหมายนี้ไปแล้ว",
        },
        { status: 409 }
      );
    }

    const targetUserId = isRequester ? session.mentorId : session.requesterId;

    const review = await prisma.review.create({
      data: {
        sessionId: id,
        reviewerId: user.id,
        targetUserId,
        rating,
        punctualityRating,
        comment,
      },
      include: {
        reviewer: {
          select: {
            id: true,
            displayName: true,
          },
        },
        targetUser: {
          select: {
            id: true,
            displayName: true,
          },
        },
      },
    });

    const [allReviews, noShowCount, openOrResolvedReportsCount] =
      await Promise.all([
        prisma.review.findMany({
          where: { targetUserId },
          select: { rating: true, punctualityRating: true },
        }),
        prisma.matchSession.count({
          where: {
            status: "NO_SHOW",
            OR: [
              { requesterId: targetUserId, requesterCheckedIn: false },
              { mentorId: targetUserId, mentorCheckedIn: false },
            ],
          },
        }),
        prisma.report.count({
          where: {
            targetUserId,
            status: { in: ["OPEN", "RESOLVED"] },
          },
        }),
      ]);

    const reviewCount = allReviews.length;
    const avgRating =
      reviewCount > 0
        ? Number(
            (
              allReviews.reduce((sum, r) => sum + r.rating, 0) / reviewCount
            ).toFixed(2)
          )
        : 0;
    const basePunctuality =
      reviewCount > 0
        ? (allReviews.reduce((sum, r) => sum + r.punctualityRating, 0) /
            (reviewCount * 5)) *
          100
        : 100;
    const punctualityScore = Number(
      Math.max(0, Math.min(100, basePunctuality - noShowCount * 15)).toFixed(1)
    );

    const evalResult = evaluateUserAutoFlag({
      reviewCount,
      avgRating,
      punctualityScore,
      openOrResolvedReportsCount,
      noShowCount,
    });

    await prisma.user.update({
      where: { id: targetUserId },
      data: {
        avgRating,
        punctualityScore,
        reviewCount,
        ...(evalResult.shouldFlag
          ? {
              isFlagged: true,
              flagReason: evalResult.reasons.join("; "),
            }
          : {}),
      },
    });

    return NextResponse.json(
      {
        review,
        targetAutoFlagged: evalResult.shouldFlag,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/sessions/[id]/review error:", error);
    return NextResponse.json(
      { error: "Failed to submit review." },
      { status: 500 }
    );
  }
}
