"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowUpRight,
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  Filter,
  FolderGit2,
  MapPin,
  Monitor,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Tag,
  UserCheck,
  Users,
  Video,
  X,
} from "lucide-react";
import { usePreferences } from "@/components/PreferencesProvider";
import { EditorialBackdrop } from "@/components/EditorialBackdrop";
import {
  DieCutSticker,
  PixelCoffeeCup,
  PixelGradCap,
  PixelLaptopMascot,
  PixelSparkle,
  PixelTrophyStar,
} from "@/components/CampusPixelStickers";
import { formatLocalizedName } from "@/lib/i18n";
import {
  ACADEMIC_INTEGRITY_PLEDGE,
  AVAILABILITY_SLOTS,
  ONSITE_CAMPUS_SPOTS,
  SESSION_DURATION_OPTIONS,
  fuzzyMatchSkills,
  getAvailabilityLabel,
  parseJsonArray,
  type FuzzySkillCandidate,
  type FuzzySkillMatch,
} from "@/lib/skills";
import {
  detectsHomeworkForHireText,
  evaluateSkillTrustTier,
  type SkillTrustTierEvaluation,
} from "@/lib/rules";

type PreferredMode = "ONLINE" | "ONSITE" | "BOTH";
type SkillLevel = "BEGINNER" | "INTERMEDIATE" | "ADVANCED";

interface PortfolioItem {
  title: string;
  url: string;
  description?: string;
}

interface MentorSkillSummary {
  id: string;
  skillTagId: string;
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
    categoryName?: string;
  };
}

interface DynamicSkillOption {
  id: string;
  categoryId: string;
  slug: string;
  name: string;
  nameTh: string | null;
  description: string;
  isCore: boolean;
  verifiedMentorCount: number;
  quizQuestionCount?: number;
  subtopicPresets?: string[];
}

interface DynamicCategoryOption {
  id: string;
  slug: string;
  name: string;
  nameTh: string | null;
  skills: DynamicSkillOption[];
}

interface SkillRequestItem {
  id: string;
  status: "PENDING" | "APPROVED" | "MERGED" | "REJECTED";
}

interface MentorResult {
  id: string;
  email: string;
  emailVerified: boolean;
  displayName: string;
  displayNameTh?: string | null;
  displayNameEn?: string | null;
  studentCode: string | null;
  major: string;
  yearLevel: number;
  bio: string;
  preferredMode: PreferredMode;
  availableSlots: string[];
  sessionDurationPref: number;
  portfolioUrl: string | null;
  portfolioItems: PortfolioItem[];
  avgRating: number;
  punctualityScore: number;
  reviewCount: number;
  isFlagged: boolean;
  flagReason: string | null;
  completedSkillSessions: number;
  trustTier: SkillTrustTierEvaluation;
  userSkill: MentorSkillSummary;
  teachSkills: MentorSkillSummary[];
  matchScore: {
    totalScore: number;
    breakdown: {
      skillFit: number;
      scheduleFit: number;
      verificationBonus: number;
      reputationScore: number;
    };
    overlappingSlots: string[];
    isModeCompatible: boolean;
  };
  recentReviews: Array<{
    id: string;
    rating: number;
    punctualityRating: number;
    comment: string;
    createdAt: string;
    skillName: string | null;
    reviewer: {
      id: string;
      displayName: string;
      displayNameTh?: string | null;
      displayNameEn?: string | null;
      major: string;
      yearLevel: number;
    };
  }>;
}

interface MatchApiResponse {
  mentors: MentorResult[];
  totalCandidates: number;
  criteria: {
    skill: string | null;
    mode: PreferredMode;
    slots: string[];
    usedProfileSlotsFallback: boolean;
    desiredLevel: SkillLevel | null;
    verifiedOnly: boolean;
  };
}

interface CurrentUserSummary {
  id: string;
  displayName: string;
  displayNameTh?: string | null;
  displayNameEn?: string | null;
  availableSlots: string;
  preferredMode: PreferredMode;
}

