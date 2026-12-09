"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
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
  Sparkles,
  Star,
  Trash2,
  User as UserIcon,
} from "lucide-react";
import { usePreferences } from "@/components/PreferencesProvider";
import {
  AVAILABILITY_SLOTS,
  SESSION_DURATION_OPTIONS,
  SKILL_SUBTOPIC_PRESETS,
  parseJsonArray,
} from "@/lib/skills";
import { evaluateSkillTrustTier } from "@/lib/rules";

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
  questionCount?: number;
  subtopicPresets?: string[];
}

interface SkillCategoryDto {
  id: string;
  slug: string;
  name: string;
  nameTh: string | null;
  skills: SkillTagDto[];
}

function parseSubtopicList(raw: string): string[] {
  return raw
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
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
  isFlagged?: boolean;
  completedSessionsBySkill?: Record<string, number>;
  openReportsCount?: number;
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
  const { lang, t } = usePreferences();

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

      const loadErrors: string[] = [];
      let loadedUser: UserProfileDto | null = null;

      if (!meRes.ok) {
        const errData = (await meRes.json().catch(() => ({}))) as {
          error?: string;
        };
        loadErrors.push(errData.error ?? "Unable to load profile data.");
      } else {
        const meData = (await meRes.json()) as {
          user: UserProfileDto | null;
        };
        loadedUser = meData.user ?? null;
      }

      if (!skillsRes.ok) {
        const errData = (await skillsRes.json().catch(() => ({}))) as {
          error?: string;
        };
        loadErrors.push(errData.error ?? "Unable to load skill catalog.");
      } else {
        const skillsData = (await skillsRes.json()) as {
          categories?: SkillCategoryDto[];
        };
        setCategories(skillsData.categories ?? []);
      }

      if (loadedUser) {
        setUser(loadedUser);
        hydrateFormFromUser(loadedUser);
      } else {
        setUser(null);
      }

      if (loadErrors.length > 0) {
        setError(loadErrors.join(" • "));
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
      const existingFromServer = user?.userSkills.find(
        (us) => us.skillTagId === skillTagId && us.direction === "LEARN"
      );
      return {
        ...prev,
        [skillTagId]: {
          level: existingFromServer?.level ?? "BEGINNER",
          portfolioNote: existingFromServer?.portfolioNote ?? "",
        },
      };
    });
  };

  const toggleLearnSubtopic = (skillTagId: string, preset: string) => {
    setLearnMap((prev) => {
      const current = prev[skillTagId];
      if (!current) return prev;
      const items = parseSubtopicList(current.portfolioNote);
      const existingIndex = items.findIndex(
        (item) => item.toLowerCase() === preset.toLowerCase()
      );
      const nextItems =
        existingIndex >= 0
          ? items.filter((_, idx) => idx !== existingIndex)
          : [...items, preset];

      return {
        ...prev,
        [skillTagId]: {
          ...current,
          portfolioNote: nextItems.join(", "),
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
        setError(
          data.error ??
            t("บันทึกข้อมูลไม่สำเร็จ", "Failed to save profile.")
        );
        return;
      }

      setUser(data.user);
      hydrateFormFromUser(data.user);
      window.dispatchEvent(new Event("rmutp-auth-changed"));
      setSuccessMessage(
        t(
          "บันทึกโปรไฟล์ เวลาว่าง และทักษะเรียบร้อยแล้ว (สถานะ Verified Skill ถูกเก็บรักษาไว้)",
          "Profile, availability, and skills saved! Your Verified Skill statuses are preserved."
        )
      );
    } catch {
      setError(
        t(
          "เกิดข้อผิดพลาดในการบันทึกข้อมูล",
          "An error occurred while saving your profile."
        )
      );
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
        setError(
          data.error ??
            t("รหัสยืนยันไม่ถูกต้อง", "Invalid verification code.")
        );
        return;
      }
      window.dispatchEvent(new Event("rmutp-auth-changed"));
      setSuccessMessage(
        data.message ?? t("ยืนยันอีเมลสำเร็จแล้ว!", "Email verified!")
      );
      await loadData();
    } catch {
      setError(
        t("ไม่สามารถยืนยันอีเมลได้", "Unable to verify email.")
      );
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
        setError(
          data.error ??
            t("ขอรหัสใหม่ไม่สำเร็จ", "Failed to resend verification code.")
        );
        return;
      }
      setDevVerificationCode(data.devVerificationCode ?? null);
      if (data.devVerificationCode) {
        setVerifyCodeInput(data.devVerificationCode);
      }
      setSuccessMessage(
        data.message ??
          t("สร้างรหัสยืนยันใหม่แล้ว", "New verification code generated.")
      );
    } catch {
      setError(
        t("ไม่สามารถขอรหัสยืนยันใหม่ได้", "Unable to resend verification code.")
      );
    } finally {
      setVerifying(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <div className="h-64 animate-pulse rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-14 sm:px-6">
        {error && (
          <div
            role="alert"
            className="mb-4 flex items-start gap-2 rounded-xl border border-rose-400/35 bg-rose-500/10 p-3.5 text-xs text-rose-500"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        <div className="rmutp-banner-pop rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center shadow-[var(--card-shadow)]">
          <UserIcon className="mx-auto h-10 w-10 text-[var(--accent-secondary)]" />
          <h1 className="mt-3 text-xl font-bold text-[var(--text-primary)]">
            {t(
              "กรุณาเข้าสู่ระบบเพื่อจัดการโปรไฟล์",
              "Please Log In to Manage Your Profile"
            )}
          </h1>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            {t(
              "ตั้งค่าทักษะที่สอน/อยากเรียน เวลาว่างหลัง 19:00 น. หรือวันเสาร์–อาทิตย์ และ Portfolio",
              "Configure your teach/learn skills, evening & weekend availability, and portfolio."
            )}
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link
              href="/login"
              className="rmutp-btn-pop relative overflow-hidden rounded-xl bg-[var(--accent-primary)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--accent-primary-hover)]"
            >
              {t("เข้าสู่ระบบ", "Log In")}
            </Link>
            <Link
              href="/register"
              className="rmutp-pill-pop rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-5 py-2.5 text-sm font-semibold text-[var(--text-primary)] hover:border-[var(--border-strong)]"
            >
              {t("สมัครสมาชิก", "Sign Up")}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
      {/* Header Summary Card */}
      <div className="rmutp-banner-pop relative overflow-hidden rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-[var(--card-shadow)] sm:p-7">
        <div className="pointer-events-none absolute -right-20 -top-20 h-56 w-56 rounded-full bg-violet-600/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 left-1/3 h-48 w-48 rounded-full bg-emerald-500/10 blur-3xl" />

        <div className="relative flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
                {user.displayName}
              </h1>
              {user.emailVerified ? (
                <span className="rmutp-float inline-flex items-center gap-1.5 rounded-full border border-emerald-400/45 bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-500 shadow-sm">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {t("ยืนยันอีเมล RMUTP แล้ว", "RMUTP Verified")}
                </span>
              ) : (
                <span className="rmutp-float inline-flex items-center gap-1.5 rounded-full border border-amber-400/45 bg-amber-500/15 px-3 py-1 text-xs font-bold text-amber-500 shadow-sm">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  {t("ยังไม่ยืนยันอีเมล", "Email Unverified")}
                </span>
              )}
              {user.role === "ADMIN" && (
                <span className="rmutp-float-delayed rounded-full bg-[var(--accent-primary)] px-2.5 py-0.5 text-xs font-semibold text-white shadow-sm shadow-violet-600/30">
                  ADMIN
                </span>
              )}
            </div>
            <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
              {user.email} • {user.major} (
              {t(`ชั้นปีที่ ${user.yearLevel}`, `Year ${user.yearLevel}`)})
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <div className="rmutp-card-3d rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 py-2.5 text-center">
              <div className="flex items-center justify-center gap-1 text-sm font-extrabold text-[var(--text-primary)]">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                <span>{user.avgRating.toFixed(1)}</span>
              </div>
              <div className="text-[11px] text-[var(--text-muted)]">
                {user.reviewCount} {t("รีวิว", "reviews")}
              </div>
            </div>
            <div className="rmutp-card-3d rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 py-2.5 text-center">
              <div className="text-sm font-extrabold text-[var(--accent-secondary)]">
                {Math.round(user.punctualityScore)}%
              </div>
              <div className="text-[11px] text-[var(--text-muted)]">
                {t("ความตรงเวลา", "Punctuality")}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Email Verification Widget if Unverified */}
      {!user.emailVerified && (
        <div className="rounded-2xl border border-amber-400/35 bg-amber-500/10 p-5 shadow-xs">
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-amber-500" />
            <div className="flex-1">
              <h2 className="text-sm font-bold text-[var(--text-primary)]">
                {t(
                  "ยืนยันอีเมล มทร.พระนคร (RMUTP Email Verification)",
                  "RMUTP Email Verification"
                )}
              </h2>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                {t(
                  "กรุณากรอกรหัสยืนยัน 6 หลักสำหรับอีเมล ",
                  "Enter the 6-digit verification code for "
                )}
                <strong>{user.email}</strong>{" "}
                {t(
                  "เพื่อแสดงสัญลักษณ์นักศึกษา มทร.พระนคร ที่ยืนยันตัวตนแล้ว",
                  "to display your verified RMUTP student badge."
                )}
              </p>

              {devVerificationCode && (
                <div className="mt-3 inline-flex items-center gap-2 rounded-lg border border-amber-400/35 bg-[var(--bg-surface)] px-3 py-1.5 text-xs">
                  <span className="text-[var(--text-muted)]">
                    {t("รหัสจำลอง (Dev):", "Simulated Dev Code:")}
                  </span>
                  <span className="font-mono text-sm font-bold tracking-widest text-[var(--accent-secondary)]">
                    {devVerificationCode}
                  </span>
                </div>
              )}

              <form
                onSubmit={handleVerifyEmail}
                className="mt-3 flex flex-wrap items-center gap-2"
              >
                <div className="relative">
                  <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
                  <input
                    type="text"
                    maxLength={6}
                    inputMode="numeric"
                    value={verifyCodeInput}
                    onChange={(e) => setVerifyCodeInput(e.target.value)}
                    placeholder={t("รหัส 6 หลัก", "6-digit code")}
                    className="w-40 rounded-lg border py-2 pl-8 pr-3 font-mono text-sm tracking-widest"
                  />
                </div>
                <button
                  type="submit"
                  disabled={verifying}
                  className="rmutp-btn-pop relative overflow-hidden rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--accent-primary-hover)] disabled:opacity-60"
                >
                  {verifying
                    ? t("กำลังตรวจสอบ...", "Verifying...")
                    : t("ยืนยันอีเมล", "Verify Email")}
                </button>
                <button
                  type="button"
                  onClick={handleResendCode}
                  disabled={verifying}
                  className="rmutp-pill-pop inline-flex items-center gap-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] disabled:opacity-60"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>{t("ขอรหัสใหม่", "Resend Code")}</span>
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
          className="flex items-start gap-2 rounded-xl border border-rose-400/35 bg-rose-500/10 p-3.5 text-xs text-rose-500"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {successMessage && (
        <div className="flex items-start gap-2 rounded-xl border border-emerald-400/35 bg-emerald-500/10 p-3.5 text-xs text-emerald-500">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      <form onSubmit={handleSaveProfile} className="space-y-6">
        {/* Section 1: Basic Info */}
        <section className="rmutp-card-3d rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
          <h2 className="flex items-center gap-2 text-base font-bold text-[var(--text-primary)]">
            <UserIcon className="h-4 w-4 text-[var(--accent-secondary)]" />
            <span>
              {t(
                "ข้อมูลส่วนตัวและประวัติการเรียน",
                "Academic Profile & Basic Info"
              )}
            </span>
          </h2>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="prof-displayName"
                className="block text-xs font-semibold text-[var(--text-secondary)]"
              >
                {t("ชื่อที่แสดง *", "Display Name *")}
              </label>
              <input
                id="prof-displayName"
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="mt-1.5 w-full rounded-xl border px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="prof-studentCode"
                className="block text-xs font-semibold text-[var(--text-secondary)]"
              >
                {t("รหัสนักศึกษา", "Student Code")}
              </label>
              <input
                id="prof-studentCode"
                type="text"
                value={studentCode}
                onChange={(e) => setStudentCode(e.target.value)}
                placeholder="6611400xxx"
                className="mt-1.5 w-full rounded-xl border px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="prof-major"
                className="block text-xs font-semibold text-[var(--text-secondary)]"
              >
                {t("สาขาวิชา", "Major")}
              </label>
              <input
                id="prof-major"
                type="text"
                value={major}
                onChange={(e) => setMajor(e.target.value)}
                className="mt-1.5 w-full rounded-xl border px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="prof-year"
                className="block text-xs font-semibold text-[var(--text-secondary)]"
              >
                {t("ชั้นปี", "Year Level")}
              </label>
              <select
                id="prof-year"
                value={yearLevel}
                onChange={(e) => setYearLevel(Number(e.target.value))}
                className="mt-1.5 w-full rounded-xl border px-3 py-2 text-sm"
              >
                <option value={1}>{t("ปี 1", "Year 1")}</option>
                <option value={2}>{t("ปี 2", "Year 2")}</option>
                <option value={3}>{t("ปี 3", "Year 3")}</option>
                <option value={4}>{t("ปี 4", "Year 4")}</option>
              </select>
            </div>
          </div>

          <div className="mt-4">
            <label
              htmlFor="prof-bio"
              className="block text-xs font-semibold text-[var(--text-secondary)]"
            >
              {t("แนะนำตัวและแนวทางการเรียนรู้", "Bio & Mentoring Style")}
            </label>
            <textarea
              id="prof-bio"
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder={t(
                "เล่าเกี่ยวกับความถนัด วิชาที่กำลังสนใจ หรือสไตล์การติวแบบเป็นกันเอง...",
                "Share your strengths, topics you're exploring, or your friendly peer mentoring style..."
              )}
              className="mt-1.5 w-full rounded-xl border px-3 py-2 text-sm"
            />
          </div>
        </section>

        {/* Section 2: Portfolio URL & Portfolio Items */}
        <section className="rmutp-card-3d rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-bold text-[var(--text-primary)]">
              <FolderGit2 className="h-4 w-4 text-[var(--accent-secondary)]" />
              <span>
                {t("ผลงานและแฟ้มสะสมงาน", "Portfolio & Projects")}
              </span>
            </h2>
            <button
              type="button"
              onClick={addPortfolioItem}
              className="rmutp-btn-pop relative inline-flex items-center gap-1 overflow-hidden rounded-lg border border-[var(--border-strong)] bg-[var(--accent-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-secondary)] hover:bg-[var(--accent-soft-hover)]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{t("เพิ่มรายการผลงาน", "Add Project")}</span>
            </button>
          </div>

          <div className="mt-4">
            <label
              htmlFor="prof-portfolioUrl"
              className="block text-xs font-semibold text-[var(--text-secondary)]"
            >
              {t(
                "ลิงก์ Portfolio หลัก (GitHub, Figma, Website)",
                "Main Portfolio URL (GitHub, Figma, Website)"
              )}
            </label>
            <div className="mt-1.5 flex items-center gap-2">
              <input
                id="prof-portfolioUrl"
                type="url"
                value={portfolioUrl}
                onChange={(e) => setPortfolioUrl(e.target.value)}
                placeholder="https://github.com/your-username"
                className="w-full rounded-xl border px-3 py-2 text-sm"
              />
              {portfolioUrl.trim() && (
                <a
                  href={portfolioUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)]"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>{t("เปิด", "Open")}</span>
                </a>
              )}
            </div>
          </div>

          <div className="mt-4 space-y-3">
            {portfolioItems.length === 0 ? (
              <p className="rounded-xl border border-dashed border-[var(--border-subtle)] p-4 text-center text-xs text-[var(--text-muted)]">
                {t(
                  'ยังไม่มีรายการผลงาน — กด "เพิ่มรายการผลงาน" เพื่อแสดงโปรเจกต์ให้เพื่อนดูประกอบการจับคู่',
                  'No portfolio projects yet — click "Add Project" to showcase your work to peers.'
                )}
              </p>
            ) : (
              portfolioItems.map((item, index) => (
                <div
                  key={index}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[var(--text-secondary)]">
                      {t(`ผลงาน #${index + 1}`, `Project #${index + 1}`)}
                    </span>
                    <button
                      type="button"
                      onClick={() => removePortfolioItem(index)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-rose-500 hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>{t("ลบ", "Remove")}</span>
                    </button>
                  </div>

                  <div className="mt-2.5 grid gap-3 sm:grid-cols-2">
                    <input
                      type="text"
                      value={item.title}
                      onChange={(e) =>
                        updatePortfolioItem(index, "title", e.target.value)
                      }
                      placeholder={t(
                        "ชื่อโปรเจกต์ เช่น RMUTP Bus Tracker",
                        "Project title, e.g. RMUTP Bus Tracker"
                      )}
                      className="rounded-lg border px-3 py-2 text-xs"
                    />
                    <input
                      type="url"
                      value={item.url}
                      onChange={(e) =>
                        updatePortfolioItem(index, "url", e.target.value)
                      }
                      placeholder="https://github.com/..."
                      className="rounded-lg border px-3 py-2 text-xs"
                    />
                  </div>
                  <input
                    type="text"
                    value={item.description ?? ""}
                    onChange={(e) =>
                      updatePortfolioItem(index, "description", e.target.value)
                    }
                    placeholder={t(
                      "คำอธิบายสั้นๆ เกี่ยวกับเทคโนโลยีที่ใช้...",
                      "Short description of tech stack or outcome..."
                    )}
                    className="mt-2.5 w-full rounded-lg border px-3 py-2 text-xs"
                  />
                </div>
              ))
            )}
          </div>
        </section>

        {/* Section 3: Standardized Availability Slot Picker */}
        <section className="rmutp-card-3d rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
          <h2 className="flex items-center gap-2 text-base font-bold text-[var(--text-primary)]">
            <CalendarClock className="h-4 w-4 text-[var(--accent-secondary)]" />
            <span>
              {t(
                "ตารางเวลาว่างและรูปแบบการติว",
                "Standardized Availability & Preferred Mode"
              )}
            </span>
          </h2>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            {t(
              "ออกแบบให้เหมาะกับตารางเรียน CS: ช่วงค่ำวันธรรมดา (≥ 19:00 น.) และวันเสาร์–อาทิตย์ ครั้งละ 1–2 ชั่วโมง",
              "Designed around CS schedules: weekday evenings (≥ 19:00) and weekends in 1–2 hour sessions."
            )}
          </p>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <span className="block text-xs font-semibold text-[var(--text-secondary)]">
                {t("รูปแบบการเรียนที่สะดวก", "Preferred Session Mode")}
              </span>
              <div className="mt-1.5 grid grid-cols-3 gap-2">
                {(
                  [
                    { value: "BOTH", th: "ทั้งสองแบบ", en: "Both" },
                    { value: "ONLINE", th: "Online", en: "Online" },
                    { value: "ONSITE", th: "Onsite มทร.", en: "Onsite RMUTP" },
                  ] as const
                ).map((mode) => (
                  <button
                    key={mode.value}
                    type="button"
                    onClick={() => setPreferredMode(mode.value)}
                    className={`rmutp-pill-pop rounded-xl border px-3 py-2 text-xs font-semibold ${
                      preferredMode === mode.value
                        ? "border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white shadow-sm shadow-violet-600/20"
                        : "border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {t(mode.th, mode.en)}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label
                htmlFor="prof-duration"
                className="block text-xs font-semibold text-[var(--text-secondary)]"
              >
                {t(
                  "ระยะเวลาต่อเซสชันที่ต้องการ (1–2 ชั่วโมง)",
                  "Preferred Session Duration (1–2 hours)"
                )}
              </label>
              <select
                id="prof-duration"
                value={sessionDurationPref}
                onChange={(e) => setSessionDurationPref(Number(e.target.value))}
                className="mt-1.5 w-full rounded-xl border px-3 py-2 text-sm"
              >
                {SESSION_DURATION_OPTIONS.map((opt) => (
                  <option key={opt.minutes} value={opt.minutes}>
                    {t(opt.labelTh, opt.label)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Weekday Evenings >= 19:00 */}
          <div className="mt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-[var(--text-primary)]">
                {t(
                  "วันธรรมดา ช่วงค่ำ (≥ 19:00 น.)",
                  "Weekday Evenings (≥ 19:00)"
                )}
              </span>
              <button
                type="button"
                onClick={selectAllWeekdayEvenings}
                className="text-xs font-semibold text-[var(--accent-secondary)] hover:underline"
              >
                {t(
                  "เลือกช่วงค่ำวันธรรมดาทั้งหมด",
                  "Select All Weekday Evenings"
                )}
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
                    className={`rmutp-pill-pop rounded-xl border px-3 py-2.5 text-left text-xs ${
                      selected
                        ? "border-[var(--accent-primary)] bg-[var(--accent-soft)] font-semibold text-[var(--text-primary)] ring-1 ring-[var(--border-strong)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
                    }`}
                  >
                    <div>{t(slot.labelTh, slot.label)}</div>
                    <div className="text-[10px] text-[var(--text-muted)]">
                      {lang === "th" ? slot.label : slot.labelTh}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Weekends */}
          <div className="mt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-[var(--text-primary)]">
                {t("วันเสาร์–อาทิตย์", "Weekends")}
              </span>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={selectAllWeekends}
                  className="text-xs font-semibold text-[var(--accent-secondary)] hover:underline"
                >
                  {t("เลือกเสาร์–อาทิตย์ทั้งหมด", "Select All Weekends")}
                </button>
                <button
                  type="button"
                  onClick={() => setAvailableSlots([])}
                  className="text-xs font-medium text-[var(--text-muted)] hover:underline"
                >
                  {t("ล้างทั้งหมด", "Clear All")}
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
                    className={`rmutp-pill-pop rounded-xl border px-3 py-2.5 text-left text-xs ${
                      selected
                        ? "border-[var(--accent-primary)] bg-[var(--accent-soft)] font-semibold text-[var(--text-primary)] ring-1 ring-[var(--border-strong)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
                    }`}
                  >
                    <div>{t(slot.labelTh, slot.label)}</div>
                    <div className="text-[10px] text-[var(--text-muted)]">
                      {lang === "th" ? slot.label : slot.labelTh}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Section 4: TEACH Skills (with 3-Tier Trust Badges) */}
        <section
          id="teach-skills-section"
          className="rmutp-card-3d rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-[var(--text-primary)]">
                <Award className="h-4 w-4 text-[var(--accent-secondary)]" />
                <span>
                  {t(
                    "ทักษะที่ฉันพร้อมสอนและแนะแนว (TEACH)",
                    "Skills I Can Mentor (TEACH)"
                  )}
                </span>
              </h2>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                {t(
                  "เลือกทักษะที่คุณถนัด และทำแบบทดสอบยืนยันความรู้ (≥ 70%) เพื่อรับ ",
                  "Select skills you can mentor and pass the verification quiz (≥ 70%) to earn your "
                )}
                <strong>Quiz-Verified Badge</strong>
                {t(" อัตโนมัติทันที", " automatically.")}
              </p>
            </div>
            <Link
              href="/quiz"
              className="text-xs font-semibold text-[var(--accent-secondary)] hover:underline"
            >
              {t("ไปที่ศูนย์ทดสอบสกิล →", "Go to Skill Quiz Center →")}
            </Link>
          </div>

          {/* 3-Tier Trust Architecture Legend */}
          <div className="mt-3 grid gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3 text-[11px] text-[var(--text-secondary)] sm:grid-cols-3">
            <div>
              <span className="font-bold text-[var(--text-primary)]">
                {t(
                  "Tier 1 • ระบุเอง / แนบพอร์ต:",
                  "Tier 1 • Self / Portfolio-Declared:"
                )}
              </span>{" "}
              {t(
                "ระบุทักษะด้วยตนเองหรือแนบผลงาน/โปรเจกต์",
                "Self-declared skill or attached portfolio projects"
              )}
            </div>
            <div>
              <span className="font-bold text-emerald-500">
                {t("Tier 2 • ผ่านแบบทดสอบ:", "Tier 2 • Quiz-Verified:")}
              </span>{" "}
              {t(
                "สอบผ่านแบบทดสอบทักษะ ≥ 70% (รับโบนัสคะแนนจับคู่)",
                "Passed skill quiz ≥ 70% (earns match score bonus)"
              )}
            </div>
            <div>
              <span className="font-bold text-[var(--accent-secondary)]">
                {t("Tier 3 • ยืนยันจากเพื่อน:", "Tier 3 • Peer-Proven:")}
              </span>{" "}
              {t(
                "ปลดล็อกเมื่อสอนสำเร็จ ≥ 2 เซสชัน & คะแนนเฉลี่ย ≥ 4.0 (ตรงเวลา ≥ 85%)",
                "Unlocked at ≥ 2 completed sessions, ≥ 4.0 rating & ≥ 85% punctuality"
              )}
            </div>
          </div>

          <div className="mt-4 space-y-4">
            {categories.map((cat) => (
              <div key={cat.id} className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  {lang === "en"
                    ? cat.name
                    : `${cat.nameTh ?? cat.name} • ${cat.name}`}
                </h3>
                <div className="grid gap-3 md:grid-cols-2">
                  {cat.skills.map((skill) => {
                    const selected = teachMap[skill.id];
                    const isChecked = Boolean(selected);
                    const hasGlobalPortfolio =
                      portfolioUrl.trim().length > 0 ||
                      portfolioItems.some(
                        (item) =>
                          item.title.trim().length > 0 &&
                          item.url.trim().length > 0
                      );
                    const completedSkillSessions =
                      user.completedSessionsBySkill?.[skill.id] ?? 0;
                    const openReportsCount = user.openReportsCount ?? 0;
                    const trust = selected
                      ? evaluateSkillTrustTier({
                          isVerified: Boolean(selected.isVerified),
                          hasPortfolio:
                            selected.portfolioNote.trim().length > 0 ||
                            hasGlobalPortfolio,
                          completedSkillSessions,
                          avgRating: user.avgRating,
                          punctualityScore: user.punctualityScore,
                          openReportsCount,
                          isFlagged: Boolean(user.isFlagged),
                        })
                      : null;

                    return (
                      <div
                        key={skill.id}
                        className={`rounded-xl border p-4 transition-colors ${
                          isChecked
                            ? "border-[var(--border-strong)] bg-[var(--accent-soft)]"
                            : "border-[var(--border-subtle)] bg-[var(--bg-subtle)]"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <label className="flex cursor-pointer items-start gap-2.5">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => toggleTeachSkill(skill.id)}
                              className="mt-0.5 h-4 w-4 rounded"
                            />
                            <div>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-sm font-bold text-[var(--text-primary)]">
                                  {skill.name}
                                </span>
                                {!skill.isCore && (
                                  <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 text-[10px] font-medium text-[var(--text-muted)]">
                                    {t("ทักษะชุมชน", "Community")}
                                  </span>
                                )}
                              </div>
                              {skill.nameTh && (
                                <div className="text-xs text-[var(--text-secondary)]">
                                  {skill.nameTh}
                                </div>
                              )}
                            </div>
                          </label>

                          {isChecked && trust && (
                            <div className="flex flex-col items-end gap-1">
                              {trust.tier === "PEER_PROVEN" ? (
                                <span
                                  className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-500"
                                  title={t(trust.labelTh, trust.label)}
                                >
                                  <ShieldCheck className="h-3 w-3" />
                                  {t(trust.labelTh, trust.label)} (
                                  {completedSkillSessions}{" "}
                                  {t("ครั้ง", "sessions")})
                                </span>
                              ) : trust.tier === "QUIZ_VERIFIED" ? (
                                <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-500">
                                  <CheckCircle2 className="h-3 w-3" />
                                  {t(trust.labelTh, trust.label)}{" "}
                                  {selected?.verifiedScore !== null &&
                                  selected?.verifiedScore !== undefined
                                    ? `${selected.verifiedScore}%`
                                    : ""}
                                </span>
                              ) : trust.label === "Portfolio-Declared" ? (
                                <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--accent-secondary)]">
                                  <FolderGit2 className="h-3 w-3" />
                                  {t(trust.labelTh, trust.label)}
                                </span>
                              ) : (
                                <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-muted)]">
                                  {t(trust.labelTh, trust.label)}
                                </span>
                              )}

                              {!selected?.isVerified &&
                                trust.tier !== "PEER_PROVEN" &&
                                trust.tier !== "QUIZ_VERIFIED" &&
                                skill.quizQuestionCount > 0 && (
                                  <Link
                                    href={`/quiz/${skill.slug}`}
                                    className="rmutp-pill-pop inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-400/35 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-500 hover:bg-amber-500/25"
                                  >
                                    <Award className="h-3 w-3" />
                                    {t("ทดสอบเพื่อยืนยัน", "Take Quiz")}
                                  </Link>
                                )}
                            </div>
                          )}
                        </div>

                        {isChecked && selected && (
                          <div className="mt-3 space-y-2 border-t border-[var(--border-subtle)] pt-3">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-semibold text-[var(--text-secondary)]">
                                {t("ระดับความเชี่ยวชาญ:", "Proficiency Level:")}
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
                                className="rounded-lg border px-2.5 py-1 text-xs font-medium"
                              >
                                <option value="BEGINNER">
                                  {t("Beginner (พื้นฐาน)", "Beginner")}
                                </option>
                                <option value="INTERMEDIATE">
                                  {t("Intermediate (ปานกลาง)", "Intermediate")}
                                </option>
                                <option value="ADVANCED">
                                  {t("Advanced (เชิงลึก)", "Advanced")}
                                </option>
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
                              placeholder={t(
                                "ประสบการณ์ย่อหรือหัวข้อย่อยที่ถนัด (เช่น React, Prisma, Auto Layout)...",
                                "Brief experience or sub-topics you mentor (e.g. React, Prisma, Auto Layout)..."
                              )}
                              className="w-full rounded-lg border px-2.5 py-1.5 text-xs"
                            />
                            <p className="text-[11px] text-[var(--text-muted)]">
                              {t(
                                "ปลดล็อก Peer-Proven อัตโนมัติเมื่อสอนสำเร็จ ≥ 2 เซสชันในทักษะนี้ & คะแนนรีวิวเฉลี่ย ≥ 4.0",
                                "Unlocks Peer-Proven automatically after ≥ 2 completed sessions & ≥ 4.0 avg rating."
                              )}
                            </p>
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

        {/* Section 5: LEARN Skills (with Tier 2 Sub-topics & Preset Chips) */}
        <section
          id="learn-skills-section"
          className="rmutp-card-3d rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-[var(--text-primary)]">
                <BookOpen className="h-4 w-4 text-[var(--accent-secondary)]" />
                <span>
                  {t(
                    "ทักษะที่ฉันอยากเรียนรู้เพิ่มเติม (LEARN)",
                    "Skills I Want to Learn (LEARN)"
                  )}
                </span>
              </h2>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                {t(
                  "เลือกทักษะหลักแล้วระบุหัวข้อย่อย (Sub-topic) หรือคลิกเลือกหัวข้อยอดนิยม เพื่อให้พี่ติวเตอร์เตรียมตัวช่วยได้ตรงจุด",
                  "Select a main skill and specify Tier 2 Sub-topics or preset chips so peer mentors can prepare for your exact goals."
                )}
              </p>
            </div>
            <Link
              href="/request-skill"
              className="rmutp-btn-pop relative inline-flex items-center gap-1.5 overflow-hidden rounded-xl border border-[var(--border-strong)] bg-[var(--accent-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-secondary)] hover:bg-[var(--accent-soft-hover)]"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>
                {t("เสนอ / โหวตทักษะใหม่", "Request / Vote New Skill")}
              </span>
            </Link>
          </div>

          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {categories
              .flatMap((cat) => cat.skills)
              .map((skill) => {
                const selected = learnMap[skill.id];
                const isChecked = Boolean(selected);
                const presets =
                  skill.subtopicPresets ?? SKILL_SUBTOPIC_PRESETS[skill.slug] ?? [];
                const activeSubtopics = selected
                  ? parseSubtopicList(selected.portfolioNote).map((item) =>
                      item.toLowerCase()
                    )
                  : [];

                return (
                  <div
                    key={skill.id}
                    className={`rounded-xl border p-4 transition-colors ${
                      isChecked
                        ? "border-[var(--border-strong)] bg-[var(--accent-soft)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-subtle)]"
                    }`}
                  >
                    <label className="flex cursor-pointer items-start gap-2">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleLearnSkill(skill.id)}
                        className="mt-0.5 h-4 w-4 rounded"
                      />
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-bold text-[var(--text-primary)]">
                            {skill.name}
                          </span>
                          {!skill.isCore && (
                            <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 text-[10px] font-medium text-[var(--text-muted)]">
                              {t("ทักษะชุมชน", "Community")}
                            </span>
                          )}
                        </div>
                        {skill.nameTh && (
                          <div className="text-[11px] text-[var(--text-secondary)]">
                            {skill.nameTh}
                          </div>
                        )}
                      </div>
                    </label>

                    {isChecked && selected && (
                      <div className="mt-3 space-y-2.5 border-t border-[var(--border-subtle)] pt-3">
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
                          className="w-full rounded-lg border px-2.5 py-1.5 text-xs"
                        >
                          <option value="BEGINNER">
                            {t("ระดับปัจจุบัน: Beginner", "Current Level: Beginner")}
                          </option>
                          <option value="INTERMEDIATE">
                            {t(
                              "ระดับปัจจุบัน: Intermediate",
                              "Current Level: Intermediate"
                            )}
                          </option>
                          <option value="ADVANCED">
                            {t("ระดับปัจจุบัน: Advanced", "Current Level: Advanced")}
                          </option>
                        </select>

                        <div>
                          <label
                            htmlFor={`learn-subtopic-${skill.id}`}
                            className="block text-[11px] font-semibold text-[var(--text-secondary)]"
                          >
                            {t(
                              "หัวข้อย่อยที่อยากเรียน (Sub-topic)",
                              "Target Sub-topics"
                            )}
                          </label>
                          <input
                            id={`learn-subtopic-${skill.id}`}
                            type="text"
                            value={selected.portfolioNote}
                            onChange={(e) =>
                              setLearnMap((prev) => ({
                                ...prev,
                                [skill.id]: {
                                  ...prev[skill.id],
                                  portfolioNote: e.target.value,
                                },
                              }))
                            }
                            placeholder={t(
                              "เช่น React / Next.js, Tailwind CSS หรือพิมพ์หัวข้อที่อยากถาม...",
                              "e.g. React / Next.js, Tailwind CSS, or your specific topic..."
                            )}
                            className="mt-1 w-full rounded-lg border px-2.5 py-1.5 text-xs"
                          />
                        </div>

                        {presets.length > 0 && (
                          <div>
                            <span className="block text-[10px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                              {t(
                                "หัวข้อย่อยแนะนำ (คลิกเพื่อเลือก/เอาออก)",
                                "Suggested Sub-topics (click to toggle)"
                              )}
                            </span>
                            <div className="mt-1.5 flex flex-wrap gap-1.5">
                              {presets.map((preset) => {
                                const isActive = activeSubtopics.includes(
                                  preset.toLowerCase()
                                );
                                return (
                                  <button
                                    key={preset}
                                    type="button"
                                    onClick={() =>
                                      toggleLearnSubtopic(skill.id, preset)
                                    }
                                    className={`rmutp-pill-pop rounded-full border px-2.5 py-0.5 text-[11px] ${
                                      isActive
                                        ? "border-[var(--accent-primary)] bg-[var(--accent-primary)] font-semibold text-white shadow-xs"
                                        : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                                    }`}
                                  >
                                    {isActive ? `✓ ${preset}` : `+ ${preset}`}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
          </div>
        </section>

        {/* Save Button */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-4 shadow-[var(--card-shadow)]">
          <span className="text-xs text-[var(--text-muted)]">
            {t(
              "การบันทึกโปรไฟล์จะไม่ลบผลคะแนน Verified Skill ที่คุณสอบผ่านแล้ว",
              "Saving your profile preserves all Verified Skill quiz results you have passed."
            )}
          </span>
          <button
            type="submit"
            disabled={saving}
            className="rmutp-btn-pop relative inline-flex items-center gap-2 overflow-hidden rounded-xl bg-[var(--accent-primary)] px-6 py-2.5 text-sm font-semibold text-white shadow-sm shadow-violet-600/25 hover:bg-[var(--accent-primary-hover)] disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            <span>
              {saving
                ? t("กำลังบันทึก...", "Saving...")
                : t("บันทึกโปรไฟล์", "Save Profile")}
            </span>
          </button>
        </div>
      </form>

      {/* Compact Callout Card Linking to Dedicated /request-skill Page */}
      <section className="rmutp-card-3d group rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-5">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-secondary)] transition-transform group-hover:scale-105 group-hover:-rotate-3">
              <Sparkles className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-sm font-bold text-[var(--text-primary)]">
                {t(
                  "ต้องการเพิ่มหมวดทักษะใหม่? ไปที่หน้า เสนอทักษะใหม่",
                  "Need a New Skill Category? Visit the Request Skill Page"
                )}
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                {t(
                  "เสนอหมวดทักษะใหม่หรือร่วมโหวต +1 ให้เพื่อนนักศึกษาในหน้าเฉพาะ — เมื่อครบ 3 โหวต แอดมินจะพิจารณาเปิดแท็กและแบบทดสอบให้",
                  "Propose new skill tags or upvote community requests on our dedicated board — 3 votes send a request to Admin review."
                )}
              </p>
            </div>
          </div>
          <Link
            href="/request-skill"
            className="rmutp-btn-pop relative inline-flex shrink-0 items-center justify-center gap-2 overflow-hidden rounded-xl bg-[var(--accent-primary)] px-4 py-2.5 text-xs font-semibold text-white shadow-sm shadow-violet-600/25 hover:bg-[var(--accent-primary-hover)]"
          >
            <span>
              {t("ไปที่หน้า เสนอทักษะใหม่", "Go to Request Skill")}
            </span>
            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>
      </section>

      {/* Recent Quiz Attempts Summary */}
      {user.quizAttempts.length > 0 && (
        <section className="rmutp-card-3d rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
          <h2 className="text-base font-bold text-[var(--text-primary)]">
            {t(
              "ประวัติการทดสอบยืนยันสกิลล่าสุด",
              "Recent Skill Quiz Attempts"
            )}
          </h2>
          <div className="mt-3 divide-y divide-[var(--border-subtle)]">
            {user.quizAttempts.map((attempt) => (
              <div
                key={attempt.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
              >
                <div>
                  <span className="font-semibold text-[var(--text-primary)]">
                    {attempt.skillTag.name}
                  </span>{" "}
                  <span className="text-[var(--text-muted)]">
                    (
                    {new Date(attempt.submittedAt).toLocaleString(
                      lang === "en" ? "en-US" : "th-TH"
                    )}
                    )
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-semibold ${
                      attempt.passed
                        ? "bg-emerald-500/15 text-emerald-500"
                        : "bg-[var(--bg-elevated)] text-[var(--text-secondary)]"
                    }`}
                  >
                    {attempt.scorePercent}% •{" "}
                    {attempt.passed
                      ? t("ผ่าน (Auto-Approved)", "Passed (Auto-Approved)")
                      : t("ยังไม่ผ่าน", "Not Passed")}
                  </span>
                  <Link
                    href={`/quiz/${attempt.skillTag.slug}`}
                    className="font-semibold text-[var(--accent-secondary)] hover:underline"
                  >
                    {t("สอบอีกครั้ง", "Retake")}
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
