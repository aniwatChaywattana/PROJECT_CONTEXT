"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Lock,
  LogIn,
  Mail,
  ShieldCheck,
  Snowflake,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { usePreferences } from "@/components/PreferencesProvider";
import { BRAND_NAME } from "@/lib/skills";

export default function LoginPage() {
  const router = useRouter();
  const { t } = usePreferences();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const emailLower = email.trim().toLowerCase();
  const isRmutpDomainValid =
    emailLower.endsWith("@rmutp.ac.th") ||
    emailLower.endsWith("@mail.rmutp.ac.th");

  const fillDemoStudent = () => {
    setEmail("somchai.demo@mail.rmutp.ac.th");
    setPassword("RmutpDemo2026!");
    setError(null);
  };

  const fillDemoAdmin = () => {
    setEmail("admin.cs@rmutp.ac.th");
    setPassword("RmutpAdmin2026!");
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!emailLower || !password) {
      setError(
        t(
          "กรุณากรอกอีเมลและรหัสผ่านให้ครบถ้วน",
          "Please enter both your email and password."
        )
      );
      return;
    }

    if (!isRmutpDomainValid) {
      setError(
        t(
          "กรุณาใช้อีเมลมหาวิทยาลัย @rmutp.ac.th หรือ @mail.rmutp.ac.th",
          "Please sign in using an @rmutp.ac.th or @mail.rmutp.ac.th email."
        )
      );
      return;
    }

    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: emailLower, password }),
      });

      const data = (await res.json()) as {
        user?: { role: "STUDENT" | "ADMIN" };
        error?: string;
      };

      if (!res.ok) {
        setError(
          data.error ??
            t(
              "เข้าสู่ระบบไม่สำเร็จ กรุณาตรวจสอบอีเมลหรือรหัสผ่าน",
              "Login failed. Please check your email and password."
            )
        );
        return;
      }

      window.dispatchEvent(new Event("rmutp-auth-changed"));
      if (data.user?.role === "ADMIN") {
        router.push("/admin");
      } else {
        router.push("/profile");
      }
      router.refresh();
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

  return (
    <div className="relative mx-auto max-w-md px-4 py-10 sm:px-6 sm:py-14">
      {/* Ambient Purple & Champagne-Gold Festive Backdrop Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-16 top-6 h-64 w-64 rounded-full bg-violet-500/20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-6 top-0 h-44 w-44 rounded-full bg-amber-300/14 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-14 bottom-4 h-60 w-60 rounded-full bg-fuchsia-500/15 blur-3xl"
      />

      {/* Helper Badges Strip */}
      <div className="relative mb-3.5 flex flex-wrap items-center justify-center gap-2">
        <span className="rmutp-float inline-flex">
          <span className="rmutp-pill-pop inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-[11px] font-bold text-amber-900 shadow-sm ring-1 ring-amber-300/35">
            <Snowflake className="h-3.5 w-3.5 text-amber-600" />
            <span>
              {t("เทศกาลคริสต์มาส มทร.พระนคร", "RMUTP Christmas Edition")}
            </span>
          </span>
        </span>
        <span className="rmutp-float-delayed inline-flex">
          <span className="rmutp-pill-pop inline-flex items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--bg-glass)] px-3 py-1 text-[11px] font-semibold text-[var(--text-primary)] shadow-sm backdrop-blur-md">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
            <span>{t("เฉพาะนักศึกษา มทร.พระนคร", "RMUTP Campus Verified")}</span>
          </span>
        </span>
        <span className="rmutp-pill-pop inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-glass)] px-3 py-1 text-[11px] font-semibold text-[var(--text-secondary)] shadow-sm backdrop-blur-md">
          <Sparkles className="h-3.5 w-3.5 text-[var(--accent-secondary)]" />
          <span>{t("มีบัญชี Demo 1 คลิก", "1-Click Demo Ready")}</span>
        </span>
      </div>

      {/* Dimensional Glass Card */}
      <div className="rmutp-banner-pop relative overflow-hidden rounded-3xl border border-[var(--border-strong)] bg-[var(--bg-glass)] p-6 ring-1 ring-amber-300/25 backdrop-blur-xl sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-violet-500 via-amber-300 to-emerald-500"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-4 top-4 opacity-25"
        >
          <Snowflake className="h-5 w-5 text-amber-400" />
        </div>

        <div className="flex items-center gap-3.5">
          <div className="rmutp-crest-frame relative flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#ffffff] p-1.5 shadow-md shadow-violet-950/15 ring-2 ring-amber-300/70">
            <img
              src="/university-logo.jpg"
              alt="RMUTP University Logo"
              className="h-full w-full rounded-xl object-contain"
            />
            <span
              aria-hidden="true"
              className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full border border-amber-300 bg-[var(--bg-surface)] text-amber-600 shadow-xs"
            >
              <Snowflake className="h-3 w-3" />
            </span>
          </div>
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-[var(--text-primary)]">
              {t(`เข้าสู่ระบบ ${BRAND_NAME}`, `Sign in to ${BRAND_NAME}`)}
            </h1>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              {t(
                "เข้าสู่ระบบด้วยอีเมลมหาวิทยาลัย มทร.พระนคร",
                "Sign in with your RMUTP university email"
              )}
            </p>
          </div>
        </div>

        {/* One-Click Demo Quick Fill */}
        <div className="mt-5 rounded-2xl border border-[var(--border-strong)] bg-[var(--accent-soft)] p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--text-primary)]">
              <Sparkles className="h-3.5 w-3.5 text-[var(--accent-secondary)]" />
              <span>
                {t(
                  "บัญชีทดลองสำหรับผู้ประเมิน (Quick Demo)",
                  "Quick Demo Accounts (For Evaluators)"
                )}
              </span>
            </div>
            <span className="rmutp-pill-pop rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 py-0.5 text-[10px] font-bold text-[var(--accent-secondary)]">
              Instant
            </span>
          </div>
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={fillDemoStudent}
              className="rmutp-btn-pop group inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] shadow-xs hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)]"
            >
              <UserCheck className="h-3.5 w-3.5 text-teal-600 transition-transform duration-200 group-hover:scale-110" />
              <span>{t("กรอกบัญชีนักศึกษา", "Fill Demo Student")}</span>
            </button>
            <button
              type="button"
              onClick={fillDemoAdmin}
              className="rmutp-btn-pop group inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] shadow-xs hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)]"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-[var(--accent-secondary)] transition-transform duration-200 group-hover:scale-110" />
              <span>{t("กรอกบัญชีแอดมิน", "Fill Demo Admin")}</span>
            </button>
          </div>
          <p className="mt-2.5 text-[11px] leading-relaxed text-[var(--text-secondary)]">
            {t("นักศึกษา:", "Student:")}{" "}
            <code className="font-mono text-[var(--text-primary)]">
              somchai.demo@mail.rmutp.ac.th
            </code>
            <br />
            {t("ผู้ดูแลระบบ:", "Admin:")}{" "}
            <code className="font-mono text-[var(--text-primary)]">
              admin.cs@rmutp.ac.th
            </code>
          </p>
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

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="login-email"
              className="block text-xs font-semibold text-[var(--text-primary)]"
            >
              {t("อีเมลมหาวิทยาลัย (RMUTP Email)", "RMUTP University Email")}
            </label>
            <div className="relative mt-1.5">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                id="login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name.s@mail.rmutp.ac.th"
                className="w-full rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] py-2.5 pl-9 pr-3 text-sm text-[var(--input-text)] transition-colors"
              />
            </div>
            {email.length > 0 ? (
              <p
                className={`mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium ${
                  isRmutpDomainValid ? "text-emerald-700" : "text-amber-700"
                }`}
              >
                {isRmutpDomainValid && <CheckCircle2 className="h-3.5 w-3.5" />}
                <span>
                  {isRmutpDomainValid
                    ? t(
                        "โดเมนอีเมล มทร.พระนคร ถูกต้อง",
                        "Valid RMUTP university domain"
                      )
                    : t(
                        "ต้องลงท้ายด้วย @mail.rmutp.ac.th หรือ @rmutp.ac.th",
                        "Must end with @mail.rmutp.ac.th or @rmutp.ac.th"
                      )}
                </span>
              </p>
            ) : (
              <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                {t(
                  "รองรับอีเมล @mail.rmutp.ac.th และ @rmutp.ac.th",
                  "Supports @mail.rmutp.ac.th and @rmutp.ac.th"
                )}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="block text-xs font-semibold text-[var(--text-primary)]"
            >
              {t("รหัสผ่าน", "Password")}
            </label>
            <div className="relative mt-1.5">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                id="login-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] py-2.5 pl-9 pr-3 text-sm text-[var(--input-text)] transition-colors"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="rmutp-btn-pop group flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[var(--accent-primary)] to-fuchsia-600 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-violet-600/25 hover:brightness-110 disabled:opacity-60"
          >
            <LogIn className="h-4 w-4" />
            <span>
              {loading
                ? t("กำลังเข้าสู่ระบบ...", "Signing in...")
                : t("เข้าสู่ระบบ", "Sign In")}
            </span>
            <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-[var(--text-muted)]">
          {t(
            "ยังไม่มีบัญชีนักศึกษา มทร.พระนคร?",
            "Don't have an RMUTP account yet?"
          )}{" "}
          <Link
            href="/register"
            className="font-semibold text-[var(--accent-secondary)] hover:underline"
          >
            {t("สมัครสมาชิกที่นี่", "Sign up here")}
          </Link>
        </p>
      </div>
    </div>
  );
}
