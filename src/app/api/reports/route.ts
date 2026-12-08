import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { evaluateUserAutoFlag } from "@/lib/rules";

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "Authentication required. Please log in to submit a report." },
        { status: 401 }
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

    const targetUserId =
      typeof payload.targetUserId === "string" && payload.targetUserId.trim()
        ? payload.targetUserId.trim()
        : null;
    const sessionId =
      typeof payload.sessionId === "string" && payload.sessionId.trim()
        ? payload.sessionId.trim()
        : null;
    const postId =
      typeof payload.postId === "string" && payload.postId.trim()
        ? payload.postId.trim()
        : null;
    const reason = typeof payload.reason === "string" ? payload.reason.trim() : "";
    const details =
      typeof payload.details === "string" ? payload.details.trim() : "";

    if (!reason) {
      return NextResponse.json(
        { error: "A report reason is required." },
        { status: 400 }
      );
    }

    if (targetUserId && targetUserId === user.id) {
      return NextResponse.json(
        { error: "You cannot file a report against yourself." },
        { status: 400 }
      );
    }

    if (targetUserId) {
      const targetExists = await prisma.user.findUnique({
        where: { id: targetUserId },
        select: { id: true },
      });
      if (!targetExists) {
        return NextResponse.json(
          { error: "Reported user was not found." },
          { status: 404 }
        );
      }
    }

    if (sessionId) {
      const sessionExists = await prisma.matchSession.findUnique({
        where: { id: sessionId },
        select: { id: true },
      });
      if (!sessionExists) {
        return NextResponse.json(
          { error: "Referenced session was not found." },
          { status: 404 }
        );
      }
    }

    if (postId) {
      const postExists = await prisma.qnAPost.findUnique({
        where: { id: postId },
        select: { id: true },
      });
      if (!postExists) {
        return NextResponse.json(
          { error: "Referenced Q&A post was not found." },
          { status: 404 }
        );
      }
    }

    const report = await prisma.report.create({
      data: {
        reporterId: user.id,
        targetUserId,
        sessionId,
        postId,
        reason,
        details,
        status: "OPEN",
      },
    });

    let autoFlagged = false;

    if (targetUserId) {
      const [targetUser, openOrResolvedReportsCount, noShowCount] =
        await Promise.all([
          prisma.user.findUnique({
            where: { id: targetUserId },
            select: {
              reviewCount: true,
              avgRating: true,
              punctualityScore: true,
            },
          }),
          prisma.report.count({
            where: {
              targetUserId,
              status: { in: ["OPEN", "RESOLVED"] },
            },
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
        ]);

      if (targetUser) {
        const evalResult = evaluateUserAutoFlag({
          reviewCount: targetUser.reviewCount,
          avgRating: targetUser.avgRating,
          punctualityScore: targetUser.punctualityScore,
          openOrResolvedReportsCount,
          noShowCount,
        });

        autoFlagged = evalResult.shouldFlag;

        if (evalResult.shouldFlag) {
          await prisma.user.update({
            where: { id: targetUserId },
            data: {
              isFlagged: true,
              flagReason: evalResult.reasons.join("; "),
            },
          });
        }
      }
    }

    return NextResponse.json({ report, autoFlagged }, { status: 201 });
  } catch (error) {
    console.error("POST /api/reports error:", error);
    return NextResponse.json(
      { error: "Failed to submit report." },
      { status: 500 }
    );
  }
}
