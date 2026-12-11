import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { detectsHomeworkForHireText } from "@/lib/rules";
import { BRAND_NAME } from "@/lib/skills";

const SAFE_AUTHOR_SELECT = {
  id: true,
  displayName: true,
  displayNameTh: true,
  displayNameEn: true,
  major: true,
  yearLevel: true,
  avgRating: true,
} as const;

const SKILL_TAG_SELECT = {
  id: true,
  slug: true,
  name: true,
  nameTh: true,
} as const;

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const skill = searchParams.get("skill")?.trim() ?? "";
    const resolvedParam = searchParams.get("resolved")?.trim() ?? "";
    const keyword = searchParams.get("q")?.trim() ?? "";

    const where: Prisma.QnAPostWhereInput = {};

    if (skill && skill !== "all") {
      where.skillTag = { slug: skill };
    }

    if (resolvedParam === "true") {
      where.isResolved = true;
    } else if (resolvedParam === "false") {
      where.isResolved = false;
    }

    if (keyword) {
      where.OR = [
        { title: { contains: keyword } },
        { body: { contains: keyword } },
      ];
    }

    const posts = await prisma.qnAPost.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: {
        author: { select: SAFE_AUTHOR_SELECT },
        skillTag: { select: SKILL_TAG_SELECT },
        _count: {
          select: {
            comments: true,
          },
        },
      },
    });

    return NextResponse.json({ posts });
  } catch (error) {
    console.error("GET /api/qna error:", error);
    return NextResponse.json(
      { error: "Failed to load Q&A posts." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "Authentication required. Please log in to ask a question." },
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

    const skillTagId =
      typeof payload.skillTagId === "string" ? payload.skillTagId.trim() : "";
    const title = typeof payload.title === "string" ? payload.title.trim() : "";
    const body = typeof payload.body === "string" ? payload.body.trim() : "";

    if (!skillTagId || !title || !body) {
      return NextResponse.json(
        { error: "skillTagId, title, and body are required." },
        { status: 400 }
      );
    }

    if (title.length < 5) {
      return NextResponse.json(
        { error: "Question title must be at least 5 characters." },
        { status: 400 }
      );
    }

    if (detectsHomeworkForHireText(`${title} ${body}`)) {
      return NextResponse.json(
        {
          error: `Academic integrity block: ${BRAND_NAME} is strictly for peer learning and mentoring — NOT homework-for-hire or paid assignment/exam completion.`,
          code: "ACADEMIC_INTEGRITY_VIOLATION",
        },
        { status: 400 }
      );
    }

    const skillTag = await prisma.skillTag.findUnique({
      where: { id: skillTagId },
      select: { id: true },
    });

    if (!skillTag) {
      return NextResponse.json(
        { error: "Selected skill tag was not found." },
        { status: 404 }
      );
    }

    const post = await prisma.qnAPost.create({
      data: {
        authorId: user.id,
        skillTagId: skillTag.id,
        title,
        body,
      },
      include: {
        author: { select: SAFE_AUTHOR_SELECT },
        skillTag: { select: SKILL_TAG_SELECT },
        _count: {
          select: {
            comments: true,
          },
        },
      },
    });

    return NextResponse.json({ post }, { status: 201 });
  } catch (error) {
    console.error("POST /api/qna error:", error);
    return NextResponse.json(
      { error: "Failed to create Q&A question." },
      { status: 500 }
    );
  }
}
