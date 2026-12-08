import { NextResponse } from "next/server";
import {
  generateVerificationCode,
  getCurrentUser,
  sanitizeUser,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";

interface VerifyEmailBody {
  code?: string;
  action?: "resend";
}

export async function POST(request: Request) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json(
        { error: "กรุณาเข้าสู่ระบบก่อนยืนยันอีเมล (Authentication required)." },
        { status: 401 }
      );
    }

    const body = (await request.json().catch(() => ({}))) as VerifyEmailBody;

    if (body.action === "resend") {
      if (currentUser.emailVerified) {
        return NextResponse.json({
          user: currentUser,
          emailVerified: true,
          message: "อีเมลนี้ได้รับการยืนยันแล้ว (Email is already verified).",
        });
      }

      const newCode = generateVerificationCode();
      const updated = await prisma.user.update({
        where: { id: currentUser.id },
        data: { verificationCode: newCode },
      });

      return NextResponse.json({
        user: sanitizeUser(updated),
        devVerificationCode: newCode,
        message:
          "สร้างรหัสยืนยัน 6 หลักใหม่เรียบร้อยแล้ว (New 6-digit verification code generated).",
      });
    }

    if (currentUser.emailVerified) {
      return NextResponse.json({
        user: currentUser,
        emailVerified: true,
        message: "อีเมลนี้ได้รับการยืนยันแล้ว (Email is already verified).",
      });
    }

    const code = typeof body.code === "string" ? body.code.trim() : "";
    if (!/^\d{6}$/.test(code)) {
      return NextResponse.json(
        {
          error:
            "กรุณากรอกรหัสยืนยันตัวเลข 6 หลัก (Please enter a valid 6-digit verification code).",
        },
        { status: 400 }
      );
    }

    if (!currentUser.verificationCode || currentUser.verificationCode !== code) {
      return NextResponse.json(
        {
          error:
            "รหัสยืนยันไม่ถูกต้อง กรุณาตรวจสอบหรือกดขอรหัสใหม่ (Invalid verification code).",
        },
        { status: 400 }
      );
    }

    const updated = await prisma.user.update({
      where: { id: currentUser.id },
      data: {
        emailVerified: true,
        verificationCode: null,
      },
    });

    return NextResponse.json({
      user: sanitizeUser(updated),
      emailVerified: true,
      message: "ยืนยันอีเมล มทร.พระนคร สำเร็จแล้ว (RMUTP email verified).",
    });
  } catch (error) {
    console.error("Verify email error:", error);
    return NextResponse.json(
      { error: "Unable to process email verification." },
      { status: 500 }
    );
  }
}
