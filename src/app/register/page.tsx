"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  GraduationCap,
  KeyRound,
  Lock,
  Mail,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  User as UserIcon,
  UserPlus,
} from "lucide-react";
import { usePreferences } from "@/components/PreferencesProvider";
import { EditorialBackdrop } from "@/components/EditorialBackdrop";
import { ACADEMIC_INTEGRITY_PLEDGE, BRAND_NAME } from "@/lib/skills";

export default function RegisterPage() {
  const router = useRouter();
  const { theme, t } = usePreferences();
  const isWhitePurple = theme === "white-purple";

  const [step, setStep] = useState<"register" | "verify" | "done">("register");

  // Registration fields
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [displayNameTh, setDisplayNameTh] = useState("");
  const [displayNameEn, setDisplayNameEn] = useState("");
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

    if (!displayNameTh.trim() && !displayNameEn.trim()) {
      setError(
        t(
          "กรุณากรอกชื่อ-นามสกุลอย่างน้อย 1 ภาษา (ภาษาไทยหรือภาษาอังกฤษ)",
          "Please enter at least your Thai or English full name."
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
          displayNameTh: displayNameTh.trim(),
          displayNameEn: displayNameEn.trim(),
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
    <div className="relative mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-12">
      {/* Ambient RMUTP Science Purple & Golden-Yellow Backdrop Glow */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -left-20 top-8 h-72 w-72 rounded-full blur-3xl ${
          isWhitePurple ? "bg-[#6D28D9]/12" : "bg-[#7C3AED]/22"
        }`}
      />
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute right-8 top-0 h-48 w-48 rounded-full blur-3xl ${
          isWhitePurple ? "bg-[#FACC15]/20" : "bg-[#FACC15]/14"
        }`}
      />
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -right-16 bottom-6 h-64 w-64 rounded-full blur-3xl ${
          isWhitePurple ? "bg-[#5B21B6]/10" : "bg-[#A855F7]/15"
        }`}
      />

      {/* Editorial Split Card: Atmospheric Lounge Panel + Registration Form */}
      <div
        className={`rmutp-banner-pop relative overflow-hidden rounded-3xl border border-[var(--border-strong)] bg-[var(--bg-glass)] backdrop-blur-xl lg:grid lg:grid-cols-12 ${
          isWhitePurple ? "ring-1 ring-[#EAB308]/45" : "ring-1 ring-[#FACC15]/25"
        }`}
      >
        {/* Atmospheric Architectural Editorial Panel */}
        <div
          className={`relative min-h-[220px] overflow-hidden lg:col-span-5 lg:min-h-full ${
            isWhitePurple
              ? "border-b border-[var(--border-subtle)] lg:border-b-0 lg:border-r"
              : ""
          }`}
        >
          <EditorialBackdrop variant="twilight" />
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${
              isWhitePurple
                ? "from-[#5B21B6] via-[#FACC15] to-[#6D28D9]"
                : "from-[#7C3AED] via-[#FACC15] to-emerald-400"
            }`}
          />

          <div className="relative flex h-full flex-col justify-between p-6 sm:p-8">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold shadow-sm backdrop-blur-md ${
                  isWhitePurple
                    ? "border-[#EAB308]/65 bg-[#FEFCE8]/95 text-[#140F24]"
                    : "border-[#FACC15]/50 bg-[#08080C]/75 text-[#FDE047]"
                }`}
              >
                <GraduationCap
                  className={`h-3.5 w-3.5 ${
                    isWhitePurple ? "text-[#5B21B6]" : "text-[#FACC15]"
                  }`}
                />
                <span>
                  {t("วิทยาการคอมพิวเตอร์ มทร.พระนคร", "RMUTP Computer Science")}
                </span>
              </span>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold backdrop-blur-md ${
                  isWhitePurple
                    ? "border-emerald-300 bg-white/95 text-emerald-800"
                    : "border-emerald-400/40 bg-[#08080C]/65 text-emerald-300"
                }`}
              >
                <KeyRound className="h-3.5 w-3.5" />
                <span>{t("ยืนยันรหัส 6 หลักทันที", "Instant 6-Digit Verify")}</span>
              </span>
            </div>

            <div className="mt-8 lg:mt-0">
              <div
                className={`rmutp-eyebrow ${
                  isWhitePurple ? "" : "!text-[#FDE047]"
                }`}
              >
                {t(
                  "RAJAMANGALA UNIVERSITY • PEER EXCHANGE",
                  "RAJAMANGALA UNIVERSITY • PEER EXCHANGE"
                )}
              </div>
              <h2
                className={`mt-2.5 text-2xl leading-snug tracking-tight sm:text-3xl ${
                  isWhitePurple ? "text-[#140F24]" : "text-white"
                }`}
              >
                <span className="font-light">
                  {t("เริ่มต้นเส้นทาง ", "Begin Your ")}
                </span>
                <span
                  className={`font-semibold ${
                    isWhitePurple ? "text-[#5B21B6]" : "text-[#FDE047]"
                  }`}
                >
                  {t("การแลกเปลี่ยนทักษะ", "Skill Exchange Journey")}
                </span>
              </h2>
              <p
                className={`mt-2 text-xs leading-relaxed ${
                  isWhitePurple
                    ? "text-[var(--text-secondary)]"
                    : "text-white/80"
                }`}
              >
                {t(
                  "สมัครด้วยอีเมล @mail.rmutp.ac.th หรือ @rmutp.ac.th ยืนยันตัวตนด้วยรหัส 6 หลักได้ทันที แล้วเริ่มเลือกทักษะที่อยากสอนและอยากเรียน",
                  "Register with @mail.rmutp.ac.th or @rmutp.ac.th, verify instantly with a 6-digit code, and set up your teach & learn skills."
                )}
              </p>

              <div
                className={`my-4 h-px w-full ${
                  isWhitePurple ? "bg-[var(--border-subtle)]" : "bg-white/15"
                }`}
              />

              <div
                className={`space-y-2.5 text-xs ${
                  isWhitePurple
                    ? "text-[#140F24]"
                    : "text-white/90"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[10px] font-bold ${
                      isWhitePurple
                        ? "border-[#EAB308] bg-[#FACC15] text-[#140F24] shadow-xs"
                        : "border-[#FACC15]/55 bg-[#FACC15]/20 text-[#FDE047]"
                    }`}
                  >
                    01
                  </span>
                  <span>
                    {t(
                      "ยืนยันอีเมล มทร.พระนคร ด้วยรหัส 6 หลัก",
                      "Verify RMUTP university email with 6-digit code"
                    )}
                  </span>
                </div>
                <div className="flex items-center gap-2.5">
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[10px] font-bold ${
                      isWhitePurple
                        ? "border-[#EAB308] bg-[#FACC15] text-[#140F24] shadow-xs"
                        : "border-[#FACC15]/55 bg-[#FACC15]/20 text-[#FDE047]"
                    }`}
                  >
                    02
                  </span>
                  <span>
                    {t(
                      "เลือกทักษะ + สอบควิซ 20 ข้อรับป้าย Verified ทันที",
                      "Select skills & pass 20-Q quiz for instant Verified badge"
                    )}
                  </span>
                </div>
                <div className="flex items-center gap-2.5">
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[10px] font-bold ${
                      isWhitePurple
                        ? "border-[#EAB308] bg-[#FACC15] text-[#140F24] shadow-xs"
                        : "border-[#FACC15]/55 bg-[#FACC15]/20 text-[#FDE047]"
                    }`}
                  >
                    03
                  </span>
                  <span>
                    {t(
                      "ยึดมั่น Learning-Only Pledge ปราศจากการจ้างทำการบ้าน",
                      "Protected by our Academic Integrity Learning-Only Pledge"
                    )}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Crest Header + Stepper + Registration / 6-Digit Verify Form */}
        <div className="relative p-6 sm:p-8 lg:col-span-7">
          <div className="flex items-center gap-4">
            <div className="rmutp-crest-frame relative flex h-14 w-14 shrink-0 items-center justify-center">
              <img
                src="/university-logo.png"
                alt="RMUTP University Logo"
                className="h-full w-full rounded-xl object-contain"
              />
            </div>
            <div>
              <div className="rmutp-eyebrow">
                {t("STUDENT REGISTRATION", "STUDENT REGISTRATION")}
              </div>
              <h1 className="rmutp-heading-editorial mt-1 text-xl text-[var(--text-primary)] sm:text-2xl">
                <span className="font-light">
                  {t("สมัครสมาชิก ", "Create ")}
                </span>
                <span className="font-semibold">
                  {t(BRAND_NAME, `${BRAND_NAME} Account`)}
                </span>
              </h1>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                {t(
                  "เฉพาะนักศึกษาและบุคลากร มทร.พระนคร (@rmutp.ac.th / @mail.rmutp.ac.th)",
                  "Exclusively for RMUTP students & staff (@rmutp.ac.th / @mail.rmutp.ac.th)"
                )}
              </p>
            </div>
          </div>

          <div className="rmutp-hairline mt-5 h-px w-full bg-[var(--border-subtle)]" />

        {/* Dimensional Stepper */}
        <div className="mt-5 grid grid-cols-2 gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1.5 text-xs font-semibold">
          <div
            className={`flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-center transition-all ${
              step === "register"
                ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm ring-1 ring-[var(--border-strong)]"
                : "text-emerald-700"
            }`}
          >
            {step !== "register" && <CheckCircle2 className="h-3.5 w-3.5" />}
            <span>{t("1. ข้อมูลนักศึกษา", "1. Student Details")}</span>
          </div>
          <div
            className={`flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-center transition-all ${
              step === "verify"
                ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm ring-1 ring-[var(--border-strong)]"
                : step === "done"
                ? "bg-[var(--bg-surface)] text-emerald-700 shadow-sm ring-1 ring-emerald-300"
                : "text-[var(--text-muted)]"
            }`}
          >
            {step === "done" && <CheckCircle2 className="h-3.5 w-3.5" />}
            <span>{t("2. ยืนยันอีเมล 6 หลัก", "2. 6-Digit Verify")}</span>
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
                  className={`mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium ${
                    isRmutpDomainValid ? "text-emerald-700" : "text-amber-700"
                  }`}
                >
                  {isRmutpDomainValid && (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  )}
                  <span>
                    {isRmutpDomainValid
                      ? t(
                          "โดเมนอีเมล มทร.พระนคร ถูกต้อง (@rmutp.ac.th / @mail.rmutp.ac.th)",
                          "Valid RMUTP university domain (@rmutp.ac.th / @mail.rmutp.ac.th)"
                        )
                      : t(
                          "ต้องลงท้ายด้วย @rmutp.ac.th หรือ @mail.rmutp.ac.th เท่านั้น",
                          "Must end with @rmutp.ac.th or @mail.rmutp.ac.th"
                        )}
                  </span>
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

            <div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="reg-displayNameTh"
                    className="block text-xs font-semibold text-[var(--text-primary)]"
                  >
                    {t("ชื่อ-นามสกุล (ภาษาไทย) *", "Thai Full Name *")}
                  </label>
                  <div className="relative mt-1.5">
                    <UserIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                    <input
                      id="reg-displayNameTh"
                      type="text"
                      value={displayNameTh}
                      onChange={(e) => setDisplayNameTh(e.target.value)}
                      placeholder="สมชาย ใจดี"
                      className="w-full rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] py-2.5 pl-9 pr-3 text-sm text-[var(--input-text)] transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="reg-displayNameEn"
                    className="block text-xs font-semibold text-[var(--text-primary)]"
                  >
                    {t("ชื่อ-นามสกุล (ภาษาอังกฤษ) *", "English Full Name *")}
                  </label>
                  <div className="relative mt-1.5">
                    <UserIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                    <input
                      id="reg-displayNameEn"
                      type="text"
                      value={displayNameEn}
                      onChange={(e) => setDisplayNameEn(e.target.value)}
                      placeholder="Somchai Jaidee"
                      className="w-full rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] py-2.5 pl-9 pr-3 text-sm text-[var(--input-text)] transition-colors"
                    />
                  </div>
                </div>
              </div>
              <p className="mt-1.5 text-[11px] text-[var(--text-muted)]">
                {t(
                  "แนะนำให้กรอกทั้งภาษาไทยและภาษาอังกฤษ เพื่อให้ระบบแสดงชื่อตรงภาษาที่เลือก (TH / EN)",
                  "Enter both Thai and English names so the UI shows your proper name in both TH and EN modes."
                )}
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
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

            <label
              className={`flex cursor-pointer items-start gap-2.5 rounded-2xl border p-3.5 text-xs transition-colors ${
                isWhitePurple
                  ? "border-[#EAB308]/60 bg-[#FEFCE8] text-[#140F24] hover:border-[#EAB308]"
                  : "border-[#FACC15]/35 bg-[#FACC15]/10 text-[#FEF08A] hover:border-[#FACC15]/60"
              }`}
            >
              <input
                type="checkbox"
                checked={pledgeAccepted}
                onChange={(e) => setPledgeAccepted(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded"
              />
              <span>
                <strong
                  className={
                    isWhitePurple ? "text-[#9A6B00]" : "text-[#FDE047]"
                  }
                >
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
              className="rmutp-btn-gold group flex w-full items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-semibold disabled:opacity-60"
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
              <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
            </button>
          </form>
        )}

        {step === "verify" && (
          <form onSubmit={handleVerify} className="mt-5 space-y-4">
            <div className="rmutp-card-3d rounded-2xl border border-[var(--border-strong)] bg-[var(--accent-soft)] p-4 text-xs text-[var(--text-primary)]">
              <div className="flex items-center gap-2 font-bold">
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
                <div className="mt-3 flex items-center justify-between rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2.5 shadow-xs">
                  <span className="inline-flex items-center gap-1.5 text-[var(--text-secondary)]">
                    <Sparkles className="h-3.5 w-3.5 text-[var(--accent-secondary)]" />
                    {t("รหัสยืนยันสำหรับทดสอบ:", "Dev Verification Code:")}
                  </span>
                  <span className="rmutp-pill-pop rounded-lg border border-[var(--border-strong)] bg-[var(--accent-soft)] px-2.5 py-0.5 font-mono text-lg font-extrabold tracking-widest text-[var(--accent-secondary)]">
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
                className="rmutp-btn-gold group flex flex-1 items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold disabled:opacity-60"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>
                  {loading
                    ? t("กำลังตรวจสอบ...", "Verifying...")
                    : t("ยืนยันอีเมล", "Verify Email")}
                </span>
                <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
              </button>
              <button
                type="button"
                onClick={handleResend}
                disabled={loading}
                className="rmutp-btn-pop group inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--border-strong)] disabled:opacity-60"
              >
                <RefreshCw className="h-3.5 w-3.5 transition-transform duration-300 group-hover:rotate-180" />
                <span>{t("ขอรหัสใหม่", "Resend Code")}</span>
              </button>
            </div>
          </form>
        )}

        {step === "done" && (
          <div className="mt-6 space-y-5 text-center">
            <div className="rmutp-float mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-emerald-200 bg-emerald-50 text-emerald-700 shadow-lg shadow-emerald-600/15">
              <CheckCircle2 className="h-9 w-9" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-[var(--text-primary)]">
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
            <div className="flex flex-col justify-center gap-2.5 sm:flex-row">
              <button
                type="button"
                onClick={() => {
                  router.push("/profile");
                  router.refresh();
                }}
                className="rmutp-btn-gold group inline-flex items-center justify-center gap-1.5 rounded-full px-5 py-2.5 text-sm font-semibold"
              >
                <span>
                  {t("ไปที่หน้าโปรไฟล์และทักษะ", "Go to Profile & Skills")}
                </span>
                <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
              </button>
              <Link
                href="/quiz"
                className="rmutp-btn-pop inline-flex items-center justify-center rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-5 py-2.5 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--accent-soft)]"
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
    </div>
  );
}
