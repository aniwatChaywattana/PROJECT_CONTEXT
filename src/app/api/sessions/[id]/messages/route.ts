import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { detectsHomeworkForHireText } from "@/lib/rules";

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
      select: { id: true, requesterId: true, mentorId: true },
    });

    if (!session) {
      return NextResponse.json({ error: "Session not found." }, { status: 404 });
    }

    if (session.requesterId !== user.id && session.mentorId !== user.id) {
      return NextResponse.json(
        { error: "Forbidden: only session participants can view messages." },
        { status: 403 }
      );
    }

    const messages = await prisma.chatMessage.findMany({
      where: { sessionId: id },
      orderBy: { createdAt: "asc" },
      include: {
        sender: {
          select: {
            id: true,
            displayName: true,
          },
        },
      },
    });

    return NextResponse.json({ messages });
  } catch (error) {
    console.error("GET /api/sessions/[id]/messages error:", error);
    return NextResponse.json(
      { error: "Failed to load chat messages." },
      { status: 500 }
    );
  }
}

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
      select: { id: true, requesterId: true, mentorId: true },
    });

    if (!session) {
      return NextResponse.json({ error: "Session not found." }, { status: 404 });
    }

    if (session.requesterId !== user.id && session.mentorId !== user.id) {
      return NextResponse.json(
        { error: "Forbidden: only session participants can send messages." },
        { status: 403 }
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

    const content = typeof body.content === "string" ? body.content.trim() : "";
    if (!content) {
      return NextResponse.json(
        { error: "Message content cannot be empty. / กรุณากรอกข้อความ" },
        { status: 400 }
      );
    }

    if (detectsHomeworkForHireText(content)) {
      return NextResponse.json(
        {
          error:
            "Academic Integrity Warning: Message blocked. RMUTP Sci-ExchengeSkill is strictly for peer learning and mentoring — homework-for-hire, paid projects, or exam completion requests are prohibited. / คำเตือนความซื่อสัตย์ทางวิชาการ: ข้อความถูกระงับ แพลตฟอร์มนี้ใช้เพื่อการเรียนรู้และแนะแนวร่วมกันเท่านั้น ห้ามรับทำหรือจ้างทำการบ้าน โปรเจกต์ หรือข้อสอบแทน",
        },
        { status: 400 }
      );
    }

    const message = await prisma.chatMessage.create({
      data: {
        sessionId: id,
        senderId: user.id,
        content,
      },
      include: {
        sender: {
          select: {
            id: true,
            displayName: true,
          },
        },
      },
    });

    return NextResponse.json({ message }, { status: 201 });
  } catch (error) {
    console.error("POST /api/sessions/[id]/messages error:", error);
    return NextResponse.json(
      { error: "Failed to send message." },
      { status: 500 }
    );
  }
}
