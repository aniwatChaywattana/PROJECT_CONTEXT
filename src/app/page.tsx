import Link from "next/link";
import {
  ReportStatus,
  SessionStatus,
  SkillDirection,
  SkillRequestStatus,
} from "@prisma/client";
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
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  QUIZ_COOLDOWN_HOURS,
  QUIZ_MAX_FAILED_ATTEMPTS_PER_WINDOW,
  QUIZ_PASS_THRESHOLD,
  QUIZ_TIME_LIMIT_SEC,
  evaluateSkillTrustTier,
  type SkillTrustTierEvaluation,
} from "@/lib/rules";
import {
  ACADEMIC_INTEGRITY_PLEDGE,
  BRAND_NAME,
  SKILL_REQUEST_ADMIN_THRESHOLD,
  parseJsonArray,
} from "@/lib/skills";

export const dynamic = "force-dynamic";

const TRUST_TIER_PRIORITY: Record<SkillTrustTierEvaluation["tier"], number> = {
  PEER_PROVEN: 3,
  QUIZ_VERIFIED: 2,
  PORTFOLIO_DECLARED: 1,
};

function getTrustTierBadgeClass(tier: SkillTrustTierEvaluation): string {
  if (tier.tier === "PEER_PROVEN") {
    return "border-emerald-300 bg-emerald-50 text-emerald-900";
  }
  if (tier.tier === "QUIZ_VERIFIED") {
    return "border-teal-200 bg-teal-50 text-teal-800";
  }
  if (tier.label === "Portfolio-Declared") {
    return "border-blue-200 bg-blue-50 text-blue-800";
  }
  return "border-slate-200 bg-slate-50 text-slate-700";
}

function TrustTierIcon({ tier }: { tier: SkillTrustTierEvaluation["tier"] }) {
  if (tier === "PEER_PROVEN") {
    return <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-700" />;
  }
  if (tier === "QUIZ_VERIFIED") {
    return <Award className="h-3.5 w-3.5 shrink-0 text-teal-700" />;
  }
  return <FolderGit2 className="h-3.5 w-3.5 shrink-0 text-blue-700" />;
}

