import { NextRequest, NextResponse } from "next/server";
import { SessionMode } from "@prisma/client";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { detectsHomeworkForHireText } from "@/lib/rules";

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

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "Authentication required. Please log in." },
        { status: 401 }
      );
    }

    const sessions = await prisma.matchSession.findMany({
      where: {
        OR: [{ requesterId: user.id }, { mentorId: user.id }],
      },
      orderBy: [{ scheduledStart: "asc" }, { createdAt: "desc" }],
      include: {
        requester: { select: SAFE_PARTICIPANT_SELECT },
        mentor: { select: SAFE_PARTICIPANT_SELECT },
        skillTag: {
          select: {
            id: true,
            slug: true,
            name: true,
            nameTh: true,
          },
        },
        messages: {
          take: 1,
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            content: true,
            createdAt: true,
            senderId: true,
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
          where: { reviewerId: user.id },
          select: {
            id: true,
            rating: true,
            punctualityRating: true,
            createdAt: true,
          },
        },
      },
    });

    const formatted = sessions.map((session) => {
      const { messages, reviews, ...rest } = session;
      return {
        ...rest,
        latestMessage: messages[0] ?? null,
        hasReviewed: reviews.length > 0,
        myReview: reviews[0] ?? null,
        myRole: session.mentorId === user.id ? "MENTOR" : "LEARNER",
      };
    });

    return NextResponse.json({
      sessions: formatted,
      currentUserId: user.id,
    });
  } catch (error) {
    console.error("GET /api/sessions error:", error);
    return NextResponse.json(
      { error: "Failed to load sessions." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "Authentication required. Please log in." },
        { status: 401 }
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

    const mentorId = typeof body.mentorId === "string" ? body.mentorId.trim() : "";
    const skillTagId =
      typeof body.skillTagId === "string" ? body.skillTagId.trim() : "";
    const rawMode = typeof body.mode === "string" ? body.mode.trim().toUpperCase() : "";
    const scheduledStartRaw =
      typeof body.scheduledStart === "string" ? body.scheduledStart.trim() : "";
    const durationMinRaw = Number(body.durationMin);
    const locationOrLink =
      typeof body.locationOrLink === "string" ? body.locationOrLink.trim() : "";
    const topicNote =
      typeof body.topicNote === "string" ? body.topicNote.trim() : "";
    const learningAgreementAccepted = body.learningAgreementAccepted === true;

    if (!learningAgreementAccepted) {
      return NextResponse.json(
        {
          error:
            "You must accept the Learning-Only Academic Integrity Agreement before booking. / กรุณายอมรับข้อตกลงการเรียนรู้ร่วมกัน (ไม่ใช่การรับจ้างทำการบ้าน) ก่อนจองนัดหมาย",
        },
        { status: 400 }
      );
    }

    if (!mentorId) {
      return NextResponse.json(
        { error: "mentorId is required." },
        { status: 400 }
      );
    }

    if (mentorId === user.id) {
      return NextResponse.json(
        {
          error:
            "You cannot book a mentoring session with yourself. / ไม่สามารถจองนัดหมายกับตัวเองได้",
        },
        { status: 400 }
      );
    }

    if (!skillTagId) {
      return NextResponse.json(
        { error: "skillTagId is required." },
        { status: 400 }
      );
    }

    if (rawMode !== SessionMode.ONLINE && rawMode !== SessionMode.ONSITE) {
      return NextResponse.json(
        { error: "mode must be ONLINE or ONSITE." },
        { status: 400 }
      );
    }

    const scheduledStart = new Date(scheduledStartRaw);
    if (!scheduledStartRaw || Number.isNaN(scheduledStart.getTime())) {
      return NextResponse.json(
        { error: "Valid scheduledStart date/time is required." },
        { status: 400 }
      );
    }

    if (
      !Number.isFinite(durationMinRaw) ||
      durationMinRaw < 30 ||
      durationMinRaw > 240
    ) {
      return NextResponse.json(
        { error: "durationMin must be between 30 and 240 minutes." },
        { status: 400 }
      );
    }

    if (detectsHomeworkForHireText(topicNote)) {
      return NextResponse.json(
        {
          error:
            "Academic Integrity Policy: RMUTP Sci-ExchengeSkill is strictly for peer learning and mentoring — homework-for-hire, paid projects, or exam completion requests are not allowed. / นโยบายความซื่อสัตย์ทางวิชาการ: RMUTP Sci-ExchengeSkill ใช้เพื่อการเรียนรู้และแนะแนวร่วมกันเท่านั้น ห้ามรับทำหรือจ้างทำการบ้าน โปรเจกต์ หรือข้อสอบแทน",
        },
        { status: 400 }
      );
    }

    const [mentor, skillTag] = await Promise.all([
      prisma.user.findUnique({
        where: { id: mentorId },
        select: { id: true, isSuspended: true },
      }),
      prisma.skillTag.findUnique({
        where: { id: skillTagId },
        select: { id: true },
      }),
    ]);

    if (!mentor || mentor.isSuspended) {
      return NextResponse.json(
        {
          error:
            "Selected mentor does not exist or is currently suspended. / ไม่พบพี่เลี้ยงหรือบัญชีถูกระงับการใช้งาน",
        },
        { status: 400 }
      );
    }

    if (!skillTag) {
      return NextResponse.json(
        { error: "Selected skillTagId does not exist." },
        { status: 400 }
      );
    }

    const session = await prisma.matchSession.create({
      data: {
        requesterId: user.id,
        mentorId,
        skillTagId,
        mode: rawMode as SessionMode,
        scheduledStart,
        durationMin: Math.round(durationMinRaw),
        locationOrLink,
        topicNote,
        learningAgreementAccepted: true,
        status: "PENDING",
      },
      include: {
        requester: { select: SAFE_PARTICIPANT_SELECT },
        mentor: { select: SAFE_PARTICIPANT_SELECT },
        skillTag: {
          select: {
            id: true,
            slug: true,
            name: true,
            nameTh: true,
          },
        },
      },
    });

    return NextResponse.json({ session }, { status: 201 });
  } catch (error) {
    console.error("POST /api/sessions error:", error);
    return NextResponse.json(
      { error: "Failed to create session." },
      { status: 500 }
    );
  }
}
