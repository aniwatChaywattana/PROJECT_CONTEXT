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
  Snowflake,
  Sparkles,
  Star,
  TreePine,
  Users,
  Vote,
  Zap,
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
  return (
    <FolderGit2 className="h-3.5 w-3.5 shrink-0 text-[var(--accent-secondary)]" />
  );
}

function getInitial(name: string): string {
  const trimmed = name.trim();
  return trimmed ? trimmed.charAt(0).toUpperCase() : "M";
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
  const displayBankCount =
    maxBankSize >= quizQuestionsPerAttempt ? maxBankSize : 30;
  const displayReserveCount = Math.max(
    0,
    displayBankCount - quizQuestionsPerAttempt
  );

  const spotlightMentor = topMentors[0] ?? null;

  const statCards = [
    {
      labelTh: "พี่ติวเตอร์ที่ผ่านการยืนยันสกิล",
      labelEn: "Verified Mentors",
      value: stats.verifiedMentorsCount,
      icon: Users,
      tone: "border-[var(--border-strong)] bg-[var(--accent-soft)] text-[var(--accent-secondary)]",
      accentBar: "from-violet-500 to-fuchsia-500",
    },
    {
      labelTh: "ทักษะมาตรฐานในระบบ",
      labelEn: "Standardized Skills",
      value: stats.skillsCount,
      icon: Award,
      tone: "border-teal-200 bg-teal-50 text-teal-700",
      accentBar: "from-teal-400 to-emerald-500",
    },
    {
      labelTh: "กระทู้ถาม-ตอบเพื่อการเรียนรู้",
      labelEn: "Q&A Threads",
      value: stats.qnaPostsCount,
      icon: MessageSquareText,
      tone: "border-indigo-200 bg-indigo-50 text-indigo-700",
      accentBar: "from-indigo-400 to-violet-500",
    },
    {
      labelTh: "เซสชันติวที่สำเร็จแล้ว",
      labelEn: "Completed Sessions",
      value: stats.completedSessionsCount,
      icon: CalendarCheck2,
      tone: "border-emerald-200 bg-emerald-50 text-emerald-700",
      accentBar: "from-emerald-400 to-teal-500",
    },
  ];

  const journeySteps = [
    {
      step: "01",
      icon: GraduationCap,
      iconTone:
        "bg-gradient-to-br from-violet-600 to-purple-600 text-white shadow-md shadow-violet-600/25",
      titleTh: "ยืนยันตัวตนด้วยอีเมล มทร.พระนคร",
      titleEn: "Verify Your RMUTP University Email",
      descTh:
        "รองรับ @mail.rmutp.ac.th และ @rmutp.ac.th พร้อมเลือกช่วงเวลาว่างจริงหลัง 19:00 น. และเสาร์–อาทิตย์",
      descEn:
        "Supports @mail.rmutp.ac.th and @rmutp.ac.th with real evening (after 19:00) & weekend availability slots.",
      pillTh: "Campus-Only • ปลอดภัย",
      pillEn: "Campus-Only • Verified",
      href: isLoggedIn ? "/profile" : "/register",
      ctaTh: isLoggedIn ? "ตั้งค่าเวลาว่าง" : "สมัครใช้งาน",
      ctaEn: isLoggedIn ? "Set Availability" : "Register Now",
    },
    {
      step: "02",
      icon: BookOpenCheck,
      iconTone:
        "bg-gradient-to-br from-fuchsia-600 to-violet-600 text-white shadow-md shadow-fuchsia-600/25",
      titleTh: "ทำแบบทดสอบสกิลรับ Verified Badge ทันที",
      titleEn: "Pass the Skill Quiz for an Instant Badge",
      descTh: `สุ่ม ${quizQuestionsPerAttempt} ข้อจากคลัง ${displayBankCount} ข้อ (สำรอง ${displayReserveCount} ข้อ) เวลา ${quizTimeMinutes} นาที ตรวจอัตโนมัติ (≥${QUIZ_PASS_THRESHOLD}% อนุมัติทันที)`,
      descEn: `${quizQuestionsPerAttempt} questions from a ${displayBankCount}-question bank (${displayReserveCount} reserve) • ${quizTimeMinutes} min • auto-approved at ≥${QUIZ_PASS_THRESHOLD}%.`,
      pillTh: `${quizQuestionsPerAttempt} ข้อ • Auto-Approve`,
      pillEn: `${quizQuestionsPerAttempt} Qs • Auto-Approve`,
      href: "/quiz",
      ctaTh: "เริ่มทำควิซ",
      ctaEn: "Explore Quizzes",
    },
    {
      step: "03",
      icon: CalendarCheck2,
      iconTone:
        "bg-gradient-to-br from-teal-500 to-emerald-600 text-white shadow-md shadow-emerald-600/25",
      titleTh: "จับคู่ นัดติว และแชทในแอปอย่างปลอดภัย",
      titleEn: "Match, Schedule & Chat Safely In-App",
      descTh:
        "คำนวณคะแนนจับคู่โปร่งใส 100 คะแนน พร้อมระบุหัวข้อย่อยที่อยากเรียน เช็คอิน และรีวิวหลังเรียน",
      descEn:
        "Transparent 100-point match score with custom sub-topics, session check-ins, and verified peer reviews.",
      pillTh: "100-Pt Match • In-App Chat",
      pillEn: "100-Pt Match • In-App Chat",
      href: "/match",
      ctaTh: "เริ่มจับคู่ติวเตอร์",
      ctaEn: "Match Mentors",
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
    <div className="mx-auto max-w-7xl space-y-12 px-4 py-6 sm:px-6 sm:py-10">
      {/* Floating Pop Top Banner Strip */}
      <div className="rmutp-banner-pop relative overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-glass)] px-4 py-3 backdrop-blur-md sm:px-5">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-1.5 bg-gradient-to-b from-violet-500 via-amber-400 to-emerald-500"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-300/60 to-transparent"
        />
        <div className="flex flex-wrap items-center justify-between gap-3 pl-2">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="rmutp-pill-pop relative inline-flex items-center gap-1.5 overflow-hidden rounded-full border border-amber-300 bg-amber-50 px-3 py-1 font-bold text-amber-900 shadow-xs ring-1 ring-amber-300/35">
              <Snowflake className="h-3.5 w-3.5 shrink-0 text-amber-600" />
              <span>
                {t(
                  "🎄 เทศกาลคริสต์มาส • RMUTP Winter Exchange",
                  "🎄 Christmas Edition • RMUTP Winter Exchange"
                )}
              </span>
            </span>

            <span className="rmutp-pill-pop inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 font-bold text-amber-900">
              <ShieldCheck className="h-3.5 w-3.5 text-amber-700" />
              <span>
                {t(
                  "Peer Mentoring Only • ความซื่อสัตย์ทางวิชาการ",
                  "Academic Integrity • Peer Mentoring Only"
                )}
              </span>
            </span>

            <span className="rmutp-pill-pop inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-1 font-semibold text-teal-800">
              <Zap className="h-3.5 w-3.5 text-teal-700" />
              <span>
                {t(
                  `ใหม่! ควิซยืนยันสกิล ${quizQuestionsPerAttempt} ข้อ • อนุมัติอัตโนมัติ ≥${QUIZ_PASS_THRESHOLD}%`,
                  `New! ${quizQuestionsPerAttempt}-Question Verified Quiz • Auto-Approve ≥${QUIZ_PASS_THRESHOLD}%`
                )}
              </span>
            </span>
          </div>

          <Link
            href="/request-skill"
            className="rmutp-pill-pop group inline-flex items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--accent-soft)] px-3 py-1 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--accent-soft-hover)]"
          >
            <Vote className="h-3.5 w-3.5 text-[var(--accent-secondary)] transition-transform duration-200 group-hover:-rotate-6" />
            <span>
              {t("เสนอ & โหวตทักษะใหม่", "Request & Vote New Skills")}
            </span>
            <ArrowRight className="h-3.5 w-3.5 text-[var(--accent-secondary)] transition-transform duration-200 group-hover:translate-x-1" />
          </Link>
        </div>
      </div>

      {/* Asymmetric Dimensional Hero */}
      <section className="rmutp-banner-pop relative overflow-hidden rounded-[2rem] border border-[var(--border-strong)] bg-gradient-to-br from-[var(--bg-surface)] via-[var(--bg-surface)] to-[var(--accent-soft)] p-6 sm:p-10 lg:p-12">
        {/* Top Festive Champagne-Gold & Royal Purple Specular Hairline */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-violet-600/80 via-amber-300/90 to-emerald-500/80"
        />
        {/* Ambient Layered Glows */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-violet-500/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-16 left-1/4 h-56 w-56 rounded-full bg-amber-300/12 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-28 left-1/3 h-72 w-72 rounded-full bg-fuchsia-500/12 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-1/4 top-1/2 h-48 w-48 rounded-full bg-emerald-400/10 blur-3xl"
        />

        {/* Subtle Dignified Frost, Snowflake & Pine-Star Corner Accents */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-5 top-5 hidden items-center gap-2 opacity-30 sm:flex"
        >
          <Sparkles className="h-4 w-4 text-amber-400" />
          <TreePine className="h-5 w-5 text-emerald-500" />
          <Snowflake className="h-6 w-6 text-[var(--accent-secondary)]" />
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-4 left-6 hidden items-center gap-1.5 opacity-25 lg:flex"
        >
          <Snowflake className="h-4 w-4 text-amber-400" />
          <Sparkles className="h-3.5 w-3.5 text-[var(--accent-secondary)]" />
        </div>

        <div className="relative grid gap-10 lg:grid-cols-12 lg:items-center">
          {/* Left Column: Expressive Typography & Tactile CTAs */}
          <div className="lg:col-span-7">
            <div className="flex flex-wrap items-center gap-4">
              {/* Official Rajamangala University Crest Showcase */}
              <div className="rmutp-crest-frame relative flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-[#ffffff] p-1.5 shadow-lg shadow-violet-950/20 ring-2 ring-amber-300/70 sm:h-20 sm:w-20">
                <img
                  src="/university-logo.jpg"
                  alt="University Crest"
                  className="h-full w-full rounded-xl object-contain"
                />
                <span
                  aria-hidden="true"
                  className="absolute -bottom-1.5 -right-1.5 flex h-6 w-6 items-center justify-center rounded-full border border-amber-300 bg-[var(--bg-surface)] text-amber-600 shadow-sm"
                >
                  <Snowflake className="h-3.5 w-3.5" />
                </span>
              </div>

              <div className="flex flex-col items-start gap-2">
                <div className="rmutp-pill-pop inline-flex items-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] shadow-xs">
                  <span className="flex h-2 w-2 rounded-full bg-emerald-500 ring-4 ring-emerald-500/20" />
                  <GraduationCap className="h-4 w-4 text-[var(--accent-secondary)]" />
                  <span>
                    {t(
                      "ระบบแลกเปลี่ยนทักษะ CS มทร.พระนคร (Peer Skill Exchange)",
                      "RMUTP Computer Science Peer Skill Exchange"
                    )}
                  </span>
                </div>

                <div className="inline-flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                    <Sparkles className="h-3 w-3 text-amber-600" />
                    <span>
                      {t(
                        "เทศกาลคริสต์มาส • RMUTP Festive Edition",
                        "Rajamangala Christmas Festive Edition"
                      )}
                    </span>
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                    <TreePine className="h-3 w-3 text-emerald-600" />
                    <span>{t("รุ่นพิเศษฤดูหนาว", "Winter Season")}</span>
                  </span>
                </div>
              </div>
            </div>

            <h1 className="mt-5 text-3xl font-extrabold leading-[1.12] tracking-tight text-[var(--text-primary)] sm:text-5xl">
              <span>{BRAND_NAME}</span>
              <span className="mt-1.5 block bg-gradient-to-r from-violet-500 via-purple-500 to-fuchsia-500 bg-clip-text text-xl font-bold text-transparent sm:text-2xl">
                {t(
                  "พี่สอนน้อง เพื่อนช่วยเพื่อน — เรียนรู้จริงแบบยืนยันสกิลได้",
                  "Student-to-Student Mentoring — Verified Skills, Real Schedules"
                )}
              </span>
            </h1>

            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
              {t(
                "แพลตฟอร์มแลกเปลี่ยนทักษะและจับคู่พี่สอนน้องสำหรับนักศึกษาวิทยาการคอมพิวเตอร์ มทร.พระนคร ทดสอบยืนยันสกิลอัตโนมัติ จับคู่ตามเวลาว่างจริง (หลัง 19:00 น. และเสาร์–อาทิตย์) และนัดติวทั้งออนไลน์และออนไซต์",
                "A peer-to-peer skill exchange and mentoring platform for RMUTP Computer Science students — automated skill verification quizzes, real availability matching (evenings after 19:00 & weekends), and safe online or on-site sessions."
              )}
            </p>

            {/* Academic Integrity Pledge */}
            <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50/90 p-4 text-xs leading-relaxed text-amber-950 shadow-xs sm:text-sm">
              <div className="flex items-start gap-2.5">
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border border-amber-300 bg-amber-100 text-amber-700">
                  <ShieldCheck className="h-4 w-4" />
                </span>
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

            {/* Primary & Secondary Tactile CTAs */}
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link
                href="/match"
                className="rmutp-btn-pop group inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[var(--accent-primary)] to-fuchsia-600 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-violet-600/25 hover:brightness-110"
              >
                <Search className="h-4 w-4 transition-transform duration-200 group-hover:scale-110" />
                <span>{t("ค้นหาและจับคู่ติวเตอร์", "Find & Match Mentors")}</span>
                <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
              </Link>

              <Link
                href="/quiz"
                className="rmutp-btn-pop group inline-flex items-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--accent-soft)] px-5 py-3 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--accent-soft-hover)]"
              >
                <Award className="h-4 w-4 text-[var(--accent-secondary)] transition-transform duration-200 group-hover:-rotate-12 group-hover:scale-110" />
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
                  className="rmutp-btn-pop group inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 text-sm font-semibold text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                >
                  <span>
                    {t("จัดการโปรไฟล์ & สกิลของฉัน", "Manage Profile & Skills")}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-1" />
                </Link>
              ) : (
                <Link
                  href="/register"
                  className="rmutp-btn-pop group inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 text-sm font-semibold text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                >
                  <span>
                    {t(
                      "สมัครด้วยอีเมล @rmutp.ac.th",
                      "Sign Up with @rmutp.ac.th"
                    )}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-1" />
                </Link>
              )}
            </div>
          </div>

          {/* Right Column: Layered Dimensional Showcase with Floating Pop-Out Cards */}
          <div className="relative lg:col-span-5">
            <div className="relative mx-auto max-w-md py-6 sm:px-3">
              {/* Decorative tilted backdrop plate */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-4 bottom-8 top-10 -rotate-2 rounded-3xl border border-[var(--border-strong)] bg-gradient-to-br from-violet-600/15 via-fuchsia-500/10 to-teal-400/15"
              />

              {/* Floating Pop Badge #1 (Top Right): 20 Qs • Auto-Approve */}
              <div className="rmutp-float relative z-20 mb-3 flex justify-end sm:absolute sm:-right-2 sm:top-0 sm:mb-0">
                <Link
                  href="/quiz"
                  className="rmutp-pill-pop inline-flex items-center gap-2 rounded-2xl border border-teal-200 bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-bold text-[var(--text-primary)] shadow-lg shadow-violet-950/15"
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-lg border border-teal-200 bg-teal-50 text-teal-700">
                    <BookOpenCheck className="h-3.5 w-3.5" />
                  </span>
                  <span className="leading-tight">
                    <span className="block text-[11px] font-bold text-teal-700">
                      {t(
                        `${quizQuestionsPerAttempt} ข้อ • Auto-Approve`,
                        `${quizQuestionsPerAttempt} Qs • Auto-Approve`
                      )}
                    </span>
                    <span className="block text-[10px] font-medium text-[var(--text-muted)]">
                      {t(
                        `คลัง ${displayBankCount} ข้อ • ผ่าน ≥${QUIZ_PASS_THRESHOLD}%`,
                        `${displayBankCount}-Q bank • Pass ≥${QUIZ_PASS_THRESHOLD}%`
                      )}
                    </span>
                  </span>
                </Link>
              </div>

              {/* Main Floating Showcase Card: Live Mentor Spotlight */}
              <div className="rmutp-card-3d relative z-10 overflow-hidden rounded-3xl border border-amber-300/55 bg-[var(--bg-surface)] p-5 shadow-xl ring-1 ring-amber-200/35 sm:mt-6">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-violet-500 via-amber-300 to-emerald-400 opacity-90"
                />
                <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--accent-secondary)]">
                    <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                    <span>
                      {t("พี่ติวเตอร์แนะนำวันนี้", "Live Mentor Spotlight")}
                    </span>
                    <Snowflake
                      aria-hidden="true"
                      className="h-3 w-3 text-amber-500/80"
                    />
                  </span>
                  <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                    {t(
                      `${stats.verifiedMentorsCount} ติวเตอร์ยืนยันแล้ว`,
                      `${stats.verifiedMentorsCount} Verified`
                    )}
                  </span>
                </div>

                {spotlightMentor ? (
                  <div className="mt-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-600 via-purple-600 to-fuchsia-600 text-base font-extrabold text-white shadow-md shadow-violet-600/25">
                          {getInitial(spotlightMentor.displayName)}
                        </div>
                        <div className="min-w-0">
                          <h2 className="truncate text-sm font-bold text-[var(--text-primary)] sm:text-base">
                            {spotlightMentor.displayName}
                          </h2>
                          <p className="truncate text-xs text-[var(--text-muted)]">
                            {spotlightMentor.major} •{" "}
                            {t(
                              `ปี ${spotlightMentor.yearLevel}`,
                              `Year ${spotlightMentor.yearLevel}`
                            )}
                          </p>
                        </div>
                      </div>

                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-800">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                        {spotlightMentor.avgRating.toFixed(1)}
                      </span>
                    </div>

                    {spotlightMentor.bio && (
                      <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                        {spotlightMentor.bio}
                      </p>
                    )}

                    {/* Spotlight Skills */}
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {spotlightMentor.skills.slice(0, 3).map((us) => (
                        <span
                          key={us.id}
                          className={`rmutp-pill-pop inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getTrustTierBadgeClass(
                            us.trustTier
                          )}`}
                        >
                          <TrustTierIcon tier={us.trustTier.tier} />
                          <span>{us.skillName}</span>
                          {us.isVerified && us.verifiedScore !== null && (
                            <span className="opacity-80">
                              {us.verifiedScore}%
                            </span>
                          )}
                        </span>
                      ))}
                    </div>

                    {/* Punctuality & Match Preview Bar */}
                    <div className="mt-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-[var(--text-secondary)]">
                          {t("ความตรงต่อเวลา & เวลาว่าง", "Punctuality & Slots")}
                        </span>
                        <span className="font-bold text-[var(--text-primary)]">
                          {Math.round(spotlightMentor.punctualityScore)}% •{" "}
                          {spotlightMentor.slots.length} {t("ช่วงเวลา", "slots")}
                        </span>
                      </div>
                      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-violet-500 via-fuchsia-500 to-teal-400"
                          style={{
                            width: `${Math.min(
                              100,
                              Math.max(40, Math.round(spotlightMentor.punctualityScore))
                            )}%`,
                          }}
                        />
                      </div>
                      <div className="mt-2.5 flex items-center justify-between gap-2 text-[11px]">
                        <span className="truncate text-[var(--text-muted)]">
                          {formatMode(spotlightMentor.preferredMode)}
                        </span>
                        <Link
                          href={
                            spotlightMentor.primarySkillSlug
                              ? `/match?skill=${spotlightMentor.primarySkillSlug}`
                              : "/match"
                          }
                          className="group inline-flex shrink-0 items-center gap-1 font-bold text-[var(--accent-secondary)] hover:underline"
                        >
                          <span>{t("จับคู่กับพี่คนนี้", "Match Now")}</span>
                          <ArrowRight className="h-3 w-3 transition-transform duration-200 group-hover:translate-x-1" />
                        </Link>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="mt-4 space-y-3">
                    <p className="text-sm font-bold text-[var(--text-primary)]">
                      {t(
                        "พร้อมเป็นพี่ติวเตอร์คนแรกของรุ่น!",
                        "Ready to Become a Verified CS Mentor!"
                      )}
                    </p>
                    <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                      {t(
                        "ยืนยันทักษะด้วยควิซ 20 ข้อ หรือเพิ่มลิงก์ GitHub Portfolio เพื่อเริ่มต้นจับคู่ติวกับเพื่อนและน้องในคณะ",
                        "Pass a 20-question quiz or link your GitHub portfolio to start mentoring peers across RMUTP CS."
                      )}
                    </p>
                    <Link
                      href="/quiz"
                      className="rmutp-btn-pop group inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-white"
                    >
                      <span>{t("ไปศูนย์ทดสอบสกิล", "Open Quiz Center")}</span>
                      <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-1" />
                    </Link>
                  </div>
                )}
              </div>

              {/* Floating Pop Pill #2 (Bottom Left): Peer-Proven Tier 3 */}
              <div className="rmutp-float-delayed relative z-20 mt-3 flex justify-start sm:absolute sm:-left-3 sm:bottom-0 sm:mt-0">
                <div className="rmutp-pill-pop inline-flex items-center gap-2 rounded-2xl border border-emerald-300 bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-bold text-[var(--text-primary)] shadow-lg shadow-emerald-950/15">
                  <span className="flex h-6 w-6 items-center justify-center rounded-lg border border-emerald-300 bg-emerald-50 text-emerald-700">
                    <ShieldCheck className="h-3.5 w-3.5" />
                  </span>
                  <span className="leading-tight">
                    <span className="block text-[11px] font-bold text-emerald-700">
                      {t("Peer-Proven • Tier 3", "Peer-Proven Tier 3")}
                    </span>
                    <span className="block text-[10px] font-medium text-[var(--text-muted)]">
                      {t(
                        "รีวิวดี + ตรงต่อเวลา + ยืนยันสกิล",
                        "Top Reviews • Punctual • Verified"
                      )}
                    </span>
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Dimensional Live DB Counts */}
      <section aria-label={t("สถิติแพลตฟอร์ม", "Platform Statistics")}>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {statCards.map((stat) => {
            const Icon = stat.icon;
            return (
              <div
                key={stat.labelEn}
                className="rmutp-card-3d group relative overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 hover:border-[var(--border-strong)]"
              >
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r opacity-75 transition-opacity duration-300 group-hover:opacity-100 ${stat.accentBar}`}
                />
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`rounded-xl border p-2.5 transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110 ${stat.tone}`}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="text-2xl font-extrabold tabular-nums tracking-tight text-[var(--text-primary)] sm:text-3xl">
                    {stat.value}
                  </span>
                </div>
                <p className="mt-3.5 text-xs font-bold text-[var(--text-primary)] sm:text-sm">
                  {t(stat.labelTh, stat.labelEn)}
                </p>
                <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                  {lang === "th" ? stat.labelEn : stat.labelTh}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Elevated 3-Step Journey */}
      <section>
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <div className="rmutp-pill-pop inline-flex items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--accent-soft)] px-3 py-1 text-xs font-semibold text-[var(--text-primary)]">
              <Sparkles className="h-3.5 w-3.5 text-[var(--accent-secondary)]" />
              <span>
                {t("เริ่มต้นแลกเปลี่ยนทักษะใน 3 ขั้น", "Get Started in 3 Steps")}
              </span>
            </div>
            <h2 className="mt-2.5 text-xl font-bold tracking-tight text-[var(--text-primary)] sm:text-2xl">
              {t(
                "เส้นทางสู่การติวที่โปร่งใสและวัดผลได้จริง",
                "A Clear, Verified Path to Peer Mentoring"
              )}
            </h2>
          </div>
          <Link
            href="/match"
            className="group inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-secondary)] hover:underline sm:text-sm"
          >
            <span>{t("ดูระบบจับคู่ 100 คะแนน", "Explore 100-Point Matching")}</span>
            <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
          </Link>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-3">
          {journeySteps.map((item) => {
            const StepIcon = item.icon;
            return (
              <div
                key={item.step}
                className="rmutp-card-3d group flex flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 hover:border-[var(--border-strong)]"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`flex h-11 w-11 items-center justify-center rounded-2xl transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110 ${item.iconTone}`}
                    >
                      <StepIcon className="h-5 w-5" />
                    </span>
                    <span className="font-mono text-2xl font-extrabold text-[var(--border-strong)] transition-colors duration-200 group-hover:text-[var(--accent-secondary)]">
                      {item.step}
                    </span>
                  </div>

                  <h3 className="mt-4 text-base font-bold text-[var(--text-primary)]">
                    {t(item.titleTh, item.titleEn)}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                    {t(item.descTh, item.descEn)}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
                  <span className="rmutp-pill-pop rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-secondary)]">
                    {t(item.pillTh, item.pillEn)}
                  </span>
                  <Link
                    href={item.href}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[var(--accent-secondary)] hover:underline"
                  >
                    <span>{t(item.ctaTh, item.ctaEn)}</span>
                    <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-1" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Two-Tier Skills + 3-Tier Trust + Anti-Farming */}
      <section className="rmutp-banner-pop rounded-3xl border border-[var(--border-strong)] bg-gradient-to-br from-[var(--bg-surface)] via-[var(--bg-subtle)] to-[var(--accent-soft)] p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
          <div className="max-w-3xl">
            <div className="rmutp-pill-pop inline-flex items-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--accent-soft)] px-3 py-1 text-xs font-semibold text-[var(--text-primary)]">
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
              className="rmutp-btn-pop group inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-4 py-2.5 text-xs font-semibold text-white shadow-md shadow-violet-600/20 hover:bg-[var(--accent-primary-hover)]"
            >
              <Vote className="h-3.5 w-3.5 transition-transform duration-200 group-hover:-rotate-6" />
              <span>{t("เสนอ & โหวตทักษะใหม่", "Request & Vote Skills")}</span>
              <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-1" />
            </Link>
            <Link
              href="/match"
              className="rmutp-btn-pop group inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)]"
            >
              <Search className="h-3.5 w-3.5 text-[var(--accent-secondary)]" />
              <span>{t("จับคู่และระบุหัวข้อย่อย", "Match & Sub-topics")}</span>
            </Link>
          </div>
        </div>

        <div className="mt-6 grid gap-4 lg:grid-cols-3">
          {/* Card 1: Two-Tier Skills & Topic Requests */}
          <div className="rmutp-card-3d group rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 hover:border-[var(--border-strong)]">
            <div className="flex items-center gap-2.5 text-sm font-bold text-[var(--text-primary)]">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--border-strong)] bg-[var(--accent-soft)] text-[var(--accent-secondary)] transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110">
                <Layers className="h-4 w-4" />
              </span>
              <span>
                {t("ทักษะ 2 ระดับ + หัวข้อย่อย", "Two-Tier Skills & Sub-topics")}
              </span>
            </div>
            <ul className="mt-3.5 space-y-2.5 text-xs leading-relaxed text-[var(--text-secondary)]">
              <li>
                <span className="rmutp-pill-pop mr-1.5 inline-block rounded-md border border-[var(--border-strong)] bg-[var(--accent-soft)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--text-primary)]">
                  Core Tag
                </span>
                {t(
                  `ทักษะหลักพร้อมคลังข้อสอบ ${displayBankCount} ข้อ อนุมัติอัตโนมัติ (≥ ${QUIZ_PASS_THRESHOLD}%)`,
                  `Core skills with ${displayBankCount}-question banks & auto-approval (≥ ${QUIZ_PASS_THRESHOLD}%).`
                )}
              </li>
              <li>
                <span className="rmutp-pill-pop mr-1.5 inline-block rounded-md border border-indigo-200 bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-indigo-800">
                  Peer Tag
                </span>
                {t(
                  "ทักษะเสริมจับคู่สอน/เรียนผ่านพอร์ตโฟลิโอได้ทันทีโดยไม่ต้องรอข้อสอบ",
                  "Community peer skills matched via portfolio evidence without waiting for a quiz."
                )}
              </li>
              <li>
                {t(
                  "ระบุหัวข้อย่อยอยากเรียนได้ทันทีในหน้า ",
                  "Specify exact sub-topics in "
                )}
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
          <div className="rmutp-card-3d group rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 hover:border-[var(--border-strong)]">
            <div className="flex items-center gap-2.5 text-sm font-bold text-[var(--text-primary)]">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110">
                <ShieldCheck className="h-4 w-4" />
              </span>
              <span>
                {t(
                  "ความน่าเชื่อถือ 3 ระดับ & Anti-Farming",
                  "3-Tier Trust & Anti-Farming"
                )}
              </span>
            </div>
            <div className="mt-3.5 flex flex-wrap gap-1.5">
              <span className="rmutp-pill-pop inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-900">
                <ShieldCheck className="h-3 w-3" />
                {t("Peer-Proven (รีวิวดี + ตรงเวลา)", "Peer-Proven Mentor")}
              </span>
              <span className="rmutp-pill-pop inline-flex items-center gap-1 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-[11px] font-semibold text-teal-800">
                <Award className="h-3 w-3" />
                {t("Quiz-Verified (ผ่านควิซ)", "Quiz-Verified")}
              </span>
              <span className="rmutp-pill-pop inline-flex items-center gap-1 rounded-full border border-[var(--border-strong)] bg-[var(--accent-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-primary)]">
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
          <div className="rmutp-card-3d group flex flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 hover:border-[var(--border-strong)]">
            <div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 text-sm font-bold text-[var(--text-primary)]">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-amber-200 bg-amber-50 text-amber-700 transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110">
                    <Vote className="h-4 w-4" />
                  </span>
                  <span>
                    {t("ทักษะใหม่ที่กำลังรอโหวต", "Pending Skill Requests")}
                  </span>
                </div>
                <span className="rmutp-pill-pop rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                  {t(
                    `${stats.pendingSkillRequestsCount} คำขอรอโหวต`,
                    `${stats.pendingSkillRequestsCount} pending`
                  )}
                </span>
              </div>

              {pendingSkillRequests.length === 0 ? (
                <p className="mt-3.5 rounded-xl border border-dashed border-[var(--border-subtle)] p-3 text-xs text-[var(--text-muted)]">
                  {t(
                    "ยังไม่มีคำขอทักษะใหม่ที่รอโหวตในขณะนี้ — เสนอทักษะที่คุณสนใจได้ที่หน้าเสนอทักษะใหม่",
                    "No pending skill requests right now — propose a new skill on the Request Skill page!"
                  )}
                </p>
              ) : (
                <ul className="mt-3.5 space-y-2">
                  {pendingSkillRequests.map((req) => {
                    const votePct = Math.min(
                      100,
                      Math.round(
                        (req.requestCount / SKILL_REQUEST_ADMIN_THRESHOLD) * 100
                      )
                    );
                    const reachedThreshold =
                      req.requestCount >= SKILL_REQUEST_ADMIN_THRESHOLD;
                    return (
                      <li
                        key={req.id}
                        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-xs transition-colors hover:border-[var(--border-strong)]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-[var(--text-primary)]">
                              {req.displayName}
                            </p>
                            <p className="truncate text-[11px] text-[var(--text-muted)]">
                              {lang === "en"
                                ? req.categoryName
                                : req.nameTh ||
                                  req.categoryNameTh ||
                                  req.categoryName}
                            </p>
                          </div>
                          <span
                            className={`rmutp-pill-pop shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                              reachedThreshold
                                ? "border border-emerald-200 bg-emerald-50 text-emerald-800"
                                : "border border-[var(--border-strong)] bg-[var(--accent-soft)] text-[var(--text-primary)]"
                            }`}
                          >
                            {req.requestCount}/{SKILL_REQUEST_ADMIN_THRESHOLD}{" "}
                            {t("โหวต", "votes")}
                          </span>
                        </div>
                        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${
                              reachedThreshold
                                ? "bg-emerald-500"
                                : "bg-gradient-to-r from-violet-500 to-fuchsia-500"
                            }`}
                            style={{ width: `${votePct}%` }}
                          />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div className="mt-3.5 flex items-center justify-between border-t border-[var(--border-subtle)] pt-2.5 text-[11px]">
              <Link
                href="/request-skill"
                className="group/link inline-flex items-center gap-1 font-semibold text-[var(--accent-secondary)] hover:underline"
              >
                <span>{t("ไปโหวต / เสนอทักษะ", "Vote / Request Skill")}</span>
                <ArrowRight className="h-3 w-3 transition-transform duration-200 group-hover/link:translate-x-1" />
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
            className="group inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-secondary)] hover:underline sm:text-sm"
          >
            <span>{t("ดูศูนย์ทดสอบทั้งหมด", "View All Skill Quizzes")}</span>
            <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
          </Link>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {skillTags.map((tag) => (
            <div
              key={tag.id}
              className="rmutp-card-3d group flex flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 hover:border-[var(--border-strong)]"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <span className="rmutp-pill-pop rounded-full bg-[var(--bg-elevated)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
                    {t(tag.categoryNameTh || tag.categoryName, tag.categoryName)}
                  </span>
                  <span
                    className={`rmutp-pill-pop rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                      tag.isCore
                        ? "border-[var(--border-strong)] bg-[var(--accent-soft)] text-[var(--text-primary)]"
                        : "border-indigo-200 bg-indigo-50 text-indigo-800"
                    }`}
                  >
                    {tag.isCore ? "Core Tag" : "Peer Tag"}
                  </span>
                </div>

                <div className="mt-3 flex items-center justify-between gap-2">
                  <h3 className="text-base font-bold text-[var(--text-primary)] transition-colors group-hover:text-[var(--accent-secondary)]">
                    {tag.name}
                  </h3>
                  <span className="rmutp-pill-pop inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                    <CheckCircle2 className="h-3 w-3" />
                    {tag.verifiedMentorCount} {t("ติวเตอร์", "Mentors")}
                  </span>
                </div>
                {tag.nameTh && (
                  <p className="mt-0.5 text-xs font-medium text-[var(--accent-secondary)]">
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
                  className="rmutp-btn-pop inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-[var(--accent-primary)] px-3 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[var(--accent-primary-hover)]"
                >
                  <Search className="h-3.5 w-3.5" />
                  <span>{t("หาติวเตอร์", "Find Mentor")}</span>
                </Link>
                {tag.quizQuestionCount > 0 ? (
                  <Link
                    href={`/quiz/${tag.slug}`}
                    className="rmutp-btn-pop inline-flex flex-1 items-center justify-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--accent-soft)]"
                  >
                    <BookOpenCheck className="h-3.5 w-3.5 text-teal-600" />
                    <span>
                      {t(
                        `ทดสอบ (${Math.min(
                          quizQuestionsPerAttempt,
                          tag.quizQuestionCount
                        )})`,
                        `Quiz (${Math.min(
                          quizQuestionsPerAttempt,
                          tag.quizQuestionCount
                        )})`
                      )}
                    </span>
                  </Link>
                ) : (
                  <Link
                    href={!tag.isCore ? `/match?skill=${tag.slug}` : "/quiz"}
                    className="rmutp-btn-pop inline-flex flex-1 items-center justify-center gap-1 rounded-xl border border-[var(--border-strong)] bg-[var(--accent-soft)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--accent-soft-hover)]"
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
            className="group inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-secondary)] hover:underline sm:text-sm"
          >
            <span>
              {t("จับคู่ตามเวลาว่างของคุณ", "Match by Your Availability")}
            </span>
            <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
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
                className="rmutp-card-3d group flex flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 hover:border-[var(--border-strong)]"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-600 via-purple-600 to-fuchsia-600 text-sm font-extrabold text-white shadow-md shadow-violet-600/20 transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-105">
                        {getInitial(mentor.displayName)}
                      </span>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-bold text-[var(--text-primary)]">
                            {mentor.displayName}
                          </h3>
                          {mentor.primaryTrustTier && (
                            <span
                              className={`rmutp-pill-pop inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getTrustTierBadgeClass(
                                mentor.primaryTrustTier
                              )}`}
                              title={t(
                                mentor.primaryTrustTier.label,
                                mentor.primaryTrustTier.labelTh
                              )}
                            >
                              <TrustTierIcon
                                tier={mentor.primaryTrustTier.tier}
                              />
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
                          {t(
                            `ชั้นปีที่ ${mentor.yearLevel}`,
                            `Year ${mentor.yearLevel}`
                          )}{" "}
                          • {t("โหมด", "Mode")}{" "}
                          <span className="font-medium text-[var(--text-secondary)]">
                            {formatMode(mentor.preferredMode)}
                          </span>
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5 text-xs">
                      <span className="rmutp-pill-pop inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 font-semibold text-amber-800">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                        {mentor.avgRating.toFixed(1)} ({mentor.reviewCount})
                      </span>
                      <span className="rmutp-pill-pop inline-flex items-center gap-1 rounded-full border border-[var(--border-strong)] bg-[var(--accent-soft)] px-2.5 py-1 font-semibold text-[var(--text-primary)]">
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
                        className={`rmutp-pill-pop inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${getTrustTierBadgeClass(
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

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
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
                    className="rmutp-btn-pop group/cta inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--accent-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--accent-soft-hover)]"
                  >
                    <span>{t("ดูคะแนนจับคู่", "View Match Score")}</span>
                    <ArrowRight className="h-3.5 w-3.5 text-[var(--accent-secondary)] transition-transform duration-200 group-hover/cta:translate-x-1" />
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
