import { NextRequest, NextResponse } from "next/server";
import { SkillRequestStatus } from "@prisma/client";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { detectsHomeworkForHireText } from "@/lib/rules";
import {
  SKILL_REQUEST_ADMIN_THRESHOLD,
  findMatchingCoreSkillSlug,
  fuzzyMatchRequests,
  fuzzyMatchSkills,
  normalizeSkillSlug,
  type FuzzyMatchKind,
  type FuzzySkillMatch,
} from "@/lib/skills";

const EXISTING_TAG_HINT_MESSAGE =
  "ทักษะนี้มีอยู่ในหมวดมาตรฐานแล้ว สามารถเลือกหมวดนี้และระบุเป็นหัวข้อย่อย (Sub-topic) ในโปรไฟล์ได้ทันทีโดยไม่ต้องรออนุมัติครับ";

const FUZZY_CONFIRMATION_MESSAGE =
  "พบทักษะหรือคำขอที่สะกดใกล้เคียงในระบบ (Levenshtein Fuzzy Match) คุณหมายถึงรายการด้านล่างนี้หรือไม่?";

const MATCH_KIND_PRIORITY: Record<FuzzyMatchKind, number> = {
  EXACT: 0,
  ALIAS: 1,
  PREFIX: 2,
  SUBSTRING: 3,
  FUZZY: 4,
};

const SAFE_CREATOR_SELECT = {
  id: true,
  displayName: true,
  displayNameTh: true,
  displayNameEn: true,
} as const;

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
          createdBy: {
            select: SAFE_CREATOR_SELECT,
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
          createdBy: {
            select: SAFE_CREATOR_SELECT,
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
      createdBy: req.createdBy,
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
            createdBy: {
              select: SAFE_CREATOR_SELECT,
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
    const forceCreate = body.forceCreate === true;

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
        isCore: true,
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

    // Rule-Based Damerau-Levenshtein Fuzzy Duplicate / Typo Check (skipped when forceCreate === true)
    if (!forceCreate) {
      const skillCandidates = existingTags.map((tag) => ({
        id: tag.id,
        slug: tag.slug,
        name: tag.name,
        nameTh: tag.nameTh,
        isCore: tag.isCore,
      }));

      const rawSkillMatches: FuzzySkillMatch[] = [
        ...fuzzyMatchSkills(displayName, skillCandidates, {
          maxDistance: 2,
          limit: 3,
        }),
        ...(nameTh
          ? fuzzyMatchSkills(nameTh, skillCandidates, {
              maxDistance: 2,
              limit: 3,
            })
          : []),
      ];

      const bestSkillBySlug = new Map<string, FuzzySkillMatch>();
      for (const match of rawSkillMatches) {
        const existing = bestSkillBySlug.get(match.slug);
        if (
          !existing ||
          match.score > existing.score ||
          (match.score === existing.score && match.distance < existing.distance)
        ) {
          bestSkillBySlug.set(match.slug, match);
        }
      }

      const fuzzySkillSuggestions = Array.from(bestSkillBySlug.values())
        .sort(
          (a, b) =>
            b.score - a.score ||
            a.distance - b.distance ||
            a.slug.localeCompare(b.slug)
        )
        .slice(0, 3);

      const pendingRequests = await prisma.skillRequest.findMany({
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
      });

      const rawRequestMatches = [
        ...fuzzyMatchRequests(displayName, pendingRequests, {
          maxDistance: 2,
          limit: 3,
        }),
        ...(nameTh
          ? fuzzyMatchRequests(nameTh, pendingRequests, {
              maxDistance: 2,
              limit: 3,
            })
          : []),
      ];

      const bestRequestById = new Map<
        string,
        (typeof rawRequestMatches)[number]
      >();
      for (const match of rawRequestMatches) {
        const existing = bestRequestById.get(match.item.id);
        if (
          !existing ||
          MATCH_KIND_PRIORITY[match.matchKind] <
            MATCH_KIND_PRIORITY[existing.matchKind] ||
          (match.matchKind === existing.matchKind &&
            match.distance < existing.distance)
        ) {
          bestRequestById.set(match.item.id, match);
        }
      }

      const topRequestMatches = Array.from(bestRequestById.values())
        .sort(
          (a, b) =>
            MATCH_KIND_PRIORITY[a.matchKind] -
              MATCH_KIND_PRIORITY[b.matchKind] ||
            a.distance - b.distance ||
            b.item.requestCount - a.item.requestCount
        )
        .slice(0, 3);

      let votedMatchedRequestIds = new Set<string>();
      if (topRequestMatches.length > 0) {
        const votes = await prisma.skillRequestVote.findMany({
          where: {
            userId: currentUser.id,
            requestId: { in: topRequestMatches.map((m) => m.item.id) },
          },
          select: { requestId: true },
        });
        votedMatchedRequestIds = new Set(votes.map((v) => v.requestId));
      }

      const fuzzyRequestSuggestions = topRequestMatches.map((m) => ({
        id: m.item.id,
        normalizedSlug: m.item.normalizedSlug,
        displayName: m.item.displayName,
        nameTh: m.item.nameTh,
        categoryId: m.item.categoryId,
        category: m.item.category,
        description: m.item.description,
        requestCount: m.item.requestCount,
        status: m.item.status,
        hasVoted: votedMatchedRequestIds.has(m.item.id),
        thresholdReached: m.item.requestCount >= SKILL_REQUEST_ADMIN_THRESHOLD,
        distance: m.distance,
        matchKind: m.matchKind,
        matchedTerm: m.matchedTerm,
      }));

      if (
        fuzzySkillSuggestions.length > 0 ||
        fuzzyRequestSuggestions.length > 0
      ) {
        return NextResponse.json(
          {
            requiresConfirmation: true,
            fuzzySkillSuggestions,
            fuzzyRequestSuggestions,
            message: FUZZY_CONFIRMATION_MESSAGE,
          },
          { status: 200 }
        );
      }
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
          createdBy: {
            select: SAFE_CREATOR_SELECT,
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
