import { NextResponse } from "next/server";
import {
  ALLOWED_EMAIL_DOMAINS,
  generateVerificationCode,
  hashPassword,
  isAllowedRmutpEmail,
  sanitizeUser,
  setSessionCookie,
} from "@/lib/auth";
import { composeDisplayName, splitBilingualName } from "@/lib/i18n";
import { prisma } from "@/lib/prisma";

interface RegisterBody {
  email?: string;
  password?: string;
  displayName?: string;
  displayNameTh?: string;
  displayNameEn?: string;
  studentCode?: string;
  major?: string;
  yearLevel?: number | string;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as RegisterBody;
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";
    const rawDisplayNameTh =
      typeof body.displayNameTh === "string" ? body.displayNameTh.trim() : "";
    const rawDisplayNameEn =
      typeof body.displayNameEn === "string" ? body.displayNameEn.trim() : "";
    const rawDisplayName =
      typeof body.displayName === "string" ? body.displayName.trim() : "";
    const splitLegacy = splitBilingualName(rawDisplayName);
    const displayNameTh = rawDisplayNameTh || splitLegacy.nameTh || "";
    const displayNameEn = rawDisplayNameEn || splitLegacy.nameEn || "";
    const displayName = composeDisplayName(
      displayNameTh,
      displayNameEn,
      rawDisplayName
    );
    const studentCode =
      typeof body.studentCode === "string" && body.studentCode.trim().length > 0
        ? body.studentCode.trim()
        : null;
    const major =
      typeof body.major === "string" && body.major.trim().length > 0
        ? body.major.trim()
        : "Computer Science";
    const parsedYear = Number(body.yearLevel);
    const yearLevel =
      Number.isInteger(parsedYear) && parsedYear >= 1 && parsedYear <= 6
        ? parsedYear
        : 2;

    if (!email || !password || !displayName) {
      return NextResponse.json(
        {
          error:
            "กรุณากรอกอีเมล รหัสผ่าน และชื่อที่แสดง (Email, password, and display name are required).",
        },
        { status: 400 }
      );
    }

    if (
      (rawDisplayNameTh.length > 0 && rawDisplayNameTh.length < 2) ||
      (rawDisplayNameEn.length > 0 && rawDisplayNameEn.length < 2) ||
      (displayNameTh.length < 2 && displayNameEn.length < 2 && displayName.length < 2)
    ) {
      return NextResponse.json(
        {
          error:
            "ชื่อ-นามสกุลต้องมีความยาวอย่างน้อย 2 ตัวอักษร (Name must be at least 2 characters).",
        },
        { status: 400 }
      );
    }

    if (!isAllowedRmutpEmail(email)) {
      return NextResponse.json(
        {
          error: `กรุณาใช้อีเมลมหาวิทยาลัย @${ALLOWED_EMAIL_DOMAINS.join(" หรือ @")} เท่านั้น (Only RMUTP university emails are permitted).`,
        },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        {
          error:
            "รหัสผ่านต้องมีความยาวอย่างน้อย 6 ตัวอักษร (Password must be at least 6 characters).",
        },
        { status: 400 }
      );
    }

    const existing = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });

    if (existing) {
      return NextResponse.json(
        {
          error:
            "อีเมลนี้ถูกใช้งานแล้ว กรุณาเข้าสู่ระบบ (An account with this RMUTP email already exists).",
        },
        { status: 409 }
      );
    }

    const verificationCode = generateVerificationCode();
    const passwordHash = hashPassword(password);

    const user = await prisma.user.create({
      data: {
        email,
        passwordHash,
        displayName,
        displayNameTh: displayNameTh || null,
        displayNameEn: displayNameEn || null,
        studentCode,
        major,
        yearLevel,
        emailVerified: false,
        verificationCode,
      },
    });

    await setSessionCookie({
      userId: user.id,
      email: user.email,
      role: user.role,
    });

    return NextResponse.json(
      {
        user: sanitizeUser(user),
        devVerificationCode: verificationCode,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Register error:", error);
    return NextResponse.json(
      { error: "Unable to register account. Please try again." },
      { status: 500 }
    );
  }
}
