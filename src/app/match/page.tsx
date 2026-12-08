"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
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
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Star,
  UserCheck,
  Users,
  Video,
  X,
} from "lucide-react";
import {
  ACADEMIC_INTEGRITY_PLEDGE,
  AVAILABILITY_SLOTS,
  BRAND_NAME,
  ONSITE_CAMPUS_SPOTS,
  SESSION_DURATION_OPTIONS,
  SKILL_TAGS,
  getAvailabilityLabel,
  parseJsonArray,
} from "@/lib/skills";
import { detectsHomeworkForHireText } from "@/lib/rules";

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

interface MentorResult {
  id: string;
  email: string;
  emailVerified: boolean;
  displayName: string;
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
    return "border-teal-300 bg-teal-50 text-teal-900";
  }
  if (score >= 65) {
    return "border-blue-300 bg-blue-50 text-blue-900";
  }
  return "border-slate-300 bg-slate-100 text-slate-800";
}

function MatchDirectoryContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialSkill = searchParams.get("skill") || "";

  const [currentUser, setCurrentUser] = useState<CurrentUserSummary | null>(null);
  const [skillFilter, setSkillFilter] = useState<string>(initialSkill);
  const [modeFilter, setModeFilter] = useState<PreferredMode>("BOTH");
  const [desiredLevel, setDesiredLevel] = useState<string>("INTERMEDIATE");
  const [verifiedOnly, setVerifiedOnly] = useState<boolean>(false);
  const [selectedSlots, setSelectedSlots] = useState<string[]>([]);
  const [slotsInitialized, setSlotsInitialized] = useState(false);

  const [data, setData] = useState<MatchApiResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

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
          if (profileSlots.length > 0) {
            setSelectedSlots(profileSlots);
          }
          if (payload.user.preferredMode) {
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
        "กรุณาติ๊กยอมรับข้อตกลงการเรียนรู้ร่วมกัน (Learning-Only Pledge) ก่อนส่งคำขอนัดหมาย"
      );
      return;
    }

    if (detectsHomeworkForHireText(bookingTopic)) {
      setBookingError(
        "Academic Integrity Guard: หัวข้อการเรียนต้องเป็นการติว/แนะแนว ไม่ใช่การจ้างทำการบ้านหรือทำโปรเจกต์แทน"
      );
      return;
    }

    const parsedDate = new Date(bookingStart);
    if (!bookingStart || Number.isNaN(parsedDate.getTime())) {
      setBookingError("กรุณาเลือกวันและเวลาที่ต้องการนัดหมายให้ถูกต้อง");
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
          payload.error || "Unable to create mentoring session request."
        );
      }

      setBookingMentor(null);
      router.push(`/sessions/${payload.session.id}`);
    } catch (err) {
      setBookingError(
        err instanceof Error ? err.message : "Failed to submit request."
      );
    } finally {
      setBookingSubmitting(false);
    }
  };

  const homeworkWarningDetected = detectsHomeworkForHireText(bookingTopic);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      {/* Header & Rule-Based Score Formula Legend */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-900">
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Deterministic Weighted Matching • Zero AI
            </div>
            <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Find Your Peer Mentor • จับคู่ติวเตอร์แบบถ่วงน้ำหนัก (0–100)
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              {BRAND_NAME} คำนวณคะแนนความเหมาะสมของติวเตอร์แบบโปร่งใส 100%
              ตามเกณฑ์ 4 ด้านโดยไม่ใช้ AI เพื่อจับคู่เพื่อนรุ่นพี่/รุ่นน้องที่สอนตรงสกิล
              เวลาว่างตรงกัน (ช่วงเย็น &ge; 19:00 น. และเสาร์-อาทิตย์)
              และผ่านการยืนยันทักษะแล้ว
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:min-w-[440px]">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div className="text-[11px] font-medium text-slate-500">
                Skill &amp; Level
              </div>
              <div className="mt-0.5 text-base font-bold text-blue-900">
                35 pts
              </div>
              <div className="text-[10px] text-slate-500">ความตรงทักษะ</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div className="text-[11px] font-medium text-slate-500">
                Schedule &amp; Mode
              </div>
              <div className="mt-0.5 text-base font-bold text-teal-700">
                25 pts
              </div>
              <div className="text-[10px] text-slate-500">เวลาว่างตรงกัน</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div className="text-[11px] font-medium text-slate-500">
                Verified Quiz
              </div>
              <div className="mt-0.5 text-base font-bold text-emerald-700">
                20 pts
              </div>
              <div className="text-[10px] text-slate-500">ผ่านแบบทดสอบ</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div className="text-[11px] font-medium text-slate-500">
                Rating &amp; Punctual
              </div>
              <div className="mt-0.5 text-base font-bold text-amber-700">
                20 pts
              </div>
              <div className="text-[10px] text-slate-500">รีวิว &amp; ตรงเวลา</div>
            </div>
          </div>
        </div>
      </section>

      {/* Filter Panel */}
      <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Filter className="h-4 w-4 text-blue-900" />
            ตัวกรองการจับคู่ (Matching Criteria)
          </div>
          <div className="text-xs text-slate-500">
            {data
              ? `พบติวเตอร์ที่ตรงเงื่อนไข ${data.totalCandidates} คน`
              : "กำลังค้นหา..."}
          </div>
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {/* Skill Selector */}
          <div>
            <label
              htmlFor="skill-filter"
              className="block text-xs font-semibold text-slate-700"
            >
              ทักษะที่ต้องการเรียน (Skill Tag)
            </label>
            <select
              id="skill-filter"
              value={skillFilter}
              onChange={(e) => setSkillFilter(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-medium text-slate-800 focus:border-blue-800 focus:outline-none sm:text-sm"
            >
              <option value="">All Standardized Skills (ทุกทักษะ)</option>
              {SKILL_TAGS.map((tag) => (
                <option key={tag.slug} value={tag.slug}>
                  {tag.name} — {tag.nameTh}
                </option>
              ))}
            </select>
          </div>

          {/* Preferred Mode */}
          <div>
            <span className="block text-xs font-semibold text-slate-700">
              รูปแบบการติวที่สะดวก (Mode)
            </span>
            <div className="mt-1.5 grid grid-cols-3 gap-1.5 rounded-xl border border-slate-200 bg-slate-50 p-1">
              {(["BOTH", "ONLINE", "ONSITE"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setModeFilter(mode)}
                  className={`rounded-lg py-2 text-xs font-semibold transition ${
                    modeFilter === mode
                      ? "bg-blue-900 text-white shadow-xs"
                      : "text-slate-600 hover:bg-white"
                  }`}
                >
                  {mode === "BOTH" ? "All / Both" : mode}
                </button>
              ))}
            </div>
          </div>

          {/* Desired Level */}
          <div>
            <label
              htmlFor="level-filter"
              className="block text-xs font-semibold text-slate-700"
            >
              ระดับความเชี่ยวชาญที่ต้องการ (Desired Level)
            </label>
            <select
              id="level-filter"
              value={desiredLevel}
              onChange={(e) => setDesiredLevel(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-medium text-slate-800 focus:border-blue-800 focus:outline-none sm:text-sm"
            >
              <option value="BEGINNER">Beginner (พื้นฐาน)</option>
              <option value="INTERMEDIATE">Intermediate (ปานกลาง)</option>
              <option value="ADVANCED">Advanced (เชิงลึก)</option>
            </select>
          </div>

          {/* Verified Only */}
          <div className="flex flex-col justify-end">
            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 transition hover:border-teal-300">
              <div>
                <div className="text-xs font-semibold text-slate-900">
                  Verified Quiz Only
                </div>
                <div className="text-[11px] text-slate-500">
                  เฉพาะผู้ที่สอบผ่าน &ge; 70%
                </div>
              </div>
              <input
                type="checkbox"
                checked={verifiedOnly}
                onChange={(e) => setVerifiedOnly(e.target.checked)}
                className="h-4 w-4 rounded accent-teal-700"
              />
            </label>
          </div>
        </div>

        {/* Availability Slots Multi-Toggle */}
        <div className="mt-5 border-t border-slate-100 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
              <Clock className="h-3.5 w-3.5 text-teal-700" />
              ช่วงเวลาที่สะดวกเรียน (เลือกได้หลายช่วงเพื่อคำนวณ Schedule Overlap)
            </div>
            <div className="flex items-center gap-2">
              {currentUser && (
                <button
                  type="button"
                  onClick={applyProfileSlots}
                  className="text-xs font-semibold text-blue-900 hover:underline"
                >
                  ใช้เวลาว่างจากโปรไฟล์ของฉัน
                </button>
              )}
              {selectedSlots.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedSlots([])}
                  className="text-xs font-medium text-slate-500 hover:text-slate-800"
                >
                  ล้างทั้งหมด ({selectedSlots.length})
                </button>
              )}
            </div>
          </div>

          <div className="mt-3 grid gap-3 lg:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Weekday Evenings (&ge; 19:00 น.)
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {weekdayEveningSlots.map((slot) => {
                  const active = selectedSlots.includes(slot.id);
                  return (
                    <button
                      key={slot.id}
                      type="button"
                      onClick={() => toggleSlot(slot.id)}
                      className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                        active
                          ? "bg-teal-700 text-white shadow-xs"
                          : "border border-slate-200 bg-white text-slate-700 hover:border-teal-300"
                      }`}
                    >
                      {slot.dayLabel} {slot.timeRange}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Weekends (เสาร์ - อาทิตย์)
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {weekendSlots.map((slot) => {
                  const active = selectedSlots.includes(slot.id);
                  return (
                    <button
                      key={slot.id}
                      type="button"
                      onClick={() => toggleSlot(slot.id)}
                      className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                        active
                          ? "bg-teal-700 text-white shadow-xs"
                          : "border border-slate-200 bg-white text-slate-700 hover:border-teal-300"
                      }`}
                    >
                      {slot.dayLabel} {slot.timeRange}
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
              className="h-60 animate-pulse rounded-2xl border border-slate-200 bg-white p-6"
            />
          ))}
        </div>
      )}

      {error && !loading && (
        <div className="mt-6 rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800">
          {error}
        </div>
      )}

      {!loading && !error && data && data.mentors.length === 0 && (
        <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <Users className="mx-auto h-10 w-10 text-slate-300" />
          <h2 className="mt-3 text-base font-bold text-slate-900">
            ไม่พบติวเตอร์ที่ตรงกับตัวกรองนี้
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            ลองปิดตัวกรอง &ldquo;Verified Quiz Only&rdquo; หรือเลือก &ldquo;All
            Standardized Skills&rdquo; เพื่อดูติวเตอร์ทั้งหมด
          </p>
          <button
            type="button"
            onClick={() => {
              setSkillFilter("");
              setVerifiedOnly(false);
              setModeFilter("BOTH");
            }}
            className="mt-4 rounded-xl bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
          >
            รีเซ็ตตัวกรอง
          </button>
        </div>
      )}

      {!loading && !error && data && data.mentors.length > 0 && (
        <section className="mt-6 space-y-5">
          {data.mentors.map((mentor, rankIndex) => {
            const { matchScore, userSkill } = mentor;
            const { breakdown, overlappingSlots, isModeCompatible } =
              matchScore;

            return (
              <article
                key={mentor.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-blue-200 sm:p-6"
              >
                {/* Top Row: Mentor Identity + Total Match Score */}
                <div className="flex flex-col gap-4 border-b border-slate-100 pb-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-slate-900 px-2 py-0.5 text-[11px] font-bold text-white">
                        #{rankIndex + 1} Match
                      </span>
                      <h2 className="text-lg font-bold text-slate-900">
                        {mentor.displayName}
                      </h2>
                      {mentor.emailVerified && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-800">
                          <UserCheck className="h-3 w-3" />
                          RMUTP Verified
                        </span>
                      )}
                      {mentor.isFlagged && (
                        <span
                          className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700"
                          title={mentor.flagReason || "Account flagged for review"}
                        >
                          <AlertTriangle className="h-3 w-3" />
                          Safety Flag Notice
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                      <span>
                        {mentor.major} • Year {mentor.yearLevel}
                      </span>
                      <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                        {mentor.reviewCount > 0
                          ? `${mentor.avgRating.toFixed(1)} (${mentor.reviewCount} reviews)`
                          : "New Mentor (Default 3.5)"}
                      </span>
                      <span className="inline-flex items-center gap-1 font-medium text-teal-800">
                        <Clock className="h-3.5 w-3.5" />
                        {Math.round(mentor.punctualityScore)}% ตรงเวลา
                      </span>
                      <span className="inline-flex items-center gap-1">
                        {mentor.preferredMode === "ONLINE" ? (
                          <Video className="h-3.5 w-3.5 text-blue-700" />
                        ) : mentor.preferredMode === "ONSITE" ? (
                          <MapPin className="h-3.5 w-3.5 text-teal-700" />
                        ) : (
                          <Monitor className="h-3.5 w-3.5 text-slate-600" />
                        )}
                        Mode: <strong>{mentor.preferredMode}</strong> (
                        {mentor.sessionDurationPref} min)
                      </span>
                    </div>

                    {mentor.bio && (
                      <p className="max-w-3xl text-xs leading-relaxed text-slate-600">
                        {mentor.bio}
                      </p>
                    )}
                  </div>

                  {/* Total Score Card */}
                  <div className="flex shrink-0 items-center gap-3 sm:flex-col sm:items-end">
                    <div
                      className={`rounded-2xl border px-4 py-2.5 text-center ${getScoreBadgeStyle(
                        matchScore.totalScore
                      )}`}
                    >
                      <div className="text-[10px] font-bold uppercase tracking-wider opacity-80">
                        Total Match Score
                      </div>
                      <div className="text-2xl font-extrabold leading-tight">
                        {matchScore.totalScore}
                        <span className="text-sm font-semibold opacity-75">
                          /100
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => openBookingModal(mentor)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-blue-900 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-blue-800"
                    >
                      <Calendar className="h-3.5 w-3.5" />
                      Request Mentoring Session
                    </button>
                  </div>
                </div>

                {/* Middle Grid: Rule Breakdown + Matched Skill & Schedule */}
                <div className="mt-4 grid gap-5 lg:grid-cols-12">
                  {/* 4 Rule-Based Weight Breakdown */}
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-5">
                    <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                      <span>Rule-Based Score Breakdown</span>
                      <span className="text-[11px] font-normal text-slate-500">
                        Weighted 100 pts
                      </span>
                    </div>
                    <div className="mt-3 space-y-2.5 text-xs">
                      {[
                        {
                          label: "Skill Fit",
                          value: breakdown.skillFit,
                          max: 35,
                          barColor: "bg-blue-900",
                        },
                        {
                          label: "Schedule & Mode",
                          value: breakdown.scheduleFit,
                          max: 25,
                          barColor: "bg-teal-700",
                        },
                        {
                          label: "Verified Quiz",
                          value: breakdown.verificationBonus,
                          max: 20,
                          barColor: "bg-emerald-600",
                        },
                        {
                          label: "Rating & Punctuality",
                          value: breakdown.reputationScore,
                          max: 20,
                          barColor: "bg-amber-500",
                        },
                      ].map((metric) => {
                        const pct = Math.min(
                          100,
                          Math.round((metric.value / metric.max) * 100)
                        );
                        return (
                          <div key={metric.label}>
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="font-medium text-slate-700">
                                {metric.label}
                              </span>
                              <span className="font-bold text-slate-900">
                                {metric.value} / {metric.max}
                              </span>
                            </div>
                            <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                              <div
                                className={`h-full rounded-full ${metric.barColor}`}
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
                    <div className="rounded-xl border border-slate-200 bg-white p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                            Matched Teach Skill
                          </span>
                          <div className="mt-0.5 flex flex-wrap items-center gap-2">
                            <span className="text-sm font-bold text-slate-900">
                              {userSkill.skillTag.name}
                            </span>
                            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                              {userSkill.level}
                            </span>
                          </div>
                        </div>

                        {userSkill.isVerified ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800">
                            <Award className="h-3.5 w-3.5" />
                            Verified Quiz{" "}
                            {userSkill.verifiedScore !== null
                              ? `• ${userSkill.verifiedScore}%`
                              : ""}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-600">
                            Peer Self-Declared (Unverified)
                          </span>
                        )}
                      </div>

                      {userSkill.portfolioNote && (
                        <p className="mt-2 text-xs text-slate-600">
                          &ldquo;{userSkill.portfolioNote}&rdquo;
                        </p>
                      )}

                      {mentor.teachSkills.length > 1 && (
                        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2.5">
                          <span className="text-[11px] text-slate-500">
                            All TEACH skills:
                          </span>
                          {mentor.teachSkills.map((ts) => (
                            <span
                              key={ts.id}
                              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium ${
                                ts.isVerified
                                  ? "bg-teal-50 text-teal-900"
                                  : "bg-slate-100 text-slate-700"
                              }`}
                            >
                              {ts.isVerified && (
                                <CheckCircle2 className="h-3 w-3 text-teal-700" />
                              )}
                              {ts.skillTag.name}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Overlapping Slots & Mode Compatibility */}
                    <div className="rounded-xl border border-slate-200 bg-white p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-slate-800">
                          Availability Slots &amp; Mode Compatibility
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            isModeCompatible
                              ? "bg-teal-50 text-teal-800"
                              : "bg-amber-50 text-amber-800"
                          }`}
                        >
                          {isModeCompatible
                            ? `Mode Compatible (${mentor.preferredMode})`
                            : `Mode Differs (${mentor.preferredMode})`}
                        </span>
                      </div>

                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {mentor.availableSlots.length === 0 ? (
                          <span className="text-xs text-slate-400">
                            No slots specified
                          </span>
                        ) : (
                          mentor.availableSlots.map((slotId) => {
                            const isOverlap = overlappingSlots.includes(slotId);
                            return (
                              <span
                                key={slotId}
                                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-medium ${
                                  isOverlap
                                    ? "border border-teal-300 bg-teal-50 font-semibold text-teal-900"
                                    : "border border-slate-200 bg-slate-50 text-slate-600"
                                }`}
                              >
                                {isOverlap && (
                                  <CheckCircle2 className="h-3 w-3 text-teal-700" />
                                )}
                                {getAvailabilityLabel(slotId)}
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
                  <div className="mt-4 grid gap-4 border-t border-slate-100 pt-4 lg:grid-cols-2">
                    {/* Portfolio Preview */}
                    {(mentor.portfolioUrl ||
                      mentor.portfolioItems.length > 0) && (
                      <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5">
                        <div className="flex items-center justify-between">
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800">
                            <FolderGit2 className="h-3.5 w-3.5 text-blue-900" />
                            Portfolio &amp; Projects
                          </span>
                          {mentor.portfolioUrl && (
                            <a
                              href={mentor.portfolioUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-900 hover:underline"
                            >
                              Main Portfolio
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                        </div>
                        {mentor.portfolioItems.length > 0 && (
                          <div className="mt-2 space-y-1.5">
                            {mentor.portfolioItems.slice(0, 2).map((item, i) => (
                              <div
                                key={`${item.title}-${i}`}
                                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-semibold text-slate-900">
                                    {item.title}
                                  </span>
                                  {item.url && (
                                    <a
                                      href={item.url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-0.5 text-[11px] font-medium text-blue-800 hover:underline"
                                    >
                                      Link
                                      <ExternalLink className="h-2.5 w-2.5" />
                                    </a>
                                  )}
                                </div>
                                {item.description && (
                                  <p className="mt-0.5 text-[11px] text-slate-500">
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
                      <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                          <BookOpen className="h-3.5 w-3.5 text-amber-600" />
                          Recent Peer Reviews ({mentor.recentReviews.length})
                        </div>
                        <div className="mt-2 space-y-1.5">
                          {mentor.recentReviews.map((rev) => (
                            <div
                              key={rev.id}
                              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-semibold text-slate-900">
                                  {rev.reviewer.displayName}
                                </span>
                                <span className="text-[11px] font-semibold text-amber-700">
                                  ★ {rev.rating}/5 • ตรงเวลา {rev.punctualityRating}/5
                                </span>
                              </div>
                              {rev.comment && (
                                <p className="mt-0.5 text-[11px] text-slate-600">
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="booking-modal-title"
        >
          <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-teal-700">
                  <Sparkles className="h-3.5 w-3.5" />
                  Request Mentoring Session
                </span>
                <h2
                  id="booking-modal-title"
                  className="mt-0.5 text-lg font-bold text-slate-900"
                >
                  นัดหมายติวกับ {bookingMentor.displayName}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setBookingMentor(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {!currentUser ? (
              <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-5 text-center">
                <p className="text-sm font-semibold text-amber-900">
                  กรุณาเข้าสู่ระบบด้วยบัญชี RMUTP ก่อนส่งคำขอนัดหมาย
                </p>
                <p className="mt-1 text-xs text-amber-800">
                  เพื่อความปลอดภัยทางวิชาการและติดตามห้องแชทกับติวเตอร์
                </p>
                <div className="mt-4 flex justify-center gap-2">
                  <Link
                    href="/login"
                    className="rounded-xl bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
                  >
                    เข้าสู่ระบบ
                  </Link>
                  <button
                    type="button"
                    onClick={() => setBookingMentor(null)}
                    className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700"
                  >
                    ปิด
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmitBooking} className="mt-4 space-y-4">
                {bookingError && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
                    {bookingError}
                  </div>
                )}

                <div>
                  <label
                    htmlFor="booking-skill"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    ทักษะที่ต้องการเรียน (Skill Tag)
                  </label>
                  <select
                    id="booking-skill"
                    value={bookingSkillTagId}
                    onChange={(e) => setBookingSkillTagId(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-800 focus:outline-none"
                  >
                    {bookingMentor.teachSkills.map((ts) => (
                      <option key={ts.skillTagId} value={ts.skillTagId}>
                        {ts.skillTag.name} ({ts.level}
                        {ts.isVerified ? " • Verified" : ""})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <span className="block text-xs font-semibold text-slate-700">
                      รูปแบบ (Session Mode)
                    </span>
                    <div className="mt-1 grid grid-cols-2 gap-1.5 rounded-xl border border-slate-200 bg-slate-50 p-1">
                      {(["ONLINE", "ONSITE"] as const).map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => handleModeSwitchInModal(m)}
                          className={`rounded-lg py-1.5 text-xs font-semibold transition ${
                            bookingMode === m
                              ? "bg-blue-900 text-white"
                              : "text-slate-600 hover:bg-white"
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
                      className="block text-xs font-semibold text-slate-700"
                    >
                      ระยะเวลา (Duration)
                    </label>
                    <select
                      id="booking-duration"
                      value={bookingDuration}
                      onChange={(e) =>
                        setBookingDuration(Number(e.target.value))
                      }
                      className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-800 focus:outline-none"
                    >
                      {SESSION_DURATION_OPTIONS.map((opt) => (
                        <option key={opt.minutes} value={opt.minutes}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="booking-start"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    วันและเวลาที่ต้องการนัดหมาย (แนะนำช่วงเย็น &ge; 19:00 หรือวันหยุด)
                  </label>
                  <input
                    id="booking-start"
                    type="datetime-local"
                    required
                    value={bookingStart}
                    onChange={(e) => setBookingStart(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-800 focus:outline-none"
                  />
                  {bookingMentor.availableSlots.length > 0 && (
                    <p className="mt-1 text-[11px] text-slate-500">
                      ช่วงเวลาที่ติวเตอร์สะดวก:{" "}
                      {bookingMentor.availableSlots
                        .map(getAvailabilityLabel)
                        .join(", ")}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="booking-location"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    {bookingMode === "ONLINE"
                      ? "ลิงก์ห้องเรียนออนไลน์ (Google Meet / Discord / MS Teams)"
                      : "สถานที่นัดหมายในมหาวิทยาลัย (Campus Spot)"}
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
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-800 focus:outline-none"
                  />
                  {bookingMode === "ONSITE" && (
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {ONSITE_CAMPUS_SPOTS.map((spot) => (
                        <button
                          key={spot}
                          type="button"
                          onClick={() => setBookingLocation(spot)}
                          className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] text-slate-700 hover:border-teal-300 hover:bg-teal-50"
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
                    className="block text-xs font-semibold text-slate-700"
                  >
                    หัวข้อหรือเป้าหมายที่อยากเรียนรู้ (Learning Topic)
                  </label>
                  <textarea
                    id="booking-topic"
                    rows={3}
                    required
                    value={bookingTopic}
                    onChange={(e) => setBookingTopic(e.target.value)}
                    placeholder="เช่น อยากให้ช่วยอธิบายแนวคิด Prisma relations, Figma Auto Layout หรือฝึกพูดแนะนำโปรเจกต์เป็นภาษาอังกฤษ"
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-800 focus:outline-none"
                  />
                  {homeworkWarningDetected && (
                    <p className="mt-1 flex items-center gap-1.5 rounded-lg bg-rose-50 px-2.5 py-1.5 text-[11px] font-semibold text-rose-700">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                      ระบบตรวจพบคำที่เข้าข่ายรับจ้างทำการบ้าน/ทำข้อสอบแทน กรุณาปรับเป็นหัวข้อการเรียนรู้หรือคำแนะนำ
                    </p>
                  )}
                </div>

                <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-950">
                  <input
                    type="checkbox"
                    checked={learningPledgeAccepted}
                    onChange={(e) =>
                      setLearningPledgeAccepted(e.target.checked)
                    }
                    className="mt-0.5 h-4 w-4 rounded accent-blue-900"
                  />
                  <span>
                    <strong className="inline-flex items-center gap-1 font-semibold">
                      <ShieldCheck className="h-3.5 w-3.5 text-amber-700" />
                      ข้อตกลงความซื่อสัตย์ทางวิชาการ (Learning-Only Pledge):
                    </strong>{" "}
                    {ACADEMIC_INTEGRITY_PLEDGE}
                  </span>
                </label>

                <div className="flex items-center justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setBookingMentor(null)}
                    className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    ยกเลิก
                  </button>
                  <button
                    type="submit"
                    disabled={bookingSubmitting || homeworkWarningDetected}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-blue-900 px-5 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <Calendar className="h-3.5 w-3.5" />
                    {bookingSubmitting
                      ? "กำลังส่งคำขอนัดหมาย..."
                      : "ส่งคำขอนัดหมายและเปิดแชท"}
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
          <div className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white p-8" />
        </div>
      }
    >
      <MatchDirectoryContent />
    </Suspense>
  );
}
