"use client";

import Link from "next/link";
import {
  ArrowRight,
  Award,
  BookOpenCheck,
  CalendarCheck2,
  CheckCircle2,
  Clock,
  FolderGit2,
  GraduationCap,
  Layers,
  MessageSquareText,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Users,
  Vote,
} from "lucide-react";
import { usePreferences } from "@/components/PreferencesProvider";
import {
  QUIZ_COOLDOWN_HOURS,
  QUIZ_MAX_FAILED_ATTEMPTS_PER_WINDOW,
  QUIZ_PASS_THRESHOLD,
  QUIZ_QUESTIONS_PER_ATTEMPT,
  QUIZ_TIME_LIMIT_SEC,
  type SkillTrustTierEvaluation,
} from "@/lib/rules";
import {
  ACADEMIC_INTEGRITY_PLEDGE,
  AVAILABILITY_SLOTS,
  BRAND_NAME,
  SKILL_REQUEST_ADMIN_THRESHOLD,
} from "@/lib/skills";

export interface HomeStatsData {
  verifiedMentorsCount: number;
  skillsCount: number;
  qnaPostsCount: number;
  completedSessionsCount: number;
  pendingSkillRequestsCount: number;
}

export interface HomePendingSkillRequestItem {
  id: string;
  displayName: string;
  nameTh: string | null;
  categoryName: string;
  categoryNameTh: string | null;
  requestCount: number;
}

export interface HomeSkillTagItem {
  id: string;
  slug: string;
  name: string;
  nameTh: string | null;
  description: string;
  isCore: boolean;
  categoryName: string;
  categoryNameTh: string | null;
  verifiedMentorCount: number;
  quizQuestionCount: number;
}

export interface HomeMentorSkillItem {
  id: string;
  skillSlug: string;
  skillName: string;
  skillNameTh: string | null;
  isVerified: boolean;
  verifiedScore: number | null;
  trustTier: SkillTrustTierEvaluation;
}

export interface HomeTopMentorItem {
  id: string;
  displayName: string;
  major: string;
  yearLevel: number;
  bio: string;
  preferredMode: "ONLINE" | "ONSITE" | "BOTH";
  slots: string[];
  avgRating: number;
  punctualityScore: number;
  reviewCount: number;
  primaryTrustTier: SkillTrustTierEvaluation | null;
  primarySkillSlug: string;
  skills: HomeMentorSkillItem[];
}

export interface HomeClientProps {
  isLoggedIn: boolean;
  stats: HomeStatsData;
  pendingSkillRequests: HomePendingSkillRequestItem[];
  skillTags: HomeSkillTagItem[];
  topMentors: HomeTopMentorItem[];
}

function getTrustTierBadgeClass(tier: SkillTrustTierEvaluation): string {
  if (tier.tier === "PEER_PROVEN") {
    return "border-emerald-300 bg-emerald-50 text-emerald-900";
  }
  if (tier.tier === "QUIZ_VERIFIED") {
    return "border-teal-200 bg-teal-50 text-teal-800";
  }
  if (tier.label === "Portfolio-Declared") {
    return "border-[var(--border-strong)] bg-[var(--accent-soft)] text-[var(--text-primary)]";
  }
  return "border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]";
}

function TrustTierIcon({ tier }: { tier: SkillTrustTierEvaluation["tier"] }) {
  if (tier === "PEER_PROVEN") {
    return <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-700" />;
  }
  if (tier === "QUIZ_VERIFIED") {
    return <Award className="h-3.5 w-3.5 shrink-0 text-teal-700" />;
  }
  return <FolderGit2 className="h-3.5 w-3.5 shrink-0 text-[var(--accent-secondary)]" />;
}

