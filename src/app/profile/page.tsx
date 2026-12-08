"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  AlertTriangle,
  Award,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  FolderGit2,
  KeyRound,
  Plus,
  RefreshCw,
  Save,
  ShieldCheck,
  Star,
  Trash2,
  User as UserIcon,
} from "lucide-react";
import {
  AVAILABILITY_SLOTS,
  SESSION_DURATION_OPTIONS,
  parseJsonArray,
} from "@/lib/skills";

type SkillLevel = "BEGINNER" | "INTERMEDIATE" | "ADVANCED";
type PreferredMode = "ONLINE" | "ONSITE" | "BOTH";

interface SkillTagDto {
  id: string;
  slug: string;
  name: string;
  nameTh: string | null;
  description: string;
  isCore: boolean;
  verifiedMentorCount: number;
  quizQuestionCount: number;
}

interface SkillCategoryDto {
  id: string;
  slug: string;
  name: string;
  nameTh: string | null;
  skills: SkillTagDto[];
}

interface UserSkillDto {
  id: string;
  skillTagId: string;
  direction: "TEACH" | "LEARN";
  level: SkillLevel;
  isVerified: boolean;
  verifiedScore: number | null;
  verifiedAt: string | null;
  portfolioNote: string | null;
  skillTag: {
    id: string;
    slug: string;
    name: string;
    nameTh: string | null;
  };
}

interface QuizAttemptDto {
  id: string;
  skillTagId: string;
  scorePercent: number;
  passed: boolean;
  durationSec: number;
  submittedAt: string;
  skillTag: {
    slug: string;
    name: string;
    nameTh: string | null;
  };
}

interface PortfolioItem {
  title: string;
  url: string;
  description?: string;
}

interface UserProfileDto {
  id: string;
  email: string;
  emailVerified: boolean;
  verificationCode: string | null;
  displayName: string;
  studentCode: string | null;
  major: string;
  yearLevel: number;
  bio: string;
  preferredMode: PreferredMode;
  availableSlots: string;
  sessionDurationPref: number;
  portfolioUrl: string | null;
  portfolioItems: string;
  avgRating: number;
  punctualityScore: number;
  reviewCount: number;
  role: "STUDENT" | "ADMIN";
  userSkills: UserSkillDto[];
  quizAttempts: QuizAttemptDto[];
}

interface SelectedSkillState {
  level: SkillLevel;
  portfolioNote: string;
  isVerified?: boolean;
  verifiedScore?: number | null;
}