function getDefaultEveningDateTimeLocal(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(19, 0, 0, 0);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}T19:00`;
}

function getScoreBadgeStyle(score: number): string {
  if (score >= 85) {
    return "border-emerald-200 bg-emerald-50 text-emerald-700";
  }
  if (score >= 65) {
    return "border-[var(--border-strong)] bg-[var(--accent-soft)] text-[var(--accent-secondary)]";
  }
  return "border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-primary)]";
}

function getTrustTierStyle(trustTier: SkillTrustTierEvaluation): string {
  if (trustTier.tier === "PEER_PROVEN") {
    return "border-emerald-200 bg-emerald-50 text-emerald-700";
  }
  if (trustTier.tier === "QUIZ_VERIFIED") {
    return "border-teal-200 bg-teal-50 text-teal-700";
  }
  if (trustTier.label === "Portfolio-Declared") {
    return "border-[var(--border-strong)] bg-[var(--accent-soft)] text-[var(--accent-secondary)]";
  }
  return "border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]";
}

function getSlotLocalizedLabel(slotId: string, lang: "th" | "en"): string {
  const slot = AVAILABILITY_SLOTS.find((s) => s.id === slotId);
  if (!slot) return getAvailabilityLabel(slotId);
  return lang === "en" ? slot.label : slot.labelTh;
}

function MatchDirectoryContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialSkill = searchParams.get("skill") || "";
  const rawModeParam = searchParams.get("mode")?.toUpperCase();
  const hasExplicitModeParam =
    rawModeParam === "ONLINE" ||
    rawModeParam === "ONSITE" ||
    rawModeParam === "BOTH";
  const initialMode: PreferredMode = hasExplicitModeParam
    ? rawModeParam
    : "BOTH";
  const rawTimeParam = searchParams.get("time")?.toUpperCase();
  const hasExplicitTimeParam =
    rawTimeParam === "WEEKDAY_EVENING" || rawTimeParam === "WEEKEND";
  const initialSlots = hasExplicitTimeParam
    ? AVAILABILITY_SLOTS.filter((s) => s.dayGroup === rawTimeParam).map(
        (s) => s.id
      )
    : [];
  const initialVerifiedOnly = searchParams.get("verifiedOnly") === "true";
  const hasExplicitModeParamRef = useRef<boolean>(hasExplicitModeParam);
  const hasExplicitTimeParamRef = useRef<boolean>(hasExplicitTimeParam);
  const { lang, theme, t } = usePreferences();
  const isWhitePurple = theme === "white-purple";

  const [currentUser, setCurrentUser] = useState<CurrentUserSummary | null>(null);
  const [skillFilter, setSkillFilter] = useState<string>(initialSkill);
  const [modeFilter, setModeFilter] = useState<PreferredMode>(initialMode);
  const [desiredLevel, setDesiredLevel] = useState<string>("INTERMEDIATE");
  const [verifiedOnly, setVerifiedOnly] = useState<boolean>(initialVerifiedOnly);
  const [selectedSlots, setSelectedSlots] = useState<string[]>(initialSlots);
  const [slotsInitialized, setSlotsInitialized] = useState(false);

  const [data, setData] = useState<MatchApiResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Dynamic skills & pending requests count
  const [skillCategories, setSkillCategories] = useState<DynamicCategoryOption[]>([]);
  const [skillsLoading, setSkillsLoading] = useState<boolean>(true);
  const [skillsError, setSkillsError] = useState<string | null>(null);
  const [skillRequests, setSkillRequests] = useState<SkillRequestItem[]>([]);

  // Rule-based Levenshtein fuzzy skill autocomplete state
  const [skillQuery, setSkillQuery] = useState<string>("");
  const [isFuzzyOpen, setIsFuzzyOpen] = useState<boolean>(false);
  const [highlightedIndex, setHighlightedIndex] = useState<number>(0);
  const fuzzyContainerRef = useRef<HTMLDivElement | null>(null);
  const fuzzyInputRef = useRef<HTMLInputElement | null>(null);
  const didHydrateInitialSkillQuery = useRef<boolean>(false);

  // Booking modal state
  const [bookingMentor, setBookingMentor] = useState<MentorResult | null>(null);
  const [bookingSkillTagId, setBookingSkillTagId] = useState<string>("");
  const [bookingMode, setBookingMode] = useState<"ONLINE" | "ONSITE">("ONLINE");
  const [bookingStart, setBookingStart] = useState<string>(
    getDefaultEveningDateTimeLocal()
  );
  const [bookingDuration, setBookingDuration] = useState<number>(60);
  const [bookingLocation, setBookingLocation] = useState<string>("");
  const [bookingTopic, setBookingTopic] = useState<string>("");
  const [learningPledgeAccepted, setLearningPledgeAccepted] =
    useState<boolean>(false);
  const [bookingSubmitting, setBookingSubmitting] = useState<boolean>(false);
  const [bookingError, setBookingError] = useState<string | null>(null);

  // Load dynamic skills from /api/skills on mount
  useEffect(() => {
    let active = true;
    async function loadSkills() {
      setSkillsLoading(true);
      setSkillsError(null);
      try {
        const res = await fetch("/api/skills", { cache: "no-store" });
        if (!res.ok) {
          const errPayload = (await res.json().catch(() => ({}))) as {
            error?: string;
          };
          if (active) {
            setSkillsError(
              errPayload.error || "Unable to load standardized skill catalog."
            );
          }
          return;
        }
        const payload = (await res.json()) as {
          categories?: DynamicCategoryOption[];
          skillRequests?: SkillRequestItem[];
        };
        if (!active) return;
        setSkillCategories(payload.categories ?? []);
        if (Array.isArray(payload.skillRequests)) {
          setSkillRequests(payload.skillRequests);
        }
      } catch {
        if (active) {
          setSkillsError("เกิดข้อผิดพลาดในการโหลดรายการทักษะ");
        }
      } finally {
        if (active) setSkillsLoading(false);
      }
    }
    void loadSkills();
    return () => {
      active = false;
    };
  }, []);

  // Load current user once to hydrate profile availability slots
  useEffect(() => {
    let active = true;
    async function loadMe() {
      try {
        const res = await fetch("/api/auth/me", { cache: "no-store" });
        if (!res.ok) return;
        const payload = (await res.json()) as {
          user: CurrentUserSummary | null;
        };
        if (!active) return;
        setCurrentUser(payload.user ?? null);
        if (payload.user) {
          const profileSlots = parseJsonArray<string>(
            payload.user.availableSlots,
            []
          );
          if (!hasExplicitTimeParamRef.current && profileSlots.length > 0) {
            setSelectedSlots(profileSlots);
          }
          if (!hasExplicitModeParamRef.current && payload.user.preferredMode) {
            setModeFilter(payload.user.preferredMode);
          }
        }
      } catch {
        // Ignore if unauthenticated
      } finally {
        if (active) setSlotsInitialized(true);
      }
    }
    void loadMe();
    return () => {
      active = false;
    };
  }, []);

  const fetchMatches = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (skillFilter) params.set("skill", skillFilter);
      if (modeFilter) params.set("mode", modeFilter);
      if (desiredLevel) params.set("desiredLevel", desiredLevel);
      if (verifiedOnly) params.set("verifiedOnly", "true");
      params.set("slots", selectedSlots.join(","));

      const res = await fetch(`/api/match?${params.toString()}`, {
        cache: "no-store",
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || "Failed to load mentor matches.");
      }
      const payload = (await res.json()) as MatchApiResponse;
      setData(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Matching failed.");
    } finally {
      setLoading(false);
    }
  }, [skillFilter, modeFilter, desiredLevel, verifiedOnly, selectedSlots]);

  useEffect(() => {
    if (!slotsInitialized) return;
    void fetchMatches();
  }, [slotsInitialized, fetchMatches]);

  const pendingSkillRequestsCount = useMemo(
    () => skillRequests.filter((r) => r.status === "PENDING").length,
    [skillRequests]
  );

  const dynamicCandidates = useMemo<FuzzySkillCandidate[]>(
    () =>
      skillCategories.flatMap((cat) =>
        cat.skills.map((s) => ({
          id: s.id,
          slug: s.slug,
          name: s.name,
          nameTh: s.nameTh,
          isCore: s.isCore,
          subtopics: s.subtopicPresets,
        }))
      ),
    [skillCategories]
  );

  const skillOptionBySlug = useMemo(() => {
    const map = new Map<
      string,
      DynamicSkillOption & { categoryName: string; categoryNameTh: string | null }
    >();
    for (const cat of skillCategories) {
      for (const s of cat.skills) {
        map.set(s.slug, {
          ...s,
          categoryName: cat.name,
          categoryNameTh: cat.nameTh,
        });
      }
    }
    return map;
  }, [skillCategories]);

  const fuzzyResults = useMemo<FuzzySkillMatch[]>(
    () => fuzzyMatchSkills(skillQuery, dynamicCandidates, { limit: 6 }),
    [skillQuery, dynamicCandidates]
  );

  // Sync initial ?skill= query param into the fuzzy search input once skills load
  useEffect(() => {
    if (didHydrateInitialSkillQuery.current || skillCategories.length === 0) {
      return;
    }
    didHydrateInitialSkillQuery.current = true;
    if (initialSkill) {
      const matched = skillOptionBySlug.get(initialSkill);
      if (matched) {
        setSkillQuery(
          lang === "th" && matched.nameTh ? matched.nameTh : matched.name
        );
      }
    }
  }, [initialSkill, lang, skillCategories.length, skillOptionBySlug]);

  // Close fuzzy autocomplete dropdown on outside click
  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        fuzzyContainerRef.current &&
        !fuzzyContainerRef.current.contains(event.target as Node)
      ) {
        setIsFuzzyOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const safeHighlightedIndex =
    fuzzyResults.length > 0
      ? Math.min(highlightedIndex, fuzzyResults.length - 1)
      : -1;

  const showFuzzyDropdown = isFuzzyOpen && skillQuery.trim().length > 0;
  const selectedSkillMeta = skillFilter
    ? skillOptionBySlug.get(skillFilter)
    : undefined;

  const handleSelectFuzzySkill = (match: FuzzySkillMatch) => {
    setSkillFilter(match.slug);
    setSkillQuery(lang === "th" && match.nameTh ? match.nameTh : match.name);
    setIsFuzzyOpen(false);
    setHighlightedIndex(0);
  };

  const handleClearFuzzySearch = () => {
    setSkillQuery("");
    setSkillFilter("");
    setIsFuzzyOpen(false);
    setHighlightedIndex(0);
    fuzzyInputRef.current?.focus();
  };

  const handleSelectDropdownSkill = (slug: string) => {
    setSkillFilter(slug);
    setIsFuzzyOpen(false);
    setHighlightedIndex(0);
    if (!slug) {
      setSkillQuery("");
      return;
    }
    const matched = skillOptionBySlug.get(slug);
    setSkillQuery(
      matched
        ? lang === "th" && matched.nameTh
          ? matched.nameTh
          : matched.name
        : slug
    );
  };

  const handleFuzzyKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const hasQuery = skillQuery.trim().length > 0;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!isFuzzyOpen && hasQuery) {
        setIsFuzzyOpen(true);
        setHighlightedIndex(0);
      } else if (fuzzyResults.length > 0) {
        setHighlightedIndex((prev) => (prev + 1) % fuzzyResults.length);
      }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (!isFuzzyOpen && hasQuery) {
        setIsFuzzyOpen(true);
        setHighlightedIndex(Math.max(0, fuzzyResults.length - 1));
      } else if (fuzzyResults.length > 0) {
        setHighlightedIndex(
          (prev) => (prev - 1 + fuzzyResults.length) % fuzzyResults.length
        );
      }
    } else if (e.key === "Enter") {
      if (hasQuery && fuzzyResults.length > 0) {
        e.preventDefault();
        const target =
          fuzzyResults[safeHighlightedIndex >= 0 ? safeHighlightedIndex : 0];
        if (target) {
          handleSelectFuzzySkill(target);
        }
      }
    } else if (e.key === "Escape") {
      if (isFuzzyOpen) {
        e.preventDefault();
        setIsFuzzyOpen(false);
      }
    }
  };

  const renderFuzzyMatchBadge = (match: FuzzySkillMatch) => {
    if (match.matchKind === "EXACT" || match.matchKind === "ALIAS") {
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
          <CheckCircle2 className="h-3 w-3 shrink-0" />
          <span>{t("ตรงคำค้น", "Exact / Alias")}</span>
        </span>
      );
    }
    if (match.matchKind === "PREFIX" || match.matchKind === "SUBSTRING") {
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border-strong)] bg-[var(--accent-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--accent-secondary)]">
          <Tag className="h-3 w-3 shrink-0" />
          <span>{t("คำใกล้เคียง", "Partial Match")}</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
        <Sparkles className="h-3 w-3 shrink-0" />
        <span>
          {t(
            `คุณหมายถึงทักษะนี้หรือไม่? (ตรงกับ ${match.matchedTerm}, ต่าง ${match.distance} ตัวอักษร)`,
            `Did you mean this? (matched ${match.matchedTerm}, dist ${match.distance})`
          )}
        </span>
      </span>
    );
  };

  const weekdayEveningSlots = useMemo(
    () => AVAILABILITY_SLOTS.filter((s) => s.dayGroup === "WEEKDAY_EVENING"),
    []
  );
  const weekendSlots = useMemo(
    () => AVAILABILITY_SLOTS.filter((s) => s.dayGroup === "WEEKEND"),
    []
  );

  const toggleSlot = (slotId: string) => {
    setSelectedSlots((prev) =>
      prev.includes(slotId)
        ? prev.filter((id) => id !== slotId)
        : [...prev, slotId]
    );
  };

  const applyProfileSlots = () => {
    if (!currentUser) return;
    setSelectedSlots(parseJsonArray<string>(currentUser.availableSlots, []));
  };

  const openBookingModal = (mentor: MentorResult) => {
    setBookingMentor(mentor);
    setBookingSkillTagId(mentor.userSkill.skillTagId);
    const defaultMode: "ONLINE" | "ONSITE" =
      mentor.preferredMode === "ONSITE"
        ? "ONSITE"
        : mentor.preferredMode === "ONLINE"
          ? "ONLINE"
          : modeFilter === "ONSITE"
            ? "ONSITE"
            : "ONLINE";
    setBookingMode(defaultMode);
    setBookingLocation(
      defaultMode === "ONSITE"
        ? ONSITE_CAMPUS_SPOTS[0]
        : "https://meet.google.com/rmutp-peer-study"
    );
    const allowedDur = SESSION_DURATION_OPTIONS.some(
      (d) => d.minutes === mentor.sessionDurationPref
    )
      ? mentor.sessionDurationPref
      : 60;
    setBookingDuration(allowedDur);
    setBookingStart(getDefaultEveningDateTimeLocal());
    setBookingTopic("");
    setLearningPledgeAccepted(false);
    setBookingError(null);
  };

  const handleModeSwitchInModal = (mode: "ONLINE" | "ONSITE") => {
    setBookingMode(mode);
    if (mode === "ONSITE" && (!bookingLocation || bookingLocation.startsWith("http"))) {
      setBookingLocation(ONSITE_CAMPUS_SPOTS[0]);
    } else if (
      mode === "ONLINE" &&
      (!bookingLocation || bookingLocation.startsWith("RMUTP"))
    ) {
      setBookingLocation("https://meet.google.com/rmutp-peer-study");
    }
  };

  const handleSubmitBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookingMentor) return;

    if (!learningPledgeAccepted) {
      setBookingError(
        t(
          "กรุณาติ๊กยอมรับข้อตกลงการเรียนรู้ร่วมกัน (Learning-Only Pledge) ก่อนส่งคำขอนัดหมาย",
          "Please accept the Learning-Only Pledge before sending your session request."
        )
      );
      return;
    }

    if (detectsHomeworkForHireText(bookingTopic)) {
      setBookingError(
        t(
          "Academic Integrity Guard: หัวข้อการเรียนต้องเป็นการติว/แนะแนว ไม่ใช่การจ้างทำการบ้านหรือทำโปรเจกต์แทน",
          "Academic Integrity Guard: Session topics must be for mentoring and learning — never homework-for-hire."
        )
      );
      return;
    }

    const parsedDate = new Date(bookingStart);
    if (!bookingStart || Number.isNaN(parsedDate.getTime())) {
      setBookingError(
        t(
          "กรุณาเลือกวันและเวลาที่ต้องการนัดหมายให้ถูกต้อง",
          "Please select a valid date and time."
        )
      );
      return;
    }

    setBookingSubmitting(true);
    setBookingError(null);

    try {
      const res = await fetch("/api/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mentorId: bookingMentor.id,
          skillTagId: bookingSkillTagId,
          mode: bookingMode,
          scheduledStart: parsedDate.toISOString(),
          durationMin: bookingDuration,
          locationOrLink: bookingLocation.trim(),
          topicNote: bookingTopic.trim(),
          learningAgreementAccepted: true,
        }),
      });

      const payload = (await res.json().catch(() => ({}))) as {
        error?: string;
        session?: { id: string };
      };

      if (!res.ok || !payload.session) {
        throw new Error(
          payload.error ||
            t(
              "ไม่สามารถสร้างคำขอนัดหมายได้",
              "Unable to create mentoring session request."
            )
        );
      }

      setBookingMentor(null);
      router.push(`/sessions/${payload.session.id}`);
    } catch (err) {
      setBookingError(
        err instanceof Error
          ? err.message
          : t("ส่งคำขอนัดหมายไม่สำเร็จ", "Failed to submit request.")
      );
    } finally {
      setBookingSubmitting(false);
    }
  };

  const homeworkWarningDetected = detectsHomeworkForHireText(bookingTopic);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      {/* Clean Campus Hero Banner & Interactive CS Sticker Score Card */}
      <section
        className={`rmutp-banner-pop relative overflow-hidden rounded-3xl border shadow-[var(--card-shadow)] ${
          isWhitePurple
            ? "border-[#EAB308]/45"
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

        <div className="relative z-10 grid grid-cols-1 gap-7 p-6 sm:p-8 lg:grid-cols-12 lg:items-center lg:gap-8 lg:p-10">
          {/* Left Column: Clean Undergrad Messaging & Actions */}
          <div className="lg:col-span-6 xl:col-span-7">
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold tracking-normal backdrop-blur-sm ${
                  isWhitePurple
                    ? "border-[#5B21B6]/20 bg-[#F5F3FF]/90 text-[#5B21B6]"
                    : "border-[#FACC15]/25 bg-[#191529]/90 text-[#FDE047]"
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`h-1.5 w-1.5 rounded-full ${
                    isWhitePurple ? "bg-[#5B21B6]" : "bg-[#FACC15]"
                  }`}
                />
                <span>
                  {t(
                    "ระบบจับคู่ผู้สอน • วิทยาการคอมพิวเตอร์ มทร.พระนคร",
                    "Peer Mentor Matching • RMUTP CS"
                  )}
                </span>
              </span>

              <div
                className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold backdrop-blur-md ${
                  isWhitePurple
                    ? "border-emerald-200 bg-white/95 text-emerald-800 shadow-xs"
                    : "border-emerald-400/35 bg-[#0C1018]/85 text-emerald-300"
                }`}
              >
                <span className="h-2 w-2 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.75)]" />
                <span>
                  {data
                    ? t(
                        `ผู้สอนพร้อมจับคู่ ${data.totalCandidates} คน`,
                        `${data.totalCandidates} Mentors Available`
                      )
                    : t("กำลังโหลดรายชื่อผู้สอน...", "Loading mentors...")}
                </span>
              </div>
            </div>

            <h1
              className={`rmutp-heading-editorial mt-4 text-2xl leading-[1.24] sm:text-3xl lg:text-[2.35rem] ${
                isWhitePurple ? "text-[#140F24]" : "text-white"
              }`}
            >
              <span
                className={
                  isWhitePurple
                    ? "font-normal text-[#140F24]"
                    : "font-normal text-white/95"
                }
              >
                {t("ค้นหาผู้สอน", "Find a Peer Mentor")}
              </span>{" "}
              <span
                className={`font-semibold ${
                  isWhitePurple ? "text-[#5B21B6]" : "text-[#FDE047]"
                }`}
              >
                {t(
                  "ที่ตรงกับทักษะและเวลาของคุณ",
                  "for Your Skill & Schedule"
                )}
              </span>
            </h1>

            <p
              className={`mt-3 max-w-xl text-sm leading-relaxed sm:text-[15px] ${
                isWhitePurple
                  ? "text-[var(--text-secondary)]"
                  : "text-white/80"
              }`}
            >
              {t(
                "เลือกดูเพื่อนและรุ่นพี่ที่ถนัดทักษะที่ต้องการเรียน ระบบจัดอันดับจากความตรงของทักษะ เวลาว่าง และผลแบบทดสอบอย่างชัดเจน",
                "Connect with CS peers and seniors matched by skill, evening/weekend availability, and verified quiz results."
              )}
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <Link
                href="/request-skill"
                className="rmutp-btn-gold inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-bold tracking-[0.02em]"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{t("เสนอทักษะใหม่", "Request a Skill")}</span>
                {pendingSkillRequestsCount > 0 && (
                  <span className="rounded-full bg-[#140F24]/15 px-1.5 py-0.5 text-[10px] font-extrabold text-[#140F24]">
                    {pendingSkillRequestsCount}
                  </span>
                )}
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>

              <Link
                href="/quiz"
                className={`rmutp-pill-pop inline-flex items-center gap-1.5 rounded-full border px-4 py-2.5 text-xs font-semibold backdrop-blur-md transition-colors ${
                  isWhitePurple
                    ? "border-[#5B21B6]/30 bg-white/95 text-[#5B21B6] shadow-xs hover:bg-[#F5F3FF]"
                    : "border-[#FACC15]/30 bg-[#141220]/85 text-white hover:border-[#FACC15]/65 hover:text-[#FDE047]"
                }`}
              >
                <Award className="h-3.5 w-3.5" />
                <span>{t("สอบยืนยันเป็นผู้สอน", "Verify as Mentor")}</span>
              </Link>
            </div>

            <div
              className={`mt-5 inline-flex flex-wrap items-center gap-2 text-xs ${
                isWhitePurple
                  ? "text-[var(--text-muted)]"
                  : "text-white/65"
              }`}
            >
              <PixelCoffeeCup className="h-4 w-4 shrink-0" />
              <span>
                {t(
                  "นัดเรียนสะดวกช่วงค่ำหลัง 19:00 น. และเสาร์–อาทิตย์ • ออนไลน์หรือในมหาลัย",
                  "Evening study after 19:00 & weekends • Online or on campus"
                )}
              </span>
            </div>
          </div>

          {/* Right Column: Interactive CS Campus Sticker & Score Breakdown Card */}
          <div className="lg:col-span-6 xl:col-span-5">
            <div
              className={`relative rounded-2xl border p-4 backdrop-blur-md sm:p-5 ${
                isWhitePurple
                  ? "border-[#5B21B6]/18 bg-white/92 shadow-[0_14px_34px_-12px_rgba(91,33,182,0.16)]"
                  : "border-[#FACC15]/22 bg-[#12101C]/88 shadow-[0_18px_40px_-14px_rgba(3,2,10,0.72)]"
              }`}
            >
              {/* Subtle floating pixel sparkle accent */}
              <PixelSparkle className="rmutp-float pointer-events-none absolute -right-2 -top-2 h-5 w-5 opacity-95" />

              {/* Playful CS Desk Header: 8-bit Mascot + Die-Cut Laptop Stickers */}
              <div className="flex items-center gap-3.5">
                <div
                  className={`flex shrink-0 items-center justify-center rounded-xl border p-1.5 ${
                    isWhitePurple
                      ? "border-[#E5DDFB] bg-[#FAF7FF]"
                      : "border-[#A855F7]/25 bg-[#1B172B]"
                  }`}
                >
                  <PixelLaptopMascot className="h-14 w-16" />
                </div>

                <div className="min-w-0 flex-1">
                  <div
                    className={`text-xs font-semibold ${
                      isWhitePurple ? "text-[#140F24]" : "text-white"
                    }`}
                  >
                    {t("เกณฑ์คำนวณคะแนนจับคู่", "Match Score Breakdown")}
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <DieCutSticker
                      tone="purple"
                      tilt="left"
                      isDark={!isWhitePurple}
                      className="px-2.5 py-1 text-[11px]"
                    >
                      <PixelGradCap className="h-3.5 w-4.5" />
                      <span>CS • RMUTP</span>
                    </DieCutSticker>
                    <DieCutSticker
                      tone="yellow"
                      tilt="right"
                      isDark={!isWhitePurple}
                      className="px-2.5 py-1 text-[11px]"
                    >
                      <PixelTrophyStar className="h-3.5 w-3.5" />
                      <span>{t("คะแนนเต็ม 100", "100-pt Scale")}</span>
                    </DieCutSticker>
                  </div>
                </div>
              </div>

              <div
                className={`my-4 h-px w-full ${
                  isWhitePurple ? "bg-[#EDE8FC]" : "bg-white/10"
                }`}
              />

              {/* Tidy 2x2 Grid of Transparent Matching Weights */}
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {[
                  {
                    label: t("ความตรงทักษะ", "Skill Fit"),
                    note: t("แท็ก & ระดับ", "Tag & Level"),
                    pts: "35",
                    badgeClass: isWhitePurple
                      ? "bg-[#F3EEFF] text-[#5B21B6]"
                      : "bg-[#7C3AED]/25 text-[#DDD6FE]",
                  },
                  {
                    label: t("เวลาว่างตรงกัน", "Schedule"),
                    note: t("โหมด & ช่วงเวลา", "Mode & Slots"),
                    pts: "25",
                    badgeClass: isWhitePurple
                      ? "bg-cyan-50 text-cyan-800"
                      : "bg-cyan-400/15 text-cyan-300",
                  },
                  {
                    label: t("แบบทดสอบยืนยัน", "Skill Quiz"),
                    note: t("ผ่าน ≥ 70%", "Passed ≥ 70%"),
                    pts: "20",
                    badgeClass: isWhitePurple
                      ? "bg-emerald-50 text-emerald-800"
                      : "bg-emerald-400/15 text-emerald-300",
                  },
                  {
                    label: t("รีวิว & ตรงเวลา", "Reviews"),
                    note: t("คะแนนจากเพื่อน", "Peer Feedback"),
                    pts: "20",
                    badgeClass: isWhitePurple
                      ? "bg-[#FEF9C3] text-[#854D0E]"
                      : "bg-[#FACC15]/15 text-[#FDE047]",
                  },
                ].map((tile) => (
                  <div
                    key={tile.label}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 transition-colors ${
                      isWhitePurple
                        ? "border-[#E9E2FA] bg-[#FCFBFF] hover:border-[#C4B5FD]"
                        : "border-white/10 bg-[#191627]/85 hover:border-[#FACC15]/35"
                    }`}
                  >
                    <div className="min-w-0">
                      <div
                        className={`text-xs font-semibold leading-snug ${
                          isWhitePurple ? "text-[#140F24]" : "text-white"
                        }`}
                      >
                        {tile.label}
                      </div>
                      <div
                        className={`mt-0.5 text-[11px] leading-tight ${
                          isWhitePurple
                            ? "text-[var(--text-muted)]"
                            : "text-white/60"
                        }`}
                      >
                        {tile.note}
                      </div>
                    </div>
                    <div
                      className={`shrink-0 rounded-lg px-2 py-1 text-sm font-bold tabular-nums ${tile.badgeClass}`}
                    >
                      {tile.pts}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Filter Panel */}
      <section className="relative z-20 mt-6 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[var(--card-shadow)] sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
          <div className="flex items-center gap-2.5">
            <Filter className="h-4 w-4 text-[var(--accent-secondary)]" />
            <span className="text-xs font-semibold tracking-normal text-[var(--accent-secondary)]">
              {t("ตัวกรองการจับคู่ผู้สอน", "Matching Filters")}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="text-xs font-medium text-[var(--text-muted)]">
              {data
                ? t(
                    `พบผู้สอนที่ตรงเงื่อนไข ${data.totalCandidates} คน`,
                    `Found ${data.totalCandidates} matching mentors`
                  )
                : t("กำลังค้นหา...", "Searching...")}
            </div>
            <Link
              href="/request-skill"
              className="rmutp-pill-pop group inline-flex items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--accent-soft)] px-3.5 py-1.5 text-xs font-semibold text-[var(--accent-secondary)] shadow-xs hover:bg-[var(--accent-soft-hover)]"
            >
              <Sparkles className="h-3.5 w-3.5 transition-transform group-hover:rotate-12" />
              <span>
                {t(
                  "ไม่พบทักษะที่อยากเรียน? เสนอทักษะใหม่",
                  "Missing a skill? Request one"
                )}
              </span>
              {pendingSkillRequestsCount > 0 && (
                <span className="rounded-full bg-[var(--accent-primary)] px-1.5 py-0.5 text-[10px] font-bold text-white">
                  {pendingSkillRequestsCount}
                </span>
              )}
              <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </Link>
          </div>
        </div>

        <div className="rmutp-hairline h-px w-full bg-[var(--border-subtle)]" />

        {skillsError && (
          <div
            role="alert"
            className="mt-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700"
          >
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{skillsError}</span>
          </div>
        )}

        {/* Rule-Based Levenshtein Fuzzy Skill Autocomplete Search Bar (Internest Pill Search) */}
        <div className="mt-5" ref={fuzzyContainerRef}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="fuzzy-skill-search"
              className="inline-flex flex-wrap items-center gap-2 text-xs font-semibold text-[var(--text-secondary)]"
            >
              <Search className="h-3.5 w-3.5 text-[var(--accent-secondary)]" />
              <span>
                {t(
                  "ค้นหาทักษะ",
                  "Smart Fuzzy Skill Search (Typo-Tolerant)"
                )}
              </span>
              <span className="rounded-full border border-[var(--border-strong)] bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--accent-secondary)]">
                {t("Levenshtein • Zero AI", "Levenshtein • Zero AI")}
              </span>
            </label>
            {selectedSkillMeta && (
              <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--accent-soft)] px-3 py-0.5 text-[11px] font-semibold text-[var(--accent-secondary)]">
                <Tag className="h-3 w-3" />
                <span>
                  {t("กำลังกรอง:", "Active:")}{" "}
                  {lang === "th" && selectedSkillMeta.nameTh
                    ? selectedSkillMeta.nameTh
                    : selectedSkillMeta.name}
                </span>
                <button
                  type="button"
                  onClick={handleClearFuzzySearch}
                  aria-label={t("ล้างตัวกรองทักษะ", "Clear active skill filter")}
                  className="ml-0.5 rounded-full p-0.5 hover:bg-[var(--bg-surface)]"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            )}
          </div>

          <div className="relative mt-2.5">
            <div className="rmutp-pill-search flex items-center gap-2 px-4 py-1.5">
              <Search className="h-4 w-4 shrink-0 text-[var(--accent-secondary)]" />
              <input
                ref={fuzzyInputRef}
                id="fuzzy-skill-search"
                type="text"
                autoComplete="off"
                spellCheck={false}
                role="combobox"
                aria-expanded={showFuzzyDropdown}
                aria-controls="fuzzy-skill-listbox"
                aria-autocomplete="list"
                aria-activedescendant={
                  showFuzzyDropdown && safeHighlightedIndex >= 0
                    ? `fuzzy-skill-option-${fuzzyResults[safeHighlightedIndex].slug}`
                    : undefined
                }
                value={skillQuery}
                onChange={(e) => {
                  const next = e.target.value;
                  setSkillQuery(next);
                  setHighlightedIndex(0);
                  setIsFuzzyOpen(next.trim().length > 0);
                  if (!next.trim() && skillFilter) {
                    setSkillFilter("");
                  }
                }}
                onFocus={() => {
                  if (skillQuery.trim().length > 0) {
                    setIsFuzzyOpen(true);
                  }
                }}
                onKeyDown={handleFuzzyKeyDown}
                placeholder={t(
                  'พิมพ์ค้นหาทักษะ เช่น "figam", "pythn", "react", "ฟิกมา" ',
                  'Search skills e.g. "figam", "pythn", "react" '
                )}
                style={{
                  border: "none",
                  boxShadow: "none",
                }}
                className="w-full bg-transparent py-2 text-xs font-medium text-[var(--text-primary)] placeholder:text-[var(--input-placeholder)] focus:outline-none sm:text-sm"
              />
              {(skillQuery.length > 0 || skillFilter.length > 0) && (
                <button
                  type="button"
                  onClick={handleClearFuzzySearch}
                  aria-label={t("ล้างคำค้นหาทักษะ", "Clear skill search")}
                  className="shrink-0 rounded-full p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
              <div className="hidden h-5 w-px shrink-0 bg-[var(--border-subtle)] sm:block" />
              <button
                type="button"
                onClick={() => {
                  if (fuzzyResults.length > 0 && skillQuery.trim()) {
                    handleSelectFuzzySkill(
                      fuzzyResults[safeHighlightedIndex >= 0 ? safeHighlightedIndex : 0]
                    );
                  } else {
                    void fetchMatches();
                  }
                }}
                className="rmutp-btn-gold hidden shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold sm:inline-flex"
              >
                <Search className="h-3.5 w-3.5" />
                <span>{t("ค้นหา", "Search")}</span>
              </button>
            </div>

            {showFuzzyDropdown && (
              <div
                id="fuzzy-skill-listbox"
                role="listbox"
                style={{
                  boxShadow: isWhitePurple
                    ? "0 20px 44px -12px rgba(20, 15, 36, 0.16), 0 0 0 1px rgba(91, 33, 182, 0.14)"
                    : "0 24px 56px -12px rgba(0, 0, 0, 0.85), 0 0 0 1px rgba(250, 204, 21, 0.22)",
                }}
                className="absolute left-0 right-0 top-full z-30 mt-2 max-h-80 overflow-y-auto rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-1.5"
              >
                {skillsLoading && dynamicCandidates.length === 0 ? (
                  <div className="px-3.5 py-3 text-xs text-[var(--text-muted)]">
                    {t("กำลังโหลดรายการทักษะ...", "Loading skill catalog...")}
                  </div>
                ) : fuzzyResults.length > 0 ? (
                  <>
                    <div className="space-y-1">
                      {fuzzyResults.map((match, index) => {
                        const isHighlighted = index === safeHighlightedIndex;
                        const isSelected = skillFilter === match.slug;
                        const meta = skillOptionBySlug.get(match.slug);

                        return (
                          <button
                            key={match.slug}
                            id={`fuzzy-skill-option-${match.slug}`}
                            type="button"
                            role="option"
                            aria-selected={isHighlighted}
                            onMouseEnter={() => setHighlightedIndex(index)}
                            onClick={() => handleSelectFuzzySkill(match)}
                            className={`flex w-full flex-col gap-1.5 rounded-xl border px-3.5 py-2.5 text-left transition sm:flex-row sm:items-center sm:justify-between ${
                              isHighlighted
                                ? "border-[var(--border-strong)] bg-[var(--accent-soft)]"
                                : "border-transparent hover:bg-[var(--bg-subtle)]"
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-xs font-bold text-[var(--text-primary)] sm:text-sm">
                                  {lang === "th" && match.nameTh
                                    ? match.nameTh
                                    : match.name}
                                </span>
                                {meta && !meta.isCore && (
                                  <span className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--text-muted)]">
                                    {t("แท็กชุมชน", "Peer Tag")}
                                  </span>
                                )}
                                {isSelected && (
                                  <span className="rounded-md bg-[var(--accent-primary)] px-1.5 py-0.5 text-[10px] font-bold text-white">
                                    {t("เลือกอยู่", "Selected")}
                                  </span>
                                )}
                              </div>
                              {meta && (
                                <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                                  {lang === "en"
                                    ? meta.categoryName
                                    : meta.categoryNameTh ?? meta.categoryName}
                                </div>
                              )}
                            </div>

                            <div className="shrink-0">
                              {renderFuzzyMatchBadge(match)}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                    <div className="mt-1.5 flex items-center justify-between border-t border-[var(--border-subtle)] px-3 pt-1.5 text-[10px] text-[var(--text-muted)]">
                      <span>
                        {t(
                          "ใช้ ↑↓ เลือก • กด Enter เพื่อกรอง • Esc เพื่อปิด",
                          "Use ↑↓ to navigate • Enter to filter • Esc to close"
                        )}
                      </span>
                      <span>
                        {t(
                          `พบ ${fuzzyResults.length} ทักษะที่ใกล้เคียง`,
                          `${fuzzyResults.length} matches`
                        )}
                      </span>
                    </div>
                  </>
                ) : (
                  <Link
                    href={`/request-skill?q=${encodeURIComponent(
                      skillQuery.trim()
                    )}`}
                    onClick={() => setIsFuzzyOpen(false)}
                    className="flex items-center justify-between gap-3 rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--accent-soft)] px-3.5 py-3 text-left transition hover:bg-[var(--accent-soft-hover)]"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[var(--accent-secondary)] sm:text-sm">
                        {t(
                          "ไม่พบทักษะที่ใกล้เคียง — เสนอเพิ่มทักษะใหม่ →",
                          "No close skill match — Request a new skill →"
                        )}
                      </div>
                      <div className="mt-0.5 truncate text-[11px] text-[var(--text-secondary)]">
                        {t(
                          `ส่งคำขอเพิ่ม "${skillQuery.trim()}" เข้าสู่ระบบโหวตทักษะของชุมชน RMUTP`,
                          `Propose "${skillQuery.trim()}" for the RMUTP peer skill catalog`
                        )}
                      </div>
                    </div>
                    <Plus className="h-4 w-4 shrink-0 text-[var(--accent-secondary)]" />
                  </Link>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {/* Skill Selector */}
          <div>
            <label
              htmlFor="skill-filter"
              className="block text-xs font-semibold text-[var(--text-secondary)]"
            >
              {t("ทักษะที่ต้องการเรียน", "Target Skill Tag")}
            </label>
            <select
              id="skill-filter"
              value={skillFilter}
              onChange={(e) => handleSelectDropdownSkill(e.target.value)}
              className="mt-1.5 w-full rounded-xl border px-3 py-2.5 text-xs font-medium sm:text-sm"
            >
              <option value="">
                {skillsLoading
                  ? t("กำลังโหลดรายการทักษะ...", "Loading skills...")
                  : t("ทุกทักษะมาตรฐาน", "All Standardized Skills")}
              </option>
              {skillCategories.map((cat) => (
                <optgroup
                  key={cat.id}
                  label={lang === "th" && cat.nameTh ? cat.nameTh : cat.name}
                >
                  {cat.skills.map((tag) => (
                    <option key={tag.slug} value={tag.slug}>
                      {lang === "th" && tag.nameTh ? tag.nameTh : tag.name}
                      {!tag.isCore
                        ? t(" [แท็กชุมชน]", " [Peer Tag]")
                        : ""}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
            <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px]">
              <Link
                href="/request-skill"
                className="inline-flex items-center gap-1 font-semibold text-[var(--accent-secondary)] hover:underline"
              >
                <Plus className="h-3 w-3" />
                <span>
                  {t(
                    "ไม่พบทักษะที่ต้องการ? เสนอ/โหวตเพิ่มทักษะ",
                    "Can't find a skill? Request / Vote"
                  )}
                </span>
              </Link>
            </div>
          </div>

          {/* Preferred Mode */}
          <div>
            <span className="block text-xs font-semibold text-[var(--text-secondary)]">
              {t("รูปแบบการติวที่สะดวก", "Preferred Mode")}
            </span>
            <div className="mt-1.5 grid grid-cols-3 gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-1">
              {(["BOTH", "ONLINE", "ONSITE"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setModeFilter(mode)}
                  className={`rmutp-pill-pop rounded-lg py-2 text-xs font-semibold ${
                    modeFilter === mode
                      ? "bg-[var(--accent-primary)] text-white shadow-sm shadow-violet-600/25"
                      : "text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {mode === "BOTH" ? t("ทั้งหมด", "All / Both") : mode}
                </button>
              ))}
            </div>
          </div>

          {/* Desired Level */}
          <div>
            <label
              htmlFor="level-filter"
              className="block text-xs font-semibold text-[var(--text-secondary)]"
            >
              {t("ระดับความเชี่ยวชาญที่ต้องการ", "Desired Proficiency Level")}
            </label>
            <select
              id="level-filter"
              value={desiredLevel}
              onChange={(e) => setDesiredLevel(e.target.value)}
              className="mt-1.5 w-full rounded-xl border px-3 py-2.5 text-xs font-medium sm:text-sm"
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

          {/* Verified Only */}
          <div className="flex flex-col justify-end">
            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3.5 py-2.5 transition hover:border-[var(--border-strong)]">
              <div>
                <div className="text-xs font-semibold text-[var(--text-primary)]">
                  {t("เฉพาะผู้ผ่านแบบทดสอบ", "Verified Quiz Only")}
                </div>
                <div className="text-[11px] text-[var(--text-muted)]">
                  {t("เฉพาะผู้ที่สอบผ่าน ≥ 70%", "Quiz score ≥ 70% only")}
                </div>
              </div>
              <input
                type="checkbox"
                checked={verifiedOnly}
                onChange={(e) => setVerifiedOnly(e.target.checked)}
                className="h-4 w-4 rounded"
              />
            </label>
          </div>
        </div>

        {/* Availability Slots Multi-Toggle */}
        <div className="rmutp-hairline mt-5 h-px w-full bg-[var(--border-subtle)]" />
        <div className="mt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-secondary)]">
              <Clock className="h-3.5 w-3.5 text-[var(--accent-secondary)]" />
              <span>
                {t(
                  "ช่วงเวลาที่สะดวกเรียน (เลือกได้หลายช่วงเพื่อคำนวณ Schedule Overlap)",
                  "Preferred Learning Slots (select multiple to compute Schedule Overlap)"
                )}
              </span>
            </div>
            <div className="flex items-center gap-2">
              {currentUser && (
                <button
                  type="button"
                  onClick={applyProfileSlots}
                  className="text-xs font-semibold text-[var(--accent-secondary)] hover:underline"
                >
                  {t(
                    "ใช้เวลาว่างจากโปรไฟล์ของฉัน",
                    "Use My Profile Slots"
                  )}
                </button>
              )}
              {selectedSlots.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedSlots([])}
                  className="text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  {t(
                    `ล้างทั้งหมด (${selectedSlots.length})`,
                    `Clear (${selectedSlots.length})`
                  )}
                </button>
              )}
            </div>
          </div>

          <div className="mt-3 grid gap-3 lg:grid-cols-2">
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                {t(
                  "วันธรรมดา ช่วงค่ำ (≥ 19:00 น.)",
                  "Weekday Evenings (≥ 19:00)"
                )}
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {weekdayEveningSlots.map((slot) => {
                  const active = selectedSlots.includes(slot.id);
                  return (
                    <button
                      key={slot.id}
                      type="button"
                      onClick={() => toggleSlot(slot.id)}
                      className={`rmutp-pill-pop rounded-lg px-2.5 py-1.5 text-xs font-medium ${
                        active
                          ? "bg-[var(--accent-primary)] text-white shadow-sm shadow-violet-600/25"
                          : "border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      {t(slot.labelTh, `${slot.dayLabel} ${slot.timeRange}`)}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                {t("วันเสาร์–อาทิตย์", "Weekends")}
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {weekendSlots.map((slot) => {
                  const active = selectedSlots.includes(slot.id);
                  return (
                    <button
                      key={slot.id}
                      type="button"
                      onClick={() => toggleSlot(slot.id)}
                      className={`rmutp-pill-pop rounded-lg px-2.5 py-1.5 text-xs font-medium ${
                        active
                          ? "bg-[var(--accent-primary)] text-white shadow-sm shadow-violet-600/25"
                          : "border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      {t(slot.labelTh, `${slot.dayLabel} ${slot.timeRange}`)}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Results Area */}
      {loading && (
        <div className="mt-6 space-y-4">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-60 animate-pulse rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6"
            />
          ))}
        </div>
      )}

      {error && !loading && (
        <div className="mt-6 rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">
          {error}
        </div>
      )}

      {!loading && !error && data && data.mentors.length === 0 && (
        <div className="mt-6 rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] p-10 text-center">
          <Users className="mx-auto h-10 w-10 text-[var(--accent-secondary)] opacity-75" />
          <h2 className="mt-3 text-base font-bold text-[var(--text-primary)]">
            {t(
              "ไม่พบติวเตอร์ที่ตรงกับตัวกรองนี้",
              "No Mentors Match These Filters"
            )}
          </h2>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            {t(
              'ลองปิดตัวกรอง "เฉพาะผู้ผ่านแบบทดสอบ" หรือเลือก "ทุกทักษะมาตรฐาน" เพื่อดูติวเตอร์ทั้งหมด หรือเสนอเพิ่มทักษะใหม่',
              'Try turning off "Verified Quiz Only", selecting "All Standardized Skills", or proposing a new skill tag.'
            )}
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                setSkillFilter("");
                setSkillQuery("");
                setIsFuzzyOpen(false);
                setHighlightedIndex(0);
                setVerifiedOnly(false);
                setModeFilter("BOTH");
              }}
              className="rmutp-btn-pop relative overflow-hidden rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--accent-primary-hover)]"
            >
              {t("รีเซ็ตตัวกรอง", "Reset Filters")}
            </button>
            <Link
              href="/request-skill"
              className="rmutp-btn-pop relative inline-flex items-center gap-1.5 overflow-hidden rounded-xl border border-[var(--border-strong)] bg-[var(--accent-soft)] px-4 py-2 text-xs font-semibold text-[var(--accent-secondary)] hover:bg-[var(--accent-soft-hover)]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>
                {t("เสนอ / โหวตเพิ่มทักษะใหม่", "Request / Vote New Skill")}
              </span>
            </Link>
            <Link
              href="/profile"
              className="rmutp-pill-pop rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--border-strong)]"
            >
              {t("ตั้งค่าความสนใจในโปรไฟล์", "Update Profile Preferences")}
            </Link>
          </div>
        </div>
      )}

      {!loading && !error && data && data.mentors.length > 0 && (
        <section className="mt-6 space-y-5">
          {data.mentors.map((mentor, rankIndex) => {
            const mentorName = formatLocalizedName(lang, mentor);
            const { matchScore, userSkill } = mentor;
            const { breakdown, overlappingSlots, isModeCompatible } =
              matchScore;

            return (
              <article
                key={mentor.id}
                className="rmutp-card-3d group rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-7"
              >
                {/* Top Row: Editorial Mentor Identity + Booking CTA & Circular Gold Arrow */}
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rmutp-eyebrow">
                        #{rankIndex + 1} {t("MATCH RANK", "MATCH RANK")} •{" "}
                        {mentor.major} •{" "}
                        {t(
                          `ชั้นปีที่ ${mentor.yearLevel}`,
                          `YEAR ${mentor.yearLevel}`
                        )}
                      </span>
                      {mentor.emailVerified && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border-strong)] bg-[var(--accent-soft)] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--accent-secondary)]">
                          <UserCheck className="h-3 w-3" />
                          {t("ยืนยัน RMUTP", "RMUTP Verified")}
                        </span>
                      )}
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${getTrustTierStyle(
                          mentor.trustTier
                        )}`}
                        title={t(mentor.trustTier.label, mentor.trustTier.labelTh)}
                      >
                        {mentor.trustTier.tier === "PEER_PROVEN" ? (
                          <ShieldCheck className="h-3 w-3" />
                        ) : mentor.trustTier.tier === "QUIZ_VERIFIED" ? (
                          <Award className="h-3 w-3" />
                        ) : (
                          <FolderGit2 className="h-3 w-3" />
                        )}
                        {t(mentor.trustTier.labelTh, mentor.trustTier.label)}
                      </span>
                      {mentor.isFlagged && (
                        <span
                          className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[10px] font-semibold text-rose-700"
                          title={
                            mentor.flagReason ||
                            t(
                              "บัญชีอยู่ระหว่างตรวจสอบ",
                              "Account flagged for review"
                            )
                          }
                        >
                          <AlertTriangle className="h-3 w-3" />
                          {t("แจ้งเตือนความปลอดภัย", "Safety Flag Notice")}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-baseline gap-3">
                      <h2 className="text-xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-2xl">
                        {mentorName}
                      </h2>
                      <span className="inline-flex items-center gap-1 text-xs text-[var(--text-secondary)]">
                        {mentor.preferredMode === "ONLINE" ? (
                          <Video className="h-3.5 w-3.5 text-[var(--accent-secondary)]" />
                        ) : mentor.preferredMode === "ONSITE" ? (
                          <MapPin className="h-3.5 w-3.5 text-teal-500" />
                        ) : (
                          <Monitor className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                        )}
                        <strong>{mentor.preferredMode}</strong> (
                        {mentor.sessionDurationPref} {t("นาที", "min")})
                      </span>
                    </div>

                    {mentor.bio && (
                      <p className="max-w-3xl text-xs leading-relaxed text-[var(--text-secondary)]">
                        {mentor.bio}
                      </p>
                    )}
                  </div>

                  {/* Primary Gold Booking CTA + Circular Gold Arrow */}
                  <div className="flex shrink-0 items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => openBookingModal(mentor)}
                      className="rmutp-btn-gold inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold"
                    >
                      <Calendar className="h-3.5 w-3.5" />
                      <span>
                        {t("ขอนัดหมายติว", "Request Session")}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openBookingModal(mentor)}
                      aria-label={t(
                        `เปิดหน้าต่างนัดหมายติวกับ ${mentorName}`,
                        `Book mentoring session with ${mentorName}`
                      )}
                      title={t("ขอนัดหมายติว", "Request Mentoring Session")}
                      className="rmutp-circle-arrow shrink-0"
                    >
                      <ArrowUpRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Internest Editorial 3-Column Spec Strip framed by Crisp Hairlines */}
                <div className="rmutp-hairline mt-5 h-px w-full bg-[var(--border-subtle)]" />
                <div className="grid grid-cols-3 divide-x divide-[var(--border-subtle)] py-3.5">
                  <div className="pr-3 sm:px-4 sm:first:pl-0">
                    <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]">
                      {t("คะแนนจับคู่ • Match Score", "Match Score")}
                    </div>
                    <div className="mt-1 flex flex-wrap items-baseline gap-1.5">
                      <span
                        className={`inline-flex items-baseline rounded-full border px-2.5 py-0.5 text-sm font-bold sm:text-base ${getScoreBadgeStyle(
                          matchScore.totalScore
                        )}`}
                      >
                        {matchScore.totalScore}
                        <span className="ml-0.5 text-[11px] font-medium opacity-75">
                          /100
                        </span>
                      </span>
                    </div>
                  </div>

                  <div className="px-3 sm:px-5">
                    <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]">
                      {t("เรตติ้ง • Rating", "Rating")}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-sm font-semibold text-[var(--text-primary)] sm:text-base">
                      <Star className="h-4 w-4 fill-amber-400 text-amber-500" />
                      <span>
                        {mentor.reviewCount > 0
                          ? mentor.avgRating.toFixed(1)
                          : "3.5"}
                      </span>
                      <span className="text-[11px] font-normal text-[var(--text-muted)]">
                        {mentor.reviewCount > 0
                          ? `(${mentor.reviewCount} ${t("รีวิว", "reviews")})`
                          : t("ติวเตอร์ใหม่", "New")}
                      </span>
                    </div>
                  </div>

                  <div className="pl-3 sm:px-5">
                    <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]">
                      {t("ตรงต่อเวลา • Punctuality", "Punctuality")}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-sm font-semibold text-teal-700 sm:text-base">
                      <Clock className="h-4 w-4" />
                      <span>{Math.round(mentor.punctualityScore)}%</span>
                      <span className="text-[11px] font-normal text-[var(--text-muted)]">
                        {t("ตรงเวลา", "On-time")}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="rmutp-hairline h-px w-full bg-[var(--border-subtle)]" />

                {/* Middle Grid: Rule Breakdown + Matched Skill & Schedule */}
                <div className="mt-4 grid gap-5 lg:grid-cols-12">
                  {/* 4 Rule-Based Weight Breakdown */}
                  <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4 shadow-inner lg:col-span-5">
                    <div className="flex items-center justify-between text-xs font-bold text-[var(--text-primary)]">
                      <span>
                        {t(
                          "รายละเอียดคะแนน 4 ด้าน",
                          "Rule-Based Score Breakdown"
                        )}
                      </span>
                      <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 text-[10px] font-semibold text-[var(--text-muted)]">
                        {t("เต็ม 100 คะแนน", "Weighted 100 pts")}
                      </span>
                    </div>
                    <div className="mt-3 space-y-2.5 text-xs">
                      {[
                        {
                          label: t("ความตรงทักษะ (Skill Fit)", "Skill Fit"),
                          value: breakdown.skillFit,
                          max: 35,
                          barColor:
                            "bg-gradient-to-r from-violet-600 to-fuchsia-500 shadow-[0_0_10px_rgba(139,92,246,0.35)]",
                        },
                        {
                          label: t(
                            "เวลาว่างและรูปแบบ (Schedule & Mode)",
                            "Schedule & Mode"
                          ),
                          value: breakdown.scheduleFit,
                          max: 25,
                          barColor:
                            "bg-gradient-to-r from-teal-500 to-cyan-400 shadow-[0_0_10px_rgba(20,184,166,0.3)]",
                        },
                        {
                          label: t(
                            "แบบทดสอบยืนยัน (Verified Quiz)",
                            "Verified Quiz"
                          ),
                          value: breakdown.verificationBonus,
                          max: 20,
                          barColor:
                            "bg-gradient-to-r from-emerald-500 to-teal-400 shadow-[0_0_10px_rgba(16,185,129,0.3)]",
                        },
                        {
                          label: t(
                            "รีวิวและความตรงเวลา (Rating & Punctuality)",
                            "Rating & Punctuality"
                          ),
                          value: breakdown.reputationScore,
                          max: 20,
                          barColor:
                            "bg-gradient-to-r from-[#EAB308] to-[#FACC15] shadow-[0_0_10px_rgba(250,204,21,0.35)]",
                        },
                      ].map((metric) => {
                        const pct = Math.min(
                          100,
                          Math.round((metric.value / metric.max) * 100)
                        );
                        return (
                          <div key={metric.label}>
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="font-medium text-[var(--text-secondary)]">
                                {metric.label}
                              </span>
                              <span className="font-bold text-[var(--text-primary)]">
                                {metric.value} / {metric.max}
                              </span>
                            </div>
                            <div className="mt-1 h-2.5 w-full overflow-hidden rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-0.5">
                              <div
                                className={`h-full rounded-full transition-all duration-500 ease-out ${metric.barColor}`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Skill Verification & Availability */}
                  <div className="space-y-3 lg:col-span-7">
                    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                            {t("ทักษะที่สอนที่ตรงกัน", "Matched Teach Skill")}
                          </span>
                          <div className="mt-0.5 flex flex-wrap items-center gap-2">
                            <span className="text-sm font-bold text-[var(--text-primary)]">
                              {lang === "th" && userSkill.skillTag.nameTh
                                ? userSkill.skillTag.nameTh
                                : userSkill.skillTag.name}
                            </span>
                            <span className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text-secondary)]">
                              {userSkill.level}
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-col items-end gap-1">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${getTrustTierStyle(
                              mentor.trustTier
                            )}`}
                          >
                            {mentor.trustTier.tier === "PEER_PROVEN" ? (
                              <ShieldCheck className="h-3.5 w-3.5" />
                            ) : mentor.trustTier.tier === "QUIZ_VERIFIED" ? (
                              <Award className="h-3.5 w-3.5" />
                            ) : (
                              <FolderGit2 className="h-3.5 w-3.5" />
                            )}
                            <span>
                              {t(
                                mentor.trustTier.labelTh,
                                mentor.trustTier.label
                              )}
                            </span>
                            {mentor.trustTier.tier === "PEER_PROVEN" && (
                              <span className="opacity-85">
                                • {mentor.completedSkillSessions}{" "}
                                {t("เซสชัน", "sessions")}
                              </span>
                            )}
                            {mentor.trustTier.tier === "QUIZ_VERIFIED" &&
                              userSkill.verifiedScore !== null && (
                                <span className="opacity-85">
                                  • {userSkill.verifiedScore}%
                                </span>
                              )}
                          </span>
                          {mentor.trustTier.tier === "PEER_PROVEN" &&
                            userSkill.isVerified &&
                            userSkill.verifiedScore !== null && (
                              <span className="text-[11px] text-[var(--text-muted)]">
                                {t("คะแนนควิซ", "Quiz")} {userSkill.verifiedScore}%
                              </span>
                            )}
                        </div>
                      </div>

                      {userSkill.portfolioNote && (
                        <div className="mt-2.5 border-t border-[var(--border-subtle)] pt-2.5">
                          <div className="text-[11px] font-semibold text-[var(--text-muted)]">
                            {t("หัวข้อย่อยที่สอน (Sub-topics):", "Sub-topics:")}
                          </div>
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {userSkill.portfolioNote
                              .split(",")
                              .map((part) => part.trim())
                              .filter((part) => part.length > 0)
                              .map((topic, idx) => (
                                <span
                                  key={`${topic}-${idx}`}
                                  className="rmutp-pill-pop inline-flex items-center gap-1 rounded-md border border-[var(--border-strong)] bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--accent-secondary)]"
                                >
                                  <Tag className="h-2.5 w-2.5" />
                                  {topic}
                                </span>
                              ))}
                          </div>
                        </div>
                      )}

                      {mentor.teachSkills.length > 1 && (
                        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-[var(--border-subtle)] pt-2.5">
                          <span className="text-[11px] text-[var(--text-muted)]">
                            {t("ทักษะที่สอนทั้งหมด:", "All TEACH skills:")}
                          </span>
                          {mentor.teachSkills.map((ts) => {
                            const isPrimary =
                              ts.skillTagId === userSkill.skillTagId;
                            const hasMentorPortfolio =
                              Boolean(
                                ts.portfolioNote &&
                                  ts.portfolioNote.trim().length > 0
                              ) ||
                              Boolean(
                                mentor.portfolioUrl &&
                                  mentor.portfolioUrl.trim().length > 0
                              ) ||
                              mentor.portfolioItems.length > 0;
                            const skillTrust = isPrimary
                              ? mentor.trustTier
                              : evaluateSkillTrustTier({
                                  isVerified: ts.isVerified,
                                  hasPortfolio: hasMentorPortfolio,
                                  completedSkillSessions: 0,
                                  avgRating: mentor.avgRating,
                                  punctualityScore: mentor.punctualityScore,
                                  openReportsCount: 0,
                                  isFlagged: mentor.isFlagged,
                                });
                            const shortTierLabel =
                              skillTrust.tier === "PEER_PROVEN"
                                ? t("ยืนยันจากเพื่อน", "Peer-Proven")
                                : skillTrust.tier === "QUIZ_VERIFIED"
                                  ? t("ผ่านควิซ", "Quiz-Verified")
                                  : skillTrust.label === "Portfolio-Declared"
                                    ? t("แนบพอร์ต", "Portfolio")
                                    : t("ระบุเอง", "Self-Declared");

                            return (
                              <span
                                key={ts.id}
                                className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium ${getTrustTierStyle(
                                  skillTrust
                                )}`}
                                title={t(skillTrust.labelTh, skillTrust.label)}
                              >
                                {skillTrust.tier === "PEER_PROVEN" ? (
                                  <ShieldCheck className="h-3 w-3" />
                                ) : skillTrust.tier === "QUIZ_VERIFIED" ? (
                                  <Award className="h-3 w-3" />
                                ) : skillTrust.label ===
                                  "Portfolio-Declared" ? (
                                  <FolderGit2 className="h-3 w-3" />
                                ) : null}
                                <span>
                                  {lang === "th" && ts.skillTag.nameTh
                                    ? ts.skillTag.nameTh
                                    : ts.skillTag.name}
                                </span>
                                <span className="opacity-75">
                                  • {shortTierLabel}
                                </span>
                              </span>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Overlapping Slots & Mode Compatibility */}
                    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-[var(--text-primary)]">
                          {t(
                            "เวลาว่างและความสอดคล้องของรูปแบบ",
                            "Availability Slots & Mode Compatibility"
                          )}
                        </span>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                            isModeCompatible
                              ? "border-teal-200 bg-teal-50 text-teal-700"
                              : "border-amber-200 bg-amber-50 text-amber-800"
                          }`}
                        >
                          {isModeCompatible
                            ? t(
                                `รูปแบบตรงกัน (${mentor.preferredMode})`,
                                `Mode Compatible (${mentor.preferredMode})`
                              )
                            : t(
                                `รูปแบบต่างกัน (${mentor.preferredMode})`,
                                `Mode Differs (${mentor.preferredMode})`
                              )}
                        </span>
                      </div>

                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {mentor.availableSlots.length === 0 ? (
                          <span className="text-xs text-[var(--text-muted)]">
                            {t("ยังไม่ระบุช่วงเวลาว่าง", "No slots specified")}
                          </span>
                        ) : (
                          mentor.availableSlots.map((slotId) => {
                            const isOverlap = overlappingSlots.includes(slotId);
                            return (
                              <span
                                key={slotId}
                                className={`rmutp-pill-pop inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-medium ${
                                  isOverlap
                                    ? "border border-teal-200 bg-teal-50 font-semibold text-teal-700"
                                    : "border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
                                }`}
                              >
                                {isOverlap && (
                                  <CheckCircle2 className="h-3 w-3" />
                                )}
                                {getSlotLocalizedLabel(slotId, lang)}
                              </span>
                            );
                          })
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Bottom Row: Portfolio Preview & Recent Reviews */}
                {(mentor.portfolioUrl ||
                  mentor.portfolioItems.length > 0 ||
                  mentor.recentReviews.length > 0) && (
                  <div className="mt-4 grid gap-4 border-t border-[var(--border-subtle)] pt-4 lg:grid-cols-2">
                    {/* Portfolio Preview */}
                    {(mentor.portfolioUrl ||
                      mentor.portfolioItems.length > 0) && (
                      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5">
                        <div className="flex items-center justify-between">
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--text-primary)]">
                            <FolderGit2 className="h-3.5 w-3.5 text-[var(--accent-secondary)]" />
                            <span>
                              {t("ผลงานและโปรเจกต์", "Portfolio & Projects")}
                            </span>
                          </span>
                          {mentor.portfolioUrl && (
                            <a
                              href={mentor.portfolioUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--accent-secondary)] hover:underline"
                            >
                              <span>{t("พอร์ตโฟลิโอหลัก", "Main Portfolio")}</span>
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                        </div>
                        {mentor.portfolioItems.length > 0 && (
                          <div className="mt-2 space-y-1.5">
                            {mentor.portfolioItems.slice(0, 2).map((item, i) => (
                              <div
                                key={`${item.title}-${i}`}
                                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-semibold text-[var(--text-primary)]">
                                    {item.title}
                                  </span>
                                  {item.url && (
                                    <a
                                      href={item.url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[var(--accent-secondary)] hover:underline"
                                    >
                                      {t("ลิงก์", "Link")}
                                      <ExternalLink className="h-2.5 w-2.5" />
                                    </a>
                                  )}
                                </div>
                                {item.description && (
                                  <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                                    {item.description}
                                  </p>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Recent Reviews */}
                    {mentor.recentReviews.length > 0 && (
                      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--text-primary)]">
                          <BookOpen className="h-3.5 w-3.5 text-amber-500" />
                          <span>
                            {t(
                              `รีวิวจากเพื่อนล่าสุด (${mentor.recentReviews.length})`,
                              `Recent Peer Reviews (${mentor.recentReviews.length})`
                            )}
                          </span>
                        </div>
                        <div className="mt-2 space-y-1.5">
                          {mentor.recentReviews.map((rev) => (
                            <div
                              key={rev.id}
                              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-semibold text-[var(--text-primary)]">
                                  {formatLocalizedName(lang, rev.reviewer)}
                                </span>
                                <span className="text-[11px] font-semibold text-amber-500">
                                  ★ {rev.rating}/5 • {t("ตรงเวลา", "Punctuality")}{" "}
                                  {rev.punctualityRating}/5
                                </span>
                              </div>
                              {rev.comment && (
                                <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                                  &ldquo;{rev.comment}&rdquo;
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </section>
      )}

      {/* Request Mentoring Session Modal */}
      {bookingMentor && (
        <div
          className={`fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm ${
            isWhitePurple ? "bg-[#140F24]/45" : "bg-black/75"
          }`}
          role="dialog"
          aria-modal="true"
          aria-labelledby="booking-modal-title"
        >
          <div className="rmutp-banner-pop max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3 pb-4">
              <div>
                <span className="rmutp-eyebrow inline-flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5" />
                  {t("ขอนัดหมายติว • BOOK SESSION", "REQUEST MENTORING SESSION")}
                </span>
                <h2
                  id="booking-modal-title"
                  className="rmutp-heading-editorial mt-1 text-xl text-[var(--text-primary)]"
                >
                  <span className="font-light">
                    {t("นัดหมายติวกับ ", "Schedule Session with ")}
                  </span>
                  <span className="font-semibold">
                    {formatLocalizedName(lang, bookingMentor)}
                  </span>
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setBookingMentor(null)}
                className="rounded-xl p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                aria-label={t("ปิดหน้าต่าง", "Close modal")}
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="rmutp-hairline" />

            {!currentUser ? (
              <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-center">
                <p className="text-sm font-semibold text-amber-900">
                  {t(
                    "กรุณาเข้าสู่ระบบด้วยบัญชี RMUTP ก่อนส่งคำขอนัดหมาย",
                    "Please log in with your RMUTP account before requesting a session"
                  )}
                </p>
                <p className="mt-1 text-xs text-amber-800">
                  {t(
                    "เพื่อความปลอดภัยทางวิชาการและติดตามห้องแชทกับติวเตอร์",
                    "Required for academic safety and real-time session chat."
                  )}
                </p>
                <div className="mt-4 flex justify-center gap-2">
                  <Link
                    href="/login"
                    className="rmutp-btn-gold rounded-full px-5 py-2 text-xs font-semibold"
                  >
                    {t("เข้าสู่ระบบ", "Log In")}
                  </Link>
                  <button
                    type="button"
                    onClick={() => setBookingMentor(null)}
                    className="rmutp-pill-pop rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)]"
                  >
                    {t("ปิด", "Close")}
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmitBooking} className="mt-4 space-y-4">
                {bookingError && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                    {bookingError}
                  </div>
                )}

                <div>
                  <label
                    htmlFor="booking-skill"
                    className="block text-xs font-semibold text-[var(--text-secondary)]"
                  >
                    {t("ทักษะที่ต้องการเรียน", "Skill Tag")}
                  </label>
                  <select
                    id="booking-skill"
                    value={bookingSkillTagId}
                    onChange={(e) => setBookingSkillTagId(e.target.value)}
                    className="mt-1 w-full rounded-xl border px-3 py-2 text-sm"
                  >
                    {bookingMentor.teachSkills.map((ts) => (
                      <option key={ts.skillTagId} value={ts.skillTagId}>
                        {lang === "th" && ts.skillTag.nameTh
                          ? ts.skillTag.nameTh
                          : ts.skillTag.name}{" "}
                        ({ts.level}
                        {ts.isVerified
                          ? t(" • ยืนยันแล้ว", " • Verified")
                          : ""}
                        )
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <span className="block text-xs font-semibold text-[var(--text-secondary)]">
                      {t("รูปแบบการติว", "Session Mode")}
                    </span>
                    <div className="mt-1 grid grid-cols-2 gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-1">
                      {(["ONLINE", "ONSITE"] as const).map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => handleModeSwitchInModal(m)}
                          className={`rounded-lg py-1.5 text-xs font-semibold transition ${
                            bookingMode === m
                              ? "bg-[var(--accent-primary)] text-white"
                              : "text-[var(--text-secondary)] hover:bg-[var(--bg-surface)]"
                          }`}
                        >
                          {m}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="booking-duration"
                      className="block text-xs font-semibold text-[var(--text-secondary)]"
                    >
                      {t("ระยะเวลา", "Duration")}
                    </label>
                    <select
                      id="booking-duration"
                      value={bookingDuration}
                      onChange={(e) =>
                        setBookingDuration(Number(e.target.value))
                      }
                      className="mt-1 w-full rounded-xl border px-3 py-2 text-sm"
                    >
                      {SESSION_DURATION_OPTIONS.map((opt) => (
                        <option key={opt.minutes} value={opt.minutes}>
                          {t(opt.labelTh, opt.label)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="booking-start"
                    className="block text-xs font-semibold text-[var(--text-secondary)]"
                  >
                    {t(
                      "วันและเวลาที่ต้องการนัดหมาย (แนะนำช่วงเย็น ≥ 19:00 หรือวันหยุด)",
                      "Preferred Date & Time (evenings ≥ 19:00 or weekends recommended)"
                    )}
                  </label>
                  <input
                    id="booking-start"
                    type="datetime-local"
                    required
                    value={bookingStart}
                    onChange={(e) => setBookingStart(e.target.value)}
                    className="mt-1 w-full rounded-xl border px-3 py-2 text-sm"
                  />
                  {bookingMentor.availableSlots.length > 0 && (
                    <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                      {t("ช่วงเวลาที่ติวเตอร์สะดวก: ", "Mentor available slots: ")}
                      {bookingMentor.availableSlots
                        .map((slotId) => getSlotLocalizedLabel(slotId, lang))
                        .join(", ")}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="booking-location"
                    className="block text-xs font-semibold text-[var(--text-secondary)]"
                  >
                    {bookingMode === "ONLINE"
                      ? t(
                          "ลิงก์ห้องเรียนออนไลน์ (Google Meet / Discord / MS Teams)",
                          "Online Meeting Link (Google Meet / Discord / MS Teams)"
                        )
                      : t(
                          "สถานที่นัดหมายในมหาวิทยาลัย (Campus Spot)",
                          "On-Campus Meeting Spot"
                        )}
                  </label>
                  <input
                    id="booking-location"
                    type="text"
                    required
                    value={bookingLocation}
                    onChange={(e) => setBookingLocation(e.target.value)}
                    placeholder={
                      bookingMode === "ONLINE"
                        ? "https://meet.google.com/..."
                        : ONSITE_CAMPUS_SPOTS[0]
                    }
                    className="mt-1 w-full rounded-xl border px-3 py-2 text-sm"
                  />
                  {bookingMode === "ONSITE" && (
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {ONSITE_CAMPUS_SPOTS.map((spot) => (
                        <button
                          key={spot}
                          type="button"
                          onClick={() => setBookingLocation(spot)}
                          className="rmutp-pill-pop rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2 py-1 text-[11px] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                        >
                          {spot}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="booking-topic"
                    className="block text-xs font-semibold text-[var(--text-secondary)]"
                  >
                    {t(
                      "หัวข้อหรือเป้าหมายที่อยากเรียนรู้",
                      "Learning Topic & Goals"
                    )}
                  </label>
                  <textarea
                    id="booking-topic"
                    rows={3}
                    required
                    value={bookingTopic}
                    onChange={(e) => setBookingTopic(e.target.value)}
                    placeholder={t(
                      "เช่น อยากให้ช่วยอธิบายแนวคิด Prisma relations, Figma Auto Layout หรือฝึกพูดแนะนำโปรเจกต์เป็นภาษาอังกฤษ",
                      "e.g. Understand Prisma relations, practice Figma Auto Layout, or rehearse an English project presentation"
                    )}
                    className="mt-1 w-full rounded-xl border px-3 py-2 text-sm"
                  />
                  {homeworkWarningDetected && (
                    <p className="mt-1 flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-semibold text-rose-700">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                      <span>
                        {t(
                          "ระบบตรวจพบคำที่เข้าข่ายรับจ้างทำการบ้าน/ทำข้อสอบแทน กรุณาปรับเป็นหัวข้อการเรียนรู้หรือคำแนะนำ",
                          "Homework-for-hire or exam-cheating phrasing detected. Please revise to focus on peer learning."
                        )}
                      </span>
                    </p>
                  )}
                </div>

                <label
                  className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3.5 text-xs ${
                    isWhitePurple
                      ? "border-[#EAB308]/60 bg-[#FEFCE8] text-[#140F24]"
                      : "border-[#FACC15]/35 bg-[#FACC15]/10 text-[#FEF08A]"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={learningPledgeAccepted}
                    onChange={(e) =>
                      setLearningPledgeAccepted(e.target.checked)
                    }
                    className="mt-0.5 h-4 w-4 rounded"
                  />
                  <span>
                    <strong
                      className={`inline-flex items-center gap-1 font-semibold ${
                        isWhitePurple ? "text-[#9A6B00]" : "text-[#FDE047]"
                      }`}
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      {t(
                        "ข้อตกลงความซื่อสัตย์ทางวิชาการ (Learning-Only Pledge):",
                        "Learning-Only Pledge:"
                      )}
                    </strong>{" "}
                    {t(
                      "เพื่อการเรียนรู้และแนะแนวร่วมกันเท่านั้น — ห้ามรับจ้างทำการบ้าน โกงข้อสอบ หรือทำชิ้นงานแทนกัน",
                      ACADEMIC_INTEGRITY_PLEDGE
                    )}
                  </span>
                </label>

                <div className="flex items-center justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setBookingMentor(null)}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 py-2.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--border-strong)]"
                  >
                    {t("ยกเลิก", "Cancel")}
                  </button>
                  <button
                    type="submit"
                    disabled={bookingSubmitting || homeworkWarningDetected}
                    className="rmutp-btn-gold inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <Calendar className="h-3.5 w-3.5" />
                    <span>
                      {bookingSubmitting
                        ? t("กำลังส่งคำขอนัดหมาย...", "Sending Request...")
                        : t(
                            "ส่งคำขอนัดหมายและเปิดแชท",
                            "Send Request & Open Chat"
                          )}
                    </span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function MatchPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
          <div className="h-64 animate-pulse rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8" />
        </div>
      }
    >
      <MatchDirectoryContent />
    </Suspense>
  );
}
