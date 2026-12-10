"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  Filter,
  FolderGit2,
  HelpCircle,
  Layers,
  Lock,
  Play,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Users,
  XCircle,
} from "lucide-react";
import { usePreferences } from "@/components/PreferencesProvider";
import {
  QUIZ_COOLDOWN_HOURS,
  QUIZ_MAX_FAILED_ATTEMPTS_PER_WINDOW,
  QUIZ_PASS_THRESHOLD,
  QUIZ_QUESTIONS_PER_ATTEMPT,
  QUIZ_TIME_LIMIT_SEC,
  type QuizCooldownEvaluation,
} from "@/lib/rules";
import { BRAND_NAME } from "@/lib/skills";

interface QuizSkillItem {
  id: string;
  slug: string;
  name: string;
  nameTh: string | null;
  description: string;
  isCore: boolean;
  category: {
    id: string;
    slug: string;
    name: string;
    nameTh: string | null;
    sortOrder: number;
  };
  questionCount: number;
  reserveCount: number;
  verifiedMentorCount: number;
  canMatchWithoutQuiz: boolean;
  matchingNote: string | null;
  cooldown: QuizCooldownEvaluation | null;
  userVerification: {
    userSkillId: string;
    level: string;
    isVerified: boolean;
    verifiedScore: number | null;
    verifiedAt: string | null;
  } | null;
  latestAttempt: {
    id: string;
    scorePercent: number;
    passed: boolean;
    durationSec: number;
    submittedAt: string;
  } | null;
}

interface QuizAttemptItem {
  id: string;
  skillTagId: string;
  skillTag: {
    id: string;
    slug: string;
    name: string;
    nameTh: string | null;
  };
  scorePercent: number;
  passed: boolean;
  status?: string;
  durationSec: number;
  startedAt: string;
  submittedAt: string;
}

interface QuizHubResponse {
  authenticated: boolean;
  questionsPerAttempt: number;
  timeLimitSec: number;
  passThreshold: number;
  peerExchangeNote: string;
  skillTags: QuizSkillItem[];
  recentAttempts: QuizAttemptItem[];
}

function formatDuration(
  seconds: number,
  t: (th: string, en: string) => string
): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return t(
    `${mins} นาที ${String(secs).padStart(2, "0")} วิ`,
    `${mins}m ${String(secs).padStart(2, "0")}s`
  );
}

function formatNextRetryAt(
  nextRetryAt: string | null,
  lang: "th" | "en"
): string | null {
  if (!nextRetryAt) return null;
  const parsed = new Date(nextRetryAt);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toLocaleString(lang === "en" ? "en-US" : "th-TH", {
    dateStyle: "short",
    timeStyle: "short",
  });
}