export default async function HomePage() {
  const [
    currentUser,
    verifiedMentorsCount,
    skillsCount,
    qnaPostsCount,
    completedSessionsCount,
    pendingSkillRequestsCount,
    pendingSkillRequests,
    skillTags,
    topMentors,
  ] = await Promise.all([
    getCurrentUser(),
    prisma.user.count({
      where: {
        isSuspended: false,
        userSkills: {
          some: {
            direction: SkillDirection.TEACH,
            isVerified: true,
          },
        },
      },
    }),
    prisma.skillTag.count(),
    prisma.qnAPost.count(),
    prisma.matchSession.count({
      where: { status: SessionStatus.COMPLETED },
    }),
    prisma.skillRequest.count({
      where: { status: SkillRequestStatus.PENDING },
    }),
    prisma.skillRequest.findMany({
      where: { status: SkillRequestStatus.PENDING },
      include: { category: true },
      orderBy: [{ requestCount: "desc" }, { createdAt: "desc" }],
      take: 4,
    }),
    prisma.skillTag.findMany({
      orderBy: [{ isCore: "desc" }, { category: { sortOrder: "asc" } }, { name: "asc" }],
      include: {
        category: true,
        _count: {
          select: {
            userSkills: {
              where: {
                direction: SkillDirection.TEACH,
                isVerified: true,
                user: { isSuspended: false },
              },
            },
            quizQuestions: true,
          },
        },
      },
    }),
    prisma.user.findMany({
      where: {
        isSuspended: false,
        userSkills: {
          some: {
            direction: SkillDirection.TEACH,
          },
        },
      },
      orderBy: [{ avgRating: "desc" }, { punctualityScore: "desc" }, { reviewCount: "desc" }],
      take: 4,
      select: {
        id: true,
        displayName: true,
        major: true,
        yearLevel: true,
        bio: true,
        preferredMode: true,
        availableSlots: true,
        portfolioUrl: true,
        portfolioItems: true,
        avgRating: true,
        punctualityScore: true,
        reviewCount: true,
        isFlagged: true,
        userSkills: {
          where: { direction: SkillDirection.TEACH },
          include: { skillTag: true },
          orderBy: [{ isVerified: "desc" }, { verifiedScore: "desc" }],
        },
      },
    }),
  ]);

  const topMentorIds = topMentors.map((mentor) => mentor.id);

  const [completedSessionGroups, openReportGroups] = await Promise.all([
    topMentorIds.length > 0
      ? prisma.matchSession.groupBy({
          by: ["mentorId", "skillTagId"],
          where: {
            mentorId: { in: topMentorIds },
            status: SessionStatus.COMPLETED,
          },
          _count: { _all: true },
        })
      : Promise.resolve([]),
    topMentorIds.length > 0
      ? prisma.report.groupBy({
          by: ["targetUserId"],
          where: {
            targetUserId: { in: topMentorIds },
            status: ReportStatus.OPEN,
          },
          _count: { _all: true },
        })
      : Promise.resolve([]),
  ]);

  const completedSessionsBySkill = new Map<string, number>();
  for (const row of completedSessionGroups) {
    completedSessionsBySkill.set(
      `${row.mentorId}:${row.skillTagId}`,
      row._count._all
    );
  }

  const openReportsByMentor = new Map<string, number>();
  for (const row of openReportGroups) {
    if (row.targetUserId) {
      openReportsByMentor.set(row.targetUserId, row._count._all);
    }
  }

  const stats = [
    {
      labelTh: "พี่ติวเตอร์ที่ผ่านการยืนยันสกิล",
      labelEn: "Verified Mentors",
      value: verifiedMentorsCount,
      icon: Users,
      tone: "text-blue-900 bg-blue-50",
    },
    {
      labelTh: "ทักษะมาตรฐานในระบบ",
      labelEn: "Standardized Skills",
      value: skillsCount,
      icon: Award,
      tone: "text-teal-800 bg-teal-50",
    },
    {
      labelTh: "กระทู้ถาม-ตอบเพื่อการเรียนรู้",
      labelEn: "Q&A Threads",
      value: qnaPostsCount,
      icon: MessageSquareText,
      tone: "text-indigo-800 bg-indigo-50",
    },
    {
      labelTh: "เซสชันติวที่สำเร็จแล้ว",
      labelEn: "Completed Sessions",
      value: completedSessionsCount,
      icon: CalendarCheck2,
      tone: "text-emerald-800 bg-emerald-50",
    },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-10 px-4 py-8 sm:px-6 sm:py-10">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10">
        <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-8">
            <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-900">
              <GraduationCap className="h-4 w-4" />
              <span>RMUTP Computer Science Peer Skill Exchange</span>
            </div>

            <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl lg:text-5xl">
              {BRAND_NAME}
            </h1>
            <p className="mt-3 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
              แพลตฟอร์มแลกเปลี่ยนทักษะและจับคู่พี่สอนน้องสำหรับนักศึกษาวิทยาการคอมพิวเตอร์
              มทร.พระนคร ทดสอบยืนยันสกิลอัตโนมัติ จับคู่ตามเวลาว่างจริง (หลัง 19:00 น. และเสาร์–อาทิตย์)
              และนัดติวทั้งออนไลน์และออนไซต์
            </p>

            {/* Academic Integrity Pledge */}
            <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50/90 p-4 text-xs leading-relaxed text-amber-950 sm:text-sm">
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
                <div>
                  <span className="font-bold">
                    นโยบายความซื่อสัตย์ทางวิชาการ (Learning-Only Pledge):
                  </span>{" "}
                  แลกเปลี่ยนความรู้เพื่อการเรียนรู้และแนะแนว ไม่ใช่การรับจ้างทำการบ้าน —{" "}
                  <span className="text-amber-900">{ACADEMIC_INTEGRITY_PLEDGE}</span>
                </div>
              </div>
            </div>

            {/* Primary CTAs */}
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link
                href="/match"
                className="inline-flex items-center gap-2 rounded-xl bg-blue-900 px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-800"
              >
                <Search className="h-4 w-4" />
                <span>ค้นหาและจับคู่ติวเตอร์</span>
                <ArrowRight className="h-4 w-4" />
              </Link>

              <Link
                href="/quiz"
                className="inline-flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 px-5 py-3 text-sm font-semibold text-teal-900 transition-colors hover:bg-teal-100"
              >
                <Award className="h-4 w-4" />
                <span>ทดสอบยืนยันสกิล (7 นาที)</span>
              </Link>

              {currentUser ? (
                <Link
                  href="/profile"
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
                >
                  <span>จัดการโปรไฟล์ &amp; สกิลของฉัน</span>
                </Link>
              ) : (
                <Link
                  href="/register"
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
                >
                  <span>สมัครด้วยอีเมล @rmutp.ac.th</span>
                </Link>
              )}
            </div>
          </div>

          {/* Quick How-It-Works Card */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/90 p-5 lg:col-span-4">
            <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Sparkles className="h-4 w-4 text-blue-900" />
              <span>เริ่มต้นแลกเปลี่ยนทักษะใน 3 ขั้น</span>
            </h2>
            <ol className="mt-4 space-y-3.5 text-xs text-slate-700">
              <li className="flex items-start gap-2.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-900 text-[11px] font-bold text-white">
                  1
                </span>
                <div>
                  <p className="font-semibold text-slate-900">
                    ยืนยันตัวตนด้วยอีเมล มทร.พระนคร
                  </p>
                  <p className="text-slate-600">
                    รองรับ @mail.rmutp.ac.th และ @rmutp.ac.th พร้อมเลือกเวลาว่างที่สะดวก
                  </p>
                </div>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-teal-700 text-[11px] font-bold text-white">
                  2
                </span>
                <div>
                  <p className="font-semibold text-slate-900">
                    ทำแบบทดสอบสกิลรับ Verified Badge ทันที
                  </p>
                  <p className="text-slate-600">
                    แบบทดสอบ 7 นาที ตรวจให้คะแนนอัตโนมัติ (≥70% อนุมัติทันทีไม่ต้องรอแอดมิน)
                  </p>
                </div>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-800 text-[11px] font-bold text-white">
                  3
                </span>
                <div>
                  <p className="font-semibold text-slate-900">
                    จับคู่ นัดติว และแชทในแอปอย่างปลอดภัย
                  </p>
                  <p className="text-slate-600">
                    คำนวณคะแนนจับคู่โปร่งใส 100 คะแนน พร้อมเช็คอินและรีวิวหลังเรียน
                  </p>
                </div>
              </li>
            </ol>
          </div>
        </div>
      </section>

      {/* Live DB Counts */}
      <section aria-label="Platform Statistics">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {stats.map((stat) => {
            const Icon = stat.icon;
            return (
              <div
                key={stat.labelEn}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <div className="flex items-center justify-between">
                  <span className={`rounded-xl p-2.5 ${stat.tone}`}>
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                    {stat.value}
                  </span>
                </div>
                <p className="mt-3 text-xs font-semibold text-slate-800 sm:text-sm">
                  {stat.labelTh}
                </p>
                <p className="text-[11px] text-slate-500">{stat.labelEn}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Phase 2 Highlight: Two-Tier Skills + 3-Tier Trust + Anti-Farming */}
      <section className="rounded-3xl border border-blue-200 bg-gradient-to-br from-slate-50 via-white to-blue-50/60 p-6 shadow-xs sm:p-8">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-900">
              <Layers className="h-3.5 w-3.5" />
              <span>Phase 2 • Two-Tier Skills &amp; 3-Tier Trust System</span>
            </div>
            <h2 className="mt-3 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              ระบบทักษะ 2 ระดับ &amp; ความน่าเชื่อถือ 3 ระดับ (Two-Tier Skills + 3-Tier Trust)
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
              เปิดกว้างการแลกเปลี่ยนความรู้เฉพาะทางพร้อมระบบคัดกรองคุณภาพที่โปร่งใส:
              ระบุหัวข้อย่อยที่อยากเรียนได้ทันที โหวตเสนอทักษะใหม่จากความต้องการจริง
              และป้องกันการปั่นคะแนนแบบทดสอบด้วย Server-side Anti-Farming
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/profile#skill-requests-panel"
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-900 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-blue-800"
            >
              <Vote className="h-3.5 w-3.5" />
              <span>เสนอ &amp; โหวตทักษะใหม่</span>
            </Link>
            <Link
              href="/match"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
            >
              <Search className="h-3.5 w-3.5 text-blue-900" />
              <span>จับคู่และระบุหัวข้อย่อย</span>
            </Link>
          </div>
        </div>

        <div className="mt-6 grid gap-4 lg:grid-cols-3">
          {/* Card 1: Two-Tier Skills & Topic Requests */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Layers className="h-4 w-4 text-indigo-700" />
              <span>ทักษะ 2 ระดับ + หัวข้อย่อย</span>
            </div>
            <ul className="mt-3 space-y-2 text-xs leading-relaxed text-slate-600">
              <li>
                <span className="font-semibold text-blue-900">Core Tag:</span>{" "}
                ทักษะหลักพร้อมคลังข้อสอบ Auto-Approve (&ge; {QUIZ_PASS_THRESHOLD}%)
              </li>
              <li>
                <span className="font-semibold text-indigo-800">Peer Tag:</span>{" "}
                ทักษะเสริมจับคู่สอน/เรียนผ่านพอร์ตโฟลิโอได้ทันทีโดยไม่ต้องรอข้อสอบ
              </li>
              <li>
                <strong>ระบุหัวข้อย่อยอยากเรียนได้ทันที</strong> ในหน้า{" "}
                <Link href="/match" className="font-semibold text-blue-900 hover:underline">
                  /match
                </Link>{" "}
                และ{" "}
                <Link
                  href="/profile#skill-requests-panel"
                  className="font-semibold text-blue-900 hover:underline"
                >
                  โหวตเสนอทักษะใหม่
                </Link>{" "}
                (&ge; {SKILL_REQUEST_ADMIN_THRESHOLD} โหวตส่งให้ Admin พิจารณาเปิดแท็กถาวร)
              </li>
            </ul>
          </div>

          {/* Card 2: 3-Tier Trust + Anti-Farming */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <ShieldCheck className="h-4 w-4 text-emerald-700" />
              <span>ความน่าเชื่อถือ 3 ระดับ &amp; Anti-Farming</span>
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-900">
                <ShieldCheck className="h-3 w-3" />
                Peer-Proven Mentor
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-[11px] font-semibold text-teal-800">
                <Award className="h-3 w-3" />
                Quiz-Verified
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-800">
                <FolderGit2 className="h-3 w-3" />
                Portfolio-Declared
              </span>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-slate-600">
              <strong>แบบทดสอบ Anti-Farming:</strong> ล็อกเวลา{" "}
              {Math.round(QUIZ_TIME_LIMIT_SEC / 60)} นาทีบน Server (ไม่ผ่านได้สูงสุด{" "}
              {QUIZ_MAX_FAILED_ATTEMPTS_PER_WINDOW} ครั้ง/24 ชม. มิฉะนั้นติด{" "}
              <strong>Cooldown {QUIZ_COOLDOWN_HOURS} ชม.</strong>) และ{" "}
              <strong>ซ่อนเฉลยเมื่อไม่ผ่าน</strong> เพื่อป้องกันการจำคำตอบ
            </p>
          </div>

          {/* Card 3: Live Pending Skill Requests */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <Vote className="h-4 w-4 text-blue-900" />
                <span>ทักษะใหม่ที่กำลังรอโหวต</span>
              </div>
              <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                {pendingSkillRequestsCount} คำขอรอโหวต
              </span>
            </div>

            {pendingSkillRequests.length === 0 ? (
              <p className="mt-3 rounded-xl border border-dashed border-slate-200 p-3 text-xs text-slate-500">
                ยังไม่มีคำขอทักษะใหม่ที่รอโหวตในขณะนี้ — เสนอทักษะที่คุณสนใจได้ที่หน้าโปรไฟล์
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {pendingSkillRequests.map((req) => (
                  <li
                    key={req.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/80 px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-900">
                        {req.displayName}
                      </p>
                      <p className="truncate text-[11px] text-slate-500">
                        {req.nameTh || req.category.name}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        req.requestCount >= SKILL_REQUEST_ADMIN_THRESHOLD
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-blue-100 text-blue-900"
                      }`}
                    >
                      {req.requestCount}/{SKILL_REQUEST_ADMIN_THRESHOLD} โหวต
                    </span>
                  </li>
                ))}
              </ul>
            )}

            <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-[11px]">
              <Link
                href="/profile#skill-requests-panel"
                className="font-semibold text-blue-900 hover:underline"
              >
                ไปโหวต / เสนอทักษะ &rarr;
              </Link>
              <Link
                href="/match"
                className="font-semibold text-slate-600 hover:text-blue-900 hover:underline"
              >
                ค้นหาใน /match
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Core Standardized Skills Grid */}
      <section>
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">
              หมวดหมู่ทักษะมาตรฐาน (Standardized Skill Tags)
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              เลือกทักษะระดับ Core Tag หรือ Peer Tag ที่อยากเรียนรู้เพื่อจับคู่ติวเตอร์ หรือทดสอบเพื่อรับ Quiz-Verified Badge
            </p>
          </div>
          <Link
            href="/quiz"
            className="inline-flex items-center gap-1 text-xs font-semibold text-blue-900 hover:underline sm:text-sm"
          >
            <span>ดูศูนย์ทดสอบทั้งหมด</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {skillTags.map((tag) => (
            <div
              key={tag.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition-shadow hover:shadow-md"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700">
                    {tag.category.name}
                  </span>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                      tag.isCore
                        ? "border-blue-200 bg-blue-50 text-blue-800"
                        : "border-indigo-200 bg-indigo-50 text-indigo-800"
                    }`}
                  >
                    {tag.isCore ? "Core Tag" : "Peer Tag"}
                  </span>
                </div>

                <div className="mt-2 flex items-center justify-between gap-2">
                  <h3 className="text-base font-bold text-slate-900">
                    {tag.name}
                  </h3>
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                    <CheckCircle2 className="h-3 w-3" />
                    {tag._count.userSkills} ติวเตอร์
                  </span>
                </div>
                {tag.nameTh && (
                  <p className="text-xs font-medium text-teal-800">{tag.nameTh}</p>
                )}
                <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-600">
                  {tag.description}
                </p>
              </div>

              <div className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-3">
                <Link
                  href={`/match?skill=${tag.slug}`}
                  className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-blue-900 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800"
                >
                  <Search className="h-3.5 w-3.5" />
                  <span>หาติวเตอร์</span>
                </Link>
                {tag._count.quizQuestions > 0 ? (
                  <Link
                    href={`/quiz/${tag.slug}`}
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100"
                  >
                    <BookOpenCheck className="h-3.5 w-3.5 text-teal-700" />
                    <span>ทดสอบ</span>
                  </Link>
                ) : (
                  <Link
                    href={!tag.isCore ? `/match?skill=${tag.slug}` : "/quiz"}
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-800 transition-colors hover:bg-indigo-100"
                  >
                    <span>{!tag.isCore ? "จับคู่พอร์ต" : "ดูควิซ"}</span>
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
            <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">
              พี่ติวเตอร์แนะนำตามระดับความน่าเชื่อถือ (Top Mentors • 3-Tier Trust)
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              แสดงระดับความน่าเชื่อถือ 3 ระดับ: Peer-Proven Mentor, Quiz-Verified และ Portfolio-Declared
            </p>
          </div>
          <Link
            href="/match"
            className="inline-flex items-center gap-1 text-xs font-semibold text-blue-900 hover:underline sm:text-sm"
          >
            <span>จับคู่ตามเวลาว่างของคุณ</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {topMentors.length === 0 ? (
          <div className="mt-5 rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
            ยังไม่มีพี่ติวเตอร์ในขณะนี้ — เป็นคนแรกที่เพิ่มทักษะสอนหรือทำแบบทดสอบได้เลย!
          </div>
        ) : (
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            {topMentors.map((mentor) => {
              const slots = parseJsonArray<string>(mentor.availableSlots);
              const portfolioItems = parseJsonArray<unknown>(
                mentor.portfolioItems,
                []
              );
              const hasAccountPortfolio =
                Boolean(
                  mentor.portfolioUrl && mentor.portfolioUrl.trim().length > 0
                ) || portfolioItems.length > 0;
              const openReportsCount = openReportsByMentor.get(mentor.id) ?? 0;

              const skillsWithTier = mentor.userSkills.map((us) => {
                const completedSkillSessions =
                  completedSessionsBySkill.get(
                    `${mentor.id}:${us.skillTagId}`
                  ) ?? 0;
                const hasPortfolio =
                  hasAccountPortfolio ||
                  Boolean(us.portfolioNote && us.portfolioNote.trim().length > 0);
                const trustTier = evaluateSkillTrustTier({
                  isVerified: us.isVerified,
                  hasPortfolio,
                  completedSkillSessions,
                  avgRating: mentor.avgRating,
                  punctualityScore: mentor.punctualityScore,
                  openReportsCount,
                  isFlagged: mentor.isFlagged,
                });
                return {
                  ...us,
                  completedSkillSessions,
                  trustTier,
                };
              });

              const sortedSkills = [...skillsWithTier].sort((a, b) => {
                const tierDiff =
                  TRUST_TIER_PRIORITY[b.trustTier.tier] -
                  TRUST_TIER_PRIORITY[a.trustTier.tier];
                if (tierDiff !== 0) return tierDiff;
                if (a.isVerified !== b.isVerified) return a.isVerified ? -1 : 1;
                return (b.verifiedScore ?? 0) - (a.verifiedScore ?? 0);
              });

              const primarySkill = sortedSkills[0];
              const primarySkillSlug = primarySkill?.skillTag.slug ?? "";
              const primaryTrustTier = primarySkill?.trustTier;

              return (
                <div
                  key={mentor.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-bold text-slate-900">
                            {mentor.displayName}
                          </h3>
                          {primaryTrustTier && (
                            <span
                              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getTrustTierBadgeClass(
                                primaryTrustTier
                              )}`}
                              title={primaryTrustTier.labelTh}
                            >
                              <TrustTierIcon tier={primaryTrustTier.tier} />
                              <span>{primaryTrustTier.label}</span>
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {mentor.major} • ชั้นปีที่ {mentor.yearLevel} • โหมด{" "}
                          <span className="font-medium text-slate-700">
                            {mentor.preferredMode}
                          </span>
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-2 text-xs">
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 font-semibold text-amber-800">
                          <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                          {mentor.avgRating.toFixed(1)} ({mentor.reviewCount})
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-1 font-semibold text-blue-900">
                          <Clock className="h-3.5 w-3.5" />
                          {Math.round(mentor.punctualityScore)}%
                        </span>
                      </div>
                    </div>

                    {mentor.bio && (
                      <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-slate-600">
                        {mentor.bio}
                      </p>
                    )}

                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {sortedSkills.map((us) => (
                        <span
                          key={us.id}
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${getTrustTierBadgeClass(
                            us.trustTier
                          )}`}
                          title={`${us.trustTier.label} • ${us.trustTier.labelTh}`}
                        >
                          <TrustTierIcon tier={us.trustTier.tier} />
                          <span>{us.skillTag.name}</span>
                          <span className="opacity-80">
                            • {us.trustTier.label}
                            {us.isVerified && us.verifiedScore !== null
                              ? ` (${us.verifiedScore}%)`
                              : ""}
                          </span>
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                    <span className="text-[11px] text-slate-500">
                      ว่าง {slots.length} ช่วงเวลา (เช่น {slots.slice(0, 2).join(", ") || "นัดหมายยืดหยุ่น"})
                    </span>
                    <Link
                      href={
                        primarySkillSlug
                          ? `/match?skill=${primarySkillSlug}`
                          : "/match"
                      }
                      className="inline-flex items-center gap-1 text-xs font-semibold text-blue-900 hover:underline"
                    >
                      <span>ดูคะแนนจับคู่</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