export default function HomeClient({
  isLoggedIn,
  stats,
  pendingSkillRequests,
  skillTags,
  topMentors,
}: HomeClientProps) {
  const { lang, t } = usePreferences();

  const quizTimeMinutes = Math.round(QUIZ_TIME_LIMIT_SEC / 60);
  const quizQuestionsPerAttempt = QUIZ_QUESTIONS_PER_ATTEMPT;
  const maxBankSize = skillTags.reduce(
    (max, tag) => Math.max(max, tag.quizQuestionCount),
    0
  );
  const displayBankCount = maxBankSize >= quizQuestionsPerAttempt ? maxBankSize : 30;
  const displayReserveCount = Math.max(0, displayBankCount - quizQuestionsPerAttempt);

  const statCards = [
    {
      labelTh: "พี่ติวเตอร์ที่ผ่านการยืนยันสกิล",
      labelEn: "Verified Mentors",
      value: stats.verifiedMentorsCount,
      icon: Users,
      tone: "border-[var(--border-strong)] bg-[var(--accent-soft)] text-[var(--accent-secondary)]",
    },
    {
      labelTh: "ทักษะมาตรฐานในระบบ",
      labelEn: "Standardized Skills",
      value: stats.skillsCount,
      icon: Award,
      tone: "border-teal-200 bg-teal-50 text-teal-700",
    },
    {
      labelTh: "กระทู้ถาม-ตอบเพื่อการเรียนรู้",
      labelEn: "Q&A Threads",
      value: stats.qnaPostsCount,
      icon: MessageSquareText,
      tone: "border-indigo-200 bg-indigo-50 text-indigo-700",
    },
    {
      labelTh: "เซสชันติวที่สำเร็จแล้ว",
      labelEn: "Completed Sessions",
      value: stats.completedSessionsCount,
      icon: CalendarCheck2,
      tone: "border-emerald-200 bg-emerald-50 text-emerald-700",
    },
  ];

  const formatMode = (mode: "ONLINE" | "ONSITE" | "BOTH") => {
    if (mode === "ONLINE") return t("ออนไลน์", "Online");
    if (mode === "ONSITE") return t("ออนไซต์", "On-site");
    return t("ออนไลน์ / ออนไซต์", "Online & On-site");
  };

  const formatSlotLabel = (slotId: string) => {
    const slot = AVAILABILITY_SLOTS.find((item) => item.id === slotId);
    if (!slot) return slotId;
    return lang === "en" ? slot.label : slot.labelTh;
  };

  return (
    <div className="mx-auto max-w-7xl space-y-10 px-4 py-8 sm:px-6 sm:py-10">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-[var(--border-subtle)] bg-gradient-to-br from-[var(--bg-surface)] via-[var(--bg-surface)] to-[var(--accent-soft)] p-6 shadow-[var(--card-shadow)] sm:p-10">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-violet-500/15 blur-3xl"
        />
        <div className="relative grid gap-8 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-8">
            <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--accent-soft)] px-3.5 py-1 text-xs font-semibold text-[var(--text-primary)]">
              <GraduationCap className="h-4 w-4 text-[var(--accent-secondary)]" />
              <span>
                {t(
                  "ระบบแลกเปลี่ยนทักษะ CS มทร.พระนคร (Peer Skill Exchange)",
                  "RMUTP Computer Science Peer Skill Exchange"
                )}
              </span>
            </div>

            <h1 className="mt-4 text-3xl font-bold tracking-tight text-[var(--text-primary)] sm:text-4xl lg:text-5xl">
              {BRAND_NAME}
            </h1>
            <p className="mt-3 max-w-2xl text-base leading-relaxed text-[var(--text-secondary)] sm:text-lg">
              {t(
                "แพลตฟอร์มแลกเปลี่ยนทักษะและจับคู่พี่สอนน้องสำหรับนักศึกษาวิทยาการคอมพิวเตอร์ มทร.พระนคร ทดสอบยืนยันสกิลอัตโนมัติ จับคู่ตามเวลาว่างจริง (หลัง 19:00 น. และเสาร์–อาทิตย์) และนัดติวทั้งออนไลน์และออนไซต์",
                "A peer-to-peer skill exchange and mentoring platform for RMUTP Computer Science students — automated skill verification quizzes, real availability matching (evenings after 19:00 & weekends), and safe online or on-site sessions."
              )}
            </p>

            {/* Academic Integrity Pledge */}
            <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50/90 p-4 text-xs leading-relaxed text-amber-950 sm:text-sm">
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
                <div>
                  <span className="font-bold">
                    {t(
                      "นโยบายความซื่อสัตย์ทางวิชาการ (Learning-Only Pledge):",
                      "Academic Integrity Policy (Learning-Only Pledge):"
                    )}
                  </span>{" "}
                  {t(
                    "แลกเปลี่ยนความรู้เพื่อการเรียนรู้และแนะแนวเท่านั้น ไม่ใช่การรับจ้างทำการบ้านหรือทุจริตสอบ",
                    ACADEMIC_INTEGRITY_PLEDGE
                  )}
                </div>
              </div>
            </div>

            {/* Primary CTAs */}
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link
                href="/match"
                className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent-primary)] px-5 py-3 text-sm font-semibold text-white shadow-md shadow-violet-600/25 transition-colors hover:bg-[var(--accent-primary-hover)]"
              >
                <Search className="h-4 w-4" />
                <span>{t("ค้นหาและจับคู่ติวเตอร์", "Find & Match Mentors")}</span>
                <ArrowRight className="h-4 w-4" />
              </Link>

              <Link
                href="/quiz"
                className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--accent-soft)] px-5 py-3 text-sm font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--accent-soft-hover)]"
              >
                <Award className="h-4 w-4 text-[var(--accent-secondary)]" />
                <span>
                  {t(
                    `ทดสอบยืนยันสกิล (${quizQuestionsPerAttempt} ข้อ • ${quizTimeMinutes} นาที)`,
                    `Skill Quiz (${quizQuestionsPerAttempt} Qs • ${quizTimeMinutes} min)`
                  )}
                </span>
              </Link>

              {isLoggedIn ? (
                <Link
                  href="/profile"
                  className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 text-sm font-semibold text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                >
                  <span>
                    {t("จัดการโปรไฟล์ & สกิลของฉัน", "Manage Profile & Skills")}
                  </span>
                </Link>
              ) : (
                <Link
                  href="/register"
                  className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 text-sm font-semibold text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                >
                  <span>
                    {t(
                      "สมัครด้วยอีเมล @rmutp.ac.th",
                      "Sign Up with @rmutp.ac.th"
                    )}
                  </span>
                </Link>
              )}
            </div>
          </div>

          {/* Quick How-It-Works Card */}
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-5 shadow-xs lg:col-span-4">
            <h2 className="flex items-center gap-2 text-sm font-bold text-[var(--text-primary)]">
              <Sparkles className="h-4 w-4 text-[var(--accent-secondary)]" />
              <span>
                {t("เริ่มต้นแลกเปลี่ยนทักษะใน 3 ขั้น", "Get Started in 3 Steps")}
              </span>
            </h2>
            <ol className="mt-4 space-y-3.5 text-xs text-[var(--text-secondary)]">
              <li className="flex items-start gap-2.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--accent-primary)] text-[11px] font-bold text-white shadow-xs">
                  1
                </span>
                <div>
                  <p className="font-semibold text-[var(--text-primary)]">
                    {t(
                      "ยืนยันตัวตนด้วยอีเมล มทร.พระนคร",
                      "Verify Your RMUTP University Email"
                    )}
                  </p>
                  <p className="text-[var(--text-muted)]">
                    {t(
                      "รองรับ @mail.rmutp.ac.th และ @rmutp.ac.th พร้อมเลือกเวลาว่างที่สะดวก",
                      "Supports @mail.rmutp.ac.th and @rmutp.ac.th with real schedule slots."
                    )}
                  </p>
                </div>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-violet-600 to-fuchsia-600 text-[11px] font-bold text-white shadow-xs">
                  2
                </span>
                <div>
                  <p className="font-semibold text-[var(--text-primary)]">
                    {t(
                      "ทำแบบทดสอบสกิลรับ Verified Badge ทันที",
                      "Pass the Skill Quiz for an Instant Badge"
                    )}
                  </p>
                  <p className="text-[var(--text-muted)]">
                    {t(
                      `สุ่ม ${quizQuestionsPerAttempt} ข้อจากคลัง ${displayBankCount} ข้อ (สำรอง ${displayReserveCount} ข้อ) เวลา ${quizTimeMinutes} นาที ตรวจอัตโนมัติ (≥${QUIZ_PASS_THRESHOLD}% อนุมัติทันที)`,
                      `${quizQuestionsPerAttempt} questions from a ${displayBankCount}-question bank (${displayReserveCount} reserve) • ${quizTimeMinutes} min • auto-approved at ≥${QUIZ_PASS_THRESHOLD}%.`
                    )}
                  </p>
                </div>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--bg-elevated)] text-[11px] font-bold text-[var(--text-primary)] ring-1 ring-[var(--border-strong)]">
                  3
                </span>
                <div>
                  <p className="font-semibold text-[var(--text-primary)]">
                    {t(
                      "จับคู่ นัดติว และแชทในแอปอย่างปลอดภัย",
                      "Match, Schedule & Chat Safely In-App"
                    )}
                  </p>
                  <p className="text-[var(--text-muted)]">
                    {t(
                      "คำนวณคะแนนจับคู่โปร่งใส 100 คะแนน พร้อมเช็คอินและรีวิวหลังเรียน",
                      "Transparent 100-point match score with session check-ins and peer reviews."
                    )}
                  </p>
                </div>
              </li>
            </ol>
          </div>
        </div>
      </section>

      {/* Live DB Counts */}
      <section aria-label={t("สถิติแพลตฟอร์ม", "Platform Statistics")}>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {statCards.map((stat) => {
            const Icon = stat.icon;
            return (
              <div
                key={stat.labelEn}
                className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[var(--card-shadow)] transition-colors hover:border-[var(--border-strong)]"
              >
                <div className="flex items-center justify-between">
                  <span className={`rounded-xl border p-2.5 ${stat.tone}`}>
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
                    {stat.value}
                  </span>
                </div>
                <p className="mt-3 text-xs font-semibold text-[var(--text-primary)] sm:text-sm">
                  {t(stat.labelTh, stat.labelEn)}
                </p>
                <p className="text-[11px] text-[var(--text-muted)]">
                  {lang === "th" ? stat.labelEn : stat.labelTh}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Two-Tier Skills + 3-Tier Trust + Anti-Farming */}
      <section className="rounded-3xl border border-[var(--border-strong)] bg-gradient-to-br from-[var(--bg-surface)] via-[var(--bg-subtle)] to-[var(--accent-soft)] p-6 shadow-[var(--card-shadow)] sm:p-8">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--accent-soft)] px-3 py-1 text-xs font-semibold text-[var(--text-primary)]">
              <Layers className="h-3.5 w-3.5 text-[var(--accent-secondary)]" />
              <span>
                {t(
                  "ระบบทักษะ 2 ระดับ & ความน่าเชื่อถือ 3 ระดับ",
                  "Two-Tier Skills & 3-Tier Trust System"
                )}
              </span>
            </div>
            <h2 className="mt-3 text-xl font-bold tracking-tight text-[var(--text-primary)] sm:text-2xl">
              {t(
                "ระบุหัวข้อย่อยที่อยากเรียน เสนอโหวตทักษะใหม่ และยืนยันคุณภาพ 3 ระดับ",
                "Focused Sub-topics, Community Skill Requests & 3-Tier Mentor Trust"
              )}
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
              {t(
                "เปิดกว้างการแลกเปลี่ยนความรู้เฉพาะทางพร้อมระบบคัดกรองคุณภาพที่โปร่งใส: ระบุหัวข้อย่อยที่อยากเรียนได้ทันที โหวตเสนอทักษะใหม่จากความต้องการจริง และป้องกันการปั่นคะแนนแบบทดสอบด้วย Server-side Anti-Farming",
                "Flexible peer learning backed by transparent quality assurance: specify exact sub-topics you want to learn, vote on new community skill tags, and protect quiz integrity with server-side anti-farming."
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/request-skill"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-4 py-2.5 text-xs font-semibold text-white shadow-sm shadow-violet-600/20 transition-colors hover:bg-[var(--accent-primary-hover)]"
            >
              <Vote className="h-3.5 w-3.5" />
              <span>{t("เสนอ & โหวตทักษะใหม่", "Request & Vote Skills")}</span>
            </Link>
            <Link
              href="/match"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)]"
            >
              <Search className="h-3.5 w-3.5 text-[var(--accent-secondary)]" />
              <span>{t("จับคู่และระบุหัวข้อย่อย", "Match & Sub-topics")}</span>
            </Link>
          </div>
        </div>

        <div className="mt-6 grid gap-4 lg:grid-cols-3">
          {/* Card 1: Two-Tier Skills & Topic Requests */}
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
            <div className="flex items-center gap-2 text-sm font-bold text-[var(--text-primary)]">
              <Layers className="h-4 w-4 text-[var(--accent-secondary)]" />
              <span>{t("ทักษะ 2 ระดับ + หัวข้อย่อย", "Two-Tier Skills & Sub-topics")}</span>
            </div>
            <ul className="mt-3 space-y-2 text-xs leading-relaxed text-[var(--text-secondary)]">
              <li>
                <span className="font-semibold text-[var(--text-primary)]">
                  Core Tag:
                </span>{" "}
                {t(
                  `ทักษะหลักพร้อมคลังข้อสอบ ${displayBankCount} ข้อ อนุมัติอัตโนมัติ (≥ ${QUIZ_PASS_THRESHOLD}%)`,
                  `Core skills with ${displayBankCount}-question banks & auto-approval (≥ ${QUIZ_PASS_THRESHOLD}%).`
                )}
              </li>
              <li>
                <span className="font-semibold text-[var(--accent-secondary)]">
                  Peer Tag:
                </span>{" "}
                {t(
                  "ทักษะเสริมจับคู่สอน/เรียนผ่านพอร์ตโฟลิโอได้ทันทีโดยไม่ต้องรอข้อสอบ",
                  "Community peer skills matched via portfolio evidence without waiting for a quiz."
                )}
              </li>
              <li>
                {t("ระบุหัวข้อย่อยอยากเรียนได้ทันทีในหน้า ", "Specify exact sub-topics in ")}
                <Link
                  href="/match"
                  className="font-semibold text-[var(--accent-secondary)] hover:underline"
                >
                  /match
                </Link>
                {t(" และ ", " and ")}
                <Link
                  href="/request-skill"
                  className="font-semibold text-[var(--accent-secondary)] hover:underline"
                >
                  {t("โหวตเสนอทักษะใหม่", "vote on new skills")}
                </Link>{" "}
                {t(
                  `(≥ ${SKILL_REQUEST_ADMIN_THRESHOLD} โหวตส่งให้แอดมินพิจารณาเปิดแท็กถาวร)`,
                  `(≥ ${SKILL_REQUEST_ADMIN_THRESHOLD} votes sends it to Admin review).`
                )}
              </li>
            </ul>
          </div>

          {/* Card 2: 3-Tier Trust + Anti-Farming */}
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
            <div className="flex items-center gap-2 text-sm font-bold text-[var(--text-primary)]">
              <ShieldCheck className="h-4 w-4 text-emerald-700" />
              <span>
                {t(
                  "ความน่าเชื่อถือ 3 ระดับ & Anti-Farming",
                  "3-Tier Trust & Anti-Farming"
                )}
              </span>
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-900">
                <ShieldCheck className="h-3 w-3" />
                {t("Peer-Proven (รีวิวดี + ตรงเวลา)", "Peer-Proven Mentor")}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-[11px] font-semibold text-teal-800">
                <Award className="h-3 w-3" />
                {t("Quiz-Verified (ผ่านควิซ)", "Quiz-Verified")}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border-strong)] bg-[var(--accent-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-primary)]">
                <FolderGit2 className="h-3 w-3" />
                {t("Portfolio-Declared (มีพอร์ต)", "Portfolio-Declared")}
              </span>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-[var(--text-secondary)]">
              <strong className="text-[var(--text-primary)]">
                {t("แบบทดสอบ Anti-Farming:", "Anti-Farming Quiz Engine:")}
              </strong>{" "}
              {t(
                `สุ่ม ${quizQuestionsPerAttempt} ข้อจากคลัง ${displayBankCount} ข้อ (สำรอง ${displayReserveCount} ข้อ) ล็อกเวลา ${quizTimeMinutes} นาทีบน Server (ไม่ผ่านได้สูงสุด ${QUIZ_MAX_FAILED_ATTEMPTS_PER_WINDOW} ครั้ง/24 ชม. มิฉะนั้นติด Cooldown ${QUIZ_COOLDOWN_HOURS} ชม.) และซ่อนเฉลยเมื่อไม่ผ่าน`,
                `Draws ${quizQuestionsPerAttempt} questions from a ${displayBankCount}-question pool (${displayReserveCount} reserve) with a ${quizTimeMinutes}-min server timer (max ${QUIZ_MAX_FAILED_ATTEMPTS_PER_WINDOW} fails/24h before a ${QUIZ_COOLDOWN_HOURS}h cooldown) and hidden answers on failure.`
              )}
            </p>
          </div>

          {/* Card 3: Live Pending Skill Requests */}
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold text-[var(--text-primary)]">
                <Vote className="h-4 w-4 text-[var(--accent-secondary)]" />
                <span>
                  {t("ทักษะใหม่ที่กำลังรอโหวต", "Pending Skill Requests")}
                </span>
              </div>
              <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                {t(
                  `${stats.pendingSkillRequestsCount} คำขอรอโหวต`,
                  `${stats.pendingSkillRequestsCount} pending`
                )}
              </span>
            </div>

            {pendingSkillRequests.length === 0 ? (
              <p className="mt-3 rounded-xl border border-dashed border-[var(--border-subtle)] p-3 text-xs text-[var(--text-muted)]">
                {t(
                  "ยังไม่มีคำขอทักษะใหม่ที่รอโหวตในขณะนี้ — เสนอทักษะที่คุณสนใจได้ที่หน้าเสนอทักษะใหม่",
                  "No pending skill requests right now — propose a new skill on the Request Skill page!"
                )}
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {pendingSkillRequests.map((req) => (
                  <li
                    key={req.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-[var(--text-primary)]">
                        {req.displayName}
                      </p>
                      <p className="truncate text-[11px] text-[var(--text-muted)]">
                        {lang === "en"
                          ? req.categoryName
                          : req.nameTh || req.categoryNameTh || req.categoryName}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        req.requestCount >= SKILL_REQUEST_ADMIN_THRESHOLD
                          ? "border border-emerald-200 bg-emerald-50 text-emerald-800"
                          : "border border-[var(--border-strong)] bg-[var(--accent-soft)] text-[var(--text-primary)]"
                      }`}
                    >
                      {req.requestCount}/{SKILL_REQUEST_ADMIN_THRESHOLD}{" "}
                      {t("โหวต", "votes")}
                    </span>
                  </li>
                ))}
              </ul>
            )}

            <div className="mt-3 flex items-center justify-between border-t border-[var(--border-subtle)] pt-2.5 text-[11px]">
              <Link
                href="/request-skill"
                className="font-semibold text-[var(--accent-secondary)] hover:underline"
              >
                {t("ไปโหวต / เสนอทักษะ →", "Vote / Request Skill →")}
              </Link>
              <Link
                href="/match"
                className="font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:underline"
              >
                {t("ค้นหาใน /match", "Browse /match")}
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Core & Peer Standardized Skills Grid */}
      <section>
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-xl font-bold text-[var(--text-primary)] sm:text-2xl">
              {t(
                "หมวดหมู่ทักษะมาตรฐาน (Core & Peer Skill Tags)",
                "Standardized Skill Tags (Core & Peer)"
              )}
            </h2>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              {t(
                "เลือกทักษะระดับ Core Tag หรือ Peer Tag ที่อยากเรียนรู้เพื่อจับคู่ติวเตอร์ หรือทดสอบเพื่อรับ Quiz-Verified Badge",
                "Pick a Core or Peer skill tag to find compatible mentors or pass the verification quiz for a Quiz-Verified Badge."
              )}
            </p>
          </div>
          <Link
            href="/quiz"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-secondary)] hover:underline sm:text-sm"
          >
            <span>{t("ดูศูนย์ทดสอบทั้งหมด", "View All Skill Quizzes")}</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {skillTags.map((tag) => (
            <div
              key={tag.id}
              className="flex flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[var(--card-shadow)] transition-all hover:border-[var(--border-strong)]"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <span className="rounded-full bg-[var(--bg-elevated)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
                    {t(tag.categoryNameTh || tag.categoryName, tag.categoryName)}
                  </span>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                      tag.isCore
                        ? "border-[var(--border-strong)] bg-[var(--accent-soft)] text-[var(--text-primary)]"
                        : "border-indigo-200 bg-indigo-50 text-indigo-800"
                    }`}
                  >
                    {tag.isCore ? "Core Tag" : "Peer Tag"}
                  </span>
                </div>

                <div className="mt-2.5 flex items-center justify-between gap-2">
                  <h3 className="text-base font-bold text-[var(--text-primary)]">
                    {tag.name}
                  </h3>
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                    <CheckCircle2 className="h-3 w-3" />
                    {tag.verifiedMentorCount} {t("ติวเตอร์", "Mentors")}
                  </span>
                </div>
                {tag.nameTh && (
                  <p className="text-xs font-medium text-[var(--accent-secondary)]">
                    {tag.nameTh}
                  </p>
                )}
                <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[var(--text-muted)]">
                  {tag.description}
                </p>
              </div>

              <div className="mt-4 flex items-center gap-2 border-t border-[var(--border-subtle)] pt-3">
                <Link
                  href={`/match?skill=${tag.slug}`}
                  className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-[var(--accent-primary)] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--accent-primary-hover)]"
                >
                  <Search className="h-3.5 w-3.5" />
                  <span>{t("หาติวเตอร์", "Find Mentor")}</span>
                </Link>
                {tag.quizQuestionCount > 0 ? (
                  <Link
                    href={`/quiz/${tag.slug}`}
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--accent-soft)]"
                  >
                    <BookOpenCheck className="h-3.5 w-3.5 text-teal-600" />
                    <span>
                      {t(
                        `ทดสอบ (${Math.min(quizQuestionsPerAttempt, tag.quizQuestionCount)})`,
                        `Quiz (${Math.min(quizQuestionsPerAttempt, tag.quizQuestionCount)})`
                      )}
                    </span>
                  </Link>
                ) : (
                  <Link
                    href={!tag.isCore ? `/match?skill=${tag.slug}` : "/quiz"}
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-[var(--border-strong)] bg-[var(--accent-soft)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--accent-soft-hover)]"
                  >
                    <span>
                      {!tag.isCore
                        ? t("จับคู่พอร์ต", "Portfolio Match")
                        : t("ดูควิซ", "View Quizzes")}
                    </span>
                  </Link>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Top Mentors with 3-Tier Trust Preview */}
      <section>
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-xl font-bold text-[var(--text-primary)] sm:text-2xl">
              {t(
                "พี่ติวเตอร์แนะนำตามระดับความน่าเชื่อถือ (Top Mentors • 3-Tier Trust)",
                "Top Mentors by 3-Tier Trust"
              )}
            </h2>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              {t(
                "แสดงระดับความน่าเชื่อถือ 3 ระดับ: Peer-Proven Mentor, Quiz-Verified และ Portfolio-Declared",
                "Three transparent trust tiers: Peer-Proven Mentor, Quiz-Verified, and Portfolio-Declared."
              )}
            </p>
          </div>
          <Link
            href="/match"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-secondary)] hover:underline sm:text-sm"
          >
            <span>
              {t("จับคู่ตามเวลาว่างของคุณ", "Match by Your Availability")}
            </span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {topMentors.length === 0 ? (
          <div className="mt-5 rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center text-sm text-[var(--text-muted)]">
            {t(
              "ยังไม่มีพี่ติวเตอร์ในขณะนี้ — เป็นคนแรกที่เพิ่มทักษะสอนหรือทำแบบทดสอบได้เลย!",
              "No mentors listed yet — be the first to add a teach skill or pass a verification quiz!"
            )}
          </div>
        ) : (
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            {topMentors.map((mentor) => (
              <div
                key={mentor.id}
                className="flex flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[var(--card-shadow)] transition-colors hover:border-[var(--border-strong)]"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-bold text-[var(--text-primary)]">
                          {mentor.displayName}
                        </h3>
                        {mentor.primaryTrustTier && (
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getTrustTierBadgeClass(
                              mentor.primaryTrustTier
                            )}`}
                            title={t(
                              mentor.primaryTrustTier.label,
                              mentor.primaryTrustTier.labelTh
                            )}
                          >
                            <TrustTierIcon tier={mentor.primaryTrustTier.tier} />
                            <span>
                              {t(
                                mentor.primaryTrustTier.labelTh,
                                mentor.primaryTrustTier.label
                              )}
                            </span>
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                        {mentor.major} •{" "}
                        {t(`ชั้นปีที่ ${mentor.yearLevel}`, `Year ${mentor.yearLevel}`)} •{" "}
                        {t("โหมด", "Mode")}{" "}
                        <span className="font-medium text-[var(--text-secondary)]">
                          {formatMode(mentor.preferredMode)}
                        </span>
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-2 text-xs">
                      <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 font-semibold text-amber-800">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                        {mentor.avgRating.toFixed(1)} ({mentor.reviewCount})
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border-strong)] bg-[var(--accent-soft)] px-2.5 py-1 font-semibold text-[var(--text-primary)]">
                        <Clock className="h-3.5 w-3.5 text-[var(--accent-secondary)]" />
                        {Math.round(mentor.punctualityScore)}%
                      </span>
                    </div>
                  </div>

                  {mentor.bio && (
                    <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                      {mentor.bio}
                    </p>
                  )}

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {mentor.skills.map((us) => (
                      <span
                        key={us.id}
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${getTrustTierBadgeClass(
                          us.trustTier
                        )}`}
                        title={`${us.trustTier.label} • ${us.trustTier.labelTh}`}
                      >
                        <TrustTierIcon tier={us.trustTier.tier} />
                        <span>
                          {lang === "th" && us.skillNameTh
                            ? `${us.skillName} (${us.skillNameTh})`
                            : us.skillName}
                        </span>
                        <span className="opacity-80">
                          • {t(us.trustTier.labelTh, us.trustTier.label)}
                          {us.isVerified && us.verifiedScore !== null
                            ? ` (${us.verifiedScore}%)`
                            : ""}
                        </span>
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-[var(--border-subtle)] pt-3">
                  <span className="text-[11px] text-[var(--text-muted)]">
                    {t(
                      `ว่าง ${mentor.slots.length} ช่วงเวลา (${
                        mentor.slots.slice(0, 2).map(formatSlotLabel).join(", ") ||
                        "นัดหมายยืดหยุ่น"
                      })`,
                      `${mentor.slots.length} slots available (${
                        mentor.slots.slice(0, 2).map(formatSlotLabel).join(", ") ||
                        "Flexible"
                      })`
                    )}
                  </span>
                  <Link
                    href={
                      mentor.primarySkillSlug
                        ? `/match?skill=${mentor.primarySkillSlug}`
                        : "/match"
                    }
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-secondary)] hover:underline"
                  >
                    <span>{t("ดูคะแนนจับคู่", "View Match Score")}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
