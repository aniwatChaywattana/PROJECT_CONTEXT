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
import { usePreferences } from "@/components/PreferencesProvider";
import { ACADEMIC_INTEGRITY_PLEDGE, BRAND_NAME } from "@/lib/skills";

export default function RegisterPage() {
  const router = useRouter();
  const { t } = usePreferences();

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
    emailLower.endsWith("@rmutp.ac.th") ||
    emailLower.endsWith("@mail.rmutp.ac.th");

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);

    if (!isRmutpDomainValid) {
      setError(
        t(
          "กรุณาใช้อีเมล @rmutp.ac.th หรือ @mail.rmutp.ac.th เท่านั้น",
          "Only @rmutp.ac.th or @mail.rmutp.ac.th emails are permitted."
        )
      );
      return;
    }

    if (!displayName.trim()) {
      setError(
        t(
          "กรุณากรอกชื่อ-นามสกุลที่แสดง",
          "Please enter your display name."
        )
      );
      return;
    }

    if (password.length < 6) {
      setError(
        t(
          "รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร",
          "Password must be at least 6 characters."
        )
      );
      return;
    }

    if (password !== confirmPassword) {
      setError(
        t(
          "รหัสผ่านและยืนยันรหัสผ่านไม่ตรงกัน",
          "Password and confirm password do not match."
        )
      );
      return;
    }

    if (!pledgeAccepted) {
      setError(
        t(
          "กรุณายอมรับหลักการความซื่อสัตย์ทางวิชาการ (Learning-Only Pledge)",
          "Please accept the Academic Integrity (Learning-Only) pledge."
        )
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
          displayName: displayName.trim(),
          studentCode: studentCode.trim(),
          major: major.trim(),
          yearLevel: Number(yearLevel),
        }),
      });

      const data = (await res.json()) as {
        devVerificationCode?: string;
        error?: string;
      };

      if (!res.ok) {
        setError(
          data.error ??
            t(
              "สมัครสมาชิกไม่สำเร็จ กรุณาลองใหม่อีกครั้ง",
              "Registration failed. Please try again."
            )
        );
        return;
      }

      window.dispatchEvent(new Event("rmutp-auth-changed"));
      setDevCode(data.devVerificationCode ?? null);
      setCodeInput(data.devVerificationCode ?? "");
      setStep("verify");
    } catch {
      setError(
        t(
          "เกิดข้อผิดพลาดในการเชื่อมต่อ กรุณาลองใหม่อีกครั้ง",
          "Connection error. Please try again."
        )
      );
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);

    const trimmedCode = codeInput.trim();
    if (!/^\d{6}$/.test(trimmedCode)) {
      setError(
        t(
          "กรุณากรอกรหัสยืนยันตัวเลข 6 หลัก",
          "Please enter a valid 6-digit verification code."
        )
      );
      return;
    }

    setLoading(true);

    try {
      const res = await fetch("/api/auth/verify-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: trimmedCode }),
      });

      const data = (await res.json()) as {
        emailVerified?: boolean;
        error?: string;
        message?: string;
      };

      if (!res.ok) {
        setError(
          data.error ??
            t(
              "รหัสยืนยันไม่ถูกต้อง กรุณาตรวจสอบหรือขอรหัสใหม่",
              "Invalid verification code. Please check or request a new code."
            )
        );
        return;
      }

      window.dispatchEvent(new Event("rmutp-auth-changed"));
      setStep("done");
      setInfoMessage(
        data.message ?? t("ยืนยันอีเมลสำเร็จแล้ว!", "Email verified successfully!")
      );
    } catch {
      setError(
        t(
          "ไม่สามารถตรวจสอบรหัสยืนยันได้ กรุณาลองใหม่",
          "Unable to verify code. Please try again."
        )
      );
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
        setError(
          data.error ??
            t("ไม่สามารถส่งรหัสใหม่ได้", "Unable to resend verification code.")
        );
        return;
      }
      setDevCode(data.devVerificationCode ?? null);
      if (data.devVerificationCode) {
        setCodeInput(data.devVerificationCode);
      }
      setInfoMessage(
        data.message ??
          t("สร้างรหัสยืนยัน 6 หลักใหม่แล้ว", "New 6-digit code generated.")
      );
    } catch {
      setError(
        t(
          "เกิดข้อผิดพลาดในการขอรหัสใหม่",
          "Connection error while requesting a new code."
        )
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-xl px-4 py-10 sm:px-6">
      <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-[var(--card-shadow)] sm:p-8">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 via-purple-600 to-fuchsia-600 text-white shadow-md shadow-violet-600/25">
            <GraduationCap className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-xl font-bold text-[var(--text-primary)]">
              {t(`สมัครสมาชิก ${BRAND_NAME}`, `Create ${BRAND_NAME} Account`)}
            </h1>
            <p className="text-xs text-[var(--text-muted)]">
              {t(
                "เฉพาะนักศึกษาและบุคลากร มทร.พระนคร (@rmutp.ac.th / @mail.rmutp.ac.th)",
                "Exclusively for RMUTP students & staff (@rmutp.ac.th / @mail.rmutp.ac.th)"
              )}
            </p>
          </div>
        </div>

        {/* Stepper */}
        <div className="mt-5 grid grid-cols-2 gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1 text-xs font-semibold">
          <div
            className={`rounded-lg px-3 py-1.5 text-center transition-colors ${
              step === "register"
                ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs ring-1 ring-[var(--border-strong)]"
                : "text-emerald-700"
            }`}
          >
            {t("1. ข้อมูลนักศึกษา", "1. Student Details")}
          </div>
          <div
            className={`rounded-lg px-3 py-1.5 text-center transition-colors ${
              step === "verify"
                ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs ring-1 ring-[var(--border-strong)]"
                : step === "done"
                ? "bg-[var(--bg-surface)] text-emerald-700 shadow-xs"
                : "text-[var(--text-muted)]"
            }`}
          >
            {t("2. ยืนยันอีเมล 6 หลัก", "2. 6-Digit Verify")}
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
                className="block text-xs font-semibold text-[var(--text-primary)]"
              >
                {t("อีเมลมหาวิทยาลัย RMUTP *", "RMUTP University Email *")}
              </label>
              <div className="relative mt-1.5">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                <input
                  id="reg-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student.name@mail.rmutp.ac.th"
                  className="w-full rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] py-2.5 pl-9 pr-3 text-sm text-[var(--input-text)] transition-colors"
                />
              </div>
              {email.length > 0 ? (
                <p
                  className={`mt-1 text-[11px] font-medium ${
                    isRmutpDomainValid ? "text-emerald-700" : "text-amber-700"
                  }`}
                >
                  {isRmutpDomainValid
                    ? t(
                        "โดเมนอีเมล มทร.พระนคร ถูกต้อง (@rmutp.ac.th / @mail.rmutp.ac.th)",
                        "Valid RMUTP university domain (@rmutp.ac.th / @mail.rmutp.ac.th)"
                      )
                    : t(
                        "ต้องลงท้ายด้วย @rmutp.ac.th หรือ @mail.rmutp.ac.th เท่านั้น",
                        "Must end with @rmutp.ac.th or @mail.rmutp.ac.th"
                      )}
                </p>
              ) : (
                <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                  {t(
                    "รองรับเฉพาะ @mail.rmutp.ac.th หรือ @rmutp.ac.th",
                    "Only @mail.rmutp.ac.th or @rmutp.ac.th accepted"
                  )}
                </p>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="reg-displayName"
                  className="block text-xs font-semibold text-[var(--text-primary)]"
                >
                  {t("ชื่อ-นามสกุลที่แสดง *", "Display Name *")}
                </label>
                <div className="relative mt-1.5">
                  <UserIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                  <input
                    id="reg-displayName"
                    type="text"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder={t("เช่น สมหญิง ใจดี", "e.g., Somying Jaidee")}
                    className="w-full rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] py-2.5 pl-9 pr-3 text-sm text-[var(--input-text)] transition-colors"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="reg-studentCode"
                  className="block text-xs font-semibold text-[var(--text-primary)]"
                >
                  {t("รหัสนักศึกษา (ไม่บังคับ)", "Student Code (Optional)")}
                </label>
                <input
                  id="reg-studentCode"
                  type="text"
                  value={studentCode}
                  onChange={(e) => setStudentCode(e.target.value)}
                  placeholder="6611400xxx"
                  className="mt-1.5 w-full rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] px-3 py-2.5 text-sm text-[var(--input-text)] transition-colors"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="reg-major"
                  className="block text-xs font-semibold text-[var(--text-primary)]"
                >
                  {t("สาขาวิชา", "Major")}
                </label>
                <input
                  id="reg-major"
                  type="text"
                  value={major}
                  onChange={(e) => setMajor(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] px-3 py-2.5 text-sm text-[var(--input-text)] transition-colors"
                />
              </div>

              <div>
                <label
                  htmlFor="reg-year"
                  className="block text-xs font-semibold text-[var(--text-primary)]"
                >
                  {t("ชั้นปี", "Year Level")}
                </label>
                <select
                  id="reg-year"
                  value={yearLevel}
                  onChange={(e) => setYearLevel(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] px-3 py-2.5 text-sm text-[var(--input-text)] transition-colors"
                >
                  <option value="1">{t("ปี 1", "Year 1")}</option>
                  <option value="2">{t("ปี 2", "Year 2")}</option>
                  <option value="3">{t("ปี 3", "Year 3")}</option>
                  <option value="4">{t("ปี 4", "Year 4")}</option>
                </select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="reg-password"
                  className="block text-xs font-semibold text-[var(--text-primary)]"
                >
                  {t(
                    "รหัสผ่าน * (อย่างน้อย 6 ตัว)",
                    "Password * (min. 6 chars)"
                  )}
                </label>
                <div className="relative mt-1.5">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                  <input
                    id="reg-password"
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••"
                    className="w-full rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] py-2.5 pl-9 pr-3 text-sm text-[var(--input-text)] transition-colors"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="reg-confirm"
                  className="block text-xs font-semibold text-[var(--text-primary)]"
                >
                  {t("ยืนยันรหัสผ่าน *", "Confirm Password *")}
                </label>
                <div className="relative mt-1.5">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                  <input
                    id="reg-confirm"
                    type="password"
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••"
                    className="w-full rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] py-2.5 pl-9 pr-3 text-sm text-[var(--input-text)] transition-colors"
                  />
                </div>
              </div>
            </div>

            <label className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/80 p-3 text-xs text-amber-950">
              <input
                type="checkbox"
                checked={pledgeAccepted}
                onChange={(e) => setPledgeAccepted(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-amber-400"
              />
              <span>
                <strong>
                  {t("คำมั่นสัญญาเพื่อการเรียนรู้:", "Learning-Only Pledge:")}
                </strong>{" "}
                {t(
                  "แลกเปลี่ยนความรู้เพื่อการเรียนรู้และแนะแนวเท่านั้น ไม่ใช่การรับจ้างทำการบ้านหรือทุจริตสอบ",
                  ACADEMIC_INTEGRITY_PLEDGE
                )}
              </span>
            </label>

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-violet-600/20 transition-colors hover:bg-[var(--accent-primary-hover)] disabled:opacity-60"
            >
              <UserPlus className="h-4 w-4" />
              <span>
                {loading
                  ? t("กำลังสร้างบัญชี...", "Creating account...")
                  : t(
                      "สมัครสมาชิกและรับรหัสยืนยัน",
                      "Register & Get Verification Code"
                    )}
              </span>
            </button>
          </form>
        )}

        {step === "verify" && (
          <form onSubmit={handleVerify} className="mt-5 space-y-4">
            <div className="rounded-2xl border border-[var(--border-strong)] bg-[var(--accent-soft)] p-4 text-xs text-[var(--text-primary)]">
              <div className="flex items-center gap-2 font-semibold">
                <ShieldCheck className="h-4 w-4 text-[var(--accent-secondary)]" />
                <span>
                  {t(
                    "ระบบจำลองการยืนยันอีเมล มทร.พระนคร (สำหรับทดสอบระบบ)",
                    "Simulated RMUTP Email Verification (Demo Mode)"
                  )}
                </span>
              </div>
              <p className="mt-1 text-[var(--text-secondary)]">
                {t(
                  `ระบบส่งรหัสยืนยัน 6 หลักไปยัง ${emailLower} แล้ว`,
                  `A 6-digit verification code has been generated for ${emailLower}.`
                )}
              </p>
              {devCode && (
                <div className="mt-3 flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2">
                  <span className="text-[var(--text-secondary)]">
                    {t("รหัสยืนยันสำหรับทดสอบ:", "Dev Verification Code:")}
                  </span>
                  <span className="font-mono text-lg font-bold tracking-widest text-[var(--accent-secondary)]">
                    {devCode}
                  </span>
                </div>
              )}
            </div>

            <div>
              <label
                htmlFor="verify-code"
                className="block text-xs font-semibold text-[var(--text-primary)]"
              >
                {t("รหัสยืนยัน 6 หลัก", "6-Digit Verification Code")}
              </label>
              <div className="relative mt-1.5">
                <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                <input
                  id="verify-code"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value)}
                  placeholder="123456"
                  className="w-full rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] py-2.5 pl-9 pr-3 font-mono text-base tracking-widest text-[var(--input-text)] transition-colors"
                />
              </div>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <button
                type="submit"
                disabled={loading}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-violet-600/20 transition-colors hover:bg-[var(--accent-primary-hover)] disabled:opacity-60"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>
                  {loading
                    ? t("กำลังตรวจสอบ...", "Verifying...")
                    : t("ยืนยันอีเมล", "Verify Email")}
                </span>
              </button>
              <button
                type="button"
                onClick={handleResend}
                disabled={loading}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)] disabled:opacity-60"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>{t("ขอรหัสใหม่", "Resend Code")}</span>
              </button>
            </div>
          </form>
        )}

        {step === "done" && (
          <div className="mt-6 space-y-4 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-emerald-200 bg-emerald-50 text-emerald-700">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[var(--text-primary)]">
                {t(
                  "ยืนยันอีเมล มทร.พระนคร สำเร็จแล้ว!",
                  "RMUTP Email Verified!"
                )}
              </h2>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                {t(
                  "ขั้นตอนต่อไป: ตั้งค่าทักษะที่อยากสอน/อยากเรียน เวลาว่าง และ Portfolio ของคุณ",
                  "Next step: configure your teach/learn skills, availability slots, and portfolio."
                )}
              </p>
            </div>
            <div className="flex flex-col justify-center gap-2 sm:flex-row">
              <button
                type="button"
                onClick={() => {
                  router.push("/profile");
                  router.refresh();
                }}
                className="rounded-xl bg-[var(--accent-primary)] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[var(--accent-primary-hover)]"
              >
                {t("ไปที่หน้าโปรไฟล์และทักษะ", "Go to Profile & Skills")}
              </button>
              <Link
                href="/quiz"
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-5 py-2.5 text-sm font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)]"
              >
                {t("ทดสอบยืนยันสกิล", "Take Skill Quiz")}
              </Link>
            </div>
          </div>
        )}

        {step === "register" && (
          <p className="mt-5 text-center text-xs text-[var(--text-muted)]">
            {t("มีบัญชีอยู่แล้ว?", "Already have an account?")}{" "}
            <Link
              href="/login"
              className="font-semibold text-[var(--accent-secondary)] hover:underline"
            >
              {t("เข้าสู่ระบบ", "Sign In")}
            </Link>
          </p>
        )}
      </div>
    </div>
  );
}
