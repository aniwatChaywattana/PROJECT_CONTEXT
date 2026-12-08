import { NextRequest, NextResponse } from "next/server";
import { SkillRequestStatus } from "@prisma/client";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { detectsHomeworkForHireText } from "@/lib/rules";
import {
  SKILL_REQUEST_ADMIN_THRESHOLD,
  findMatchingCoreSkillSlug,
  normalizeSkillSlug,
} from "@/lib/skills";

const EXISTING_TAG_HINT_MESSAGE =
  "ทักษะนี้มีอยู่ในหมวดมาตรฐานแล้ว สามารถเลือกหมวดนี้และระบุเป็นหัวข้อย่อย (Sub-topic) ในโปรไฟล์ได้ทันทีโดยไม่ต้องรออนุมัติครับ";

export async function GET() {
  try {
    const [currentUser, pendingRequests, resolvedRequests] = await Promise.all([
      getCurrentUser(),
      prisma.skillRequest.findMany({
        where: { status: SkillRequestStatus.PENDING },
        orderBy: [{ requestCount: "desc" }, { createdAt: "desc" }],
        include: {
          category: {
            select: {
              id: true,
              slug: true,
              name: true,
              nameTh: true,
            },
          },
        },
      }),
      prisma.skillRequest.findMany({
        where: {
          status: {
            in: [SkillRequestStatus.APPROVED, SkillRequestStatus.MERGED],
          },
        },
        orderBy: { updatedAt: "desc" },
        take: 15,
        include: {
          category: {
            select: {
              id: true,
              slug: true,
              name: true,
              nameTh: true,
            },
          },
        },
      }),
    ]);

    const combined = [...pendingRequests, ...resolvedRequests];

    let votedRequestIds = new Set<string>();
    if (currentUser && combined.length > 0) {
      const votes = await prisma.skillRequestVote.findMany({
        where: {
          userId: currentUser.id,
          requestId: { in: combined.map((req) => req.id) },
        },
        select: { requestId: true },
      });
      votedRequestIds = new Set(votes.map((v) => v.requestId));
    }

    const requests = combined.map((req) => ({
      id: req.id,
      normalizedSlug: req.normalizedSlug,
      displayName: req.displayName,
      nameTh: req.nameTh,
      categoryId: req.categoryId,
      category: req.category,
      description: req.description,
      requestCount: req.requestCount,
      status: req.status,
      mergedSkillTagId: req.mergedSkillTagId,
      createdById: req.createdById,
      createdAt: req.createdAt,
      updatedAt: req.updatedAt,
      hasVoted: votedRequestIds.has(req.id),
      thresholdReached: req.requestCount >= SKILL_REQUEST_ADMIN_THRESHOLD,
    }));

    return NextResponse.json({
      requests,
      demandThreshold: SKILL_REQUEST_ADMIN_THRESHOLD,
    });
  } catch (error) {
    console.error("GET /api/skills/requests error:", error);
    return NextResponse.json(
      { error: "Unable to load skill requests." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json(
        { error: "กรุณาเข้าสู่ระบบก่อนเสนอหรือโหวตทักษะ (Authentication required)." },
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

    // Mode A: Toggle vote on an existing PENDING SkillRequest
    const requestId =
      typeof body.requestId === "string" ? body.requestId.trim() : "";

    if (requestId) {
      if (body.action !== undefined && body.action !== "TOGGLE_VOTE") {
        return NextResponse.json(
          { error: "Unsupported skill request action." },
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

      if (existingRequest.status !== SkillRequestStatus.PENDING) {
        return NextResponse.json(
          { error: "สามารถโหวตได้เฉพาะคำขอที่อยู่ระหว่างรอพิจารณา (PENDING) เท่านั้น" },
          { status: 400 }
        );
      }

      const txResult = await prisma.$transaction(async (tx) => {
        const existingVote = await tx.skillRequestVote.findUnique({
          where: {
            requestId_userId: {
              requestId,
              userId: currentUser.id,
            },
          },
        });

        let voted: boolean;
        if (existingVote) {
          await tx.skillRequestVote.delete({
            where: { id: existingVote.id },
          });
          voted = false;
        } else {
          await tx.skillRequestVote.create({
            data: {
              requestId,
              userId: currentUser.id,
            },
          });
          voted = true;
        }

        const count = await tx.skillRequestVote.count({
          where: { requestId },
        });

        const updated = await tx.skillRequest.update({
          where: { id: requestId },
          data: { requestCount: count },
          include: {
            category: {
              select: {
                id: true,
                slug: true,
                name: true,
                nameTh: true,
              },
            },
          },
        });

        return { updated, voted };
      });

      const thresholdReached =
        txResult.updated.requestCount >= SKILL_REQUEST_ADMIN_THRESHOLD;

      return NextResponse.json({
        request: {
          ...txResult.updated,
          hasVoted: txResult.voted,
          thresholdReached,
        },
        voted: txResult.voted,
        requestCount: txResult.updated.requestCount,
        thresholdReached,
      });
    }

    // Mode B: Propose a new skill request (or match existing core/standard SkillTag)
    const displayName =
      typeof body.displayName === "string" ? body.displayName.trim() : "";
    const nameThRaw =
      typeof body.nameTh === "string" ? body.nameTh.trim() : "";
    const nameTh = nameThRaw.length > 0 ? nameThRaw.slice(0, 100) : null;
    const categoryId =
      typeof body.categoryId === "string" ? body.categoryId.trim() : "";
    const description =
      typeof body.description === "string"
        ? body.description.trim().slice(0, 400)
        : "";

    if (displayName.length < 2 || displayName.length > 80) {
      return NextResponse.json(
        { error: "กรุณาระบุชื่อทักษะความยาว 2–80 ตัวอักษร" },
        { status: 400 }
      );
    }

    if (
      detectsHomeworkForHireText(
        `${displayName} ${nameTh ?? ""} ${description}`
      )
    ) {
      return NextResponse.json(
        {
          error:
            "ไม่รองรับหัวข้อที่เป็นการรับจ้างทำการบ้าน ทำโปรเจกต์ หรือทำข้อสอบแทน (Academic Integrity Policy)",
        },
        { status: 400 }
      );
    }

    const normalizedSlug = normalizeSkillSlug(displayName);
    if (!normalizedSlug) {
      return NextResponse.json(
        { error: "กรุณาระบุชื่อทักษะที่มีตัวอักษรหรือตัวเลขที่ถูกต้อง" },
        { status: 400 }
      );
    }

    const matchedCoreSlug = findMatchingCoreSkillSlug(displayName);
    const existingTags = await prisma.skillTag.findMany({
      select: {
        id: true,
        slug: true,
        name: true,
        nameTh: true,
      },
    });

    const displayNameLower = displayName.toLowerCase();
    const matchedExistingTag = existingTags.find(
      (tag) =>
        (matchedCoreSlug !== null && tag.slug === matchedCoreSlug) ||
        tag.slug === normalizedSlug ||
        normalizeSkillSlug(tag.name) === normalizedSlug ||
        tag.name.trim().toLowerCase() === displayNameLower ||
        (tag.nameTh !== null &&
          tag.nameTh.trim().toLowerCase() === displayNameLower)
    );

    if (matchedExistingTag) {
      return NextResponse.json(
        {
          matchedExistingTag: {
            id: matchedExistingTag.id,
            slug: matchedExistingTag.slug,
            name: matchedExistingTag.name,
            nameTh: matchedExistingTag.nameTh,
          },
          message: EXISTING_TAG_HINT_MESSAGE,
        },
        { status: 200 }
      );
    }

    if (!categoryId) {
      return NextResponse.json(
        { error: "กรุณาเลือกหมวดหมู่ทักษะ (Category)" },
        { status: 400 }
      );
    }

    const category = await prisma.skillCategory.findUnique({
      where: { id: categoryId },
      select: { id: true },
    });
    if (!category) {
      return NextResponse.json(
        { error: "ไม่พบหมวดหมู่ทักษะที่เลือก" },
        { status: 400 }
      );
    }

    const existingBySlug = await prisma.skillRequest.findUnique({
      where: { normalizedSlug },
    });

    if (
      existingBySlug &&
      (existingBySlug.status === SkillRequestStatus.APPROVED ||
        existingBySlug.status === SkillRequestStatus.MERGED)
    ) {
      if (existingBySlug.mergedSkillTagId) {
        const mergedTag = existingTags.find(
          (tag) => tag.id === existingBySlug.mergedSkillTagId
        );
        if (mergedTag) {
          return NextResponse.json(
            {
              matchedExistingTag: {
                id: mergedTag.id,
                slug: mergedTag.slug,
                name: mergedTag.name,
                nameTh: mergedTag.nameTh,
              },
              message: EXISTING_TAG_HINT_MESSAGE,
            },
            { status: 200 }
          );
        }
      }
      return NextResponse.json(
        { error: "ทักษะนี้ได้รับการอนุมัติแล้ว กรุณารีเฟรชหน้าเพื่อเลือกใช้งาน" },
        { status: 400 }
      );
    }

    if (
      existingBySlug &&
      existingBySlug.status === SkillRequestStatus.REJECTED
    ) {
      return NextResponse.json(
        { error: "คำขอเพิ่มทักษะนี้ไม่ผ่านการพิจารณาจากผู้ดูแลระบบ" },
        { status: 400 }
      );
    }

    const txResult = await prisma.$transaction(async (tx) => {
      const existedBefore = await tx.skillRequest.findUnique({
        where: { normalizedSlug },
      });

      const skillRequest = await tx.skillRequest.upsert({
        where: { normalizedSlug },
        update: {},
        create: {
          normalizedSlug,
          displayName,
          nameTh,
          categoryId,
          description,
          requestCount: 1,
          status: SkillRequestStatus.PENDING,
          createdById: currentUser.id,
        },
      });

      const existingVote = await tx.skillRequestVote.findUnique({
        where: {
          requestId_userId: {
            requestId: skillRequest.id,
            userId: currentUser.id,
          },
        },
      });

      if (!existingVote) {
        await tx.skillRequestVote.create({
          data: {
            requestId: skillRequest.id,
            userId: currentUser.id,
          },
        });
      }

      const count = await tx.skillRequestVote.count({
        where: { requestId: skillRequest.id },
      });

      const updated = await tx.skillRequest.update({
        where: { id: skillRequest.id },
        data: { requestCount: count },
        include: {
          category: {
            select: {
              id: true,
              slug: true,
              name: true,
              nameTh: true,
            },
          },
        },
      });

      return { updated, isNew: !existedBefore };
    });

    const thresholdReached =
      txResult.updated.requestCount >= SKILL_REQUEST_ADMIN_THRESHOLD;

    return NextResponse.json(
      {
        request: {
          ...txResult.updated,
          hasVoted: true,
          thresholdReached,
        },
        voted: true,
        thresholdReached,
      },
      { status: txResult.isNew ? 201 : 200 }
    );
  } catch (error) {
    console.error("POST /api/skills/requests error:", error);
    return NextResponse.json(
      { error: "Unable to process skill request." },
      { status: 500 }
    );
  }
}
