"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  Filter,
  HelpCircle,
  Lock,
  Play,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Users,
  XCircle,
} from "lucide-react";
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
  verifiedMentorCount: number;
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
  durationSec: number;
  startedAt: string;
  submittedAt: string;
}

interface QuizHubResponse {
  authenticated: boolean;
  timeLimitSec: number;
  passThreshold: number;
  skillTags: QuizSkillItem[];
  recentAttempts: QuizAttemptItem[];
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}m ${String(secs).padStart(2, "0")}s`;
}

export default function QuizHubPage() {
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

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      {/* Header Banner */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800">
              <ShieldCheck className="h-3.5 w-3.5" />
              Rule-Based Auto-Approve Engine • Zero AI
            </div>
            <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Skill Verification Hub • ศูนย์ทดสอบยืนยันทักษะ
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 sm:text-base">
              รับป้าย{" "}
              <span className="font-semibold text-teal-800">
                Verified Mentor Skill
              </span>{" "}
              บน {BRAND_NAME} แบบอัตโนมัติทันที (Auto-Approve) ด้วยแบบทดสอบจับเวลา{" "}
              {data ? Math.round(data.timeLimitSec / 60) : 7} นาที (สูงสุด 5
              ข้อ ครอบคลุม Single Choice, Multi Choice และ Concept Matching)
              เมื่อได้คะแนน{" "}
              <span className="font-semibold text-blue-900">
                &ge; {data?.passThreshold ?? 70}%
              </span>{" "}
              ระบบจะอนุมัติป้ายยืนยันทักษะและเพิ่มคะแนนจัดอันดับติวเตอร์ให้ทันทีโดยไม่ต้องรอแอดมิน
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3 sm:min-w-[330px]">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-center">
              <div className="text-xs font-medium text-slate-500">Time Limit</div>
              <div className="mt-1 flex items-center justify-center gap-1 text-lg font-bold text-slate-900">
                <Clock className="h-4 w-4 text-blue-800" />
                {data ? `${Math.round(data.timeLimitSec / 60)} min` : "7 min"}
              </div>
              <div className="text-[11px] text-slate-500">จับเวลาอัตโนมัติ</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-center">
              <div className="text-xs font-medium text-slate-500">Auto-Pass</div>
              <div className="mt-1 flex items-center justify-center gap-1 text-lg font-bold text-teal-700">
                <Award className="h-4 w-4" />
                &ge; {data?.passThreshold ?? 70}%
              </div>
              <div className="text-[11px] text-slate-500">อนุมัติทันที</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-center">
              <div className="text-xs font-medium text-slate-500">Your Badges</div>
              <div className="mt-1 text-lg font-bold text-blue-900">
                {data?.authenticated ? verifiedCount : "—"}
              </div>
              <div className="text-[11px] text-slate-500">ทักษะที่ผ่านแล้ว</div>
            </div>
          </div>
        </div>

        {/* Auth Notice if logged out */}
        {data && !data.authenticated && (
          <div className="mt-5 flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2.5">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <div>
                <p className="font-semibold">
                  เข้าสู่ระบบด้วยอีเมล @rmutp.ac.th / @mail.rmutp.ac.th เพื่อเริ่มทำแบบทดสอบ
                </p>
                <p className="text-xs text-amber-800">
                  คุณสามารถดูรายการทักษะมาตรฐานทั้งหมดด้านล่างได้ และเข้าสู่ระบบเพื่อบันทึกผลคะแนนและรับป้าย Verified Skill
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Link
                href="/login"
                className="rounded-lg bg-blue-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800"
              >
                เข้าสู่ระบบ
              </Link>
              <Link
                href="/register"
                className="rounded-lg border border-amber-300 bg-white px-3.5 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100"
              >
                สมัครสมาชิก
              </Link>
            </div>
          </div>
        )}
      </section>

      {/* Filter Bar */}
      <section className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
            <Filter className="h-3.5 w-3.5" />
            หมวดหมู่ทักษะ:
          </span>
          <button
            type="button"
            onClick={() => setSelectedCategory("ALL")}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              selectedCategory === "ALL"
                ? "bg-blue-900 text-white"
                : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            All Skills ({data?.skillTags.length ?? 0})
          </button>
          {categories.map((cat) => (
            <button
              key={cat.slug}
              type="button"
              onClick={() => setSelectedCategory(cat.slug)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                selectedCategory === cat.slug
                  ? "bg-blue-900 text-white"
                  : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => void loadQuizHub()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          รีเฟรช
        </button>
      </section>

      {/* Loading / Error */}
      {loading && (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((idx) => (
            <div
              key={idx}
              className="h-56 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
            />
          ))}
        </div>
      )}

      {error && !loading && (
        <div className="mt-6 rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800">
          <p className="font-semibold">ไม่สามารถโหลดข้อมูลแบบทดสอบได้</p>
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

            return (
              <article
                key={skill.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-blue-200 hover:shadow-md"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="inline-flex items-center rounded-md bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-700">
                      {skill.category.name}
                    </span>
                    {data.authenticated ? (
                      isVerified ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-800">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Verified {verifiedScore !== null ? `(${verifiedScore}%)` : ""}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600">
                          Not Verified
                        </span>
                      )
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full border border-blue-100 bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-800">
                        <Sparkles className="h-3 w-3" />
                        Auto-Approve
                      </span>
                    )}
                  </div>

                  <h2 className="mt-3 text-lg font-bold text-slate-900">
                    {skill.name}
                  </h2>
                  {skill.nameTh && (
                    <p className="text-xs font-medium text-blue-900">
                      {skill.nameTh}
                    </p>
                  )}
                  <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-600">
                    {skill.description}
                  </p>
                </div>

                <div className="mt-5 border-t border-slate-100 pt-4">
                  <div className="flex items-center justify-between text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1">
                      <HelpCircle className="h-3.5 w-3.5 text-slate-400" />
                      คลังข้อสอบ {skill.questionCount} ข้อ (สุ่ม 5 ข้อ)
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3.5 w-3.5 text-slate-400" />
                      {skill.verifiedMentorCount} Verified
                    </span>
                  </div>

                  {skill.latestAttempt && (
                    <div className="mt-2 flex items-center justify-between rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px] text-slate-600">
                      <span>ล่าสุด: {skill.latestAttempt.scorePercent}%</span>
                      <span
                        className={
                          skill.latestAttempt.passed
                            ? "font-semibold text-teal-700"
                            : "font-semibold text-rose-700"
                        }
                      >
                        {skill.latestAttempt.passed ? "PASS" : "NOT PASSED"}
                      </span>
                    </div>
                  )}

                  <div className="mt-3 flex items-center gap-2">
                    {hasQuestions ? (
                      <Link
                        href={`/quiz/${skill.slug}`}
                        className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold transition ${
                          isVerified
                            ? "border border-teal-300 bg-teal-50 text-teal-900 hover:bg-teal-100"
                            : "bg-blue-900 text-white hover:bg-blue-800"
                        }`}
                      >
                        <Play className="h-3.5 w-3.5" />
                        {isVerified
                          ? "ทำแบบทดสอบอีกครั้ง (อัปคะแนน)"
                          : "เริ่มทำแบบทดสอบ (7 นาที)"}
                      </Link>
                    ) : (
                      <span className="inline-flex flex-1 cursor-not-allowed items-center justify-center rounded-xl border border-slate-200 bg-slate-100 px-4 py-2.5 text-xs font-medium text-slate-400">
                        กำลังเพิ่มคลังข้อสอบ
                      </span>
                    )}
                    <Link
                      href={`/match?skill=${skill.slug}`}
                      className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      title="ค้นหาติวเตอร์ในทักษะนี้"
                    >
                      หาติวเตอร์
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
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-5">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <BookOpen className="h-4 w-4 text-blue-900" />
              เกณฑ์การให้คะแนนและอนุมัติอัตโนมัติ (Deterministic Rules)
            </div>
            <ul className="mt-3 space-y-2.5 text-xs leading-relaxed text-slate-600">
              <li className="flex items-start gap-2">
                <span className="mt-0.5 inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-blue-900" />
                <span>
                  <strong>Single Choice (1 คะแนน):</strong>{" "}
                  เลือกคำตอบที่ถูกต้องที่สุดเพียง 1 ข้อ
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-0.5 inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-blue-900" />
                <span>
                  <strong>Multi Choice (1 คะแนน):</strong>{" "}
                  เลือกคำตอบที่ถูกต้องครบทุกตัวเลือกที่กำหนด
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-0.5 inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-blue-900" />
                <span>
                  <strong>Concept Matching (คะแนนตามสัดส่วนคู่ที่ถูก):</strong>{" "}
                  จับคู่แนวคิดด้านซ้ายกับคำอธิบายด้านขวาให้ถูกต้อง
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-0.5 inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-teal-700" />
                <span>
                  <strong>Auto-Approve &ge; {data.passThreshold}%:</strong>{" "}
                  เมื่อคะแนนรวมถึงเกณฑ์ ระบบจะอัปเดต{" "}
                  <code className="rounded bg-slate-100 px-1 py-0.5 text-[11px]">
                    TEACH
                  </code>{" "}
                  สกิลของคุณเป็น <strong>Verified</strong>{" "}
                  และได้รับโบนัสคะแนนจับคู่สูงสุด +20 คะแนนทันที
                </span>
              </li>
            </ul>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-7">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">
                ประวัติการทำแบบทดสอบล่าสุดของคุณ (Recent Quiz Attempts)
              </h2>
              <Link
                href="/profile"
                className="text-xs font-semibold text-blue-900 hover:underline"
              >
                จัดการโปรไฟล์ &rarr;
              </Link>
            </div>

            {!data.authenticated ? (
              <p className="mt-4 rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                เข้าสู่ระบบเพื่อดูประวัติการทำแบบทดสอบและสถานะ Verified Skill ของคุณ
              </p>
            ) : data.recentAttempts.length === 0 ? (
              <p className="mt-4 rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                ยังไม่มีประวัติการทำแบบทดสอบ เลือกทักษะด้านบนเพื่อเริ่มทดสอบยืนยันสกิลได้เลย!
              </p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="pb-2 font-semibold">Skill</th>
                      <th className="pb-2 font-semibold">Score</th>
                      <th className="pb-2 font-semibold">Result</th>
                      <th className="pb-2 font-semibold">Duration</th>
                      <th className="pb-2 font-semibold">Submitted</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.recentAttempts.map((attempt) => (
                      <tr key={attempt.id} className="text-slate-700">
                        <td className="py-2.5 pr-3 font-medium text-slate-900">
                          <Link
                            href={`/quiz/${attempt.skillTag.slug}`}
                            className="hover:text-blue-900 hover:underline"
                          >
                            {attempt.skillTag.name}
                          </Link>
                        </td>
                        <td className="py-2.5 pr-3 font-bold">
                          {attempt.scorePercent}%
                        </td>
                        <td className="py-2.5 pr-3">
                          {attempt.passed ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-teal-800">
                              <CheckCircle2 className="h-3 w-3" />
                              Auto-Approved
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                              <XCircle className="h-3 w-3" />
                              Below 70%
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 pr-3 text-slate-500">
                          {formatDuration(attempt.durationSec)}
                        </td>
                        <td className="py-2.5 text-slate-500">
                          {new Date(attempt.submittedAt).toLocaleString("th-TH", {
                            dateStyle: "short",
                            timeStyle: "short",
                          })}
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
