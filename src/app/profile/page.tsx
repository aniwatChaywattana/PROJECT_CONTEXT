"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  AlertTriangle,
  ArrowUpRight,
  Award,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  FolderGit2,
  GraduationCap,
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
import { EditorialBackdrop } from "@/components/EditorialBackdrop";
import { formatLocalizedName, splitBilingualName } from "@/lib/i18n";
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
  displayNameTh?: string | null;
  displayNameEn?: string | null;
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
  const { lang, theme, t } = usePreferences();
  const isWhitePurple = theme === "white-purple";

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [user, setUser] = useState<UserProfileDto | null>(null);
  const [categories, setCategories] = useState<SkillCategoryDto[]>([]);

  // Form states
  const [displayNameTh, setDisplayNameTh] = useState("");
  const [displayNameEn, setDisplayNameEn] = useState("");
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
    const split = splitBilingualName(u.displayName);
    setDisplayNameTh((u.displayNameTh ?? "").trim() || split.nameTh);
    setDisplayNameEn((u.displayNameEn ?? "").trim() || split.nameEn);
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
    const trimmedTh = displayNameTh.trim();
    const trimmedEn = displayNameEn.trim();
    if (!trimmedTh && !trimmedEn) {
      setError(
        t(
          "กรุณากรอกชื่อ-นามสกุลอย่างน้อย 1 ภาษา (ภาษาไทยหรือภาษาอังกฤษ)",
          "Please enter your Thai or English full name."
        )
      );
      return;
    }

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
          displayNameTh: trimmedTh,
          displayNameEn: trimmedEn,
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

  const verifiedSkillsCount = useMemo(
    () => Object.values(teachMap).filter((item) => item.isVerified).length,
    [teachMap]
  );

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <div className="h-64 animate-pulse rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-14 sm:px-6">
        {error && (
          <div
            role="alert"
            className="mb-4 flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        <div
          className={`rmutp-banner-pop relative overflow-hidden rounded-3xl border bg-[var(--bg-surface)] shadow-[var(--card-shadow)] ${
            isWhitePurple ? "border-[#EAB308]/50" : "border-[#FACC15]/25"
          }`}
        >
          <EditorialBackdrop variant="hero" />
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-x-0 top-0 z-10 h-1 bg-gradient-to-r ${
              isWhitePurple
                ? "from-[#5B21B6] via-[#FACC15] to-[#6D28D9]"
                : "from-[#7C3AED] via-[#FACC15] to-[#A855F7]"
            }`}
          />

          <div className="relative z-10 p-8 text-center sm:p-10">
            <div className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl rmutp-crest-frame p-1.5">
              <img
                src="/university-logo.png"
                alt="RMUTP University Crest"
                className="h-full w-full rounded-xl object-contain"
              />
            </div>

            <div className="mt-4 flex justify-center">
              <span
                className={`rmutp-eyebrow inline-flex items-center gap-1.5 ${
                  isWhitePurple ? "" : "!text-[#FDE047]"
                }`}
              >
                <GraduationCap className="h-3.5 w-3.5" />
                <span>
                  {t(
                    "RMUTP STUDENT DOSSIER • MEMBER ACCESS",
                    "RMUTP STUDENT DOSSIER • MEMBER ACCESS"
                  )}
                </span>
              </span>
            </div>

            <h1
              className={`rmutp-heading-editorial mt-3 text-2xl sm:text-3xl ${
                isWhitePurple ? "text-[#140F24]" : "text-white"
              }`}
            >
              <span className="font-light">
                {t("กรุณาเข้าสู่ระบบ ", "Please Log In ")}
              </span>
              <span
                className={`font-semibold ${
                  isWhitePurple ? "text-[#5B21B6]" : "text-[#FDE047]"
                }`}
              >
                {t("เพื่อจัดการโปรไฟล์", "to Manage Your Profile")}
              </span>
            </h1>

            <p
              className={`mx-auto mt-3 max-w-md text-sm leading-relaxed ${
                isWhitePurple ? "text-[var(--text-secondary)]" : "text-white/80"
              }`}
            >
              {t(
                "ตั้งค่าทักษะที่สอน/อยากเรียน เวลาว่างหลัง 19:00 น. หรือวันเสาร์–อาทิตย์ และ Portfolio เพื่อแสดงสถานะ 3-Tier Trust",
                "Configure your teach/learn skills, evening & weekend availability, and portfolio to build your 3-Tier Trust profile."
              )}
            </p>

            <div className="rmutp-hairline mx-auto my-6 max-w-xs" />

            <div className="flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/login"
                className="rmutp-btn-gold inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-sm font-semibold"
              >
                <UserIcon className="h-4 w-4" />
                <span>{t("เข้าสู่ระบบ", "Log In")}</span>
              </Link>
              <Link
                href="/register"
                className={`rmutp-pill-pop rounded-full border px-6 py-2.5 text-sm font-semibold backdrop-blur-md ${
                  isWhitePurple
                    ? "border-[#5B21B6]/35 bg-white/95 text-[#140F24] hover:bg-[#F5F3FF]"
                    : "border-[#FACC15]/35 bg-[#111019]/80 text-white hover:border-[#FACC15]/70 hover:text-[#FDE047]"
                }`}
              >
                {t("สมัครสมาชิก", "Sign Up")}
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
      {/* Editorial Hero Banner */}
      <section
        className={`rmutp-banner-pop relative overflow-hidden rounded-3xl border shadow-[var(--card-shadow)] ${
          isWhitePurple
            ? "border-[#EAB308]/50"
            : "border-[#FACC15]/25"
        }`}
      >
        {/* Dual-Theme Architectural Backdrop */}
        <EditorialBackdrop variant="hero" />
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-x-0 top-0 z-10 h-1 bg-gradient-to-r ${
            isWhitePurple
              ? "from-[#5B21B6] via-[#FACC15] to-[#6D28D9]"
              : "from-[#7C3AED] via-[#FACC15] to-[#A855F7]"
          }`}
        />

        <div className="relative z-10 p-6 sm:p-8 lg:p-9">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="flex items-start gap-4">
              <div className="rmutp-crest-frame relative hidden h-14 w-14 shrink-0 items-center justify-center sm:inline-flex">
                <img
                  src="/university-logo.png"
                  alt="RMUTP University Crest"
                  className="h-full w-full rounded-xl object-contain"
                />
              </div>

              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rmutp-eyebrow inline-flex items-center gap-1.5 ${
                      isWhitePurple ? "" : "!text-[#FDE047]"
                    }`}
                  >
                    <GraduationCap className="h-3.5 w-3.5" />
                    <span>
                      {t(
                        "RMUTP CS PROFILE • MENTOR & LEARNER DOSSIER",
                        "RMUTP CS PROFILE • MENTOR & LEARNER DOSSIER"
                      )}
                    </span>
                  </span>
                </div>

                <div className="mt-2.5 flex flex-wrap items-center gap-2.5">
                  <h1
                    className={`rmutp-heading-editorial text-2xl sm:text-3xl lg:text-4xl ${
                      isWhitePurple ? "text-[#140F24]" : "text-white"
                    }`}
                  >
                    <span className="font-light">
                      {t("โปรไฟล์ของ ", "Student Profile • ")}
                    </span>
                    <span
                      className={`font-semibold ${
                        isWhitePurple ? "text-[#5B21B6]" : "text-[#FDE047]"
                      }`}
                    >
                      {formatLocalizedName(lang, user)}
                    </span>
                  </h1>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {user.emailVerified ? (
                    <span
                      className={`rmutp-float inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold shadow-sm backdrop-blur-md ${
                        isWhitePurple
                          ? "border-emerald-300 bg-emerald-50/90 text-emerald-800"
                          : "border-emerald-400/45 bg-emerald-500/20 text-emerald-200"
                      }`}
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      {t("ยืนยันอีเมล RMUTP แล้ว", "RMUTP Verified")}
                    </span>
                  ) : (
                    <span
                      className={`rmutp-float inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold shadow-sm backdrop-blur-md ${
                        isWhitePurple
                          ? "border-[#EAB308]/70 bg-[#FEF9C3] text-[#854D0E]"
                          : "border-[#FACC15]/45 bg-[#FACC15]/18 text-[#FDE047]"
                      }`}
                    >
                      <AlertTriangle className="h-3.5 w-3.5" />
                      {t("ยังไม่ยืนยันอีเมล", "Email Unverified")}
                    </span>
                  )}

                  {user.role === "ADMIN" && (
                    <span className="rmutp-float-delayed rounded-full bg-[var(--accent-primary)] px-2.5 py-1 text-xs font-semibold text-white shadow-sm shadow-violet-600/30">
                      ADMIN
                    </span>
                  )}

                  <span
                    className={`text-xs sm:text-sm ${
                      isWhitePurple
                        ? "text-[var(--text-secondary)]"
                        : "text-white/80"
                    }`}
                  >
                    {user.email} • {user.major} (
                    {t(`ชั้นปีที่ ${user.yearLevel}`, `Year ${user.yearLevel}`)})
                  </span>
                </div>
              </div>
            </div>

            {/* 3-Column Architectural Stat Strip */}
            <div
              className={`grid shrink-0 grid-cols-3 divide-x rounded-2xl border backdrop-blur-md ${
                isWhitePurple
                  ? "divide-[var(--border-subtle)] border-[var(--border-strong)] bg-white/92 shadow-sm"
                  : "divide-white/15 border-[#FACC15]/30 bg-[#111019]/85 shadow-xl"
              }`}
            >
              <div className="px-4 py-3 text-center">
                <div
                  className={`text-[10px] font-semibold uppercase tracking-[0.12em] ${
                    isWhitePurple ? "text-[var(--text-muted)]" : "text-[#FDE047]"
                  }`}
                >
                  {t("คะแนนเฉลี่ย", "Avg Rating")}
                </div>
                <div
                  className={`mt-1 flex items-center justify-center gap-1 text-base font-bold ${
                    isWhitePurple ? "text-[#140F24]" : "text-white"
                  }`}
                >
                  <Star className="h-3.5 w-3.5 fill-[#FACC15] text-[#EAB308]" />
                  <span>{user.avgRating.toFixed(1)}</span>
                </div>
                <div
                  className={`text-[11px] ${
                    isWhitePurple ? "text-[var(--text-muted)]" : "text-white/65"
                  }`}
                >
                  {user.reviewCount} {t("รีวิว", "reviews")}
                </div>
              </div>

              <div className="px-4 py-3 text-center">
                <div
                  className={`text-[10px] font-semibold uppercase tracking-[0.12em] ${
                    isWhitePurple ? "text-[var(--text-muted)]" : "text-[#FDE047]"
                  }`}
                >
                  {t("ตรงเวลา", "Punctuality")}
                </div>
                <div
                  className={`mt-1 text-base font-bold ${
                    isWhitePurple ? "text-[#5B21B6]" : "text-[#FDE047]"
                  }`}
                >
                  {Math.round(user.punctualityScore)}%
                </div>
                <div
                  className={`text-[11px] ${
                    isWhitePurple ? "text-[var(--text-muted)]" : "text-white/65"
                  }`}
                >
                  {t("ความตรงเวลา", "On-time")}
                </div>
              </div>

              <div className="px-4 py-3 text-center">
                <div
                  className={`text-[10px] font-semibold uppercase tracking-[0.12em] ${
                    isWhitePurple ? "text-[var(--text-muted)]" : "text-[#FDE047]"
                  }`}
                >
                  {t("สกิลยืนยัน", "Verified Skills")}
                </div>
                <div
                  className={`mt-1 flex items-center justify-center gap-1 text-base font-bold ${
                    isWhitePurple ? "text-teal-700" : "text-emerald-300"
                  }`}
                >
                  <Award className="h-3.5 w-3.5" />
                  <span>{verifiedSkillsCount}</span>
                </div>
                <div
                  className={`text-[11px] ${
                    isWhitePurple ? "text-[var(--text-muted)]" : "text-white/65"
                  }`}
                >
                  {t("ผ่านควิซแล้ว", "Quiz-Verified")}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Email Verification Widget if Unverified */}
      {!user.emailVerified && (
        <div
          className={`rounded-2xl border p-5 shadow-xs ${
            isWhitePurple
              ? "border-[#EAB308]/65 bg-[#FEFCE8]"
              : "border-[#FACC15]/35 bg-[#FACC15]/10"
          }`}
        >
          <div className="flex items-start gap-3">
            <ShieldCheck
              className={`mt-0.5 h-5 w-5 shrink-0 ${
                isWhitePurple ? "text-[#9A6B00]" : "text-[#FACC15]"
              }`}
            />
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
          className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {successMessage && (
        <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-800">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      <form onSubmit={handleSaveProfile} className="space-y-6">
        {/* Section 1: Basic Info */}
        <section className="rmutp-card-3d rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
          <div>
            <span className="rmutp-eyebrow inline-flex items-center gap-1.5">
              <UserIcon className="h-3.5 w-3.5" />
              <span>{t("01 • ACADEMIC IDENTITY", "01 • ACADEMIC IDENTITY")}</span>
            </span>
            <h2 className="rmutp-heading-editorial mt-1 text-xl text-[var(--text-primary)]">
              <span className="font-light">
                {t("ข้อมูลส่วนตัวและ ", "Academic Profile & ")}
              </span>
              <span className="font-semibold">
                {t("ประวัติการเรียน", "Basic Info")}
              </span>
            </h2>
          </div>
          <div className="rmutp-hairline my-4" />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="prof-displayNameTh"
                className="block text-xs font-semibold text-[var(--text-secondary)]"
              >
                {t("ชื่อ-นามสกุล (ภาษาไทย)", "Thai Full Name")}
              </label>
              <input
                id="prof-displayNameTh"
                type="text"
                value={displayNameTh}
                onChange={(e) => setDisplayNameTh(e.target.value)}
                placeholder="สมชาย ใจดี"
                className="mt-1.5 w-full rounded-xl border px-3 py-2 text-sm"
              />
              <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                {t(
                  "แสดงเมื่อใช้งานเว็บไซต์ในโหมดภาษาไทย (TH)",
                  "Displayed when Thai (TH) language mode is active"
                )}
              </p>
            </div>

            <div>
              <label
                htmlFor="prof-displayNameEn"
                className="block text-xs font-semibold text-[var(--text-secondary)]"
              >
                {t("ชื่อ-นามสกุล (ภาษาอังกฤษ)", "English Full Name")}
              </label>
              <input
                id="prof-displayNameEn"
                type="text"
                value={displayNameEn}
                onChange={(e) => setDisplayNameEn(e.target.value)}
                placeholder="Somchai Jaidee"
                className="mt-1.5 w-full rounded-xl border px-3 py-2 text-sm"
              />
              <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                {t(
                  "แสดงเมื่อใช้งานเว็บไซต์ในโหมดภาษาอังกฤษ (EN)",
                  "Displayed when English (EN) language mode is active"
                )}
              </p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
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
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <span className="rmutp-eyebrow inline-flex items-center gap-1.5">
                <FolderGit2 className="h-3.5 w-3.5" />
                <span>{t("02 • TIER 1 PORTFOLIO PROOF", "02 • TIER 1 PORTFOLIO PROOF")}</span>
              </span>
              <h2 className="rmutp-heading-editorial mt-1 text-xl text-[var(--text-primary)]">
                <span className="font-light">
                  {t("ผลงานและ ", "Portfolio & ")}
                </span>
                <span className="font-semibold">
                  {t("แฟ้มสะสมงาน", "Projects")}
                </span>
              </h2>
            </div>
            <button
              type="button"
              onClick={addPortfolioItem}
              className="rmutp-btn-pop relative inline-flex items-center gap-1.5 overflow-hidden rounded-full border border-[var(--border-strong)] bg-[var(--accent-soft)] px-3.5 py-1.5 text-xs font-semibold text-[var(--accent-secondary)] hover:bg-[var(--accent-soft-hover)]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{t("เพิ่มรายการผลงาน", "Add Project")}</span>
            </button>
          </div>
          <div className="rmutp-hairline my-4" />

          <div>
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
          <div>
            <span className="rmutp-eyebrow inline-flex items-center gap-1.5">
              <CalendarClock className="h-3.5 w-3.5" />
              <span>{t("03 • CAMPUS SCHEDULE", "03 • CAMPUS SCHEDULE")}</span>
            </span>
            <h2 className="rmutp-heading-editorial mt-1 text-xl text-[var(--text-primary)]">
              <span className="font-light">
                {t("ตารางเวลาว่างและ ", "Standardized Availability & ")}
              </span>
              <span className="font-semibold">
                {t("รูปแบบการติว", "Preferred Mode")}
              </span>
            </h2>
            <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
              {t(
                "ออกแบบให้เหมาะกับตารางเรียน CS: ช่วงค่ำวันธรรมดา (≥ 19:00 น.) และวันเสาร์–อาทิตย์ ครั้งละ 1–2 ชั่วโมง",
                "Designed around CS schedules: weekday evenings (≥ 19:00) and weekends in 1–2 hour sessions."
              )}
            </p>
          </div>
          <div className="rmutp-hairline my-4" />

          <div className="grid gap-4 sm:grid-cols-2">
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
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <span className="rmutp-eyebrow inline-flex items-center gap-1.5">
                <Award className="h-3.5 w-3.5" />
                <span>{t("04 • 3-TIER TRUST MENTORING", "04 • 3-TIER TRUST MENTORING")}</span>
              </span>
              <h2 className="rmutp-heading-editorial mt-1 text-xl text-[var(--text-primary)]">
                <span className="font-light">
                  {t("ทักษะที่ฉันพร้อมสอน ", "Skills I Can Mentor ")}
                </span>
                <span className="font-semibold">
                  {t("และแนะแนว (TEACH)", "(TEACH)")}
                </span>
              </h2>
              <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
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
              className="group/quiz inline-flex items-center gap-2.5 text-xs font-semibold text-[var(--text-primary)] hover:text-[var(--accent-secondary)]"
            >
              <span>{t("ไปที่ศูนย์ทดสอบสกิล", "Skill Quiz Center")}</span>
              <span className="rmutp-circle-arrow">
                <ArrowUpRight className="h-4 w-4" />
              </span>
            </Link>
          </div>
          <div className="rmutp-hairline my-4" />

          {/* 3-Tier Trust Architecture Legend */}
          <div className="grid gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5 text-[11px] text-[var(--text-secondary)] sm:grid-cols-3">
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
              <span className="font-bold text-teal-700">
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
                  {lang === "th" && cat.nameTh ? cat.nameTh : cat.name}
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
                                  {lang === "th" && skill.nameTh
                                    ? skill.nameTh
                                    : skill.name}
                                </span>
                                {!skill.isCore && (
                                  <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 text-[10px] font-medium text-[var(--text-muted)]">
                                    {t("ทักษะชุมชน", "Community")}
                                  </span>
                                )}
                              </div>
                            </div>
                          </label>

                          {isChecked && trust && (
                            <div className="flex flex-col items-end gap-1">
                              {trust.tier === "PEER_PROVEN" ? (
                                <span
                                  className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800"
                                  title={t(trust.labelTh, trust.label)}
                                >
                                  <ShieldCheck className="h-3 w-3" />
                                  {t(trust.labelTh, trust.label)} (
                                  {completedSkillSessions}{" "}
                                  {t("ครั้ง", "sessions")})
                                </span>
                              ) : trust.tier === "QUIZ_VERIFIED" ? (
                                <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-[11px] font-semibold text-teal-800">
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
                                  <div className="flex items-center gap-1.5">
                                    <Link
                                      href={`/quiz/${skill.slug}`}
                                      className="rmutp-pill-pop inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 hover:bg-amber-100"
                                    >
                                      <Award className="h-3 w-3" />
                                      {t("ทดสอบเพื่อยืนยัน", "Take Quiz")}
                                    </Link>
                                    <Link
                                      href={`/quiz/${skill.slug}`}
                                      aria-label={t(
                                        `ทำแบบทดสอบ ${skill.name}`,
                                        `Take ${skill.name} quiz`
                                      )}
                                      className="rmutp-circle-arrow !h-7 !w-7 !min-h-7 !min-w-7"
                                    >
                                      <ArrowUpRight className="h-3.5 w-3.5" />
                                    </Link>
                                  </div>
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
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <span className="rmutp-eyebrow inline-flex items-center gap-1.5">
                <BookOpen className="h-3.5 w-3.5" />
                <span>{t("05 • TIER 2 SUB-TOPICS", "05 • TIER 2 SUB-TOPICS")}</span>
              </span>
              <h2 className="rmutp-heading-editorial mt-1 text-xl text-[var(--text-primary)]">
                <span className="font-light">
                  {t("ทักษะที่ฉันอยากเรียนรู้ ", "Skills I Want to ")}
                </span>
                <span className="font-semibold">
                  {t("เพิ่มเติม (LEARN)", "Learn (LEARN)")}
                </span>
              </h2>
              <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
                {t(
                  "เลือกทักษะหลักแล้วระบุหัวข้อย่อย (Sub-topic) หรือคลิกเลือกหัวข้อยอดนิยม เพื่อให้พี่ติวเตอร์เตรียมตัวช่วยได้ตรงจุด",
                  "Select a main skill and specify Tier 2 Sub-topics or preset chips so peer mentors can prepare for your exact goals."
                )}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Link
                href="/request-skill"
                className="rmutp-btn-pop relative inline-flex items-center gap-1.5 overflow-hidden rounded-full border border-[var(--border-strong)] bg-[var(--accent-soft)] px-3.5 py-2 text-xs font-semibold text-[var(--accent-secondary)] hover:bg-[var(--accent-soft-hover)]"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>
                  {t("เสนอ / โหวตทักษะใหม่", "Request / Vote New Skill")}
                </span>
              </Link>
              <Link
                href="/request-skill"
                aria-label={t("ไปที่หน้าเสนอทักษะใหม่", "Open Request Skill page")}
                className="rmutp-circle-arrow shrink-0"
              >
                <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
          <div className="rmutp-hairline my-4" />

          <div className="grid gap-3 md:grid-cols-2">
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
                            {lang === "th" && skill.nameTh
                              ? skill.nameTh
                              : skill.name}
                          </span>
                          {!skill.isCore && (
                            <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 text-[10px] font-medium text-[var(--text-muted)]">
                              {t("ทักษะชุมชน", "Community")}
                            </span>
                          )}
                        </div>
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
        <div className="rmutp-card-3d flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-5 shadow-[var(--card-shadow)]">
          <div>
            <div className="rmutp-eyebrow">
              {t("COMMIT PROFILE CHANGES", "COMMIT PROFILE CHANGES")}
            </div>
            <span className="mt-0.5 block text-xs text-[var(--text-secondary)]">
              {t(
                "การบันทึกโปรไฟล์จะไม่ลบผลคะแนน Verified Skill ที่คุณสอบผ่านแล้ว",
                "Saving your profile preserves all Verified Skill quiz results you have passed."
              )}
            </span>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="rmutp-btn-gold inline-flex items-center gap-2 rounded-full px-7 py-2.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60"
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
      <section className="rmutp-card-3d group rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3.5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-secondary)] transition-transform group-hover:scale-105 group-hover:-rotate-3">
              <Sparkles className="h-5 w-5" />
            </span>
            <div>
              <span className="rmutp-eyebrow">
                {t("COMMUNITY TAXONOMY • ≥ 3 VOTES", "COMMUNITY TAXONOMY • ≥ 3 VOTES")}
              </span>
              <h2 className="rmutp-heading-editorial mt-0.5 text-lg text-[var(--text-primary)]">
                <span className="font-light">
                  {t("ต้องการเพิ่มหมวดทักษะใหม่? ", "Need a New Skill Category? ")}
                </span>
                <span className="font-semibold">
                  {t("เสนอทักษะใหม่", "Request a Skill")}
                </span>
              </h2>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                {t(
                  "เสนอหมวดทักษะใหม่หรือร่วมโหวต +1 ให้เพื่อนนักศึกษาในหน้าเฉพาะ — เมื่อครบ 3 โหวต แอดมินจะพิจารณาเปิดแท็กและแบบทดสอบให้",
                  "Propose new skill tags or upvote community requests on our dedicated board — 3 votes send a request to Admin review."
                )}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Link
              href="/request-skill"
              className="rmutp-btn-gold inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold"
            >
              <span>
                {t("ไปที่หน้า เสนอทักษะใหม่", "Request Skill")}
              </span>
            </Link>
            <Link
              href="/request-skill"
              aria-label={t("ไปที่หน้า เสนอทักษะใหม่", "Go to Request Skill")}
              className="rmutp-circle-arrow shrink-0"
            >
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* Recent Quiz Attempts Summary */}
      {user.quizAttempts.length > 0 && (
        <section className="rmutp-card-3d rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <span className="rmutp-eyebrow">
                {t("VERIFICATION LEDGER", "VERIFICATION LEDGER")}
              </span>
              <h2 className="rmutp-heading-editorial mt-1 text-xl text-[var(--text-primary)]">
                <span className="font-light">
                  {t("ประวัติการทดสอบ ", "Recent Skill Quiz ")}
                </span>
                <span className="font-semibold">
                  {t("ยืนยันสกิลล่าสุด", "Attempts")}
                </span>
              </h2>
            </div>
            <Link
              href="/quiz"
              className="text-xs font-semibold text-[var(--accent-secondary)] hover:underline"
            >
              {t("ดูศูนย์ทดสอบทั้งหมด →", "Open Quiz Hub →")}
            </Link>
          </div>
          <div className="rmutp-hairline my-4" />
          <div className="divide-y divide-[var(--border-subtle)]">
            {user.quizAttempts.map((attempt) => (
              <div
                key={attempt.id}
                className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs"
              >
                <div>
                  <span className="font-semibold text-[var(--text-primary)]">
                    {lang === "th" && attempt.skillTag.nameTh
                      ? attempt.skillTag.nameTh
                      : attempt.skillTag.name}
                  </span>{" "}
                  <span className="text-[var(--text-muted)]">
                    (
                    {new Date(attempt.submittedAt).toLocaleString(
                      lang === "en" ? "en-US" : "th-TH"
                    )}
                    )
                  </span>
                </div>
                <div className="flex items-center gap-2.5">
                  <span
                    className={`rounded-full border px-2.5 py-0.5 font-semibold ${
                      attempt.passed
                        ? "border-teal-200 bg-teal-50 text-teal-800"
                        : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]"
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
                  <Link
                    href={`/quiz/${attempt.skillTag.slug}`}
                    aria-label={t(
                      `สอบอีกครั้ง ${attempt.skillTag.name}`,
                      `Retake ${attempt.skillTag.name} quiz`
                    )}
                    className="rmutp-circle-arrow !h-8 !w-8 !min-h-8 !min-w-8"
                  >
                    <ArrowUpRight className="h-3.5 w-3.5" />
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
