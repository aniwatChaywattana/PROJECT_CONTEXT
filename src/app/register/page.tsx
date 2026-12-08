"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  GraduationCap,
  KeyRound,
  Lock,
  Mail,
  RefreshCw,
  ShieldCheck,
  User as UserIcon,
  UserPlus,
} from "lucide-react";
import { ACADEMIC_INTEGRITY_PLEDGE, BRAND_NAME } from "@/lib/skills";

export default function RegisterPage() {
  const router = useRouter();
  const [step, setStep] = useState<"register" | "verify" | "done">("register");

  // Registration fields
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [studentCode, setStudentCode] = useState("");
  const [major, setMajor] = useState("Computer Science");
  const [yearLevel, setYearLevel] = useState("2");
  const [pledgeAccepted, setPledgeAccepted] = useState(true);

  // Verification fields
  const [devCode, setDevCode] = useState<string | null>(null);
  const [codeInput, setCodeInput] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const emailLower = email.trim().toLowerCase();
  const isRmutpDomainValid =
    emailLower.endsWith("@rmutp.ac.th") || emailLower.endsWith("@mail.rmutp.ac.th");

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);

    if (!isRmutpDomainValid) {
      setError(
        "กรุณาใช้อีเมล @rmutp.ac.th หรือ @mail.rmutp.ac.th เท่านั้น (RMUTP email required)"
      );
      return;
    }

    if (password.length < 6) {
      setError("รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร (Minimum 6 characters)");
      return;
    }

    if (password !== confirmPassword) {
      setError("รหัสผ่านและยืนยันรหัสผ่านไม่ตรงกัน (Passwords do not match)");
      return;
    }

    if (!pledgeAccepted) {
      setError(
        "กรุณายอมรับหลักการความซื่อสัตย์ทางวิชาการ (Learning-only pledge required)"
      );
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: emailLower,
          password,
          displayName,
          studentCode,
          major,
          yearLevel: Number(yearLevel),
        }),
      });

      const data = (await res.json()) as {
        devVerificationCode?: string;
        error?: string;
      };

      if (!res.ok) {
        setError(data.error ?? "สมัครสมาชิกไม่สำเร็จ (Registration failed)");
        return;
      }

      window.dispatchEvent(new Event("rmutp-auth-changed"));
      setDevCode(data.devVerificationCode ?? null);
      setCodeInput(data.devVerificationCode ?? "");
      setStep("verify");
    } catch {
      setError("เกิดข้อผิดพลาดในการเชื่อมต่อ กรุณาลองใหม่อีกครั้ง");
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/verify-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: codeInput.trim() }),
      });

      const data = (await res.json()) as {
        emailVerified?: boolean;
        error?: string;
        message?: string;
      };

      if (!res.ok) {
        setError(data.error ?? "รหัสยืนยันไม่ถูกต้อง");
        return;
      }

      window.dispatchEvent(new Event("rmutp-auth-changed"));
      setStep("done");
      setInfoMessage(data.message ?? "ยืนยันอีเมลสำเร็จแล้ว!");
    } catch {
      setError("ไม่สามารถตรวจสอบรหัสยืนยันได้");
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setError(null);
    setInfoMessage(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/verify-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "resend" }),
      });
      const data = (await res.json()) as {
        devVerificationCode?: string;
        message?: string;
        error?: string;
      };
      if (!res.ok) {
        setError(data.error ?? "ไม่สามารถส่งรหัสใหม่ได้");
        return;
      }
      setDevCode(data.devVerificationCode ?? null);
      if (data.devVerificationCode) {
        setCodeInput(data.devVerificationCode);
      }
      setInfoMessage(data.message ?? "สร้างรหัสยืนยันใหม่แล้ว");
    } catch {
      setError("เกิดข้อผิดพลาดในการขอรหัสใหม่");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-xl px-4 py-10 sm:px-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-900 text-white">
            <GraduationCap className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              สมัครสมาชิก {BRAND_NAME}
            </h1>
            <p className="text-xs text-slate-500">
              เฉพาะนักศึกษาและบุคลากร มทร.พระนคร (@rmutp.ac.th / @mail.rmutp.ac.th)
            </p>
          </div>
        </div>

        {/* Stepper */}
        <div className="mt-5 grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1 text-xs font-semibold">
          <div
            className={`rounded-lg px-3 py-1.5 text-center ${
              step === "register"
                ? "bg-white text-blue-900 shadow-xs"
                : "text-emerald-700"
            }`}
          >
            1. ข้อมูลนักศึกษา (Register)
          </div>
          <div
            className={`rounded-lg px-3 py-1.5 text-center ${
              step === "verify"
                ? "bg-white text-blue-900 shadow-xs"
                : step === "done"
                ? "bg-white text-emerald-700 shadow-xs"
                : "text-slate-500"
            }`}
          >
            2. ยืนยันอีเมล 6 หลัก (Verify)
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            <span>{error}</span>
          </div>
        )}

        {infoMessage && (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <span>{infoMessage}</span>
          </div>
        )}

        {step === "register" && (
          <form onSubmit={handleRegister} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="reg-email"
                className="block text-xs font-semibold text-slate-700"
              >
                อีเมลมหาวิทยาลัย RMUTP *
              </label>
              <div className="relative mt-1.5">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="reg-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student.name@mail.rmutp.ac.th"
                  className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 outline-none focus:border-blue-900 focus:ring-2 focus:ring-blue-900/10"
                />
              </div>
              {email.length > 0 && (
                <p
                  className={`mt-1 text-[11px] font-medium ${
                    isRmutpDomainValid ? "text-emerald-700" : "text-amber-700"
                  }`}
                >
                  {isRmutpDomainValid
                    ? "โดเมนอีเมล มทร.พระนคร ถูกต้อง"
                    : "ต้องลงท้ายด้วย @rmutp.ac.th หรือ @mail.rmutp.ac.th"}
                </p>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="reg-displayName"
                  className="block text-xs font-semibold text-slate-700"
                >
                  ชื่อ-นามสกุลที่แสดง *
                </label>
                <div className="relative mt-1.5">
                  <UserIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="reg-displayName"
                    type="text"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="เช่น สมหญิง ใจดี"
                    className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 outline-none focus:border-blue-900 focus:ring-2 focus:ring-blue-900/10"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="reg-studentCode"
                  className="block text-xs font-semibold text-slate-700"
                >
                  รหัสนักศึกษา (ไม่บังคับ)
                </label>
                <input
                  id="reg-studentCode"
                  type="text"
                  value={studentCode}
                  onChange={(e) => setStudentCode(e.target.value)}
                  placeholder="6611400xxx"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-900 focus:ring-2 focus:ring-blue-900/10"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="reg-major"
                  className="block text-xs font-semibold text-slate-700"
                >
                  สาขาวิชา (Major)
                </label>
                <input
                  id="reg-major"
                  type="text"
                  value={major}
                  onChange={(e) => setMajor(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-900 focus:ring-2 focus:ring-blue-900/10"
                />
              </div>

              <div>
                <label
                  htmlFor="reg-year"
                  className="block text-xs font-semibold text-slate-700"
                >
                  ชั้นปี (Year Level)
                </label>
                <select
                  id="reg-year"
                  value={yearLevel}
                  onChange={(e) => setYearLevel(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-900 focus:ring-2 focus:ring-blue-900/10"
                >
                  <option value="1">ปี 1 (Year 1)</option>
                  <option value="2">ปี 2 (Year 2)</option>
                  <option value="3">ปี 3 (Year 3)</option>
                  <option value="4">ปี 4 (Year 4)</option>
                </select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="reg-password"
                  className="block text-xs font-semibold text-slate-700"
                >
                  รหัสผ่าน * (อย่างน้อย 6 ตัว)
                </label>
                <div className="relative mt-1.5">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="reg-password"
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••"
                    className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 outline-none focus:border-blue-900 focus:ring-2 focus:ring-blue-900/10"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="reg-confirm"
                  className="block text-xs font-semibold text-slate-700"
                >
                  ยืนยันรหัสผ่าน *
                </label>
                <div className="relative mt-1.5">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="reg-confirm"
                    type="password"
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••"
                    className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 outline-none focus:border-blue-900 focus:ring-2 focus:ring-blue-900/10"
                  />
                </div>
              </div>
            </div>

            <label className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/80 p-3 text-xs text-amber-950">
              <input
                type="checkbox"
                checked={pledgeAccepted}
                onChange={(e) => setPledgeAccepted(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-amber-400 text-blue-900"
              />
              <span>
                <strong>คำมั่นสัญญาเพื่อการเรียนรู้:</strong>{" "}
                แลกเปลี่ยนความรู้เพื่อการเรียนรู้และแนะแนวเท่านั้น ไม่ใช่การรับจ้างทำการบ้านหรือทุจริตสอบ (
                {ACADEMIC_INTEGRITY_PLEDGE})
              </span>
            </label>

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-800 disabled:opacity-60"
            >
              <UserPlus className="h-4 w-4" />
              <span>
                {loading
                  ? "กำลังสร้างบัญชี..."
                  : "สมัครสมาชิกและรับรหัสยืนยัน (Register)"}
              </span>
            </button>
          </form>
        )}

        {step === "verify" && (
          <form onSubmit={handleVerify} className="mt-5 space-y-4">
            <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-xs text-blue-950">
              <div className="flex items-center gap-2 font-semibold">
                <ShieldCheck className="h-4 w-4 text-blue-800" />
                <span>Simulated RMUTP Email Verification (สำหรับทดสอบระบบ)</span>
              </div>
              <p className="mt-1 text-slate-700">
                ระบบส่งรหัสยืนยัน 6 หลักไปยัง <strong>{emailLower}</strong> แล้ว
              </p>
              {devCode && (
                <div className="mt-3 flex items-center justify-between rounded-lg border border-blue-200 bg-white px-3 py-2">
                  <span className="text-slate-600">Dev Verification Code:</span>
                  <span className="font-mono text-lg font-bold tracking-widest text-blue-900">
                    {devCode}
                  </span>
                </div>
              )}
            </div>

            <div>
              <label
                htmlFor="verify-code"
                className="block text-xs font-semibold text-slate-700"
              >
                รหัสยืนยัน 6 หลัก (6-Digit Verification Code)
              </label>
              <div className="relative mt-1.5">
                <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="verify-code"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value)}
                  placeholder="123456"
                  className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 font-mono text-base tracking-widest text-slate-900 outline-none focus:border-blue-900 focus:ring-2 focus:ring-blue-900/10"
                />
              </div>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <button
                type="submit"
                disabled={loading}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-teal-800 disabled:opacity-60"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>
                  {loading ? "กำลังตรวจสอบ..." : "ยืนยันอีเมล (Verify Email)"}
                </span>
              </button>
              <button
                type="button"
                onClick={handleResend}
                disabled={loading}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>ขอรหัสใหม่</span>
              </button>
            </div>
          </form>
        )}

        {step === "done" && (
          <div className="mt-6 space-y-4 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                ยืนยันอีเมล มทร.พระนคร สำเร็จแล้ว!
              </h2>
              <p className="mt-1 text-xs text-slate-600">
                ขั้นตอนต่อไป: ตั้งค่าทักษะที่อยากสอน/อยากเรียน เวลาว่าง และ Portfolio ของคุณ
              </p>
            </div>
            <div className="flex flex-col justify-center gap-2 sm:flex-row">
              <button
                type="button"
                onClick={() => {
                  router.push("/profile");
                  router.refresh();
                }}
                className="rounded-xl bg-blue-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
              >
                ไปที่หน้าโปรไฟล์และทักษะ (Go to Profile)
              </button>
              <Link
                href="/quiz"
                className="rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                ทดสอบยืนยันสกิล (Take Skill Quiz)
              </Link>
            </div>
          </div>
        )}

        {step === "register" && (
          <p className="mt-5 text-center text-xs text-slate-600">
            มีบัญชีอยู่แล้ว?{" "}
            <Link
              href="/login"
              className="font-semibold text-blue-900 hover:underline"
            >
              เข้าสู่ระบบ
            </Link>
          </p>
        )}
      </div>
    </div>
  );
}
