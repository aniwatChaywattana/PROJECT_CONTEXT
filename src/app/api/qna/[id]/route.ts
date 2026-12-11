import { NextRequest, NextResponse } from "next/server";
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

async function loadFormattedPost(postId: string) {
  const post = await prisma.qnAPost.findUnique({
    where: { id: postId },
    include: {
      author: { select: SAFE_AUTHOR_SELECT },
      skillTag: { select: SKILL_TAG_SELECT },
      comments: {
        orderBy: [{ isHelpful: "desc" }, { createdAt: "asc" }],
        include: {
          author: {
            select: {
              ...SAFE_AUTHOR_SELECT,
              userSkills: {
                where: {
                  direction: "TEACH",
                  isVerified: true,
                },
                select: {
                  skillTagId: true,
                  isVerified: true,
                  verifiedScore: true,
                  level: true,
                },
              },
            },
          },
        },
      },
    },
  });

  if (!post) return null;

  return {
    ...post,
    comments: post.comments.map((comment) => ({
      ...comment,
      author: {
        id: comment.author.id,
        displayName: comment.author.displayName,
        displayNameTh: comment.author.displayNameTh,
        displayNameEn: comment.author.displayNameEn,
        major: comment.author.major,
        yearLevel: comment.author.yearLevel,
        avgRating: comment.author.avgRating,
        userSkills: comment.author.userSkills.filter(
          (us) => us.skillTagId === post.skillTagId
        ),
      },
    })),
  };
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const post = await loadFormattedPost(id);

    if (!post) {
      return NextResponse.json(
        { error: "Q&A post not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({ post });
  } catch (error) {
    console.error("GET /api/qna/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to load Q&A thread." },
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
        { error: "Authentication required. Please log in to post a reply." },
        { status: 401 }
      );
    }

    const { id } = await params;

    const existingPost = await prisma.qnAPost.findUnique({
      where: { id },
      select: { id: true, skillTagId: true },
    });

    if (!existingPost) {
      return NextResponse.json(
        { error: "Q&A post not found." },
        { status: 404 }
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

    const body = typeof payload.body === "string" ? payload.body.trim() : "";
    if (!body) {
      return NextResponse.json(
        { error: "Reply body is required." },
        { status: 400 }
      );
    }

    if (detectsHomeworkForHireText(body)) {
      return NextResponse.json(
        {
          error: `Academic integrity block: ${BRAND_NAME} is strictly for peer learning and mentoring — NOT homework-for-hire or paid assignment/exam completion.`,
          code: "ACADEMIC_INTEGRITY_VIOLATION",
        },
        { status: 400 }
      );
    }

    const created = await prisma.qnAComment.create({
      data: {
        postId: existingPost.id,
        authorId: user.id,
        body,
      },
      include: {
        author: {
          select: {
            ...SAFE_AUTHOR_SELECT,
            userSkills: {
              where: {
                skillTagId: existingPost.skillTagId,
                direction: "TEACH",
                isVerified: true,
              },
              select: {
                skillTagId: true,
                isVerified: true,
                verifiedScore: true,
                level: true,
              },
            },
          },
        },
      },
    });

    return NextResponse.json({ comment: created }, { status: 201 });
  } catch (error) {
    console.error("POST /api/qna/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to post reply." },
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

    const existingPost = await prisma.qnAPost.findUnique({
      where: { id },
      select: { id: true, authorId: true, isResolved: true },
    });

    if (!existingPost) {
      return NextResponse.json(
        { error: "Q&A post not found." },
        { status: 404 }
      );
    }

    if (existingPost.authorId !== user.id && user.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Forbidden: only the question author or admin can update this thread." },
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

    const action = typeof payload.action === "string" ? payload.action.trim() : "";

    if (action === "TOGGLE_RESOLVED") {
      await prisma.qnAPost.update({
        where: { id: existingPost.id },
        data: { isResolved: !existingPost.isResolved },
      });
      const updatedPost = await loadFormattedPost(existingPost.id);
      return NextResponse.json({ post: updatedPost });
    }

    if (action === "TOGGLE_HELPFUL") {
      const commentId =
        typeof payload.commentId === "string" ? payload.commentId.trim() : "";
      if (!commentId) {
        return NextResponse.json(
          { error: "commentId is required for TOGGLE_HELPFUL." },
          { status: 400 }
        );
      }

      const comment = await prisma.qnAComment.findFirst({
        where: { id: commentId, postId: existingPost.id },
        select: { id: true, isHelpful: true },
      });

      if (!comment) {
        return NextResponse.json(
          { error: "Reply not found on this thread." },
          { status: 404 }
        );
      }

      const updatedComment = await prisma.qnAComment.update({
        where: { id: comment.id },
        data: { isHelpful: !comment.isHelpful },
      });

      return NextResponse.json({ comment: updatedComment });
    }

    return NextResponse.json(
      { error: "Unsupported action. Expected TOGGLE_RESOLVED or TOGGLE_HELPFUL." },
      { status: 400 }
    );
  } catch (error) {
    console.error("PATCH /api/qna/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to update Q&A thread." },
      { status: 500 }
    );
  }
}
