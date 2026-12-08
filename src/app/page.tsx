import Link from "next/link";
import { SkillDirection } from "@prisma/client";
import {
  ArrowRight,
  Award,
  BookOpenCheck,
  CalendarCheck2,
  CheckCircle2,
  Clock,
  GraduationCap,
  MessageSquareText,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Users,
} from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  ACADEMIC_INTEGRITY_PLEDGE,
  BRAND_NAME,
  parseJsonArray,
} from "@/lib/skills";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [
    currentUser,
    verifiedMentorsCount,
    skillsCount,
    qnaPostsCount,
    completedSessionsCount,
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
      where: { status: "COMPLETED" },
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
            isVerified: true,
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
        avgRating: true,
        punctualityScore: true,
        reviewCount: true,
        userSkills: {
          where: { direction: SkillDirection.TEACH },
          include: { skillTag: true },
          orderBy: [{ isVerified: "desc" }, { verifiedScore: "desc" }],
        },
      },
    }),
  ]);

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

      {/* Core Standardized Skills Grid */}
      <section>
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">
              หมวดหมู่ทักษะมาตรฐาน (Standardized Skill Tags)
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              เลือกทักษะที่อยากเรียนรู้เพื่อจับคู่ติวเตอร์ หรือทดสอบเพื่อรับ Verified Mentor Badge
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
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700">
                    {tag.category.name}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                    <CheckCircle2 className="h-3 w-3" />
                    {tag._count.userSkills} ติวเตอร์
                  </span>
                </div>

                <h3 className="mt-3 text-base font-bold text-slate-900">
                  {tag.name}
                </h3>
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
                    href="/quiz"
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100"
                  >
                    <span>ดูควิซ</span>
                  </Link>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Top Verified Mentors Preview */}
      <section>
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">
              พี่ติวเตอร์แนะนำที่ผ่านการยืนยันแล้ว (Top Verified Mentors)
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              นักศึกษา มทร.พระนคร ที่ผ่านการทดสอบสกิลและมีคะแนนความตรงต่อเวลาสูง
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
            ยังไม่มีพี่ติวเตอร์ที่ผ่านการยืนยันสกิลในขณะนี้ — เป็นคนแรกที่ทำแบบทดสอบได้เลย!
          </div>
        ) : (
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            {topMentors.map((mentor) => {
              const verifiedSkills = mentor.userSkills.filter((s) => s.isVerified);
              const primarySkillSlug =
                verifiedSkills[0]?.skillTag.slug ??
                mentor.userSkills[0]?.skillTag.slug ??
                "";
              const slots = parseJsonArray<string>(mentor.availableSlots);

              return (
                <div
                  key={mentor.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="text-base font-bold text-slate-900">
                          {mentor.displayName}
                        </h3>
                        <p className="text-xs text-slate-500">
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
                      {verifiedSkills.map((us) => (
                        <span
                          key={us.id}
                          className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800"
                        >
                          <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                          <span>{us.skillTag.name}</span>
                          {us.verifiedScore !== null && (
                            <span className="text-emerald-700">
                              ({us.verifiedScore}%)
                            </span>
                          )}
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