export default function QuizHubPage() {
  const { lang, theme, t } = usePreferences();
  const isWhitePurple = theme === "white-purple";

  const [data, setData] = useState<QuizHubResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");

  const loadQuizHub = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/quiz", { cache: "no-store" });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || "Unable to load skill verification hub.");
      }
      const payload = (await res.json()) as QuizHubResponse;
      setData(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadQuizHub();
  }, [loadQuizHub]);

  const categories = useMemo(() => {
    if (!data) return [];
    const map = new Map<
      string,
      { slug: string; name: string; nameTh: string | null; sortOrder: number }
    >();
    for (const skill of data.skillTags) {
      if (!map.has(skill.category.slug)) {
        map.set(skill.category.slug, skill.category);
      }
    }
    return Array.from(map.values()).sort((a, b) => a.sortOrder - b.sortOrder);
  }, [data]);

  const filteredSkills = useMemo(() => {
    if (!data) return [];
    if (selectedCategory === "ALL") return data.skillTags;
    return data.skillTags.filter((s) => s.category.slug === selectedCategory);
  }, [data, selectedCategory]);

  const verifiedCount = useMemo(() => {
    if (!data) return 0;
    return data.skillTags.filter((s) => s.userVerification?.isVerified).length;
  }, [data]);

  const questionsPerAttempt =
    data?.questionsPerAttempt ?? QUIZ_QUESTIONS_PER_ATTEMPT;
  const timeLimitSec = data?.timeLimitSec ?? QUIZ_TIME_LIMIT_SEC;
  const timeLimitMin = Math.round(timeLimitSec / 60);
  const passThreshold = data?.passThreshold ?? QUIZ_PASS_THRESHOLD;

  const sampleBankCount = useMemo(() => {
    const firstWithBank = data?.skillTags.find((s) => s.questionCount > 0);
    return firstWithBank?.questionCount ?? 30;
  }, [data]);

  const sampleReserveCount = Math.max(0, sampleBankCount - questionsPerAttempt);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      {/* Editorial Hero Banner */}
      <section
        className={`rmutp-banner-pop relative overflow-hidden rounded-3xl border shadow-[var(--card-shadow)] ${
          isWhitePurple
            ? "border-[var(--border-subtle)]"
            : "border-[#d8ba8e]/25"
        }`}
      >
        {/* Background Photo & Dual-Theme Atmospheric Scrim */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          <img
            src="/images/twilight-lounge.jpg"
            alt=""
            className="h-full w-full scale-[1.03] object-cover object-center"
          />
          {isWhitePurple ? (
            <>
              <div className="absolute inset-0 bg-gradient-to-b from-[#faf8ff]/90 via-[#f4efff]/82 to-[#faf8ff]/96" />
              <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(109,40,217,0.12)_0%,rgba(250,248,255,0.28)_68%)]" />
            </>
          ) : (
            <>
              <div className="absolute inset-0 bg-gradient-to-b from-[#0a0614]/86 via-[#120b24]/68 to-[#090612]/94" />
              <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(124,58,237,0.18)_0%,rgba(9,6,18,0.48)_70%)]" />
            </>
          )}
        </div>

        <div className="relative z-10 p-6 sm:p-9">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="rmutp-eyebrow inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>
                    {t(
                      "RULE-BASED AUTO-APPROVE ENGINE • ZERO AI",
                      "RULE-BASED AUTO-APPROVE ENGINE • ZERO AI"
                    )}
                  </span>
                </span>
                <span
                  className={`rmutp-float inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1 text-xs font-bold shadow-sm backdrop-blur-md ${
                    isWhitePurple
                      ? "border-[#b89460]/60 bg-white/88 text-[#1e1338]"
                      : "border-[#d8ba8e]/60 bg-[#120c22]/75 text-[#f5e7cf]"
                  }`}
                >
                  <Layers
                    className={`h-3.5 w-3.5 ${
                      isWhitePurple ? "text-[#9a743f]" : "text-[#ead6b7]"
                    }`}
                  />
                  {t(
                    `${questionsPerAttempt} ข้อ • คลัง ${sampleBankCount} ข้อ • ${timeLimitMin} นาที`,
                    `${questionsPerAttempt} Qs • ${sampleBankCount}-Q Bank • ${timeLimitMin} min`
                  )}
                </span>
                <span
                  className={`rmutp-float-delayed inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-semibold shadow-xs backdrop-blur-md ${
                    isWhitePurple
                      ? "border-[var(--border-strong)] bg-white/82 text-[#5b21b6]"
                      : "border-[#a78bfa]/40 bg-[#1b1730]/75 text-[#ddd6fe]"
                  }`}
                >
                  <Sparkles className="h-3 w-3" />
                  {t(
                    `สำรอง ${sampleReserveCount} ข้อ • ผ่าน ≥ ${passThreshold}%`,
                    `${sampleReserveCount} Reserve • Pass ≥ ${passThreshold}%`
                  )}
                </span>
              </div>

              <h1
                className={`rmutp-heading-editorial mt-3.5 text-3xl sm:text-4xl lg:text-[2.65rem] ${
                  isWhitePurple ? "text-[var(--text-primary)]" : "text-white"
                }`}
              >
                <span className="font-light">
                  {t("ศูนย์ทดสอบ ", "Skill Verification ")}
                </span>
                <span
                  className={`font-semibold ${
                    isWhitePurple ? "text-[#5b21b6]" : "text-white"
                  }`}
                >
                  {t("ยืนยันทักษะอัตโนมัติ", "Hub & Auto-Approve")}
                </span>
              </h1>

              <p
                className={`mt-3 text-sm leading-relaxed ${
                  isWhitePurple
                    ? "text-[var(--text-secondary)]"
                    : "text-white/80"
                }`}
              >
                {t(
                  `รับป้าย Verified Mentor Skill บน ${BRAND_NAME} แบบอัตโนมัติทันที (Auto-Approve) ด้วยแบบทดสอบ ${questionsPerAttempt} ข้อ / รอบ (สุ่มสมดุลจากคลัง ${sampleBankCount} ข้อ • สำรอง ${sampleReserveCount} ข้อ) จับเวลา ${timeLimitMin} นาที ครอบคลุม Single Choice, Multi Choice และ Concept Matching เมื่อได้คะแนน ≥ ${passThreshold}% ระบบจะอนุมัติป้ายยืนยันทักษะและเพิ่มโบนัสคะแนนจัดอันดับติวเตอร์ให้ทันที`,
                  `Earn a Verified Mentor Skill badge on ${BRAND_NAME} with instant Auto-Approve via a ${questionsPerAttempt}-question timed assessment (drawn from a ${sampleBankCount}-question bank with ${sampleReserveCount} reserve questions • ${timeLimitMin} min) covering Single Choice, Multi Choice, and Concept Matching. Score ≥ ${passThreshold}% to unlock your badge and boost your mentor matching score immediately.`
                )}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:min-w-[390px] lg:grid-cols-2">
              <div
                className={`rmutp-card-3d rounded-2xl border p-3.5 text-center backdrop-blur-md ${
                  isWhitePurple
                    ? "border-[var(--border-strong)] bg-white/86"
                    : "border-[#d8ba8e]/25 bg-[#120c22]/75"
                }`}
              >
                <div
                  className={`text-[11px] font-semibold uppercase tracking-[0.08em] ${
                    isWhitePurple ? "text-[var(--text-muted)]" : "text-[#e5cb9f]"
                  }`}
                >
                  {t("จำนวนข้อสอบ", "Questions")}
                </div>
                <div
                  className={`mt-1 flex items-center justify-center gap-1 text-lg font-bold ${
                    isWhitePurple ? "text-[var(--text-primary)]" : "text-white"
                  }`}
                >
                  <HelpCircle
                    className={`h-4 w-4 ${
                      isWhitePurple ? "text-[#6d28d9]" : "text-[#c4b5fd]"
                    }`}
                  />
                  {t(`${questionsPerAttempt} ข้อ`, `${questionsPerAttempt} Qs`)}
                </div>
                <div
                  className={`text-[11px] ${
                    isWhitePurple ? "text-[var(--text-muted)]" : "text-white/65"
                  }`}
                >
                  {t(
                    `คลัง ${sampleBankCount} • สำรอง ${sampleReserveCount}`,
                    `${sampleBankCount} bank • ${sampleReserveCount} reserve`
                  )}
                </div>
              </div>

              <div
                className={`rmutp-card-3d rounded-2xl border p-3.5 text-center backdrop-blur-md ${
                  isWhitePurple
                    ? "border-[var(--border-strong)] bg-white/86"
                    : "border-[#d8ba8e]/25 bg-[#120c22]/75"
                }`}
              >
                <div
                  className={`text-[11px] font-semibold uppercase tracking-[0.08em] ${
                    isWhitePurple ? "text-[var(--text-muted)]" : "text-[#e5cb9f]"
                  }`}
                >
                  {t("เวลาทำข้อสอบ", "Time Limit")}
                </div>
                <div
                  className={`mt-1 flex items-center justify-center gap-1 text-lg font-bold ${
                    isWhitePurple ? "text-[var(--text-primary)]" : "text-white"
                  }`}
                >
                  <Clock
                    className={`h-4 w-4 ${
                      isWhitePurple ? "text-[#6d28d9]" : "text-[#c4b5fd]"
                    }`}
                  />
                  {t(`${timeLimitMin} นาที`, `${timeLimitMin} min`)}
                </div>
                <div
                  className={`text-[11px] ${
                    isWhitePurple ? "text-[var(--text-muted)]" : "text-white/65"
                  }`}
                >
                  {t("จับเวลาบน Server", "Server-locked timer")}
                </div>
              </div>

              <div
                className={`rmutp-card-3d rounded-2xl border p-3.5 text-center backdrop-blur-md ${
                  isWhitePurple
                    ? "border-[var(--border-strong)] bg-white/86"
                    : "border-[#d8ba8e]/25 bg-[#120c22]/75"
                }`}
              >
                <div
                  className={`text-[11px] font-semibold uppercase tracking-[0.08em] ${
                    isWhitePurple ? "text-[var(--text-muted)]" : "text-[#e5cb9f]"
                  }`}
                >
                  {t("เกณฑ์อนุมัติทันที", "Auto-Pass")}
                </div>
                <div
                  className={`mt-1 flex items-center justify-center gap-1 text-lg font-bold ${
                    isWhitePurple ? "text-teal-700" : "text-teal-300"
                  }`}
                >
                  <Award className="h-4 w-4" />
                  &ge; {passThreshold}%
                </div>
                <div
                  className={`text-[11px] ${
                    isWhitePurple ? "text-[var(--text-muted)]" : "text-white/65"
                  }`}
                >
                  {t("อนุมัติป้ายทันที", "Instant badge")}
                </div>
              </div>

              <div
                className={`rmutp-card-3d rounded-2xl border p-3.5 text-center backdrop-blur-md ${
                  isWhitePurple
                    ? "border-[var(--border-strong)] bg-white/86"
                    : "border-[#d8ba8e]/25 bg-[#120c22]/75"
                }`}
              >
                <div
                  className={`text-[11px] font-semibold uppercase tracking-[0.08em] ${
                    isWhitePurple ? "text-[var(--text-muted)]" : "text-[#e5cb9f]"
                  }`}
                >
                  {t("ป้ายของคุณ", "Your Badges")}
                </div>
                <div
                  className={`mt-1 text-lg font-bold ${
                    isWhitePurple ? "text-[#5b21b6]" : "text-[#ead6b7]"
                  }`}
                >
                  {data?.authenticated ? verifiedCount : "—"}
                </div>
                <div
                  className={`text-[11px] ${
                    isWhitePurple ? "text-[var(--text-muted)]" : "text-white/65"
                  }`}
                >
                  {t("ทักษะที่ผ่านแล้ว", "Verified skills")}
                </div>
              </div>
            </div>
          </div>

          <div
            className={`rmutp-hairline my-5 ${
              isWhitePurple ? "" : "!bg-white/15"
            }`}
          />

          {/* 3-Tier Trust & Anti-Farming Banner */}
          <div
            className={`grid gap-3.5 rounded-2xl border p-4 text-xs backdrop-blur-md lg:grid-cols-12 ${
              isWhitePurple
                ? "border-[var(--border-strong)] bg-white/82 text-[var(--text-secondary)]"
                : "border-[#d8ba8e]/25 bg-[#120c22]/78 text-white/80"
            }`}
          >
            <div className="space-y-1.5 lg:col-span-7">
              <div
                className={`flex items-center gap-1.5 font-bold ${
                  isWhitePurple ? "text-[var(--text-primary)]" : "text-white"
                }`}
              >
                <ShieldAlert
                  className={`h-4 w-4 ${
                    isWhitePurple ? "text-[#6d28d9]" : "text-[#ead6b7]"
                  }`}
                />
                <span>
                  {t(
                    "นโยบาย 3-Tier Trust & Anti-Farming Rules (ป้องกันการปั่นคะแนน)",
                    "3-Tier Trust & Anti-Farming Policy"
                  )}
                </span>
              </div>
              <ul
                className={`space-y-1 text-[11px] leading-relaxed ${
                  isWhitePurple
                    ? "text-[var(--text-secondary)]"
                    : "text-white/75"
                }`}
              >
                <li>
                  •{" "}
                  <strong
                    className={
                      isWhitePurple ? "text-[var(--text-primary)]" : "text-white"
                    }
                  >
                    {t("Server-Locked Timer:", "Server-Locked Timer:")}
                  </strong>{" "}
                  {t(
                    `จับเวลา ${timeLimitMin} นาทีบน Server สำหรับ ${questionsPerAttempt} ข้อ ไม่สามารถรีเฟรชเพื่อเริ่มนับเวลาใหม่ได้`,
                    `Locked ${timeLimitMin}-minute server countdown for ${questionsPerAttempt} questions; refreshing cannot reset the clock.`
                  )}
                </li>
                <li>
                  •{" "}
                  <strong
                    className={
                      isWhitePurple ? "text-[var(--text-primary)]" : "text-white"
                    }
                  >
                    {t(
                      `คลัง ${sampleBankCount} ข้อ + สำรอง ${sampleReserveCount} ข้อ:`,
                      `${sampleBankCount}-Question Pool + ${sampleReserveCount} Reserve:`
                    )}
                  </strong>{" "}
                  {t(
                    `แต่ละรอบสุ่มสมดุล ${questionsPerAttempt} ข้อ (Single Choice, Multi Choice สูงสุด 4 ข้อ, Matching สูงสุด 4 ข้อ)`,
                    `Each attempt draws a balanced ${questionsPerAttempt}-question set (Single Choice, up to 4 Multi Choice, up to 4 Matching).`
                  )}
                </li>
                <li>
                  •{" "}
                  <strong
                    className={
                      isWhitePurple ? "text-[var(--text-primary)]" : "text-white"
                    }
                  >
                    {t(
                      `Cooldown ${QUIZ_COOLDOWN_HOURS} ชม.:`,
                      `${QUIZ_COOLDOWN_HOURS}h Cooldown:`
                    )}
                  </strong>{" "}
                  {t(
                    `หากสอบไม่ผ่านครบ ${QUIZ_MAX_FAILED_ATTEMPTS_PER_WINDOW} ครั้งภายใน ${QUIZ_COOLDOWN_HOURS} ชม. ระบบจะล็อกการสอบซ้ำชั่วคราว`,
                    `After ${QUIZ_MAX_FAILED_ATTEMPTS_PER_WINDOW} failed attempts within ${QUIZ_COOLDOWN_HOURS} hours, retakes pause temporarily.`
                  )}
                </li>
                <li>
                  •{" "}
                  <strong
                    className={
                      isWhitePurple ? "text-[var(--text-primary)]" : "text-white"
                    }
                  >
                    {t("ซ่อนเฉลยเมื่อไม่ผ่าน:", "Hidden Answer Key on Fail:")}
                  </strong>{" "}
                  {t(
                    `แสดงคำตอบที่ถูกต้องและเฉลยละเอียดเฉพาะเมื่อสอบผ่านเกณฑ์ (≥ ${passThreshold}%) เพื่อป้องกันการจำเฉลย`,
                    `Correct answers are revealed only upon passing (≥ ${passThreshold}%) to prevent answer memorization.`
                  )}
                </li>
              </ul>
            </div>

            <div
              className={`flex flex-col justify-between rounded-xl border p-3.5 lg:col-span-5 ${
                isWhitePurple
                  ? "border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                  : "border-white/10 bg-[#1b1730]/80"
              }`}
            >
              <div>
                <div
                  className={`flex items-center gap-1.5 text-[11px] font-bold ${
                    isWhitePurple ? "text-[var(--text-primary)]" : "text-white"
                  }`}
                >
                  <FolderGit2
                    className={`h-3.5 w-3.5 ${
                      isWhitePurple ? "text-[#6d28d9]" : "text-[#ead6b7]"
                    }`}
                  />
                  <span>
                    {t(
                      "Tier 1 Portfolio & การจับคู่ทักษะเสริม (Peer Tag)",
                      "Tier 1 Portfolio & Peer Tag Matching"
                    )}
                  </span>
                </div>
                <p
                  className={`mt-1 text-[11px] leading-relaxed ${
                    isWhitePurple
                      ? "text-[var(--text-secondary)]"
                      : "text-white/75"
                  }`}
                >
                  {t(
                    data?.peerExchangeNote ??
                      "ทักษะเสริม (Peer Tag) ที่ยังไม่มีข้อสอบสามารถเลือกสอน/เรียนและจับคู่ผ่าน Tier 1 Portfolio & Peer Reviews ได้ทันทีโดยไม่ต้องรอคลังข้อสอบ",
                    "Non-core peer skills without a quiz bank can still be selected for teaching/learning and matched immediately via Tier 1 Portfolio & Peer Reviews."
                  )}
                </p>
              </div>
              <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[10px] font-semibold">
                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-emerald-800">
                  {t("Tier 3: Peer-Proven Mentor", "Tier 3: Peer-Proven Mentor")}
                </span>
                <span className="rounded-full border border-teal-200 bg-teal-50 px-2 py-0.5 text-teal-800">
                  {t("Tier 2: Quiz-Verified", "Tier 2: Quiz-Verified")}
                </span>
                <span className="rounded-full border border-[var(--border-strong)] bg-[var(--accent-soft)] px-2 py-0.5 text-[var(--text-primary)]">
                  {t("Tier 1: Portfolio-Declared", "Tier 1: Portfolio-Declared")}
                </span>
              </div>
            </div>
          </div>

          {/* Auth Notice if logged out */}
          {data && !data.authenticated && (
            <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-2.5">
                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                <div>
                  <p className="font-semibold">
                    {t(
                      "เข้าสู่ระบบด้วยอีเมล @rmutp.ac.th / @mail.rmutp.ac.th เพื่อเริ่มทำแบบทดสอบ",
                      "Sign in with @rmutp.ac.th or @mail.rmutp.ac.th to start a skill quiz"
                    )}
                  </p>
                  <p className="text-xs text-amber-800">
                    {t(
                      "คุณสามารถดูรายการทักษะมาตรฐานทั้งหมดด้านล่างได้ และเข้าสู่ระบบเพื่อบันทึกผลคะแนนและรับป้าย Verified Skill",
                      "Browse all skill assessments below and sign in to record your score and earn Verified Skill badges."
                    )}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <Link
                  href="/login"
                  className="rmutp-btn-gold inline-flex items-center rounded-full px-4 py-2 text-xs font-semibold"
                >
                  {t("เข้าสู่ระบบ", "Log In")}
                </Link>
                <Link
                  href="/register"
                  className="rmutp-pill-pop rounded-full border border-amber-300 bg-[var(--bg-surface)] px-4 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                >
                  {t("สมัครสมาชิก", "Sign Up")}
                </Link>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Filter Bar */}
      <section className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            <Filter className="h-3.5 w-3.5" />
            {t("หมวดหมู่ทักษะ:", "Skill Category:")}
          </span>
          <button
            type="button"
            onClick={() => setSelectedCategory("ALL")}
            className={`rmutp-pill-pop rounded-full px-3.5 py-1.5 text-xs font-semibold ${
              selectedCategory === "ALL"
                ? "bg-[var(--accent-primary)] text-white shadow-sm shadow-violet-600/25"
                : "border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
            }`}
          >
            {t(
              `ทั้งหมด (${data?.skillTags.length ?? 0})`,
              `All Skills (${data?.skillTags.length ?? 0})`
            )}
          </button>
          {categories.map((cat) => (
            <button
              key={cat.slug}
              type="button"
              onClick={() => setSelectedCategory(cat.slug)}
              className={`rmutp-pill-pop rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                selectedCategory === cat.slug
                  ? "bg-[var(--accent-primary)] text-white shadow-sm shadow-violet-600/25"
                  : "border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
              }`}
            >
              {lang === "en" ? cat.name : cat.nameTh || cat.name}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => void loadQuizHub()}
          className="rmutp-pill-pop inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)]"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          {t("รีเฟรช", "Refresh")}
        </button>
      </section>

      {/* Loading / Error */}
      {loading && (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((idx) => (
            <div
              key={idx}
              className="h-60 animate-pulse rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
            />
          ))}
        </div>
      )}

      {error && !loading && (
        <div className="mt-6 rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800">
          <p className="font-semibold">
            {t(
              "ไม่สามารถโหลดข้อมูลแบบทดสอบได้",
              "Unable to load skill quiz data"
            )}
          </p>
          <p className="mt-1 text-xs">{error}</p>
        </div>
      )}

      {/* Skill Cards Grid */}
      {!loading && !error && data && (
        <section className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredSkills.map((skill) => {
            const isVerified = skill.userVerification?.isVerified ?? false;
            const verifiedScore = skill.userVerification?.verifiedScore;
            const hasQuestions = skill.questionCount > 0;
            const isOnCooldown = Boolean(
              skill.cooldown && !skill.cooldown.allowed
            );
            const nextRetryFormatted = formatNextRetryAt(
              skill.cooldown?.nextRetryAt ?? null,
              lang
            );
            const perAttemptForSkill = Math.min(
              questionsPerAttempt,
              skill.questionCount
            );

            return (
              <article
                key={skill.id}
                className="rmutp-card-3d group flex flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
              >
                <div>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center rounded-md bg-[var(--bg-elevated)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-secondary)]">
                        {lang === "en"
                          ? skill.category.name
                          : skill.category.nameTh || skill.category.name}
                      </span>
                      <span
                        className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                          skill.isCore
                            ? "border-[var(--border-strong)] bg-[var(--accent-soft)] text-[var(--text-primary)]"
                            : "border-indigo-200 bg-indigo-50 text-indigo-800"
                        }`}
                      >
                        {skill.isCore
                          ? t("ทักษะหลัก (Core)", "Core Tag")
                          : t("ทักษะเสริม (Peer)", "Peer Tag")}
                      </span>
                    </div>

                    {isOnCooldown ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700">
                        <Lock className="h-3.5 w-3.5" />
                        {t(
                          `Cooldown ${QUIZ_COOLDOWN_HOURS} ชม.`,
                          `Cooldown ${QUIZ_COOLDOWN_HOURS}h`
                        )}
                      </span>
                    ) : data.authenticated ? (
                      isVerified ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-800">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {t("ผ่านยืนยันแล้ว", "Quiz-Verified")}{" "}
                          {verifiedScore !== null ? `(${verifiedScore}%)` : ""}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-1 text-xs font-medium text-[var(--text-muted)]">
                          {t("ยังไม่ยืนยัน", "Not Verified")}
                        </span>
                      )
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border-strong)] bg-[var(--accent-soft)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)]">
                        <Sparkles className="h-3 w-3 text-[var(--accent-secondary)]" />
                        {t("อนุมัติอัตโนมัติ", "Auto-Approve")}
                      </span>
                    )}
                  </div>

                  <h2 className="mt-3 text-lg font-bold text-[var(--text-primary)]">
                    {lang === "en" ? skill.name : skill.nameTh || skill.name}
                  </h2>
                  <p className="text-xs font-medium text-[var(--accent-secondary)]">
                    {lang === "en" ? skill.nameTh || skill.slug : skill.name}
                  </p>
                  <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                    {skill.description}
                  </p>

                  {!isVerified && skill.matchingNote && (
                    <div className="mt-3 rounded-xl border border-[var(--border-strong)] bg-[var(--accent-soft)] p-2.5 text-[11px] leading-relaxed text-[var(--text-primary)]">
                      <span className="font-semibold">
                        {t("แลกเปลี่ยนทักษะเสริม: ", "Peer Exchange: ")}
                      </span>
                      {t(
                        skill.matchingNote,
                        "Non-core skills without a quiz bank can match right away via Tier 1 Portfolio & Peer Reviews on /match."
                      )}
                    </div>
                  )}
                </div>

                <div className="mt-5">
                  {/* Editorial 3-Column Spec Strip framed by Crisp Hairlines */}
                  <div className="rmutp-hairline h-px w-full bg-[var(--border-subtle)]" />
                  <div className="grid grid-cols-3 divide-x divide-[var(--border-subtle)] py-3 text-center">
                    <div className="px-1.5">
                      <div className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
                        {t("ข้อสอบ/รอบ", "Per Attempt")}
                      </div>
                      <div className="mt-0.5 text-sm font-semibold text-[var(--text-primary)]">
                        {hasQuestions
                          ? t(`${perAttemptForSkill} ข้อ`, `${perAttemptForSkill} Qs`)
                          : "—"}
                      </div>
                      <div className="text-[10px] text-[var(--text-muted)]">
                        {hasQuestions
                          ? t(`${timeLimitMin} นาที`, `${timeLimitMin} min`)
                          : t("Portfolio", "Portfolio")}
                      </div>
                    </div>

                    <div className="px-1.5">
                      <div className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
                        {t("คลังทั้งหมด", "Total Bank")}
                      </div>
                      <div className="mt-0.5 text-sm font-semibold text-[var(--text-primary)]">
                        {hasQuestions
                          ? t(`${skill.questionCount} ข้อ`, `${skill.questionCount} Qs`)
                          : t("พอร์ต", "Tier 1")}
                      </div>
                      <div className="text-[10px] text-[var(--text-muted)]">
                        {hasQuestions
                          ? t(`สำรอง ${skill.reserveCount}`, `${skill.reserveCount} reserve`)
                          : t("จับคู่ได้ทันที", "Direct Match")}
                      </div>
                    </div>

                    <div className="px-1.5">
                      <div className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
                        {t("เกณฑ์ผ่าน", "Pass Mark")}
                      </div>
                      <div className="mt-0.5 text-sm font-semibold text-teal-600">
                        &ge; {passThreshold}%
                      </div>
                      <div className="inline-flex items-center justify-center gap-0.5 text-[10px] text-[var(--text-muted)]">
                        <Users className="h-2.5 w-2.5" />
                        <span>
                          {t(
                            `${skill.verifiedMentorCount} ผ่านแล้ว`,
                            `${skill.verifiedMentorCount} verified`
                          )}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="rmutp-hairline h-px w-full bg-[var(--border-subtle)]" />

                  {skill.latestAttempt && (
                    <div className="mt-3 flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-1.5 text-[11px] text-[var(--text-secondary)]">
                      <span>
                        {t("ผลล่าสุด:", "Latest:")}{" "}
                        <strong className="text-[var(--text-primary)]">
                          {skill.latestAttempt.scorePercent}%
                        </strong>
                      </span>
                      <span
                        className={
                          skill.latestAttempt.passed
                            ? "font-semibold text-teal-700"
                            : "font-semibold text-rose-700"
                        }
                      >
                        {skill.latestAttempt.passed
                          ? t("ผ่านเกณฑ์", "PASSED")
                          : t("ยังไม่ผ่าน", "NOT PASSED")}
                      </span>
                    </div>
                  )}

                  {isOnCooldown && (
                    <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] text-rose-800">
                      <div className="flex items-center gap-1.5 font-semibold">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                        <span>
                          {t(
                            `ติด Cooldown ${QUIZ_COOLDOWN_HOURS} ชม. (ไม่ผ่าน ${skill.cooldown?.failedCountInWindow}/${QUIZ_MAX_FAILED_ATTEMPTS_PER_WINDOW} ครั้ง)`,
                            `Cooldown ${QUIZ_COOLDOWN_HOURS}h active (${skill.cooldown?.failedCountInWindow}/${QUIZ_MAX_FAILED_ATTEMPTS_PER_WINDOW} failed)`
                          )}
                        </span>
                      </div>
                      {nextRetryFormatted && (
                        <p className="mt-0.5 text-[11px] text-rose-700">
                          {t(
                            `ทำแบบทดสอบได้อีกครั้ง: ${nextRetryFormatted}`,
                            `Retry available at: ${nextRetryFormatted}`
                          )}
                        </p>
                      )}
                    </div>
                  )}

                  {!isOnCooldown &&
                    skill.cooldown &&
                    skill.cooldown.failedCountInWindow > 0 &&
                    hasQuestions && (
                      <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-[11px] text-amber-800">
                        {t(
                          `ไม่ผ่านแล้ว ${skill.cooldown.failedCountInWindow}/${QUIZ_MAX_FAILED_ATTEMPTS_PER_WINDOW} ครั้งใน ${QUIZ_COOLDOWN_HOURS} ชม. (หากไม่ผ่านอีกจะติด Cooldown ${QUIZ_COOLDOWN_HOURS} ชม.)`,
                          `${skill.cooldown.failedCountInWindow}/${QUIZ_MAX_FAILED_ATTEMPTS_PER_WINDOW} failed attempts in ${QUIZ_COOLDOWN_HOURS}h (next fail triggers ${QUIZ_COOLDOWN_HOURS}h cooldown)`
                        )}
                      </div>
                    )}

                  <div className="mt-4 flex items-center gap-2">
                    {isOnCooldown ? (
                      <span className="inline-flex flex-1 cursor-not-allowed items-center justify-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700">
                        <Lock className="h-3.5 w-3.5" />
                        <span>
                          {nextRetryFormatted
                            ? t(
                                `Cooldown ถึง ${nextRetryFormatted}`,
                                `Cooldown until ${nextRetryFormatted}`
                              )
                            : t(
                                `ติด Cooldown ${QUIZ_COOLDOWN_HOURS} ชม.`,
                                `Cooldown ${QUIZ_COOLDOWN_HOURS}h`
                              )}
                        </span>
                      </span>
                    ) : hasQuestions ? (
                      <>
                        <Link
                          href={`/quiz/${skill.slug}`}
                          className={`group/btn inline-flex flex-1 items-center justify-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-semibold ${
                            isVerified
                              ? "rmutp-btn-pop border border-teal-300 bg-teal-50 text-teal-900 hover:bg-teal-100"
                              : "rmutp-btn-gold"
                          }`}
                        >
                          <Play className="h-3.5 w-3.5 transition-transform group-hover/btn:scale-110" />
                          <span>
                            {isVerified
                              ? t("สอบอัปคะแนน", "Retake Quiz")
                              : t(
                                  `เริ่มทำแบบทดสอบ (${perAttemptForSkill} ข้อ)`,
                                  `Start Quiz (${perAttemptForSkill} Qs)`
                                )}
                          </span>
                        </Link>
                        <Link
                          href={`/quiz/${skill.slug}`}
                          aria-label={t(
                            `เริ่มทำแบบทดสอบ ${skill.name}`,
                            `Start ${skill.name} quiz`
                          )}
                          title={t(
                            `เริ่มทำแบบทดสอบ (${perAttemptForSkill} ข้อ • ${timeLimitMin} นาที)`,
                            `Start Quiz (${perAttemptForSkill} Qs • ${timeLimitMin} min)`
                          )}
                          className="rmutp-circle-arrow shrink-0"
                        >
                          <ArrowUpRight className="h-4 w-4" />
                        </Link>
                      </>
                    ) : skill.canMatchWithoutQuiz ? (
                      <>
                        <Link
                          href={`/match?skill=${skill.slug}`}
                          className="rmutp-btn-gold inline-flex flex-1 items-center justify-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-semibold"
                        >
                          <FolderGit2 className="h-3.5 w-3.5" />
                          <span>
                            {t(
                              "จับคู่ด้วย Portfolio",
                              "Match via Portfolio"
                            )}
                          </span>
                        </Link>
                        <Link
                          href={`/match?skill=${skill.slug}`}
                          aria-label={t(
                            `ค้นหาติวเตอร์ ${skill.name}`,
                            `Find ${skill.name} mentors`
                          )}
                          className="rmutp-circle-arrow shrink-0"
                        >
                          <ArrowUpRight className="h-4 w-4" />
                        </Link>
                      </>
                    ) : (
                      <span className="inline-flex flex-1 cursor-not-allowed items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 py-2.5 text-xs font-medium text-[var(--text-muted)]">
                        {t("กำลังเพิ่มคลังข้อสอบ", "Quiz Bank Coming Soon")}
                      </span>
                    )}
                  </div>

                  <div className="mt-2.5 flex items-center justify-between text-[11px]">
                    <span className="text-[var(--text-muted)]">
                      {hasQuestions
                        ? t(
                            `เวลาจำกัด ${timeLimitMin} นาที • Server-Locked`,
                            `${timeLimitMin}-min server-locked timer`
                          )
                        : t(
                            "พร้อมแลกเปลี่ยนผ่าน Tier 1 Portfolio",
                            "Ready via Tier 1 Portfolio"
                          )}
                    </span>
                    <Link
                      href={`/match?skill=${skill.slug}`}
                      className="inline-flex items-center gap-0.5 font-semibold text-[var(--accent-secondary)] hover:underline"
                    >
                      <span>{t("หาติวเตอร์", "Find Mentor")}</span>
                      <ArrowUpRight className="h-3 w-3" />
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {/* Rule Explanation + Recent Attempts */}
      {!loading && !error && data && (
        <section className="mt-8 grid gap-6 lg:grid-cols-12">
          <div className="rmutp-card-3d rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 lg:col-span-5">
            <span className="rmutp-eyebrow inline-flex items-center gap-1.5">
              <BookOpen className="h-3.5 w-3.5" />
              <span>{t("SCORING ARCHITECTURE", "SCORING ARCHITECTURE")}</span>
            </span>
            <h2 className="rmutp-heading-editorial mt-1 text-lg text-[var(--text-primary)]">
              <span className="font-light">
                {t("เกณฑ์การให้คะแนนและ ", "Grading Criteria & ")}
              </span>
              <span className="font-semibold">
                {t("Anti-Farming Rules", "Anti-Farming Rules")}
              </span>
            </h2>
            <div className="rmutp-hairline my-3.5" />
            <ul className="space-y-2.5 text-xs leading-relaxed text-[var(--text-secondary)]">
              <li className="flex items-start gap-2">
                <span className="mt-1.5 inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent-secondary)]" />
                <span>
                  <strong className="text-[var(--text-primary)]">
                    {t(
                      "Single Choice (1 คะแนน):",
                      "Single Choice (1 pt):"
                    )}
                  </strong>{" "}
                  {t(
                    "เลือกคำตอบที่ถูกต้องที่สุดเพียง 1 ข้อ",
                    "Choose the single best answer."
                  )}
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-1.5 inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent-secondary)]" />
                <span>
                  <strong className="text-[var(--text-primary)]">
                    {t(
                      "Multi Choice (1 คะแนน • สูงสุด 4 ข้อ/รอบ):",
                      "Multi Choice (1 pt • up to 4/attempt):"
                    )}
                  </strong>{" "}
                  {t(
                    "เลือกคำตอบที่ถูกต้องครบทุกตัวเลือกที่กำหนด",
                    "Select every correct option that applies."
                  )}
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-1.5 inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent-secondary)]" />
                <span>
                  <strong className="text-[var(--text-primary)]">
                    {t(
                      "Concept Matching (คะแนนตามสัดส่วน • สูงสุด 4 ข้อ/รอบ):",
                      "Concept Matching (Proportional • up to 4/attempt):"
                    )}
                  </strong>{" "}
                  {t(
                    "จับคู่แนวคิดด้านซ้ายกับคำอธิบายด้านขวาให้ถูกต้อง",
                    "Match each left concept with its right description."
                  )}
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-1.5 inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-teal-600" />
                <span>
                  <strong className="text-[var(--text-primary)]">
                    {t(
                      `Auto-Approve ≥ ${passThreshold}%:`,
                      `Auto-Approve ≥ ${passThreshold}%:`
                    )}
                  </strong>{" "}
                  {t(
                    "เมื่อคะแนนรวมถึงเกณฑ์ ระบบจะอัปเดตสกิล TEACH ของคุณเป็น Quiz-Verified และได้รับโบนัสคะแนนจับคู่สูงสุด +20 คะแนนทันที",
                    "Meeting the threshold automatically upgrades your TEACH skill to Quiz-Verified and awards up to +20 matching bonus points."
                  )}
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-1.5 inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-500" />
                <span>
                  <strong className="text-[var(--text-primary)]">
                    {t(
                      "Anti-Farming & Tier 1 Fallback:",
                      "Anti-Farming & Tier 1 Fallback:"
                    )}
                  </strong>{" "}
                  {t(
                    `สุ่ม ${questionsPerAttempt} ข้อจากคลัง ${sampleBankCount} ข้อ (สำรอง ${sampleReserveCount} ข้อ) ล็อกเวลา ${timeLimitMin} นาทีบน Server ซ่อนเฉลยเมื่อไม่ผ่าน และจำกัดไม่ผ่าน ${QUIZ_MAX_FAILED_ATTEMPTS_PER_WINDOW} ครั้ง/${QUIZ_COOLDOWN_HOURS} ชม. ส่วน Peer Tag ที่ไม่มีข้อสอบสามารถจับคู่ผ่าน Portfolio-Declared ได้ทันที`,
                    `Draws ${questionsPerAttempt} of ${sampleBankCount} questions (${sampleReserveCount} reserve), locks a ${timeLimitMin}-min server timer, hides answer keys on fail, and caps retries at ${QUIZ_MAX_FAILED_ATTEMPTS_PER_WINDOW} fails/${QUIZ_COOLDOWN_HOURS}h. Peer tags without a quiz support instant Portfolio-Declared matching.`
                  )}
                </span>
              </li>
            </ul>
          </div>

          <div className="rmutp-card-3d rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 lg:col-span-7">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <span className="rmutp-eyebrow">
                  {t("ATTEMPT HISTORY", "ATTEMPT HISTORY")}
                </span>
                <h2 className="rmutp-heading-editorial mt-1 text-lg text-[var(--text-primary)]">
                  <span className="font-light">
                    {t("ประวัติการทำแบบทดสอบ ", "Your Recent ")}
                  </span>
                  <span className="font-semibold">
                    {t("ล่าสุดของคุณ", "Quiz Attempts")}
                  </span>
                </h2>
              </div>
              <Link
                href="/profile"
                className="group/prof inline-flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)] hover:text-[var(--accent-secondary)]"
              >
                <span>{t("จัดการโปรไฟล์", "Manage Profile")}</span>
                <span className="rmutp-circle-arrow !h-8 !w-8 !min-h-8 !min-w-8">
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </span>
              </Link>
            </div>
            <div className="rmutp-hairline my-3.5" />

            {!data.authenticated ? (
              <p className="mt-4 rounded-xl border border-dashed border-[var(--border-subtle)] p-6 text-center text-xs text-[var(--text-muted)]">
                {t(
                  "เข้าสู่ระบบเพื่อดูประวัติการทำแบบทดสอบและสถานะ Verified Skill ของคุณ",
                  "Sign in to view your quiz history and Verified Skill status."
                )}
              </p>
            ) : data.recentAttempts.length === 0 ? (
              <p className="mt-4 rounded-xl border border-dashed border-[var(--border-subtle)] p-6 text-center text-xs text-[var(--text-muted)]">
                {t(
                  "ยังไม่มีประวัติการทำแบบทดสอบ เลือกทักษะด้านบนเพื่อเริ่มทดสอบยืนยันสกิลได้เลย!",
                  "No quiz attempts yet. Choose a skill above to start your verification!"
                )}
              </p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                      <th className="pb-2 font-semibold">
                        {t("ทักษะ", "Skill")}
                      </th>
                      <th className="pb-2 font-semibold">
                        {t("คะแนน", "Score")}
                      </th>
                      <th className="pb-2 font-semibold">
                        {t("ผลลัพธ์", "Result")}
                      </th>
                      <th className="pb-2 font-semibold">
                        {t("เวลาที่ใช้", "Duration")}
                      </th>
                      <th className="pb-2 font-semibold">
                        {t("ส่งคำตอบเมื่อ", "Submitted")}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {data.recentAttempts.map((attempt) => (
                      <tr
                        key={attempt.id}
                        className="text-[var(--text-secondary)]"
                      >
                        <td className="py-2.5 pr-3 font-medium text-[var(--text-primary)]">
                          <Link
                            href={`/quiz/${attempt.skillTag.slug}`}
                            className="hover:text-[var(--accent-secondary)] hover:underline"
                          >
                            {lang === "en"
                              ? attempt.skillTag.name
                              : attempt.skillTag.nameTh || attempt.skillTag.name}
                          </Link>
                        </td>
                        <td className="py-2.5 pr-3 font-bold text-[var(--text-primary)]">
                          {attempt.scorePercent}%
                        </td>
                        <td className="py-2.5 pr-3">
                          {attempt.passed ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-teal-800">
                              <CheckCircle2 className="h-3 w-3" />
                              {t("อนุมัติอัตโนมัติ", "Auto-Approved")}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                              <XCircle className="h-3 w-3" />
                              {t(
                                `ต่ำกว่า ${passThreshold}%`,
                                `Below ${passThreshold}%`
                              )}
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 pr-3 text-[var(--text-muted)]">
                          {formatDuration(attempt.durationSec, t)}
                        </td>
                        <td className="py-2.5 text-[var(--text-muted)]">
                          {new Date(attempt.submittedAt).toLocaleString(
                            lang === "en" ? "en-US" : "th-TH",
                            {
                              dateStyle: "short",
                              timeStyle: "short",
                            }
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