export default function ProfilePage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [user, setUser] = useState<UserProfileDto | null>(null);
  const [categories, setCategories] = useState<SkillCategoryDto[]>([]);

  // Form states
  const [displayName, setDisplayName] = useState("");
  const [studentCode, setStudentCode] = useState("");
  const [major, setMajor] = useState("Computer Science");
  const [yearLevel, setYearLevel] = useState(2);
  const [bio, setBio] = useState("");
  const [preferredMode, setPreferredMode] = useState<PreferredMode>("BOTH");
  const [sessionDurationPref, setSessionDurationPref] = useState(60);
  const [availableSlots, setAvailableSlots] = useState<string[]>([]);
  const [portfolioUrl, setPortfolioUrl] = useState("");
  const [portfolioItems, setPortfolioItems] = useState<PortfolioItem[]>([]);

  // Skill maps keyed by skillTagId
  const [teachMap, setTeachMap] = useState<Record<string, SelectedSkillState>>({});
  const [learnMap, setLearnMap] = useState<Record<string, SelectedSkillState>>({});

  // Email verification widget
  const [verifyCodeInput, setVerifyCodeInput] = useState("");
  const [devVerificationCode, setDevVerificationCode] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);

  // Feedback
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const hydrateFormFromUser = useCallback((u: UserProfileDto) => {
    setDisplayName(u.displayName);
    setStudentCode(u.studentCode ?? "");
    setMajor(u.major);
    setYearLevel(u.yearLevel);
    setBio(u.bio ?? "");
    setPreferredMode(u.preferredMode);
    setSessionDurationPref(u.sessionDurationPref);
    setAvailableSlots(parseJsonArray<string>(u.availableSlots));
    setPortfolioUrl(u.portfolioUrl ?? "");
    setPortfolioItems(parseJsonArray<PortfolioItem>(u.portfolioItems));

    const nextTeach: Record<string, SelectedSkillState> = {};
    const nextLearn: Record<string, SelectedSkillState> = {};

    for (const us of u.userSkills) {
      if (us.direction === "TEACH") {
        nextTeach[us.skillTagId] = {
          level: us.level,
          portfolioNote: us.portfolioNote ?? "",
          isVerified: us.isVerified,
          verifiedScore: us.verifiedScore,
        };
      } else {
        nextLearn[us.skillTagId] = {
          level: us.level,
          portfolioNote: us.portfolioNote ?? "",
        };
      }
    }

    setTeachMap(nextTeach);
    setLearnMap(nextLearn);
    if (!u.emailVerified && u.verificationCode) {
      setDevVerificationCode(u.verificationCode);
    }
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [meRes, skillsRes] = await Promise.all([
        fetch("/api/auth/me", { cache: "no-store" }),
        fetch("/api/skills", { cache: "no-store" }),
      ]);

      const meData = (await meRes.json()) as { user: UserProfileDto | null };
      const skillsData = (await skillsRes.json()) as {
        categories: SkillCategoryDto[];
      };

      setCategories(skillsData.categories ?? []);
      if (meData.user) {
        setUser(meData.user);
        hydrateFormFromUser(meData.user);
      } else {
        setUser(null);
      }
    } catch {
      setError("ไม่สามารถโหลดข้อมูลโปรไฟล์ได้ กรุณาลองใหม่อีกครั้ง");
    } finally {
      setLoading(false);
    }
  }, [hydrateFormFromUser]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const weekdaySlots = useMemo(
    () => AVAILABILITY_SLOTS.filter((s) => s.dayGroup === "WEEKDAY_EVENING"),
    []
  );
  const weekendSlots = useMemo(
    () => AVAILABILITY_SLOTS.filter((s) => s.dayGroup === "WEEKEND"),
    []
  );

  const toggleSlot = (slotId: string) => {
    setAvailableSlots((prev) =>
      prev.includes(slotId)
        ? prev.filter((id) => id !== slotId)
        : [...prev, slotId]
    );
  };

  const selectAllWeekdayEvenings = () => {
    const ids = weekdaySlots.map((s) => s.id);
    setAvailableSlots((prev) => Array.from(new Set([...prev, ...ids])));
  };

  const selectAllWeekends = () => {
    const ids = weekendSlots.map((s) => s.id);
    setAvailableSlots((prev) => Array.from(new Set([...prev, ...ids])));
  };

  const addPortfolioItem = () => {
    setPortfolioItems((prev) => [
      ...prev,
      { title: "", url: "", description: "" },
    ]);
  };

  const updatePortfolioItem = (
    index: number,
    field: keyof PortfolioItem,
    value: string
  ) => {
    setPortfolioItems((prev) =>
      prev.map((item, idx) =>
        idx === index ? { ...item, [field]: value } : item
      )
    );
  };

  const removePortfolioItem = (index: number) => {
    setPortfolioItems((prev) => prev.filter((_, idx) => idx !== index));
  };

  const toggleTeachSkill = (skillTagId: string) => {
    setTeachMap((prev) => {
      if (prev[skillTagId]) {
        const next = { ...prev };
        delete next[skillTagId];
        return next;
      }
      const existingFromServer = user?.userSkills.find(
        (us) => us.skillTagId === skillTagId && us.direction === "TEACH"
      );
      return {
        ...prev,
        [skillTagId]: {
          level: existingFromServer?.level ?? "INTERMEDIATE",
          portfolioNote: existingFromServer?.portfolioNote ?? "",
          isVerified: existingFromServer?.isVerified ?? false,
          verifiedScore: existingFromServer?.verifiedScore ?? null,
        },
      };
    });
  };

  const toggleLearnSkill = (skillTagId: string) => {
    setLearnMap((prev) => {
      if (prev[skillTagId]) {
        const next = { ...prev };
        delete next[skillTagId];
        return next;
      }
      return {
        ...prev,
        [skillTagId]: {
          level: "BEGINNER",
          portfolioNote: "",
        },
      };
    });
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccessMessage(null);

    try {
      const teachSkills = Object.entries(teachMap).map(([skillTagId, val]) => ({
        skillTagId,
        level: val.level,
        portfolioNote: val.portfolioNote,
      }));

      const learnSkills = Object.entries(learnMap).map(([skillTagId, val]) => ({
        skillTagId,
        level: val.level,
        portfolioNote: val.portfolioNote,
      }));

      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName,
          studentCode: studentCode.trim() || null,
          major,
          yearLevel: Number(yearLevel),
          bio,
          preferredMode,
          sessionDurationPref: Number(sessionDurationPref),
          availableSlots,
          portfolioUrl: portfolioUrl.trim() || null,
          portfolioItems,
          teachSkills,
          learnSkills,
        }),
      });

      const data = (await res.json()) as {
        user?: UserProfileDto;
        error?: string;
      };

      if (!res.ok || !data.user) {
        setError(data.error ?? "บันทึกข้อมูลไม่สำเร็จ (Save failed)");
        return;
      }

      setUser(data.user);
      hydrateFormFromUser(data.user);
      window.dispatchEvent(new Event("rmutp-auth-changed"));
      setSuccessMessage(
        "บันทึกโปรไฟล์ เวลาว่าง และทักษะเรียบร้อยแล้ว (สถานะ Verified Skill ถูกเก็บรักษาไว้)"
      );
    } catch {
      setError("เกิดข้อผิดพลาดในการบันทึกข้อมูล");
    } finally {
      setSaving(false);
    }
  };

  const handleVerifyEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setVerifying(true);
    setError(null);
    setSuccessMessage(null);

    try {
      const res = await fetch("/api/auth/verify-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: verifyCodeInput.trim() }),
      });
      const data = (await res.json()) as {
        emailVerified?: boolean;
        message?: string;
        error?: string;
      };
      if (!res.ok) {
        setError(data.error ?? "รหัสยืนยันไม่ถูกต้อง");
        return;
      }
      window.dispatchEvent(new Event("rmutp-auth-changed"));
      setSuccessMessage(data.message ?? "ยืนยันอีเมลสำเร็จแล้ว!");
      await loadData();
    } catch {
      setError("ไม่สามารถยืนยันอีเมลได้");
    } finally {
      setVerifying(false);
    }
  };

  const handleResendCode = async () => {
    setVerifying(true);
    setError(null);
    setSuccessMessage(null);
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
        setError(data.error ?? "ขอรหัสใหม่ไม่สำเร็จ");
        return;
      }
      setDevVerificationCode(data.devVerificationCode ?? null);
      if (data.devVerificationCode) {
        setVerifyCodeInput(data.devVerificationCode);
      }
      setSuccessMessage(data.message ?? "สร้างรหัสยืนยันใหม่แล้ว");
    } catch {
      setError("ไม่สามารถขอรหัสยืนยันใหม่ได้");
    } finally {
      setVerifying(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <div className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-14 sm:px-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <UserIcon className="mx-auto h-10 w-10 text-blue-900" />
          <h1 className="mt-3 text-xl font-bold text-slate-900">
            กรุณาเข้าสู่ระบบเพื่อจัดการโปรไฟล์
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            ตั้งค่าทักษะที่สอน/อยากเรียน เวลาว่างหลัง 19:00 น. หรือวันเสาร์–อาทิตย์ และ Portfolio
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link
              href="/login"
              className="rounded-xl bg-blue-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
            >
              เข้าสู่ระบบ (Login)
            </Link>
            <Link
              href="/register"
              className="rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              สมัครสมาชิก
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
      {/* Header Summary Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold text-slate-900">
                {user.displayName}
              </h1>
              {user.emailVerified ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  RMUTP Email Verified
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                  Email Unverified
                </span>
              )}
              {user.role === "ADMIN" && (
                <span className="rounded-full bg-blue-900 px-2.5 py-0.5 text-xs font-semibold text-white">
                  ADMIN
                </span>
              )}
            </div>
            <p className="mt-1 text-sm text-slate-600">
              {user.email} • {user.major} (Year {user.yearLevel})
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-center">
              <div className="flex items-center justify-center gap-1 font-bold text-slate-900">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                <span>{user.avgRating.toFixed(1)}</span>
              </div>
              <div className="text-[11px] text-slate-500">
                {user.reviewCount} รีวิว
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-center">
              <div className="font-bold text-blue-900">
                {Math.round(user.punctualityScore)}%
              </div>
              <div className="text-[11px] text-slate-500">ความตรงเวลา</div>
            </div>
          </div>
        </div>
      </div>

      {/* Email Verification Widget if Unverified */}
      {!user.emailVerified && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 shadow-xs">
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
            <div className="flex-1">
              <h2 className="text-sm font-bold text-amber-950">
                ยืนยันอีเมล มทร.พระนคร (RMUTP Email Verification)
              </h2>
              <p className="mt-1 text-xs text-amber-900">
                กรุณากรอกรหัสยืนยัน 6 หลักสำหรับอีเมล <strong>{user.email}</strong>{" "}
                เพื่อแสดงสัญลักษณ์นักศึกษา มทร.พระนคร ที่ยืนยันตัวตนแล้ว
              </p>

              {devVerificationCode && (
                <div className="mt-3 inline-flex items-center gap-2 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs">
                  <span className="text-slate-600">Simulated Dev Code:</span>
                  <span className="font-mono text-sm font-bold tracking-widest text-blue-900">
                    {devVerificationCode}
                  </span>
                </div>
              )}

              <form
                onSubmit={handleVerifyEmail}
                className="mt-3 flex flex-wrap items-center gap-2"
              >
                <div className="relative">
                  <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    maxLength={6}
                    inputMode="numeric"
                    value={verifyCodeInput}
                    onChange={(e) => setVerifyCodeInput(e.target.value)}
                    placeholder="รหัส 6 หลัก"
                    className="w-40 rounded-lg border border-amber-300 bg-white py-2 pl-8 pr-3 font-mono text-sm tracking-widest text-slate-900 outline-none focus:border-blue-900"
                  />
                </div>
                <button
                  type="submit"
                  disabled={verifying}
                  className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
                >
                  {verifying ? "กำลังตรวจสอบ..." : "ยืนยันอีเมล"}
                </button>
                <button
                  type="button"
                  onClick={handleResendCode}
                  disabled={verifying}
                  className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-white px-3 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-60"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>ขอรหัสใหม่</span>
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Alerts */}
      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
          <span>{error}</span>
        </div>
      )}

      {successMessage && (
        <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-800">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          <span>{successMessage}</span>
        </div>
      )}

      <form onSubmit={handleSaveProfile} className="space-y-6">
        {/* Section 1: Basic Info */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <UserIcon className="h-4 w-4 text-blue-900" />
            <span>ข้อมูลส่วนตัวและประวัติการเรียน (Academic Profile)</span>
          </h2>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="prof-displayName"
                className="block text-xs font-semibold text-slate-700"
              >
                ชื่อที่แสดง (Display Name) *
              </label>
              <input
                id="prof-displayName"
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-900"
              />
            </div>

            <div>
              <label
                htmlFor="prof-studentCode"
                className="block text-xs font-semibold text-slate-700"
              >
                รหัสนักศึกษา (Student Code)
              </label>
              <input
                id="prof-studentCode"
                type="text"
                value={studentCode}
                onChange={(e) => setStudentCode(e.target.value)}
                placeholder="6611400xxx"
                className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-900"
              />
            </div>

            <div>
              <label
                htmlFor="prof-major"
                className="block text-xs font-semibold text-slate-700"
              >
                สาขาวิชา (Major)
              </label>
              <input
                id="prof-major"
                type="text"
                value={major}
                onChange={(e) => setMajor(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-900"
              />
            </div>

            <div>
              <label
                htmlFor="prof-year"
                className="block text-xs font-semibold text-slate-700"
              >
                ชั้นปี (Year Level)
              </label>
              <select
                id="prof-year"
                value={yearLevel}
                onChange={(e) => setYearLevel(Number(e.target.value))}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-900"
              >
                <option value={1}>ปี 1 (Year 1)</option>
                <option value={2}>ปี 2 (Year 2)</option>
                <option value={3}>ปี 3 (Year 3)</option>
                <option value={4}>ปี 4 (Year 4)</option>
              </select>
            </div>
          </div>

          <div className="mt-4">
            <label
              htmlFor="prof-bio"
              className="block text-xs font-semibold text-slate-700"
            >
              แนะนำตัวและแนวทางการเรียนรู้ (Bio)
            </label>
            <textarea
              id="prof-bio"
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="เล่าเกี่ยวกับความถนัด วิชาที่กำลังสนใจ หรือสไตล์การติวแบบเป็นกันเอง..."
              className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-900"
            />
          </div>
        </section>

        {/* Section 2: Portfolio URL & Portfolio Items */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <FolderGit2 className="h-4 w-4 text-blue-900" />
              <span>ผลงานและแฟ้มสะสมงาน (Portfolio &amp; Projects)</span>
            </h2>
            <button
              type="button"
              onClick={addPortfolioItem}
              className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-900 hover:bg-blue-100"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>เพิ่มรายการผลงาน</span>
            </button>
          </div>

          <div className="mt-4">
            <label
              htmlFor="prof-portfolioUrl"
              className="block text-xs font-semibold text-slate-700"
            >
              ลิงก์ Portfolio หลัก (GitHub, Figma, Website)
            </label>
            <div className="mt-1.5 flex items-center gap-2">
              <input
                id="prof-portfolioUrl"
                type="url"
                value={portfolioUrl}
                onChange={(e) => setPortfolioUrl(e.target.value)}
                placeholder="https://github.com/your-username"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-900"
              />
              {portfolioUrl.trim() && (
                <a
                  href={portfolioUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>เปิด</span>
                </a>
              )}
            </div>
          </div>

          <div className="mt-4 space-y-3">
            {portfolioItems.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">
                ยังไม่มีรายการผลงาน — กด &quot;เพิ่มรายการผลงาน&quot; เพื่อแสดงโปรเจกต์ให้เพื่อนดูประกอบการจับคู่
              </p>
            ) : (
              portfolioItems.map((item, index) => (
                <div
                  key={index}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-700">
                      ผลงาน #{index + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => removePortfolioItem(index)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-red-600 hover:text-red-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>ลบ</span>
                    </button>
                  </div>

                  <div className="mt-2.5 grid gap-3 sm:grid-cols-2">
                    <input
                      type="text"
                      value={item.title}
                      onChange={(e) =>
                        updatePortfolioItem(index, "title", e.target.value)
                      }
                      placeholder="ชื่อโปรเจกต์ เช่น RMUTP Bus Tracker"
                      className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-blue-900"
                    />
                    <input
                      type="url"
                      value={item.url}
                      onChange={(e) =>
                        updatePortfolioItem(index, "url", e.target.value)
                      }
                      placeholder="https://github.com/..."
                      className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-blue-900"
                    />
                  </div>
                  <input
                    type="text"
                    value={item.description ?? ""}
                    onChange={(e) =>
                      updatePortfolioItem(index, "description", e.target.value)
                    }
                    placeholder="คำอธิบายสั้นๆ เกี่ยวกับเทคโนโลยีที่ใช้..."
                    className="mt-2.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-blue-900"
                  />
                </div>
              ))
            )}
          </div>
        </section>

        {/* Section 3: Standardized Availability Slot Picker */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <CalendarClock className="h-4 w-4 text-blue-900" />
            <span>
              ตารางเวลาว่างและรูปแบบการติว (Standardized Availability &amp; Mode)
            </span>
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            ออกแบบให้เหมาะกับตารางเรียน CS: ช่วงค่ำวันธรรมดา (≥ 19:00 น.) และวันเสาร์–อาทิตย์
            ครั้งละ 1–2 ชั่วโมง
          </p>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                รูปแบบการเรียนที่สะดวก (Preferred Mode)
              </label>
              <div className="mt-1.5 grid grid-cols-3 gap-2">
                {(
                  [
                    { value: "BOTH", label: "ทั้งสองแบบ" },
                    { value: "ONLINE", label: "Online" },
                    { value: "ONSITE", label: "Onsite มทร." },
                  ] as const
                ).map((mode) => (
                  <button
                    key={mode.value}
                    type="button"
                    onClick={() => setPreferredMode(mode.value)}
                    className={`rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                      preferredMode === mode.value
                        ? "border-blue-900 bg-blue-900 text-white"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label
                htmlFor="prof-duration"
                className="block text-xs font-semibold text-slate-700"
              >
                ระยะเวลาต่อเซสชันที่ต้องการ (1–2 ชั่วโมง)
              </label>
              <select
                id="prof-duration"
                value={sessionDurationPref}
                onChange={(e) => setSessionDurationPref(Number(e.target.value))}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-900"
              >
                {SESSION_DURATION_OPTIONS.map((opt) => (
                  <option key={opt.minutes} value={opt.minutes}>
                    {opt.labelTh} ({opt.label})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Weekday Evenings >= 19:00 */}
          <div className="mt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-800">
                วันธรรมดา ช่วงค่ำ (Weekday Evenings ≥ 19:00 น.)
              </span>
              <button
                type="button"
                onClick={selectAllWeekdayEvenings}
                className="text-xs font-semibold text-blue-900 hover:underline"
              >
                เลือกช่วงค่ำวันธรรมดาทั้งหมด
              </button>
            </div>
            <div className="mt-2 grid gap-2 sm:grid-cols-3 lg:grid-cols-5">
              {weekdaySlots.map((slot) => {
                const selected = availableSlots.includes(slot.id);
                return (
                  <button
                    key={slot.id}
                    type="button"
                    onClick={() => toggleSlot(slot.id)}
                    className={`rounded-xl border px-3 py-2.5 text-left text-xs transition-colors ${
                      selected
                        ? "border-blue-900 bg-blue-50 text-blue-950 font-semibold"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <div>{slot.labelTh}</div>
                    <div className="text-[10px] opacity-75">{slot.label}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Weekends */}
          <div className="mt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-800">
                วันเสาร์–อาทิตย์ (Weekends)
              </span>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={selectAllWeekends}
                  className="text-xs font-semibold text-teal-800 hover:underline"
                >
                  เลือกเสาร์–อาทิตย์ทั้งหมด
                </button>
                <button
                  type="button"
                  onClick={() => setAvailableSlots([])}
                  className="text-xs font-medium text-slate-500 hover:underline"
                >
                  ล้างทั้งหมด
                </button>
              </div>
            </div>
            <div className="mt-2 grid gap-2 sm:grid-cols-3">
              {weekendSlots.map((slot) => {
                const selected = availableSlots.includes(slot.id);
                return (
                  <button
                    key={slot.id}
                    type="button"
                    onClick={() => toggleSlot(slot.id)}
                    className={`rounded-xl border px-3 py-2.5 text-left text-xs transition-colors ${
                      selected
                        ? "border-teal-700 bg-teal-50 text-teal-950 font-semibold"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <div>{slot.labelTh}</div>
                    <div className="text-[10px] opacity-75">{slot.label}</div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Section 4: TEACH Skills */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                <Award className="h-4 w-4 text-teal-700" />
                <span>ทักษะที่ฉันพร้อมสอนและแนะแนว (Skills I Can Mentor / TEACH)</span>
              </h2>
              <p className="mt-1 text-xs text-slate-600">
                เลือกทักษะที่คุณถนัด และทำแบบทดสอบ 7 นาที (≥70%) เพื่อรับ{" "}
                <strong>Verified Skill Badge</strong> อัตโนมัติทันที
              </p>
            </div>
            <Link
              href="/quiz"
              className="text-xs font-semibold text-teal-800 hover:underline"
            >
              ไปที่ศูนย์ทดสอบสกิล →
            </Link>
          </div>

          <div className="mt-4 space-y-4">
            {categories.map((cat) => (
              <div key={cat.id} className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  {cat.name} {cat.nameTh ? `• ${cat.nameTh}` : ""}
                </h3>
                <div className="grid gap-3 md:grid-cols-2">
                  {cat.skills.map((skill) => {
                    const selected = teachMap[skill.id];
                    const isChecked = Boolean(selected);

                    return (
                      <div
                        key={skill.id}
                        className={`rounded-xl border p-4 transition-colors ${
                          isChecked
                            ? "border-teal-300 bg-teal-50/40"
                            : "border-slate-200 bg-white"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <label className="flex cursor-pointer items-start gap-2.5">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => toggleTeachSkill(skill.id)}
                              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-700"
                            />
                            <div>
                              <div className="text-sm font-bold text-slate-900">
                                {skill.name}
                              </div>
                              {skill.nameTh && (
                                <div className="text-xs text-slate-600">
                                  {skill.nameTh}
                                </div>
                              )}
                            </div>
                          </label>

                          {selected?.isVerified ? (
                            <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                              <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                              Verified{" "}
                              {selected.verifiedScore !== null &&
                              selected.verifiedScore !== undefined
                                ? `${selected.verifiedScore}%`
                                : ""}
                            </span>
                          ) : isChecked ? (
                            <Link
                              href={`/quiz/${skill.slug}`}
                              className="inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 hover:bg-amber-100"
                            >
                              <Award className="h-3 w-3" />
                              ทดสอบเพื่อยืนยัน
                            </Link>
                          ) : null}
                        </div>

                        {isChecked && selected && (
                          <div className="mt-3 space-y-2 border-t border-teal-200/60 pt-3">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-semibold text-slate-700">
                                ระดับความเชี่ยวชาญ:
                              </span>
                              <select
                                value={selected.level}
                                onChange={(e) =>
                                  setTeachMap((prev) => ({
                                    ...prev,
                                    [skill.id]: {
                                      ...prev[skill.id],
                                      level: e.target.value as SkillLevel,
                                    },
                                  }))
                                }
                                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-900"
                              >
                                <option value="BEGINNER">Beginner</option>
                                <option value="INTERMEDIATE">Intermediate</option>
                                <option value="ADVANCED">Advanced</option>
                              </select>
                            </div>
                            <input
                              type="text"
                              value={selected.portfolioNote}
                              onChange={(e) =>
                                setTeachMap((prev) => ({
                                  ...prev,
                                  [skill.id]: {
                                    ...prev[skill.id],
                                    portfolioNote: e.target.value,
                                  },
                                }))
                              }
                              placeholder="ประสบการณ์ย่อในทักษะนี้ (เช่น โปรเจกต์ที่เคยทำ)..."
                              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:border-teal-700"
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Section 5: LEARN Skills */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <BookOpen className="h-4 w-4 text-blue-900" />
            <span>ทักษะที่ฉันอยากเรียนรู้เพิ่มเติม (Skills I Want to LEARN)</span>
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            เลือกทักษะที่คุณต้องการคำแนะนำจากพี่ติวเตอร์ในคณะ
          </p>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {categories
              .flatMap((cat) => cat.skills)
              .map((skill) => {
                const selected = learnMap[skill.id];
                const isChecked = Boolean(selected);

                return (
                  <div
                    key={skill.id}
                    className={`rounded-xl border p-3.5 transition-colors ${
                      isChecked
                        ? "border-blue-300 bg-blue-50/50"
                        : "border-slate-200 bg-white"
                    }`}
                  >
                    <label className="flex cursor-pointer items-start gap-2">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleLearnSkill(skill.id)}
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-900"
                      />
                      <div>
                        <div className="text-xs font-bold text-slate-900">
                          {skill.name}
                        </div>
                        {skill.nameTh && (
                          <div className="text-[11px] text-slate-500">
                            {skill.nameTh}
                          </div>
                        )}
                      </div>
                    </label>

                    {isChecked && selected && (
                      <select
                        value={selected.level}
                        onChange={(e) =>
                          setLearnMap((prev) => ({
                            ...prev,
                            [skill.id]: {
                              ...prev[skill.id],
                              level: e.target.value as SkillLevel,
                            },
                          }))
                        }
                        className="mt-2.5 w-full rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs text-slate-800"
                      >
                        <option value="BEGINNER">ระดับปัจจุบัน: Beginner</option>
                        <option value="INTERMEDIATE">
                          ระดับปัจจุบัน: Intermediate
                        </option>
                        <option value="ADVANCED">ระดับปัจจุบัน: Advanced</option>
                      </select>
                    )}
                  </div>
                );
              })}
          </div>
        </section>

        {/* Save Button */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <span className="text-xs text-slate-500">
            การบันทึกโปรไฟล์จะไม่ลบผลคะแนน Verified Skill ที่คุณสอบผ่านแล้ว
          </span>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-900 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-800 disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            <span>{saving ? "กำลังบันทึก..." : "บันทึกโปรไฟล์ (Save Profile)"}</span>
          </button>
        </div>
      </form>

      {/* Recent Quiz Attempts Summary */}
      {user.quizAttempts.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="text-base font-bold text-slate-900">
            ประวัติการทดสอบยืนยันสกิลล่าสุด (Recent Skill Quiz Attempts)
          </h2>
          <div className="mt-3 divide-y divide-slate-100">
            {user.quizAttempts.map((attempt) => (
              <div
                key={attempt.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
              >
                <div>
                  <span className="font-semibold text-slate-900">
                    {attempt.skillTag.name}
                  </span>{" "}
                  <span className="text-slate-500">
                    ({new Date(attempt.submittedAt).toLocaleString("th-TH")})
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-semibold ${
                      attempt.passed
                        ? "bg-emerald-50 text-emerald-800"
                        : "bg-slate-100 text-slate-700"
                    }`}
                  >
                    {attempt.scorePercent}% •{" "}
                    {attempt.passed ? "ผ่าน (Auto-Approved)" : "ยังไม่ผ่าน"}
                  </span>
                  <Link
                    href={`/quiz/${attempt.skillTag.slug}`}
                    className="font-semibold text-blue-900 hover:underline"
                  >
                    สอบอีกครั้ง
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
