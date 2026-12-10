"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  Award,
  BookOpenCheck,
  Building2,
  CalendarCheck2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FolderGit2,
  GraduationCap,
  Laptop,
  Library,
  MailCheck,
  MapPin,
  MessageSquareText,
  Monitor,
  Pause,
  Play,
  Search,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Star,
  Vote,
  X,
} from "lucide-react";
import { usePreferences } from "@/components/PreferencesProvider";
import { HERO_BG_SLIDES, HERO_SLIDE_INTERVAL_MS } from "@/lib/hero-slides";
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
  fuzzyMatchSkills,
  type FuzzySkillCandidate,
  type FuzzySkillMatch,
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

interface CampusSpotItem {
  id: string;
  labelTh: string;
  labelEn: string;
  modeTagTh: string;
  modeTagEn: string;
  modeParam: "ONLINE" | "ONSITE";
  locationTh: string;
  locationEn: string;
  descTh: string;
  descEn: string;
  hoursTh: string;
  hoursEn: string;
  darkBackdrop: string;
  lightBackdrop: string;
  icon: typeof Building2;
}

interface PlatformHotspotItem {
  id: string;
  step: string;
  xPercent: string;
  yPercent: string;
  badgeTh: string;
  badgeEn: string;
  titleTh: string;
  titleEn: string;
  descTh: string;
  descEn: string;
  metricTh: string;
  metricEn: string;
  href: string;
  ctaTh: string;
  ctaEn: string;
  icon: typeof MailCheck;
}

const CAMPUS_SPOTS: CampusSpotItem[] = [
  {
    id: "sci-building",
    labelTh: "อาคารคณะวิทยาศาสตร์ฯ",
    labelEn: "Science & Tech Building",
    modeTagTh: "ON-SITE • RMUTP",
    modeTagEn: "ON-SITE • RMUTP",
    modeParam: "ONSITE",
    locationTh: "ชั้น 2 พื้นที่ Co-Learning คณะวิทยาศาสตร์และเทคโนโลยี",
    locationEn: "2nd Floor Co-Learning Space, Faculty of Science & Technology",
    descTh:
      "โต๊ะทำงานกลุ่มพร้อมปลั๊กไฟและไวไฟมหาวิทยาลัย เหมาะสำหรับ Pair Programming และรีวิวโปรเจกต์ร่วมกัน",
    descEn:
      "Open group tables with power outlets and campus Wi-Fi — ideal for pair programming and project walkthroughs.",
    hoursTh: "แนะนำช่วงเย็น 17:00–20:00 น. & เสาร์–อาทิตย์",
    hoursEn: "Best in evenings 17:00–20:00 & weekends",
    darkBackdrop:
      "radial-gradient(circle at 80% 18%, rgba(216,186,142,0.28) 0%, transparent 52%), radial-gradient(circle at 18% 72%, rgba(124,58,237,0.42) 0%, transparent 58%), linear-gradient(155deg, #160d2e 0%, #24134b 48%, #0d081a 100%)",
    lightBackdrop:
      "radial-gradient(circle at 82% 16%, rgba(216,186,142,0.34) 0%, transparent 52%), radial-gradient(circle at 16% 68%, rgba(124,58,237,0.22) 0%, transparent 56%), linear-gradient(155deg, #f3ecff 0%, #e4d8fd 52%, #faf8ff 100%)",
    icon: Building2,
  },
  {
    id: "central-library",
    labelTh: "ห้องสมุดกลาง RMUTP",
    labelEn: "RMUTP Central Library",
    modeTagTh: "ON-SITE • QUIET ZONE",
    modeTagEn: "ON-SITE • QUIET ZONE",
    modeParam: "ONSITE",
    locationTh: "โซนติวกลุ่มและ Quiet Study ห้องสมุดกลาง มทร.พระนคร",
    locationEn: "Group Discussion Rooms & Quiet Study Zone, Central Library",
    descTh:
      "บรรยากาศสงบมีสมาธิ เหมาะสำหรับการทบทวนอัลกอริทึม ฐานข้อมูล SQL และการอ่านเอกสารภาษาอังกฤษเชิงเทคนิค",
    descEn:
      "Calm acoustic setting tailored for algorithms, SQL modeling, and focused technical English practice.",
    hoursTh: "เปิดให้บริการตลอดวันทำการ & รอบเสาร์",
    hoursEn: "Available weekdays & Saturday study blocks",
    darkBackdrop:
      "radial-gradient(circle at 22% 20%, rgba(168,85,247,0.36) 0%, transparent 52%), radial-gradient(circle at 84% 78%, rgba(216,186,142,0.22) 0%, transparent 56%), linear-gradient(145deg, #120b26 0%, #1f1440 50%, #0a0717 100%)",
    lightBackdrop:
      "radial-gradient(circle at 22% 20%, rgba(139,92,246,0.22) 0%, transparent 52%), radial-gradient(circle at 84% 76%, rgba(216,186,142,0.30) 0%, transparent 56%), linear-gradient(145deg, #f8f5ff 0%, #ebe1ff 50%, #fdfaf5 100%)",
    icon: Library,
  },
  {
    id: "cs-lab-commons",
    labelTh: "CS Lab Commons",
    labelEn: "CS Lab Commons",
    modeTagTh: "ON-SITE • LAB SPACE",
    modeTagEn: "ON-SITE • LAB SPACE",
    modeParam: "ONSITE",
    locationTh: "พื้นที่ส่วนกลางห้องปฏิบัติการวิทยาการคอมพิวเตอร์",
    locationEn: "Computer Science Laboratory Commons Area",
    descTh:
      "แลกเปลี่ยนสกิลสายโค้ดดิ้ง Git Workflow และดีบั๊กโปรเจกต์กับรุ่นพี่สาขาวิทย์คอมได้สะดวกและปลอดภัย",
    descEn:
      "Hands-on peer mentoring for coding, Git workflows, and architecture debugging right beside CS labs.",
    hoursTh: "ช่วงพักกลางวันและหลังเลิกเรียน",
    hoursEn: "Midday breaks & after-class sessions",
    darkBackdrop:
      "radial-gradient(circle at 78% 24%, rgba(56,189,248,0.26) 0%, transparent 52%), radial-gradient(circle at 20% 76%, rgba(124,58,237,0.38) 0%, transparent 58%), linear-gradient(150deg, #0b1026 0%, #19123d 52%, #0a0718 100%)",
    lightBackdrop:
      "radial-gradient(circle at 78% 24%, rgba(99,102,241,0.22) 0%, transparent 52%), radial-gradient(circle at 20% 76%, rgba(167,139,250,0.24) 0%, transparent 58%), linear-gradient(150deg, #eef2ff 0%, #e9e0ff 52%, #faf8ff 100%)",
    icon: Laptop,
  },
  {
    id: "online-meet",
    labelTh: "Online Discord / Meet",
    labelEn: "Online Discord / Meet",
    modeTagTh: "ONLINE • LIVE SHARE",
    modeTagEn: "ONLINE • LIVE SHARE",
    modeParam: "ONLINE",
    locationTh: "แชร์หน้าจอและแชทในแอป รองรับทุกช่วงเวลาค่ำ",
    locationEn: "Screen-share mentoring + in-app session chat",
    descTh:
      "นัดติวจากหอพักหรือที่บ้านหลัง 19:00 น. และเสาร์–อาทิตย์ แชร์โค้ดผ่าน VS Code / Figma ได้ทันทีพร้อมเช็คอินในระบบ",
    descEn:
      "Join from anywhere after 19:00 or on weekends — share VS Code or Figma live with built-in session check-in.",
    hoursTh: "ช่วงค่ำ ≥ 19:00 น. & เสาร์–อาทิตย์ ยืดหยุ่น",
    hoursEn: "Weekday evenings ≥ 19:00 & flexible weekends",
    darkBackdrop:
      "radial-gradient(circle at 76% 22%, rgba(52,211,153,0.24) 0%, transparent 52%), radial-gradient(circle at 24% 78%, rgba(139,92,246,0.36) 0%, transparent 58%), linear-gradient(155deg, #0a1420 0%, #1a123b 52%, #090614 100%)",
    lightBackdrop:
      "radial-gradient(circle at 76% 22%, rgba(16,185,129,0.18) 0%, transparent 52%), radial-gradient(circle at 24% 78%, rgba(124,58,237,0.20) 0%, transparent 58%), linear-gradient(155deg, #f0fdf8 0%, #ede7ff 52%, #faf8ff 100%)",
    icon: Monitor,
  },
];

function getInitial(name: string): string {
  const trimmed = name.trim();
  return trimmed ? trimmed.charAt(0).toUpperCase() : "M";
}

function getTrustPillShortLabel(
  tier: SkillTrustTierEvaluation | null
): "PEER-PROVEN" | "QUIZ-VERIFIED" | "PORTFOLIO" {
  if (!tier) return "PORTFOLIO";
  if (tier.tier === "PEER_PROVEN") return "PEER-PROVEN";
  if (tier.tier === "QUIZ_VERIFIED") return "QUIZ-VERIFIED";
  return "PORTFOLIO";
}

function getFuzzyBadgeLabel(
  kind: FuzzySkillMatch["matchKind"],
  t: (th: string, en: string) => string
): string {
  switch (kind) {
    case "EXACT":
      return t("ตรงตัว", "EXACT");
    case "ALIAS":
      return t("คำพ้อง", "ALIAS");
    case "PREFIX":
      return t("คำขึ้นต้น", "PREFIX");
    case "SUBSTRING":
      return t("หัวข้อย่อย", "TOPIC");
    case "FUZZY":
      return t("แก้คำสะกด", "TYPO FIX");
  }
}

export default function HomeClient({
  isLoggedIn,
  stats,
  pendingSkillRequests,
  skillTags,
  topMentors,
}: HomeClientProps) {
  const router = useRouter();
  const { lang, theme, t } = usePreferences();
  const isWhitePurple = theme === "white-purple";

  // Band 1: Dynamic Hero Background Slideshow state
  const [activeHeroSlide, setActiveHeroSlide] = useState<number>(0);
  const [isHeroAutoPlay, setIsHeroAutoPlay] = useState<boolean>(true);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setIsHeroAutoPlay(false);
    }
  }, []);

  useEffect(() => {
    if (!isHeroAutoPlay || HERO_BG_SLIDES.length <= 1) return;
    const timer = window.setInterval(() => {
      setActiveHeroSlide((prev) => (prev + 1) % HERO_BG_SLIDES.length);
    }, HERO_SLIDE_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [isHeroAutoPlay]);

  const currentHeroSlide = HERO_BG_SLIDES[activeHeroSlide] ?? HERO_BG_SLIDES[0];

  const handlePrevHeroSlide = () => {
    setActiveHeroSlide(
      (prev) => (prev - 1 + HERO_BG_SLIDES.length) % HERO_BG_SLIDES.length
    );
  };

  const handleNextHeroSlide = () => {
    setActiveHeroSlide((prev) => (prev + 1) % HERO_BG_SLIDES.length);
  };

  // Band 1: Hero Floating Pill Search state (live Levenshtein fuzzy search)
  const [skillQuery, setSkillQuery] = useState<string>("");
  const [selectedSkillSlug, setSelectedSkillSlug] = useState<string>("");
  const [modeFilter, setModeFilter] = useState<"BOTH" | "ONLINE" | "ONSITE">(
    "BOTH"
  );
  const [timePref, setTimePref] = useState<
    "ALL" | "WEEKDAY_EVENING" | "WEEKEND"
  >("ALL");
  const [verifiedOnly, setVerifiedOnly] = useState<boolean>(false);
  const [isFuzzyOpen, setIsFuzzyOpen] = useState<boolean>(false);
  const [highlightedIndex, setHighlightedIndex] = useState<number>(0);
  const searchDropdownRef = useRef<HTMLDivElement | null>(null);

  // Band 3: Campus & Schedule interactive spot selector
  const [activeSpotIndex, setActiveSpotIndex] = useState<number>(0);

  // Band 5: Interactive 5-pin Hotspot Platform Showcase
  const [activeHotspotId, setActiveHotspotId] = useState<string>("rmutp-email");

  // Band 6: Core & Peer taxonomy filter
  const [taxonomyFilter, setTaxonomyFilter] = useState<"ALL" | "CORE" | "PEER">(
    "ALL"
  );

  // Quiz config metrics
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

  // Build fuzzy candidates from live DB skillTags
  const fuzzyCandidates = useMemo<FuzzySkillCandidate[]>(
    () =>
      skillTags.map((tag) => ({
        id: tag.id,
        slug: tag.slug,
        name: tag.name,
        nameTh: tag.nameTh,
        isCore: tag.isCore,
      })),
    [skillTags]
  );

  const skillMetaBySlug = useMemo(() => {
    const map = new Map<string, HomeSkillTagItem>();
    for (const tag of skillTags) {
      map.set(tag.slug, tag);
    }
    return map;
  }, [skillTags]);

  const fuzzyMatches = useMemo<FuzzySkillMatch[]>(() => {
    if (!skillQuery.trim()) return [];
    return fuzzyMatchSkills(skillQuery, fuzzyCandidates, { limit: 6 });
  }, [skillQuery, fuzzyCandidates]);

  // Close fuzzy dropdown on click outside
  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (
        searchDropdownRef.current &&
        !searchDropdownRef.current.contains(event.target as Node)
      ) {
        setIsFuzzyOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const handleSelectFuzzyMatch = (match: FuzzySkillMatch) => {
    setSelectedSkillSlug(match.slug);
    setSkillQuery(
      lang === "th" && match.nameTh
        ? `${match.name} (${match.nameTh})`
        : match.name
    );
    setIsFuzzyOpen(false);
    setHighlightedIndex(0);
  };

  const handleHeroSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    let resolvedSlug = selectedSkillSlug;

    if (!resolvedSlug && skillQuery.trim()) {
      const topHit = fuzzyMatches[0];
      if (topHit) {
        resolvedSlug = topHit.slug;
      }
    }

    if (resolvedSlug) {
      params.set("skill", resolvedSlug);
    }
    if (modeFilter !== "BOTH") {
      params.set("mode", modeFilter);
    }
    if (timePref !== "ALL") {
      params.set("time", timePref);
    }
    if (verifiedOnly) {
      params.set("verifiedOnly", "true");
    }

    const qs = params.toString();
    router.push(qs ? `/match?${qs}` : "/match");
  };

  const handleHeroKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isFuzzyOpen || fuzzyMatches.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev + 1) % fuzzyMatches.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightedIndex(
        (prev) => (prev - 1 + fuzzyMatches.length) % fuzzyMatches.length
      );
    } else if (e.key === "Enter" && highlightedIndex >= 0) {
      const item = fuzzyMatches[highlightedIndex];
      if (item) {
        e.preventDefault();
        handleSelectFuzzyMatch(item);
      }
    } else if (e.key === "Escape") {
      setIsFuzzyOpen(false);
    }
  };

  const activeSpot = CAMPUS_SPOTS[activeSpotIndex] ?? CAMPUS_SPOTS[0];
  const weekdaySlots = useMemo(
    () => AVAILABILITY_SLOTS.filter((s) => s.dayGroup === "WEEKDAY_EVENING"),
    []
  );
  const weekendSlots = useMemo(
    () => AVAILABILITY_SLOTS.filter((s) => s.dayGroup === "WEEKEND"),
    []
  );

  // Band 5: 5 interactive hotspots
  const hotspots = useMemo<PlatformHotspotItem[]>(
    () => [
      {
        id: "rmutp-email",
        step: "01",
        xPercent: "14%",
        yPercent: "30%",
        badgeTh: "RMUTP EMAIL",
        badgeEn: "RMUTP EMAIL",
        titleTh: "ยืนยันตัวตนด้วยอีเมล มทร.พระนคร เท่านั้น",
        titleEn: "Verified RMUTP University Email Only",
        descTh:
          "รองรับเฉพาะ @mail.rmutp.ac.th และ @rmutp.ac.th พร้อมรหัสยืนยัน 6 หลัก ทำให้ทุกเซสชันปลอดภัยเฉพาะประชาคมมหาวิทยาลัย",
        descEn:
          "Restricted strictly to @mail.rmutp.ac.th and @rmutp.ac.th with 6-digit verification — keeping every exchange campus-safe.",
        metricTh: "Campus-Only • 6-Digit Verify",
        metricEn: "Campus-Only • 6-Digit Verify",
        href: isLoggedIn ? "/profile" : "/register",
        ctaTh: isLoggedIn ? "จัดการโปรไฟล์" : "สมัครด้วยอีเมล RMUTP",
        ctaEn: isLoggedIn ? "Manage Profile" : "Register with RMUTP Email",
        icon: MailCheck,
      },
      {
        id: "auto-quiz",
        step: "02",
        xPercent: "26%",
        yPercent: "64%",
        badgeTh: "20-Q AUTO-APPROVE QUIZ",
        badgeEn: "20-Q AUTO-APPROVE QUIZ",
        titleTh: `ควิซยืนยันสกิล ${quizQuestionsPerAttempt} ข้อ อนุมัติทันที`,
        titleEn: `${quizQuestionsPerAttempt}-Question Auto-Approve Skill Quiz`,
        descTh: `สุ่ม ${quizQuestionsPerAttempt} ข้อจากคลัง ${displayBankCount} ข้อ (สำรอง ${displayReserveCount} ข้อ) จับเวลา ${quizTimeMinutes} นาทีบน Server ผ่าน ≥ ${QUIZ_PASS_THRESHOLD}% รับ Quiz-Verified Badge อัตโนมัติ`,
        descEn: `Draws ${quizQuestionsPerAttempt} questions from a ${displayBankCount}-question bank (${displayReserveCount} reserve), ${quizTimeMinutes}-min server timer, pass ≥ ${QUIZ_PASS_THRESHOLD}% for an instant Quiz-Verified Badge.`,
        metricTh: `≥ ${QUIZ_PASS_THRESHOLD}% Auto-Approve • Anti-Farming`,
        metricEn: `≥ ${QUIZ_PASS_THRESHOLD}% Auto-Approve • Anti-Farming`,
        href: "/quiz",
        ctaTh: "เปิดศูนย์ทดสอบสกิล",
        ctaEn: "Open Skill Quiz Center",
        icon: BookOpenCheck,
      },
      {
        id: "fuzzy-match",
        step: "03",
        xPercent: "45%",
        yPercent: "32%",
        badgeTh: "WEIGHTED + FUZZY MATCH",
        badgeEn: "WEIGHTED + FUZZY MATCH",
        titleTh: "จับคู่ 100 คะแนนโปร่งใส + ค้นหาแบบแก้คำสะกด",
        titleEn: "Transparent 100-Point Match + Fuzzy Search",
        descTh:
          "ระบบค้นหา Damerau-Levenshtein ช่วยหาทักษะแม้พิมพ์ผิด (เช่น figam, pytn) พร้อมแสดงคะแนนจับคู่จากสกิล เวลาว่าง ความน่าเชื่อถือ และรีวิว",
        descEn:
          "Deterministic Damerau-Levenshtein fuzzy matching handles typos (e.g., figam, pytn) paired with a clear 100-point compatibility score.",
        metricTh: "100% Rule-Based • Zero Black Box",
        metricEn: "100% Rule-Based • Zero Black Box",
        href: "/match",
        ctaTh: "เริ่มจับคู่ผู้สอน",
        ctaEn: "Launch Mentor Match",
        icon: Search,
      },
      {
        id: "booking-chat",
        step: "04",
        xPercent: "66%",
        yPercent: "24%",
        badgeTh: "BOOKING, CHAT & PLEDGE",
        badgeEn: "BOOKING, CHAT & PLEDGE",
        titleTh: "นัดติว แชทในแอป และคำปฏิญาณ Learning-Only",
        titleEn: "Scheduling, In-App Chat & Learning-Only Pledge",
        descTh:
          "ระบุหัวข้อย่อยที่อยากเรียน เลือกออนไลน์หรือจุดนัดพบในวิทยาเขต ยืนยันนโยบายความซื่อสัตย์ทางวิชาการ เช็คอิน และรีวิวหลังติวครบจบในที่เดียว",
        descEn:
          "Specify focused sub-topics, pick online or campus spots, accept the Academic Integrity Pledge, check in, and leave verified peer reviews.",
        metricTh: "60–120 Min • In-App Check-In",
        metricEn: "60–120 Min • In-App Check-In",
        href: "/sessions",
        ctaTh: "ดูตารางเซสชันของฉัน",
        ctaEn: "View My Sessions",
        icon: CalendarCheck2,
      },
      {
        id: "auto-flag",
        step: "05",
        xPercent: "86%",
        yPercent: "26%",
        badgeTh: "LOW-ADMIN AUTO-FLAG",
        badgeEn: "LOW-ADMIN AUTO-FLAG",
        titleTh: "คัดกรองอัตโนมัติ ลดภาระผู้ดูแลระบบ",
        titleEn: "Low-Admin Auto-Flag & Community Voting",
        descTh:
          "ตรวจจับข้อความเข้าข่ายรับจ้างทำการบ้านอัตโนมัติ แจ้งเตือนบัญชีที่มีรายงานซ้ำ และให้เพื่อนนักศึกษาโหวตเสนอทักษะใหม่ (≥ 3 โหวตเข้าคิวแอดมิน)",
        descEn:
          "Automatically flags homework-for-hire phrasing, escalates repeated reports, and queues community-voted new skills (≥ 3 votes).",
        metricTh: "Auto-Flag • Community Governance",
        metricEn: "Auto-Flag • Community Governance",
        href: "/qna",
        ctaTh: "ไปที่บอร์ดถาม-ตอบ",
        ctaEn: "Explore Q&A Board",
        icon: ShieldAlert,
      },
    ],
    [
      displayBankCount,
      displayReserveCount,
      isLoggedIn,
      quizQuestionsPerAttempt,
      quizTimeMinutes,
    ]
  );

  const activeHotspot =
    hotspots.find((h) => h.id === activeHotspotId) ?? hotspots[0];

  const filteredSkillTags = useMemo(() => {
    if (taxonomyFilter === "CORE") return skillTags.filter((tag) => tag.isCore);
    if (taxonomyFilter === "PEER") return skillTags.filter((tag) => !tag.isCore);
    return skillTags;
  }, [skillTags, taxonomyFilter]);

  const formatShortMode = (mode: "ONLINE" | "ONSITE" | "BOTH") => {
    if (mode === "ONLINE") return t("ออนไลน์", "Online");
    if (mode === "ONSITE") return t("ออนไซต์", "On-site");
    return t("ทั้ง 2 แบบ", "Hybrid");
  };

  return (
    <div className="w-full overflow-x-clip">
      {/* =====================================================================
          BAND 1: FULL-BLEED ATMOSPHERIC HERO + LIVE LEVENSHTEIN FUZZY PILL BAR
         ===================================================================== */}
      <section
        className={`relative flex min-h-[82vh] w-full flex-col justify-center ${
          isWhitePurple ? "border-b border-[var(--border-subtle)]" : ""
        }`}
      >
        {/* Dynamic Multi-Scene Hero Background Slideshow (supports future photos via HERO_BG_SLIDES) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          {HERO_BG_SLIDES.map((slide, idx) => {
            const isActive = idx === activeHeroSlide;
            return (
              <div
                key={slide.id}
                className={`absolute inset-0 transition-all duration-1000 ease-in-out ${
                  isActive ? "scale-100 opacity-100" : "scale-[1.04] opacity-0"
                }`}
              >
                {slide.imageUrl ? (
                  <>
                    <img
                      src={slide.imageUrl}
                      alt=""
                      className={`h-full w-full object-cover ${
                        slide.imagePosition ?? "object-center"
                      }`}
                    />
                    <div
                      className="absolute inset-0"
                      style={{
                        background: isWhitePurple
                          ? "linear-gradient(180deg, rgba(250,248,255,0.88) 0%, rgba(244,239,255,0.80) 50%, rgba(250,248,255,0.96) 100%)"
                          : "linear-gradient(180deg, rgba(10,6,20,0.82) 0%, rgba(18,11,36,0.58) 50%, rgba(9,6,18,0.92) 100%)",
                      }}
                    />
                  </>
                ) : (
                  <>
                    <div
                      className="absolute inset-0"
                      style={{
                        background: isWhitePurple
                          ? slide.lightBackdrop
                          : slide.darkBackdrop,
                      }}
                    />
                    <div
                      className={`absolute h-[28rem] w-[28rem] rounded-full blur-3xl transition-transform duration-1000 sm:h-[36rem] sm:w-[36rem] ${slide.orbPrimaryPos}`}
                      style={{
                        background: isWhitePurple
                          ? slide.lightOrbPrimary
                          : slide.darkOrbPrimary,
                      }}
                    />
                    <div
                      className={`absolute h-[24rem] w-[24rem] rounded-full blur-3xl transition-transform duration-1000 sm:h-[32rem] sm:w-[32rem] ${slide.orbSecondaryPos}`}
                      style={{
                        background: isWhitePurple
                          ? slide.lightOrbSecondary
                          : slide.darkOrbSecondary,
                      }}
                    />
                    {/* Subtle Architectural Grid Overlay */}
                    <div
                      className="absolute inset-0"
                      style={{
                        backgroundImage: `linear-gradient(to right, ${
                          isWhitePurple
                            ? slide.gridTintLight
                            : slide.gridTintDark
                        } 1px, transparent 1px), linear-gradient(to bottom, ${
                          isWhitePurple
                            ? slide.gridTintLight
                            : slide.gridTintDark
                        } 1px, transparent 1px)`,
                        backgroundSize: "64px 64px",
                        maskImage:
                          "radial-gradient(ellipse 75% 70% at 50% 42%, black 20%, transparent 100%)",
                        WebkitMaskImage:
                          "radial-gradient(ellipse 75% 70% at 50% 42%, black 20%, transparent 100%)",
                      }}
                    />
                  </>
                )}
              </div>
            );
          })}
          {/* Subtle Champagne Bottom Hairline Accent */}
          <div className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-[#d8ba8e]/40 to-transparent" />
        </div>

        {/* Hero Foreground */}
        <div className="relative z-20 mx-auto w-full max-w-5xl px-4 py-16 text-center sm:px-6 sm:py-20 lg:py-24">
          {/* Official RMUTP Crest + University Eyebrow Pill */}
          <div className="flex flex-col items-center gap-3.5">
            <div className="rmutp-crest-frame relative inline-flex h-16 w-16 items-center justify-center sm:h-[4.5rem] sm:w-[4.5rem]">
              <img
                src="/university-logo.png"
                alt="RMUTP University Crest"
                className="h-full w-full rounded-xl object-contain"
              />
            </div>

            <div className="inline-flex flex-wrap items-center justify-center gap-2">
              <span
                className={`inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-[11px] font-semibold tracking-[0.14em] uppercase backdrop-blur-md ${
                  isWhitePurple
                    ? "border-[var(--border-strong)] bg-white/88 text-[#4c1d95] shadow-sm"
                    : "border-[#d8ba8e]/45 bg-[#120c22]/70 text-[#f5e7cf]"
                }`}
              >
                <GraduationCap
                  className={`h-3.5 w-3.5 ${
                    isWhitePurple ? "text-[#6d28d9]" : "text-[#ead6b7]"
                  }`}
                />
                <span>
                  {t(
                    `${BRAND_NAME} • คณะวิทยาศาสตร์และเทคโนโลยี มทร.พระนคร`,
                    `${BRAND_NAME} • RMUTP Faculty of Science & Technology`
                  )}
                </span>
              </span>
            </div>
          </div>

          {/* Internest Signature Two-Weight Centered H1 */}
          <h1
            className={`mx-auto mt-6 max-w-4xl text-3xl leading-[1.15] tracking-tight sm:text-5xl lg:text-[3.5rem] ${
              isWhitePurple ? "text-[var(--text-primary)]" : "text-[#ffffff]"
            }`}
          >
            <span
              className={`block font-light ${
                isWhitePurple ? "text-[var(--text-primary)]" : "text-white/95"
              }`}
            >
              {t(
                "แลกเปลี่ยนทักษะวิทย์คอมอย่างมั่นใจ",
                "Peer-to-Peer CS Skill Exchange"
              )}
            </span>
            <span
              className={`mt-1 block font-semibold ${
                isWhitePurple ? "text-[#5b21b6]" : "text-[#ffffff]"
              }`}
            >
              {t(
                "ยืนยันสกิลจริง จับคู่ตรงเวลาว่าง",
                "Verified Mentors, Real Campus Schedules"
              )}
            </span>
          </h1>

          <p
            className={`mx-auto mt-4 max-w-2xl text-sm leading-relaxed sm:text-base ${
              isWhitePurple ? "text-[var(--text-secondary)]" : "text-white/80"
            }`}
          >
            {t(
              "แพลตฟอร์มพี่สอนน้องสำหรับนักศึกษาคณะวิทยาศาสตร์และเทคโนโลยี มทร.พระนคร ทดสอบยืนยันสกิล 20 ข้ออนุมัติอัตโนมัติ จับคู่ตามเวลาค่ำหลัง 19:00 น. และเสาร์–อาทิตย์ เพื่อการเรียนรู้จริงเท่านั้น",
              "The student mentoring network for RMUTP Computer Science — 20-question auto-approved skill verification, evening & weekend availability matching, and strict Learning-Only integrity."
            )}
          </p>

          {/* Floating Pill Search Bar (.rmutp-pill-search) */}
          <form
            onSubmit={handleHeroSearchSubmit}
            className="mx-auto mt-9 max-w-5xl text-left"
          >
            <div className="rmutp-pill-search relative flex flex-col gap-2 p-2.5 lg:flex-row lg:items-center lg:gap-0 lg:p-2">
              {/* 1. Live Levenshtein Fuzzy Skill Input */}
              <div
                ref={searchDropdownRef}
                className="relative flex min-w-0 flex-1 items-center gap-2.5 px-4 py-2 lg:min-w-[260px] lg:py-1.5"
              >
                <Search
                  className="h-4 w-4 shrink-0 text-[var(--gold-eyebrow)]"
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  <label
                    htmlFor="hero-fuzzy-skill-input"
                    className="block whitespace-nowrap text-[10px] font-semibold tracking-[0.12em] text-[var(--text-muted)] uppercase"
                  >
                    {t("ค้นหาทักษะ (รองรับคำสะกดผิด)", "SKILL / FUZZY SEARCH")}
                  </label>
                  <input
                    id="hero-fuzzy-skill-input"
                    type="text"
                    value={skillQuery}
                    onFocus={() => setIsFuzzyOpen(true)}
                    onChange={(e) => {
                      setSkillQuery(e.target.value);
                      setSelectedSkillSlug("");
                      setIsFuzzyOpen(true);
                      setHighlightedIndex(0);
                    }}
                    onKeyDown={handleHeroKeyDown}
                    placeholder={t(
                      "ลองพิมพ์ figam, pytn, sql, เว็บ...",
                      "Try figam, pytn, sql, react..."
                    )}
                    autoComplete="off"
                    className="w-full border-0 bg-transparent p-0 text-sm font-medium text-[var(--text-primary)] placeholder:text-[var(--input-placeholder)] focus:outline-none focus:ring-0"
                  />
                </div>
                {skillQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setSkillQuery("");
                      setSelectedSkillSlug("");
                      setIsFuzzyOpen(false);
                    }}
                    aria-label={t("ล้างคำค้นหา", "Clear search")}
                    className="rounded-full p-1 text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}

                {/* Live Fuzzy Autocomplete Dropdown */}
                {isFuzzyOpen && skillQuery.trim().length > 0 && (
                  <div
                    role="listbox"
                    aria-label={t("คำแนะนำทักษะ", "Skill suggestions")}
                    className="absolute left-0 right-0 top-full z-40 mt-3 overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-2xl"
                  >
                    {fuzzyMatches.length > 0 ? (
                      <ul className="divide-y divide-[var(--border-subtle)] py-1">
                        {fuzzyMatches.map((match, index) => {
                          const meta = skillMetaBySlug.get(match.slug);
                          const isHighlighted = index === highlightedIndex;
                          return (
                            <li key={match.slug}>
                              <button
                                type="button"
                                role="option"
                                aria-selected={isHighlighted}
                                onMouseEnter={() => setHighlightedIndex(index)}
                                onClick={() => handleSelectFuzzyMatch(match)}
                                className={`flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors ${
                                  isHighlighted
                                    ? "bg-[var(--accent-soft)]"
                                    : "hover:bg-[var(--bg-elevated)]"
                                }`}
                              >
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2">
                                    <span className="truncate text-sm font-semibold text-[var(--text-primary)]">
                                      {match.name}
                                    </span>
                                    <span className="shrink-0 rounded-full border border-[#d8ba8e]/50 bg-[#d8ba8e]/15 px-2 py-0.5 text-[10px] font-semibold tracking-wider text-[var(--text-primary)] uppercase">
                                      {getFuzzyBadgeLabel(match.matchKind, t)}
                                    </span>
                                  </div>
                                  <p className="mt-0.5 truncate text-xs text-[var(--text-muted)]">
                                    {match.nameTh ? `${match.nameTh} • ` : ""}
                                    {t("คำที่ตรง:", "Matched:")}{" "}
                                    <span className="font-medium text-[var(--text-secondary)]">
                                      {match.matchedTerm}
                                    </span>
                                    {match.distance > 0
                                      ? ` (d=${match.distance})`
                                      : ""}
                                  </p>
                                </div>
                                {meta && (
                                  <span className="shrink-0 text-xs font-medium text-[var(--text-secondary)]">
                                    {meta.verifiedMentorCount}{" "}
                                    {t("ผู้สอน", "mentors")}
                                  </span>
                                )}
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    ) : (
                      <div className="flex items-center justify-between gap-3 px-4 py-3 text-xs text-[var(--text-secondary)]">
                        <span>
                          {t(
                            `ไม่พบแท็กตรงกับ "${skillQuery}"`,
                            `No standardized tag matched "${skillQuery}"`
                          )}
                        </span>
                        <Link
                          href="/request-skill"
                          className="shrink-0 font-semibold text-[var(--accent-secondary)] hover:underline"
                        >
                          {t("เสนอทักษะใหม่ →", "Request Skill →")}
                        </Link>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div
                aria-hidden="true"
                className="hidden h-9 w-px shrink-0 bg-[var(--border-subtle)] lg:block"
              />
              <div
                aria-hidden="true"
                className="h-px w-full bg-[var(--border-subtle)] lg:hidden"
              />

              {/* 2. Mode Selector */}
              <div className="flex shrink-0 items-center gap-2.5 px-4 py-2 lg:w-[190px] lg:py-1.5">
                <Monitor
                  className="h-4 w-4 shrink-0 text-[var(--gold-eyebrow)]"
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  <label
                    htmlFor="hero-mode-select"
                    className="block whitespace-nowrap text-[10px] font-semibold tracking-[0.12em] text-[var(--text-muted)] uppercase"
                  >
                    {t("รูปแบบการเรียน", "MODE")}
                  </label>
                  <select
                    id="hero-mode-select"
                    value={modeFilter}
                    onChange={(e) =>
                      setModeFilter(
                        e.target.value as "BOTH" | "ONLINE" | "ONSITE"
                      )
                    }
                    className="w-full cursor-pointer border-0 bg-transparent p-0 text-sm font-medium text-[var(--text-primary)] focus:outline-none focus:ring-0"
                  >
                    <option value="BOTH">{t("ทั้งหมด", "All Modes")}</option>
                    <option value="ONLINE">{t("ออนไลน์", "Online")}</option>
                    <option value="ONSITE">{t("ออนไซต์", "On-site")}</option>
                  </select>
                </div>
              </div>

              <div
                aria-hidden="true"
                className="hidden h-9 w-px shrink-0 bg-[var(--border-subtle)] lg:block"
              />
              <div
                aria-hidden="true"
                className="h-px w-full bg-[var(--border-subtle)] lg:hidden"
              />

              {/* 3. Time Preference Selector */}
              <div className="flex shrink-0 items-center gap-2.5 px-4 py-2 lg:w-[225px] lg:py-1.5">
                <Clock
                  className="h-4 w-4 shrink-0 text-[var(--gold-eyebrow)]"
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  <label
                    htmlFor="hero-time-select"
                    className="block whitespace-nowrap text-[10px] font-semibold tracking-[0.12em] text-[var(--text-muted)] uppercase"
                  >
                    {t("ช่วงเวลาว่าง", "TIME PREFERENCE")}
                  </label>
                  <select
                    id="hero-time-select"
                    value={timePref}
                    onChange={(e) =>
                      setTimePref(
                        e.target.value as
                          | "ALL"
                          | "WEEKDAY_EVENING"
                          | "WEEKEND"
                      )
                    }
                    className="w-full cursor-pointer border-0 bg-transparent p-0 text-sm font-medium text-[var(--text-primary)] focus:outline-none focus:ring-0"
                  >
                    <option value="ALL">
                      {t("ทุกช่วงเวลา", "Any Schedule")}
                    </option>
                    <option value="WEEKDAY_EVENING">
                      {t("ช่วงค่ำ ≥ 19:00", "Evenings ≥ 19:00")}
                    </option>
                    <option value="WEEKEND">
                      {t("เสาร์–อาทิตย์", "Weekends")}
                    </option>
                  </select>
                </div>
              </div>

              {/* 4. Right-Anchored Champagne-Gold SEARCH Button */}
              <button
                type="submit"
                className="rmutp-btn-gold inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-2xl px-6 py-3.5 text-xs font-bold tracking-[0.14em] uppercase lg:ml-1.5 lg:rounded-full lg:px-7"
              >
                <Search className="h-4 w-4 shrink-0" />
                <span>{t("ค้นหาผู้สอน", "SEARCH MENTORS")}</span>
              </button>
            </div>

            {/* Below Pill Bar: Advanced Match Link + Compact Verified Only Toggle */}
            <div className="mt-4 flex flex-wrap items-center justify-center gap-3 text-xs sm:gap-5">
              <Link
                href="/match"
                className={`inline-flex items-center gap-1.5 font-semibold tracking-[0.08em] transition-colors ${
                  isWhitePurple
                    ? "text-[#4c1d95] hover:text-[#6d28d9]"
                    : "text-white/90 hover:text-[#ead6b7]"
                }`}
              >
                <SlidersHorizontal
                  className={`h-3.5 w-3.5 ${
                    isWhitePurple ? "text-[#9a743f]" : "text-[#d8ba8e]"
                  }`}
                />
                <span>
                  {t("ตัวกรองขั้นสูง", "ADVANCED MATCH")}
                </span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>

              <span
                aria-hidden="true"
                className={`h-3.5 w-px ${
                  isWhitePurple ? "bg-[var(--border-strong)]" : "bg-white/25"
                }`}
              />

              <button
                type="button"
                onClick={() => setVerifiedOnly((prev) => !prev)}
                aria-pressed={verifiedOnly}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1 text-[11px] font-semibold tracking-[0.08em] uppercase transition-all backdrop-blur-md ${
                  verifiedOnly
                    ? isWhitePurple
                      ? "border-[#6d28d9] bg-[#6d28d9] text-white shadow-md"
                      : "border-[#ead6b7] bg-[#d8ba8e]/25 text-[#ffffff] shadow-md"
                    : isWhitePurple
                    ? "border-[var(--border-strong)] bg-white/88 text-[#4c3d6b] hover:border-[#7c3aed] hover:text-[#1e1338]"
                    : "border-white/25 bg-[#0f0a1f]/45 text-white/85 hover:border-[#d8ba8e]/60 hover:text-white"
                }`}
              >
                <CheckCircle2
                  className={`h-3.5 w-3.5 ${
                    verifiedOnly
                      ? "text-[#ead6b7]"
                      : isWhitePurple
                      ? "text-[#7c3aed]"
                      : "text-white/60"
                  }`}
                />
                <span>
                  {t("ยืนยันสกิลแล้ว", "VERIFIED ONLY")}
                </span>
              </button>

              <span
                aria-hidden="true"
                className={`hidden h-3.5 w-px sm:inline-block ${
                  isWhitePurple ? "bg-[var(--border-strong)]" : "bg-white/25"
                }`}
              />

              <span
                className={`hidden items-center gap-1.5 text-[11px] font-medium sm:inline-flex ${
                  isWhitePurple ? "text-[#4c3d6b]" : "text-white/75"
                }`}
              >
                <ShieldCheck
                  className={`h-3.5 w-3.5 ${
                    isWhitePurple ? "text-emerald-600" : "text-emerald-300"
                  }`}
                />
                <span>
                  {t(
                    "Learning-Only • ไม่รับจ้างทำการบ้าน",
                    "Learning-Only • Academic Integrity"
                  )}
                </span>
              </span>
            </div>
          </form>

          {/* Interactive Hero Background Switcher Control */}
          <div className="mt-10 flex justify-center">
            <div
              role="region"
              aria-label={t(
                "ตัวเปลี่ยนพื้นหลังส่วนหัวหน้าแรก",
                "Hero background switcher"
              )}
              className={`inline-flex flex-wrap items-center justify-center gap-1.5 rounded-full border px-2.5 py-1.5 backdrop-blur-md transition-colors ${
                isWhitePurple
                  ? "border-[var(--border-strong)] bg-white/88 text-[var(--text-primary)] shadow-sm"
                  : "border-white/15 bg-[#120c22]/70 text-white/90 shadow-lg"
              }`}
            >
              <button
                type="button"
                onClick={handlePrevHeroSlide}
                aria-label={t("พื้นหลังก่อนหน้า", "Previous background")}
                className={`inline-flex h-7 w-7 items-center justify-center rounded-full transition-colors ${
                  isWhitePurple
                    ? "text-[#4c3d6b] hover:bg-[#f3effe] hover:text-[#4c1d95]"
                    : "text-white/75 hover:bg-white/10 hover:text-white"
                }`}
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>

              <div className="flex items-center gap-1 px-1">
                {HERO_BG_SLIDES.map((slide, idx) => {
                  const isActive = idx === activeHeroSlide;
                  return (
                    <button
                      key={slide.id}
                      type="button"
                      onClick={() => setActiveHeroSlide(idx)}
                      aria-label={t(
                        `เปลี่ยนพื้นหลังเป็น ${slide.labelTh}`,
                        `Switch background to ${slide.labelEn}`
                      )}
                      aria-pressed={isActive}
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-all duration-300 ${
                        isActive
                          ? isWhitePurple
                            ? "bg-[#6d28d9] text-white shadow-sm"
                            : "bg-gradient-to-r from-[#d8ba8e] to-[#ead6b7] text-[#1a1228] shadow-sm"
                          : isWhitePurple
                          ? "text-[#6c5b8e] hover:bg-[#f3effe] hover:text-[#1e1338]"
                          : "text-white/65 hover:bg-white/10 hover:text-white"
                      }`}
                    >
                      <span className="font-mono text-[10px]">
                        {slide.indexLabel}
                      </span>
                      {isActive && (
                        <span className="hidden sm:inline">
                          {t(slide.labelTh, slide.labelEn)}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={handleNextHeroSlide}
                aria-label={t("พื้นหลังถัดไป", "Next background")}
                className={`inline-flex h-7 w-7 items-center justify-center rounded-full transition-colors ${
                  isWhitePurple
                    ? "text-[#4c3d6b] hover:bg-[#f3effe] hover:text-[#4c1d95]"
                    : "text-white/75 hover:bg-white/10 hover:text-white"
                }`}
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>

              <span
                aria-hidden="true"
                className={`mx-0.5 h-3.5 w-px ${
                  isWhitePurple ? "bg-[var(--border-subtle)]" : "bg-white/20"
                }`}
              />

              <button
                type="button"
                onClick={() => setIsHeroAutoPlay((prev) => !prev)}
                aria-label={
                  isHeroAutoPlay
                    ? t("หยุดเปลี่ยนพื้นหลังอัตโนมัติ", "Pause auto-switching")
                    : t("เล่นเปลี่ยนพื้นหลังอัตโนมัติ", "Resume auto-switching")
                }
                title={
                  isHeroAutoPlay
                    ? t("หยุดสลับอัตโนมัติ", "Pause auto-switch")
                    : t("สลับอัตโนมัติ", "Auto-switch")
                }
                className={`inline-flex h-7 items-center gap-1 rounded-full px-2.5 text-[10px] font-semibold tracking-[0.08em] uppercase transition-colors ${
                  isWhitePurple
                    ? "text-[#5b21b6] hover:bg-[#f3effe]"
                    : "text-[#ead6b7] hover:bg-white/10"
                }`}
              >
                {isHeroAutoPlay ? (
                  <Pause className="h-3 w-3" />
                ) : (
                  <Play className="h-3 w-3" />
                )}
                <span className="hidden md:inline">
                  {isHeroAutoPlay
                    ? t("สลับอัตโนมัติ", "AUTO")
                    : t("หยุดชั่วคราว", "PAUSED")}
                </span>
              </button>
            </div>
          </div>
          <span className="sr-only" aria-live="polite">
            {t(
              `พื้นหลังปัจจุบัน: ${currentHeroSlide.labelTh}`,
              `Current background: ${currentHeroSlide.labelEn}`
            )}
          </span>
        </div>
      </section>

      {/* =====================================================================
          BAND 2: EDITORIAL SPLIT-CURTAIN BLUR SHOWCASE (TWO-TIER SKILLS)
         ===================================================================== */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 sm:py-24 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-center lg:gap-12">
          {/* Left 45% (5 cols): Editorial Copy & Gold CTA */}
          <div className="lg:col-span-5">
            <p className="rmutp-eyebrow">
              {t("TWO-TIER SKILLS • ทักษะ 2 ระดับ", "TWO-TIER SKILLS")}
            </p>
            <h2 className="mt-3 text-3xl leading-[1.18] tracking-tight text-[var(--text-primary)] sm:text-4xl">
              <span className="font-light">
                {t("ยังไม่พบทักษะ", "Can’t find the skill")}
              </span>{" "}
              <span className="font-semibold">
                {t("ที่อยากเรียนใช่ไหม?", "you want to learn?")}
              </span>
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
              {t(
                `ระบบทักษะ 2 ระดับของเรารองรับทั้ง Core Tag ที่มีคลังข้อสอบ ${displayBankCount} ข้อ และ Peer Tag ที่จับคู่ด้วยพอร์ตโฟลิโอได้ทันที หากต้องการทักษะเฉพาะทางใหม่ สามารถเสนอและร่วมโหวตให้เพื่อนช่วยเปิดแท็กได้`,
                `Our Two-Tier taxonomy pairs Core Tags (${displayBankCount}-question verification banks) with flexible Peer Tags matched via portfolio. Need a new niche skill? Propose it and let peers upvote it onto the roadmap.`
              )}
            </p>

            <div className="rmutp-hairline my-6" />

            <div className="grid grid-cols-2 gap-4 text-xs">
              <div>
                <p className="font-semibold text-[var(--text-primary)]">
                  {t("ระบุหัวข้อย่อยได้ทันที", "Custom Sub-Topics")}
                </p>
                <p className="mt-1 leading-relaxed text-[var(--text-muted)]">
                  {t(
                    "กำหนดหัวข้อเจาะจงในหน้าจับคู่ เช่น React Hooks หรือ SQL JOIN",
                    "Pinpoint exact goals during booking, from Figma Auto Layout to SQL JOINs."
                  )}
                </p>
              </div>
              <div>
                <p className="font-semibold text-[var(--text-primary)]">
                  {t(
                    `≥ ${SKILL_REQUEST_ADMIN_THRESHOLD} โหวตเข้าคิวเปิดแท็ก`,
                    `≥ ${SKILL_REQUEST_ADMIN_THRESHOLD} Votes Fast-Track`
                  )}
                </p>
                <p className="mt-1 leading-relaxed text-[var(--text-muted)]">
                  {t(
                    "คัดกรองคำซ้ำอัตโนมัติด้วย Fuzzy Search ก่อนส่งแอดมินพิจารณา",
                    "Automatic Levenshtein duplicate check prevents fragmented requests."
                  )}
                </p>
              </div>
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-4">
              <Link
                href="/request-skill"
                className="rmutp-btn-gold inline-flex items-center gap-2 rounded-full px-6 py-3 text-xs font-bold tracking-[0.12em] uppercase"
              >
                <Vote className="h-4 w-4" />
                <span>{t("เสนอทักษะใหม่", "Propose New Skill")}</span>
              </Link>
              <Link
                href="/match"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
              >
                <span>{t("ค้นหาในคลังปัจจุบัน", "Browse Current Catalog")}</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          {/* Right 55% (7 cols): Split-Curtain Blur Showcase over Dual-Theme Architectural Backdrop */}
          <div className="lg:col-span-7">
            <div className="relative min-h-[400px] overflow-hidden rounded-[2rem] border border-[var(--border-strong)] shadow-2xl sm:min-h-[440px]">
              {/* Base Architectural Gradient & Geometric Glow */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                  background: isWhitePurple
                    ? "radial-gradient(circle at 18% 22%, rgba(124,58,237,0.34) 0%, transparent 52%), radial-gradient(circle at 82% 80%, rgba(216,186,142,0.38) 0%, transparent 56%), linear-gradient(135deg, #4c1d95 0%, #6d28d9 36%, #efe9ff 72%, #faf8ff 100%)"
                    : "radial-gradient(circle at 18% 24%, rgba(216,186,142,0.26) 0%, transparent 48%), radial-gradient(circle at 75% 75%, rgba(124,58,237,0.36) 0%, transparent 56%), linear-gradient(135deg, #1b0f38 0%, #120926 52%, #0a0616 100%)",
                }}
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                  backgroundImage: `linear-gradient(to right, ${
                    isWhitePurple
                      ? "rgba(255,255,255,0.16)"
                      : "rgba(234,214,183,0.06)"
                  } 1px, transparent 1px), linear-gradient(to bottom, ${
                    isWhitePurple
                      ? "rgba(255,255,255,0.16)"
                      : "rgba(234,214,183,0.06)"
                  } 1px, transparent 1px)`,
                  backgroundSize: "48px 48px",
                }}
              />

              {/* Crisp Left 35% Subtle Edge Scrim */}
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute inset-y-0 left-0 w-[35%] ${
                  isWhitePurple
                    ? "bg-gradient-to-t from-[#2e1065]/75 via-[#4c1d95]/20 to-transparent"
                    : "bg-gradient-to-r from-[#090612]/45 to-transparent"
                }`}
              />

              {/* Split-Curtain Vertical Hairline at 35% */}
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute inset-y-0 left-[35%] z-10 hidden w-px sm:block ${
                  isWhitePurple ? "bg-white/80" : "bg-white/45"
                }`}
              />

              {/* Split-Curtain Frosted Right 65% */}
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute inset-0 z-10 backdrop-blur-md sm:left-[35%] ${
                  isWhitePurple
                    ? "bg-[#faf8ff]/72 sm:bg-[#faf8ff]/66"
                    : "bg-[#0d081a]/55 sm:bg-[#0d081a]/48"
                }`}
              />

              {/* Left-side subtle caption on desktop crisp 35% */}
              <div className="pointer-events-none absolute inset-y-0 left-0 z-20 hidden w-[35%] sm:block">
                <div className="absolute bottom-6 left-6 right-4 text-white">
                  <span
                    className={`inline-block rounded-full border px-2.5 py-0.5 text-[10px] font-semibold tracking-[0.14em] uppercase backdrop-blur-sm ${
                      isWhitePurple
                        ? "border-white/70 bg-white/92 text-[#4c1d95] shadow-sm"
                        : "border-white/30 bg-[#0d081a]/60 text-white"
                    }`}
                  >
                    {t("โหวตจากนักศึกษา", "PEER ROADMAP")}
                  </span>
                  <p className="mt-2 text-xs leading-relaxed text-white/90 drop-shadow-sm">
                    {t(
                      "ขับเคลื่อนคลังทักษะตามความต้องการจริงในสาขา",
                      "Community-driven skill expansion."
                    )}
                  </p>
                </div>
              </div>

              {/* Translucent Floating Card over Frosted Right 65% */}
              <div className="relative z-20 flex h-full min-h-[400px] items-center justify-center p-5 sm:ml-[35%] sm:min-h-[440px] sm:p-7">
                <div
                  className={`w-full rounded-[1.5rem] border p-5 shadow-2xl backdrop-blur-xl sm:p-6 ${
                    isWhitePurple
                      ? "border-[var(--border-strong)] bg-white/92 text-[var(--text-primary)]"
                      : "border-white/15 bg-[#100a1f]/78 text-[#ffffff]"
                  }`}
                >
                  <div
                    className={`flex items-center justify-between gap-2 border-b pb-3.5 ${
                      isWhitePurple
                        ? "border-[var(--border-subtle)]"
                        : "border-white/15"
                    }`}
                  >
                    <div>
                      <p
                        className={`text-[10px] font-semibold tracking-[0.16em] uppercase ${
                          isWhitePurple
                            ? "text-[var(--gold-eyebrow)]"
                            : "text-[#ead6b7]"
                        }`}
                      >
                        {t("คำขอทักษะที่กำลังรอโหวต", "PENDING SKILL VOTES")}
                      </p>
                      <h3
                        className={`mt-0.5 text-base font-semibold ${
                          isWhitePurple
                            ? "text-[var(--text-primary)]"
                            : "text-white"
                        }`}
                      >
                        {t("ทักษะมาแรงจากเพื่อนในสาขา", "Trending Peer Requests")}
                      </h3>
                    </div>
                    <span
                      className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                        isWhitePurple
                          ? "border-[var(--border-strong)] bg-[var(--accent-soft)] text-[#5b21b6]"
                          : "border-[#d8ba8e]/45 bg-[#d8ba8e]/15 text-[#f5e7cf]"
                      }`}
                    >
                      {stats.pendingSkillRequestsCount}{" "}
                      {t("คำขอ", "pending")}
                    </span>
                  </div>

                  {pendingSkillRequests.length === 0 ? (
                    <div
                      className={`my-5 rounded-2xl border border-dashed p-4 text-xs leading-relaxed ${
                        isWhitePurple
                          ? "border-[var(--border-strong)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
                          : "border-white/20 bg-white/5 text-white/75"
                      }`}
                    >
                      {t(
                        "ยังไม่มีคำขอรอโหวตในขณะนี้ — เป็นคนแรกที่เสนอทักษะเฉพาะทางใหม่ได้เลย",
                        "No pending skill requests yet — be the first to propose a new CS topic!"
                      )}
                    </div>
                  ) : (
                    <ul className="mt-4 space-y-3">
                      {pendingSkillRequests.slice(0, 3).map((req) => {
                        const pct = Math.min(
                          100,
                          Math.round(
                            (req.requestCount / SKILL_REQUEST_ADMIN_THRESHOLD) *
                              100
                          )
                        );
                        const ready =
                          req.requestCount >= SKILL_REQUEST_ADMIN_THRESHOLD;
                        return (
                          <li
                            key={req.id}
                            className={`rounded-xl border px-3.5 py-2.5 transition-colors ${
                              isWhitePurple
                                ? "border-[var(--border-subtle)] bg-[var(--bg-subtle)]/90 hover:border-[var(--border-strong)]"
                                : "border-white/10 bg-white/[0.05] hover:border-[#d8ba8e]/40"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <p
                                  className={`truncate text-sm font-medium ${
                                    isWhitePurple
                                      ? "text-[var(--text-primary)]"
                                      : "text-white"
                                  }`}
                                >
                                  {req.displayName}
                                </p>
                                <p
                                  className={`truncate text-[11px] ${
                                    isWhitePurple
                                      ? "text-[var(--text-muted)]"
                                      : "text-white/65"
                                  }`}
                                >
                                  {lang === "en"
                                    ? req.categoryName
                                    : req.nameTh ||
                                      req.categoryNameTh ||
                                      req.categoryName}
                                </p>
                              </div>
                              <span
                                className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                  ready
                                    ? isWhitePurple
                                      ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                                      : "bg-emerald-400/20 text-emerald-200 ring-1 ring-emerald-300/40"
                                    : isWhitePurple
                                    ? "bg-[#f6ecdb] text-[#7c5620] ring-1 ring-[#d8ba8e]/65"
                                    : "bg-[#d8ba8e]/20 text-[#f5e7cf] ring-1 ring-[#d8ba8e]/40"
                                }`}
                              >
                                {req.requestCount}/
                                {SKILL_REQUEST_ADMIN_THRESHOLD}{" "}
                                {t("โหวต", "votes")}
                              </span>
                            </div>
                            <div
                              className={`mt-2 h-1.5 w-full overflow-hidden rounded-full ${
                                isWhitePurple
                                  ? "bg-[var(--border-subtle)]"
                                  : "bg-white/10"
                              }`}
                            >
                              <div
                                className={`h-full rounded-full ${
                                  ready
                                    ? "bg-emerald-500"
                                    : isWhitePurple
                                    ? "bg-gradient-to-r from-[#6d28d9] to-[#b89460]"
                                    : "bg-gradient-to-r from-[#d8ba8e] to-[#ead6b7]"
                                }`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}

                  <div
                    className={`mt-5 flex items-center justify-between gap-3 border-t pt-4 ${
                      isWhitePurple
                        ? "border-[var(--border-subtle)]"
                        : "border-white/15"
                    }`}
                  >
                    <span
                      className={`text-xs ${
                        isWhitePurple
                          ? "text-[var(--text-secondary)]"
                          : "text-white/75"
                      }`}
                    >
                      {t(
                        "ร่วมโหวตหรือเสนอทักษะใหม่",
                        "Vote or propose a skill tag"
                      )}
                    </span>
                    <Link
                      href="/request-skill"
                      aria-label={t(
                        "ไปยังหน้าเสนอและโหวตทักษะใหม่",
                        "Go to Skill Request & Voting"
                      )}
                      className="rmutp-circle-arrow group inline-flex shrink-0 items-center justify-center"
                    >
                      <ArrowUpRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          BAND 3: CAMPUS & SCHEDULE INTERACTIVE SHOWCASE (.rmutp-band-alt)
         ===================================================================== */}
      <section className="rmutp-band-alt w-full border-y border-[var(--border-subtle)] py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-stretch lg:gap-12">
            {/* Left 35–42% (5 cols): Active Rounded Venue Preview Card */}
            <div className="lg:col-span-5">
              <div className="relative flex h-full min-h-[380px] flex-col justify-between overflow-hidden rounded-[2rem] border border-[var(--border-strong)] shadow-xl">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 transition-all duration-500"
                  style={{
                    background: isWhitePurple
                      ? activeSpot.lightBackdrop
                      : activeSpot.darkBackdrop,
                  }}
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0"
                  style={{
                    backgroundImage: `linear-gradient(to right, ${
                      isWhitePurple
                        ? "rgba(109,40,217,0.06)"
                        : "rgba(234,214,183,0.05)"
                    } 1px, transparent 1px), linear-gradient(to bottom, ${
                      isWhitePurple
                        ? "rgba(109,40,217,0.06)"
                        : "rgba(234,214,183,0.05)"
                    } 1px, transparent 1px)`,
                    backgroundSize: "44px 44px",
                  }}
                />
                {/* Large Subtle Architectural Venue Emblem */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute right-6 top-6 opacity-[0.12]"
                >
                  <activeSpot.icon
                    className={`h-28 w-28 ${
                      isWhitePurple ? "text-[#5b21b6]" : "text-[#ead6b7]"
                    }`}
                  />
                </div>

                {/* Top-Left Crisp White Pill */}
                <div className="relative z-10 flex items-center justify-between p-5">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ffffff] px-3 py-1 text-[10px] font-bold tracking-[0.14em] text-[#1a1228] uppercase shadow-sm">
                    <MapPin
                      className={`h-3 w-3 ${
                        isWhitePurple ? "text-[#6d28d9]" : "text-[#8c6732]"
                      }`}
                    />
                    <span>
                      {t(activeSpot.modeTagTh, activeSpot.modeTagEn)}
                    </span>
                  </span>
                </div>

                {/* Bottom Overlay Details + Circular Gold Arrow */}
                <div
                  className={`relative z-10 ${
                    isWhitePurple
                      ? "m-3 rounded-[1.5rem] border border-[var(--border-strong)] bg-white/94 p-5 text-[var(--text-primary)] shadow-lg backdrop-blur-md"
                      : "p-6 text-[#ffffff]"
                  }`}
                >
                  <p
                    className={`text-[11px] font-semibold tracking-[0.12em] uppercase ${
                      isWhitePurple
                        ? "text-[var(--gold-eyebrow)]"
                        : "text-[#ead6b7]"
                    }`}
                  >
                    {t(activeSpot.hoursTh, activeSpot.hoursEn)}
                  </p>
                  <h3
                    className={`mt-1.5 text-2xl font-semibold leading-snug ${
                      isWhitePurple
                        ? "text-[var(--text-primary)]"
                        : "text-white"
                    }`}
                  >
                    {t(activeSpot.labelTh, activeSpot.labelEn)}
                  </h3>
                  <p
                    className={`mt-1 text-xs font-medium ${
                      isWhitePurple
                        ? "text-[#5b21b6]"
                        : "text-white/80"
                    }`}
                  >
                    {t(activeSpot.locationTh, activeSpot.locationEn)}
                  </p>
                  <p
                    className={`mt-3 text-xs leading-relaxed ${
                      isWhitePurple
                        ? "text-[var(--text-secondary)]"
                        : "text-white/75"
                    }`}
                  >
                    {t(activeSpot.descTh, activeSpot.descEn)}
                  </p>

                  <div
                    className={`mt-5 flex items-center justify-between border-t pt-4 ${
                      isWhitePurple
                        ? "border-[var(--border-subtle)]"
                        : "border-white/15"
                    }`}
                  >
                    <span
                      className={`text-xs font-medium ${
                        isWhitePurple
                          ? "text-[var(--text-primary)]"
                          : "text-white/85"
                      }`}
                    >
                      {activeSpot.modeParam === "ONLINE"
                        ? t("ค้นหาผู้สอนออนไลน์", "Browse Online Mentors")
                        : t("ค้นหาผู้สอนในวิทยาเขต", "Browse On-Site Mentors")}
                    </span>
                    <Link
                      href={`/match?mode=${activeSpot.modeParam}`}
                      aria-label={t(
                        `ค้นหาผู้สอนโหมด ${activeSpot.labelTh}`,
                        `Find mentors for ${activeSpot.labelEn}`
                      )}
                      className="rmutp-circle-arrow group inline-flex shrink-0 items-center justify-center"
                    >
                      <ArrowUpRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    </Link>
                  </div>
                </div>
              </div>
            </div>

            {/* Right 65% (7 cols): Interactive Venue Chips + Evening/Weekend Schedule Card */}
            <div className="flex flex-col justify-between lg:col-span-7">
              <div>
                <p className="rmutp-eyebrow">
                  {t(
                    "CAMPUS & FLEXIBLE SCHEDULE • สถานที่และตารางเวลา",
                    "CAMPUS & FLEXIBLE SCHEDULE"
                  )}
                </p>
                <h2 className="mt-3 text-3xl leading-[1.18] tracking-tight text-[var(--text-primary)] sm:text-4xl">
                  <span className="font-light">
                    {t("เรียนได้ทั้งออนไลน์", "Learn seamlessly online")}
                  </span>{" "}
                  <span className="font-semibold">
                    {t("และในวิทยาเขต", "or right on campus")}
                  </span>
                </h2>
                <p className="mt-3.5 max-w-2xl text-sm leading-relaxed text-[var(--text-secondary)]">
                  {t(
                    "เลือกพื้นที่ติวสาธารณะที่ปลอดภัยภายใน มทร.พระนคร หรือเรียนออนไลน์ผ่าน Discord / Google Meet ออกแบบเวลาว่างให้ตรงกับตารางเรียนนักศึกษาวิทย์คอมโดยเฉพาะ",
                    "Choose safe public campus study spaces at RMUTP or jump onto Discord / Google Meet — built around real Computer Science class timetables."
                  )}
                </p>

                {/* Interactive Venue Selector Pill Chips */}
                <div
                  role="tablist"
                  aria-label={t("เลือกพื้นที่และรูปแบบการเรียน", "Select study venue")}
                  className="mt-6 flex flex-wrap gap-2.5"
                >
                  {CAMPUS_SPOTS.map((spot, idx) => {
                    const Icon = spot.icon;
                    const active = idx === activeSpotIndex;
                    return (
                      <button
                        key={spot.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setActiveSpotIndex(idx)}
                        className={`rmutp-pill-pop inline-flex items-center gap-2 rounded-full border px-4 py-2.5 text-xs font-semibold transition-all ${
                          active
                            ? "rmutp-btn-gold border-transparent shadow-md"
                            : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5 shrink-0" />
                        <span>{t(spot.labelTh, spot.labelEn)}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Clean Evening & Weekend Schedule Highlight Card */}
              <div className="mt-8 rounded-[1.5rem] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-sm sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Clock className="h-4 w-4 text-[var(--gold-eyebrow)]" />
                    <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                      {t(
                        "ช่วงเวลานัดติวมาตรฐาน (Evening & Weekend Slots)",
                        "Standardized CS Mentoring Slots"
                      )}
                    </h3>
                  </div>
                  <span className="rounded-full border border-[var(--border-strong)] bg-[var(--accent-soft)] px-3 py-0.5 text-[11px] font-semibold text-[var(--text-primary)]">
                    {t("60 / 90 / 120 นาที", "60 / 90 / 120 min")}
                  </span>
                </div>

                <div className="rmutp-hairline my-4" />

                <div className="grid gap-5 sm:grid-cols-2">
                  {/* Weekday Evenings */}
                  <div>
                    <p className="text-[11px] font-semibold tracking-[0.12em] text-[var(--text-muted)] uppercase">
                      {t("ช่วงค่ำวันธรรมดา ≥ 19:00 น.", "WEEKDAY EVENINGS ≥ 19:00")}
                    </p>
                    <p className="mt-1 text-xs text-[var(--text-secondary)]">
                      {t(
                        "หลังเลิกเรียน จันทร์–ศุกร์ เวลา 19:00–21:00 น.",
                        "After-class slots Mon–Fri, 19:00–21:00."
                      )}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {weekdaySlots.map((slot) => (
                        <span
                          key={slot.id}
                          className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-primary)]"
                        >
                          {lang === "en" ? slot.dayLabel : slot.labelTh.split(" ")[0]}{" "}
                          19:00
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Weekends */}
                  <div>
                    <p className="text-[11px] font-semibold tracking-[0.12em] text-[var(--text-muted)] uppercase">
                      {t("เสาร์–อาทิตย์ ยืดหยุ่น", "FLEXIBLE WEEKENDS")}
                    </p>
                    <p className="mt-1 text-xs text-[var(--text-secondary)]">
                      {t(
                        `เลือกได้ ${weekendSlots.length} ช่วง เช้า • บ่าย • ค่ำ`,
                        `${weekendSlots.length} blocks across morning, afternoon & evening.`
                      )}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-primary)]">
                        {t("เสาร์–อาทิตย์ 09:00–12:00", "Sat–Sun 09:00–12:00")}
                      </span>
                      <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-primary)]">
                        {t("13:00–16:00", "13:00–16:00")}
                      </span>
                      <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-primary)]">
                        {t("19:00–21:00", "19:00–21:00")}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          BAND 4: FEATURED MENTORS EDITORIAL CARDS (PROPERTY CARD ANATOMY)
         ===================================================================== */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 sm:py-24 lg:px-8">
        {/* Section Header */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="rmutp-eyebrow">
              {t("FEATURED MENTORS • ผู้สอนคุณภาพ", "FEATURED MENTORS")}
            </p>
            <h2 className="mt-2.5 text-3xl leading-[1.18] tracking-tight text-[var(--text-primary)] sm:text-4xl">
              <span className="font-light">
                {t("ผู้สอนแนะนำ", "Featured mentors")}
              </span>{" "}
              <span className="font-semibold">
                {t("ที่ผ่านการยืนยัน", "verified by skill & peers")}
              </span>
            </h2>
          </div>

          <Link
            href="/match"
            className="group inline-flex items-center gap-3 self-start text-xs font-semibold tracking-[0.1em] text-[var(--text-primary)] uppercase sm:self-auto"
          >
            <span className="transition-colors group-hover:text-[var(--accent-secondary)]">
              {t("ดูผู้สอนทั้งหมด", "VIEW ALL MENTORS")}
            </span>
            <span className="rmutp-circle-arrow inline-flex items-center justify-center">
              <ArrowUpRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </span>
          </Link>
        </div>

        {/* Mentor Cards: Smooth Horizontal Scroll on Mobile + 3-Col Editorial Grid on Desktop */}
        {topMentors.length === 0 ? (
          <div className="mt-10 rounded-[1.5rem] border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] p-10 text-center">
            <p className="text-sm font-medium text-[var(--text-secondary)]">
              {t(
                "ยังไม่มีผู้สอนที่เผยแพร่ในระบบ — เป็นคนแรกที่ผ่านควิซยืนยันสกิลได้เลย",
                "No mentors published yet — pass a skill quiz to become our first verified mentor!"
              )}
            </p>
            <Link
              href="/quiz"
              className="rmutp-btn-gold mt-4 inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-xs font-bold tracking-[0.12em] uppercase"
            >
              <span>{t("ไปศูนย์ทดสอบสกิล", "Open Quiz Center")}</span>
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
        ) : (
          <div className="mt-10 flex snap-x snap-mandatory gap-6 overflow-x-auto pb-4 lg:grid lg:grid-cols-3 lg:overflow-visible lg:pb-0">
            {topMentors.map((mentor, idx) => {
              const primarySkill = mentor.skills[0] ?? null;
              const trustLabel = getTrustPillShortLabel(mentor.primaryTrustTier);
              const extraSkillCount = Math.max(0, mentor.skills.length - 1);
              const headerGradient =
                idx % 3 === 0
                  ? isWhitePurple
                    ? "radial-gradient(circle at 82% 22%, rgba(216,186,142,0.34) 0%, transparent 55%), linear-gradient(135deg, #4c1d95 0%, #6d28d9 56%, #8b5cf6 100%)"
                    : "radial-gradient(circle at 82% 22%, rgba(216,186,142,0.24) 0%, transparent 55%), linear-gradient(135deg, #1b0f38 0%, #2b1557 56%, #130b24 100%)"
                  : idx % 3 === 1
                  ? isWhitePurple
                    ? "radial-gradient(circle at 20% 24%, rgba(167,139,250,0.42) 0%, transparent 55%), linear-gradient(135deg, #3b1775 0%, #5b21b6 54%, #7c3aed 100%)"
                    : "radial-gradient(circle at 20% 24%, rgba(99,102,241,0.32) 0%, transparent 55%), linear-gradient(135deg, #121032 0%, #24144b 54%, #0f0a1f 100%)"
                  : isWhitePurple
                  ? "radial-gradient(circle at 75% 75%, rgba(52,211,153,0.25) 0%, transparent 55%), linear-gradient(135deg, #311564 0%, #5b21b6 55%, #6d28d9 100%)"
                  : "radial-gradient(circle at 75% 75%, rgba(52,211,153,0.22) 0%, transparent 55%), linear-gradient(135deg, #11162c 0%, #221346 55%, #120b24 100%)";

              return (
                <article
                  key={mentor.id}
                  className="rmutp-card-3d group flex w-[85vw] max-w-[370px] shrink-0 snap-start flex-col justify-between overflow-hidden rounded-[1.5rem] border border-[var(--border-subtle)] bg-[var(--bg-surface)] lg:w-auto lg:max-w-none"
                >
                  <div>
                    {/* Top Rounded Architectural Gradient Header */}
                    <div className="relative h-44 overflow-hidden">
                      <div
                        aria-hidden="true"
                        className="absolute inset-0 transition-transform duration-500 group-hover:scale-105"
                        style={{ background: headerGradient }}
                      />
                      <div
                        aria-hidden="true"
                        className="absolute inset-0 opacity-35"
                        style={{
                          backgroundImage:
                            "radial-gradient(rgba(255,255,255,0.22) 1px, transparent 1px)",
                          backgroundSize: "18px 18px",
                        }}
                      />

                      {/* Top-Left Uppercase White Trust-Tier Pill */}
                      <div className="absolute left-4 top-4 z-10">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ffffff] px-3 py-1 text-[10px] font-bold tracking-[0.13em] text-[#1a1228] uppercase shadow-md">
                          {trustLabel === "PEER-PROVEN" ? (
                            <ShieldCheck className="h-3 w-3 text-emerald-700" />
                          ) : trustLabel === "QUIZ-VERIFIED" ? (
                            <Award className="h-3 w-3 text-teal-700" />
                          ) : (
                            <FolderGit2 className="h-3 w-3 text-violet-700" />
                          )}
                          <span>{trustLabel}</span>
                        </span>
                      </div>

                      {/* Top-Right Verified Score Chip */}
                      <div className="absolute right-4 top-4 z-10">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold backdrop-blur-md ${
                            isWhitePurple
                              ? "border-white/75 bg-white/92 text-[#4c1d95] shadow-sm"
                              : "border-[#d8ba8e]/45 bg-[#120c22]/80 text-[#f5e7cf]"
                          }`}
                        >
                          <Sparkles
                            className={`h-3 w-3 ${
                              isWhitePurple ? "text-[#9a743f]" : "text-[#ead6b7]"
                            }`}
                          />
                          <span>
                            {primarySkill?.isVerified &&
                            primarySkill.verifiedScore !== null
                              ? `${primarySkill.verifiedScore}% ${t("ควิซ", "Quiz")}`
                              : `${mentor.slots.length} ${t("ช่วงว่าง", "Slots")}`}
                          </span>
                        </span>
                      </div>

                      {/* Bottom-Left Monogram & Availability Preview */}
                      <div className="absolute bottom-4 left-4 right-4 z-10 flex items-end justify-between gap-3">
                        <div
                          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border text-base font-bold shadow-lg backdrop-blur-md ${
                            isWhitePurple
                              ? "border-[#d8ba8e]/75 bg-white/95 text-[#4c1d95]"
                              : "border-[#d8ba8e]/50 bg-[#140d29]/85 text-[#f5e7cf]"
                          }`}
                        >
                          {getInitial(mentor.displayName)}
                        </div>
                        <span
                          className={`truncate rounded-full border px-3 py-1 text-[11px] font-medium backdrop-blur-sm ${
                            isWhitePurple
                              ? "border-white/75 bg-white/92 text-[#1e1338] shadow-sm"
                              : "border-white/15 bg-[#0e091c]/70 text-white/85"
                          }`}
                        >
                          {mentor.slots.length}{" "}
                          {t("ช่วงเวลาว่าง", "open slots")}
                        </span>
                      </div>
                    </div>

                    {/* Editorial Card Body */}
                    <div className="p-5">
                      {/* Muted-Gold Major Eyebrow */}
                      <p className="truncate text-[11px] font-semibold tracking-[0.12em] text-[var(--gold-eyebrow)] uppercase">
                        {mentor.major} •{" "}
                        {t(
                          `ชั้นปีที่ ${mentor.yearLevel}`,
                          `YEAR ${mentor.yearLevel}`
                        )}
                      </p>

                      {/* Mentor Name & Bio */}
                      <h3 className="mt-1 truncate text-lg font-semibold text-[var(--text-primary)]">
                        {mentor.displayName}
                      </h3>
                      <p className="mt-1 line-clamp-2 min-h-[2.25rem] text-xs leading-relaxed text-[var(--text-secondary)]">
                        {mentor.bio ||
                          t(
                            "พร้อมแลกเปลี่ยนความรู้และแนะแนวเชิงลึกสำหรับนักศึกษา มทร.พระนคร",
                            "Available for structured peer mentoring and project walkthroughs."
                          )}
                      </p>

                      <div className="rmutp-hairline my-4" />

                      {/* 3-Column Editorial Spec Strip */}
                      <div className="grid grid-cols-3 divide-x divide-[var(--border-subtle)] text-center">
                        <div className="px-1">
                          <p className="text-[10px] font-medium tracking-[0.08em] text-[var(--text-muted)] uppercase">
                            {t("เรตติ้ง", "Rating")}
                          </p>
                          <p className="mt-1 inline-flex items-center justify-center gap-1 text-sm font-semibold text-[var(--text-primary)]">
                            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                            <span>{mentor.avgRating.toFixed(1)}</span>
                          </p>
                        </div>
                        <div className="px-1">
                          <p className="text-[10px] font-medium tracking-[0.08em] text-[var(--text-muted)] uppercase">
                            {t("ตรงต่อเวลา", "Punctual")}
                          </p>
                          <p className="mt-1 text-sm font-semibold text-[var(--text-primary)]">
                            {Math.round(mentor.punctualityScore)}%
                          </p>
                        </div>
                        <div className="px-1">
                          <p className="text-[10px] font-medium tracking-[0.08em] text-[var(--text-muted)] uppercase">
                            {t("โหมดสอน", "Mode")}
                          </p>
                          <p className="mt-1 truncate text-sm font-semibold text-[var(--text-primary)]">
                            {formatShortMode(mentor.preferredMode)}
                          </p>
                        </div>
                      </div>

                      <div className="rmutp-hairline my-4" />
                    </div>
                  </div>

                  {/* Card Footer: Primary Skill Left + Circular Gold Arrow Right */}
                  <div className="flex items-center justify-between gap-3 px-5 pb-5">
                    <div className="min-w-0">
                      <p className="text-[10px] font-medium tracking-[0.1em] text-[var(--text-muted)] uppercase">
                        {t("ทักษะหลัก", "PRIMARY SKILL")}
                      </p>
                      <div className="mt-0.5 flex items-center gap-1.5">
                        <span
                          className="truncate text-sm font-semibold text-[var(--text-primary)]"
                          title={
                            primarySkill
                              ? primarySkill.skillNameTh ||
                                primarySkill.skillName
                              : undefined
                          }
                        >
                          {primarySkill
                            ? lang === "th" && primarySkill.skillNameTh
                              ? primarySkill.skillNameTh
                              : primarySkill.skillName
                            : t("วิทยาการคอมพิวเตอร์", "Computer Science")}
                        </span>
                        {extraSkillCount > 0 && (
                          <span className="shrink-0 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-0.5 text-[10px] font-semibold text-[var(--text-secondary)]">
                            +{extraSkillCount}
                          </span>
                        )}
                      </div>
                    </div>

                    <Link
                      href={
                        mentor.primarySkillSlug
                          ? `/match?skill=${mentor.primarySkillSlug}`
                          : "/match"
                      }
                      aria-label={t(
                        `ดูรายละเอียดและจับคู่กับ ${mentor.displayName}`,
                        `Match with ${mentor.displayName}`
                      )}
                      className="rmutp-circle-arrow inline-flex shrink-0 items-center justify-center"
                    >
                      <ArrowUpRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* =====================================================================
          BAND 5: INTERACTIVE HOTSPOT PLATFORM SHOWCASE (5 CLICKABLE PINS)
         ===================================================================== */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 sm:py-24 lg:px-8">
        {/* 2-Column Editorial Intro */}
        <div className="grid gap-6 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7">
            <p className="rmutp-eyebrow">
              {t(
                "AUTOMATED PLATFORM WORKFLOW • ระบบอัตโนมัติ",
                "AUTOMATED PLATFORM WORKFLOW"
              )}
            </p>
            <h2 className="mt-2.5 text-3xl leading-[1.18] tracking-tight text-[var(--text-primary)] sm:text-4xl">
              <span className="font-light">
                {t("ระบบครบจบในที่เดียว", "All-in-one mentoring,")}
              </span>{" "}
              <span className="font-semibold">
                {t(
                  "ไม่ต้องรอแอดมินอนุมัติทีละคน",
                  "automated without bottlenecks"
                )}
              </span>
            </h2>
          </div>
          <p className="text-sm leading-relaxed text-[var(--text-secondary)] lg:col-span-5">
            {t(
              "คลิกจุดสำรวจทั้ง 5 โมดูลเพื่อดูการทำงานแบบ Rule-Based โปร่งใสทุกขั้นตอน ตั้งแต่ยืนยันอีเมลมหาวิทยาลัย ควิซอนุมัติอัตโนมัติ ไปจนถึงระบบป้องกันการทุจริต",
              "Explore all 5 deterministic modules below — from RMUTP email verification and auto-approved skill quizzes to transparent matching and low-admin moderation."
            )}
          </p>
        </div>

        {/* Mobile Quick Pin Pills */}
        <div className="mt-6 flex flex-wrap gap-2 lg:hidden">
          {hotspots.map((spot) => {
            const active = spot.id === activeHotspot.id;
            return (
              <button
                key={spot.id}
                type="button"
                onClick={() => setActiveHotspotId(spot.id)}
                className={`rounded-full border px-3 py-1.5 text-[11px] font-semibold transition-all ${
                  active
                    ? "rmutp-btn-gold border-transparent"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
                }`}
              >
                {spot.step} • {t(spot.badgeTh, spot.badgeEn)}
              </button>
            );
          })}
        </div>

        {/* Full-Width Rounded Interactive Hotspot Blueprint Canvas */}
        <div className="relative mt-6 min-h-[460px] overflow-hidden rounded-[2rem] border border-[var(--border-strong)] shadow-2xl lg:mt-10 lg:min-h-[540px]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background: isWhitePurple
                ? "radial-gradient(ellipse 75% 60% at 22% 24%, rgba(124,58,237,0.20) 0%, transparent 60%), radial-gradient(ellipse 70% 55% at 80% 30%, rgba(216,186,142,0.28) 0%, transparent 58%), linear-gradient(160deg, #ede6fe 0%, #f6f2ff 52%, #faf8ff 100%)"
                : "radial-gradient(ellipse 75% 60% at 22% 24%, rgba(124,58,237,0.34) 0%, transparent 60%), radial-gradient(ellipse 70% 55% at 80% 30%, rgba(216,186,142,0.20) 0%, transparent 58%), linear-gradient(160deg, #160c30 0%, #100922 52%, #090612 100%)",
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundImage: `linear-gradient(to right, ${
                isWhitePurple
                  ? "rgba(109,40,217,0.08)"
                  : "rgba(234,214,183,0.07)"
              } 1px, transparent 1px), linear-gradient(to bottom, ${
                isWhitePurple
                  ? "rgba(109,40,217,0.08)"
                  : "rgba(234,214,183,0.07)"
              } 1px, transparent 1px)`,
              backgroundSize: "52px 52px",
            }}
          />

          {/* 5 Interactive Circular Hotspot Icon Pins (Desktop Spatial Canvas) */}
          <div className="pointer-events-none absolute inset-0 hidden lg:block">
            {hotspots.map((spot) => {
              const Icon = spot.icon;
              const active = spot.id === activeHotspot.id;
              return (
                <button
                  key={spot.id}
                  type="button"
                  onClick={() => setActiveHotspotId(spot.id)}
                  aria-label={t(spot.titleTh, spot.titleEn)}
                  aria-pressed={active}
                  style={{ left: spot.xPercent, top: spot.yPercent }}
                  className={`pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 transition-all duration-300 ${
                    active ? "z-30 scale-110" : "z-20 hover:scale-110"
                  }`}
                >
                  <span
                    className={`flex h-12 w-12 items-center justify-center rounded-full shadow-xl transition-all ${
                      active
                        ? "bg-gradient-to-br from-[#d8ba8e] to-[#ead6b7] text-[#1a1228] ring-4 ring-[#d8ba8e]/45"
                        : "bg-[#ffffff] text-[#1a1228] ring-4 ring-white/35 hover:ring-[#ead6b7]/60"
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <span
                    className={`mt-2 block whitespace-nowrap rounded-full px-2.5 py-0.5 text-[10px] font-bold tracking-[0.12em] uppercase backdrop-blur-md transition-all ${
                      active
                        ? isWhitePurple
                          ? "bg-[#5b21b6] text-white shadow-md ring-1 ring-white/60"
                          : "bg-[#120c22]/90 text-[#ead6b7] ring-1 ring-[#d8ba8e]/50"
                        : isWhitePurple
                        ? "bg-white/92 text-[#1e1338] shadow-sm ring-1 ring-[#c9b5f5]/70"
                        : "bg-[#120c22]/70 text-white/90"
                    }`}
                  >
                    {spot.step} • {t(spot.badgeTh, spot.badgeEn)}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Adjacent Floating Popover Card (Updates Live on Pin Click) */}
          <div className="pointer-events-none relative z-30 flex min-h-[460px] flex-col justify-end p-5 sm:p-8 lg:ml-auto lg:min-h-[540px] lg:max-w-lg">
            <div
              className={`pointer-events-auto rounded-[1.5rem] border p-6 shadow-2xl backdrop-blur-xl ${
                isWhitePurple
                  ? "border-[var(--border-strong)] bg-white/95 text-[var(--text-primary)]"
                  : "border-white/15 bg-[#0f0a1f]/88 text-[#ffffff]"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`inline-flex items-center gap-2 text-[10px] font-bold tracking-[0.16em] uppercase ${
                    isWhitePurple
                      ? "text-[var(--gold-eyebrow)]"
                      : "text-[#ead6b7]"
                  }`}
                >
                  <activeHotspot.icon className="h-3.5 w-3.5" />
                  <span>
                    {activeHotspot.step} / 05 •{" "}
                    {t(activeHotspot.badgeTh, activeHotspot.badgeEn)}
                  </span>
                </span>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${
                    isWhitePurple
                      ? "border-[var(--border-strong)] bg-[var(--accent-soft)] text-[#5b21b6]"
                      : "border-[#d8ba8e]/40 bg-[#d8ba8e]/15 text-[#f5e7cf]"
                  }`}
                >
                  {t(activeHotspot.metricTh, activeHotspot.metricEn)}
                </span>
              </div>

              <h3
                className={`mt-3 text-xl font-semibold leading-snug ${
                  isWhitePurple ? "text-[var(--text-primary)]" : "text-white"
                }`}
              >
                {t(activeHotspot.titleTh, activeHotspot.titleEn)}
              </h3>
              <p
                className={`mt-2 text-xs leading-relaxed sm:text-sm ${
                  isWhitePurple
                    ? "text-[var(--text-secondary)]"
                    : "text-white/80"
                }`}
              >
                {t(activeHotspot.descTh, activeHotspot.descEn)}
              </p>

              <div
                className={`mt-5 flex items-center justify-between gap-3 border-t pt-4 ${
                  isWhitePurple
                    ? "border-[var(--border-subtle)]"
                    : "border-white/15"
                }`}
              >
                <div className="flex items-center gap-1.5">
                  {hotspots.map((dot) => (
                    <button
                      key={dot.id}
                      type="button"
                      onClick={() => setActiveHotspotId(dot.id)}
                      aria-label={`${dot.step} ${dot.badgeEn}`}
                      className={`h-2 rounded-full transition-all ${
                        dot.id === activeHotspot.id
                          ? isWhitePurple
                            ? "w-6 bg-[#6d28d9]"
                            : "w-6 bg-[#ead6b7]"
                          : isWhitePurple
                          ? "w-2 bg-[var(--border-strong)] hover:bg-[#7c3aed]"
                          : "w-2 bg-white/30 hover:bg-white/60"
                      }`}
                    />
                  ))}
                </div>

                <Link
                  href={activeHotspot.href}
                  className={`group inline-flex items-center gap-2.5 text-xs font-semibold ${
                    isWhitePurple
                      ? "text-[#5b21b6] hover:text-[#4c1d95]"
                      : "text-[#f5e7cf] hover:text-white"
                  }`}
                >
                  <span>{t(activeHotspot.ctaTh, activeHotspot.ctaEn)}</span>
                  <span className="rmutp-circle-arrow inline-flex items-center justify-center">
                    <ArrowUpRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          BAND 6: CORE & PEER SKILL TAXONOMY CARDS (.rmutp-band-alt)
         ===================================================================== */}
      <section className="rmutp-band-alt w-full border-y border-[var(--border-subtle)] py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
            <div>
              <p className="rmutp-eyebrow">
                {t(
                  "STANDARDIZED SKILL TAXONOMY • คลังทักษะมาตรฐาน",
                  "STANDARDIZED SKILL TAXONOMY"
                )}
              </p>
              <h2 className="mt-2.5 text-3xl leading-[1.18] tracking-tight text-[var(--text-primary)] sm:text-4xl">
                <span className="font-light">
                  {t("ทักษะหลักและทักษะเสริม", "Core & peer skill tags")}
                </span>{" "}
                <span className="font-semibold">
                  {t("พร้อมควิซยืนยันสกิล", "with instant verification")}
                </span>
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {/* Filter Pills */}
              <div className="inline-flex rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1">
                {(
                  [
                    { id: "ALL", th: "ทั้งหมด", en: "All" },
                    { id: "CORE", th: "Core Tag", en: "Core Tag" },
                    { id: "PEER", th: "Peer Tag", en: "Peer Tag" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setTaxonomyFilter(tab.id)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all ${
                      taxonomyFilter === tab.id
                        ? "bg-[var(--accent-primary)] text-white shadow-sm"
                        : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {t(tab.th, tab.en)}
                  </button>
                ))}
              </div>

              <Link
                href="/quiz"
                className="group inline-flex items-center gap-2.5 text-xs font-semibold tracking-[0.08em] text-[var(--text-primary)] uppercase"
              >
                <span className="transition-colors group-hover:text-[var(--accent-secondary)]">
                  {t("ศูนย์ทดสอบทั้งหมด", "ALL QUIZZES")}
                </span>
                <span className="rmutp-circle-arrow inline-flex items-center justify-center">
                  <ArrowUpRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </span>
              </Link>
            </div>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {filteredSkillTags.map((tag) => (
              <div
                key={tag.id}
                className="rmutp-card-3d group flex flex-col justify-between rounded-[1.5rem] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-[10px] font-semibold tracking-[0.12em] text-[var(--text-muted)] uppercase">
                      {t(tag.categoryNameTh || tag.categoryName, tag.categoryName)}
                    </span>
                    <span
                      className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-bold tracking-[0.1em] uppercase ${
                        tag.isCore
                          ? "border-[#d8ba8e]/55 bg-[#d8ba8e]/15 text-[var(--text-primary)]"
                          : "border-[var(--border-strong)] bg-[var(--accent-soft)] text-[var(--text-primary)]"
                      }`}
                    >
                      {tag.isCore ? "CORE TAG" : "PEER TAG"}
                    </span>
                  </div>

                  <h3 className="mt-3 text-base font-semibold text-[var(--text-primary)] transition-colors group-hover:text-[var(--accent-secondary)]">
                    {tag.name}
                  </h3>
                  {tag.nameTh && (
                    <p className="mt-0.5 text-xs font-medium text-[var(--gold-eyebrow)]">
                      {tag.nameTh}
                    </p>
                  )}
                  <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                    {tag.description}
                  </p>
                </div>

                <div>
                  <div className="rmutp-hairline my-4" />

                  {/* 3-Column Mini Specs */}
                  <div className="grid grid-cols-3 divide-x divide-[var(--border-subtle)] text-center">
                    <div className="px-1">
                      <p className="text-[10px] text-[var(--text-muted)]">
                        {t("ผู้สอน", "Mentors")}
                      </p>
                      <p className="mt-0.5 text-sm font-semibold tabular-nums text-[var(--text-primary)]">
                        {tag.verifiedMentorCount}
                      </p>
                    </div>
                    <div className="px-1">
                      <p className="text-[10px] text-[var(--text-muted)]">
                        {t("ข้อสอบ", "Bank")}
                      </p>
                      <p className="mt-0.5 text-sm font-semibold tabular-nums text-[var(--text-primary)]">
                        {tag.quizQuestionCount}
                      </p>
                    </div>
                    <div className="px-1">
                      <p className="text-[10px] text-[var(--text-muted)]">
                        {t("อนุมัติ", "Pass")}
                      </p>
                      <p className="mt-0.5 text-sm font-semibold text-[var(--text-primary)]">
                        {tag.quizQuestionCount > 0
                          ? `≥${QUIZ_PASS_THRESHOLD}%`
                          : t("พอร์ต", "Port.")}
                      </p>
                    </div>
                  </div>

                  <div className="rmutp-hairline my-4" />

                  {/* Footer Actions */}
                  <div className="flex items-center justify-between gap-2">
                    <Link
                      href={
                        tag.quizQuestionCount > 0
                          ? `/quiz/${tag.slug}`
                          : `/match?skill=${tag.slug}`
                      }
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)] transition-colors hover:text-[var(--accent-secondary)]"
                    >
                      <BookOpenCheck className="h-3.5 w-3.5" />
                      <span>
                        {tag.quizQuestionCount > 0
                          ? t("ทำควิซยืนยัน", "Take Quiz")
                          : t("จับคู่ด้วยพอร์ต", "Portfolio Match")}
                      </span>
                    </Link>

                    <Link
                      href={`/match?skill=${tag.slug}`}
                      aria-label={t(
                        `ค้นหาผู้สอนทักษะ ${tag.name}`,
                        `Find mentors for ${tag.name}`
                      )}
                      className="rmutp-circle-arrow inline-flex shrink-0 items-center justify-center"
                    >
                      <ArrowUpRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* =====================================================================
          BAND 7: COMMUNITY TRUST & LIVE DB STATS BAND
         ===================================================================== */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 sm:py-24 lg:px-8">
        {/* Internest Reviews-Style Top Bar */}
        <div className="grid gap-8 border-b border-[var(--border-subtle)] pb-10 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-5">
            <p className="rmutp-eyebrow">
              {t(
                "COMMUNITY TRUST & TRANSPARENCY • ความโปร่งใส",
                "COMMUNITY TRUST & TRANSPARENCY"
              )}
            </p>
            <h2 className="mt-2.5 text-3xl leading-[1.18] tracking-tight text-[var(--text-primary)] sm:text-4xl">
              <span className="font-light">
                {t("ความน่าเชื่อถือที่ตรวจสอบได้", "Transparent trust")}
              </span>{" "}
              <span className="font-semibold">
                {t("เพื่อการเรียนรู้จริง", "built for real learning")}
              </span>
            </h2>
          </div>

          {/* Center-Right Large Light Stat Callout + Live DB Stats */}
          <div className="lg:col-span-4">
            <div className="flex items-baseline gap-2.5">
              <span className="text-4xl font-light tracking-tight tabular-nums text-[var(--text-primary)] sm:text-5xl">
                100%
              </span>
              <span className="text-sm font-semibold tracking-[0.08em] text-[var(--gold-eyebrow)] uppercase">
                {t("Rule-Based โปร่งใส", "Rule-Based")}
              </span>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[var(--text-secondary)]">
              <span>
                <strong className="font-semibold text-[var(--text-primary)]">
                  {stats.verifiedMentorsCount}
                </strong>{" "}
                {t("ผู้สอนยืนยันแล้ว", "Verified Mentors")}
              </span>
              <span>•</span>
              <span>
                <strong className="font-semibold text-[var(--text-primary)]">
                  {stats.skillsCount}
                </strong>{" "}
                {t("ทักษะมาตรฐาน", "Skills")}
              </span>
              <span>•</span>
              <span>
                <strong className="font-semibold text-[var(--text-primary)]">
                  {stats.completedSessionsCount}
                </strong>{" "}
                {t("เซสชันสำเร็จ", "Sessions")}
              </span>
              <span>•</span>
              <span>
                <strong className="font-semibold text-[var(--text-primary)]">
                  {stats.qnaPostsCount}
                </strong>{" "}
                {t("กระทู้ Q&A", "Q&A")}
              </span>
            </div>
          </div>

          {/* Right Q&A Link + Circular Gold Arrow */}
          <div className="lg:col-span-3 lg:flex lg:justify-end">
            <Link
              href="/qna"
              className="group inline-flex items-center gap-3 text-xs font-semibold tracking-[0.1em] text-[var(--text-primary)] uppercase"
            >
              <span className="transition-colors group-hover:text-[var(--accent-secondary)]">
                {t("บอร์ดถาม-ตอบ", "COMMUNITY Q&A")}
              </span>
              <span className="rmutp-circle-arrow inline-flex items-center justify-center">
                <ArrowUpRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </span>
            </Link>
          </div>
        </div>

        {/* 3 Crisp Editorial Cards Explaining 3-Tier Trust, Anti-Farming & Learning-Only Pledge */}
        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {/* Card 1: 3-Tier Trust */}
          <div className="rmutp-card-3d flex flex-col justify-between rounded-[1.5rem] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
            <div>
              <div className="flex items-center justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl border border-emerald-200 bg-emerald-50 text-emerald-700">
                  <ShieldCheck className="h-5 w-5" />
                </span>
                <span className="text-[10px] font-bold tracking-[0.14em] text-[var(--text-muted)] uppercase">
                  01 • TRUST TIERS
                </span>
              </div>
              <h3 className="mt-4 text-lg font-semibold text-[var(--text-primary)]">
                {t("ความน่าเชื่อถือ 3 ระดับชัดเจน", "3-Tier Skill Verification")}
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                {t(
                  "แยกแยะระดับการยืนยันสกิลอย่างยุติธรรมโดยไม่ต้องรออนุมัติด้วยมือ: ตั้งแต่ Portfolio-Declared, Quiz-Verified จนถึง Peer-Proven จากรีวิวและความตรงต่อเวลาจริง",
                  "Every mentor badge reflects deterministic evidence — from Portfolio-Declared and Quiz-Verified to Peer-Proven through completed sessions and punctuality."
                )}
              </p>
            </div>
            <div className="mt-5 flex flex-wrap gap-1.5 border-t border-[var(--border-subtle)] pt-4">
              <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                PEER-PROVEN
              </span>
              <span className="rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-[10px] font-semibold text-teal-700">
                QUIZ-VERIFIED
              </span>
              <span className="rounded-full border border-[var(--border-strong)] bg-[var(--accent-soft)] px-2.5 py-0.5 text-[10px] font-semibold text-[var(--text-primary)]">
                PORTFOLIO
              </span>
            </div>
          </div>

          {/* Card 2: Anti-Farming Quiz Integrity */}
          <div className="rmutp-card-3d flex flex-col justify-between rounded-[1.5rem] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
            <div>
              <div className="flex items-center justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl border border-[#d8ba8e]/45 bg-[#d8ba8e]/15 text-[#b89460]">
                  <Award className="h-5 w-5" />
                </span>
                <span className="text-[10px] font-bold tracking-[0.14em] text-[var(--text-muted)] uppercase">
                  02 • ANTI-FARMING
                </span>
              </div>
              <h3 className="mt-4 text-lg font-semibold text-[var(--text-primary)]">
                {t("ป้องกันการปั่นคะแนนแบบทดสอบ", "Server-Enforced Anti-Farming")}
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                {t(
                  `สุ่มข้อสอบ ${quizQuestionsPerAttempt} ข้อจากคลัง ${displayBankCount} ข้อ (สำรอง ${displayReserveCount} ข้อ) ล็อกเวลา ${quizTimeMinutes} นาทีบน Server ไม่ผ่านครบ ${QUIZ_MAX_FAILED_ATTEMPTS_PER_WINDOW} ครั้งใน 24 ชม. ติด Cooldown ${QUIZ_COOLDOWN_HOURS} ชม. และซ่อนเฉลยเมื่อไม่ผ่าน`,
                  `Randomizes ${quizQuestionsPerAttempt} questions from a ${displayBankCount}-question bank (${displayReserveCount} reserve) with a ${quizTimeMinutes}-min server timer, ${QUIZ_COOLDOWN_HOURS}h cooldown after ${QUIZ_MAX_FAILED_ATTEMPTS_PER_WINDOW} failed attempts, and hidden answers on failure.`
                )}
              </p>
            </div>
            <div className="mt-5 flex items-center justify-between border-t border-[var(--border-subtle)] pt-4 text-[11px] font-medium text-[var(--text-muted)]">
              <span>
                {quizQuestionsPerAttempt} Qs / {displayBankCount} Bank
              </span>
              <span className="font-semibold text-[var(--text-primary)]">
                {quizTimeMinutes} {t("นาที", "min")} • ≥{QUIZ_PASS_THRESHOLD}%
              </span>
            </div>
          </div>

          {/* Card 3: Learning-Only Academic Integrity Pledge */}
          <div className="rmutp-card-3d flex flex-col justify-between rounded-[1.5rem] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
            <div>
              <div className="flex items-center justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl border border-[var(--border-strong)] bg-[var(--accent-soft)] text-[var(--accent-secondary)]">
                  <GraduationCap className="h-5 w-5" />
                </span>
                <span className="text-[10px] font-bold tracking-[0.14em] text-[var(--text-muted)] uppercase">
                  03 • LEARNING-ONLY
                </span>
              </div>
              <h3 className="mt-4 text-lg font-semibold text-[var(--text-primary)]">
                {t("คำปฏิญาณความซื่อสัตย์ทางวิชาการ", "Academic Integrity Pledge")}
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                {t(
                  "RMUTP Sci-ExchengeSkill มีไว้เพื่อการแลกเปลี่ยนความรู้และแนะแนวร่วมกันเท่านั้น ห้ามรับจ้างทำการบ้านหรือทุจริตสอบทุกกรณี พร้อมระบบ Auto-Flag ตรวจสอบอัตโนมัติ",
                  ACADEMIC_INTEGRITY_PLEDGE
                )}
              </p>
            </div>
            <div className="mt-5 flex items-center justify-between border-t border-[var(--border-subtle)] pt-4 text-[11px]">
              <span className="inline-flex items-center gap-1.5 font-medium text-[var(--text-secondary)]">
                <MessageSquareText className="h-3.5 w-3.5 text-[var(--accent-secondary)]" />
                <span>{t("ถาม-ตอบอย่างสร้างสรรค์", "Constructive Q&A")}</span>
              </span>
              <Link
                href="/qna"
                className="font-semibold text-[var(--accent-secondary)] hover:underline"
              >
                {t("อ่านกระทู้ →", "Visit Q&A →")}
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          BAND 8: PRE-FOOTER FULL-BLEED TWILIGHT CTA BANNER
         ===================================================================== */}
      <section
        className={`relative flex min-h-[430px] w-full items-center overflow-hidden sm:min-h-[470px] ${
          isWhitePurple ? "border-t border-[var(--border-subtle)]" : ""
        }`}
      >
        {/* Theme-Aware Architectural Twilight Backdrop */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background: isWhitePurple
              ? "radial-gradient(ellipse 75% 70% at 85% 20%, rgba(216,186,142,0.28) 0%, transparent 58%), radial-gradient(ellipse 70% 65% at 15% 80%, rgba(124,58,237,0.16) 0%, transparent 60%), linear-gradient(135deg, #faf8ff 0%, #f1eaff 52%, #f8f4ff 100%)"
              : "radial-gradient(ellipse 75% 70% at 85% 20%, rgba(216,186,142,0.20) 0%, transparent 58%), radial-gradient(ellipse 70% 65% at 15% 80%, rgba(124,58,237,0.34) 0%, transparent 60%), linear-gradient(135deg, #0b0618 0%, #190e36 52%, #0c0719 100%)",
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage: `linear-gradient(to right, ${
              isWhitePurple
                ? "rgba(109,40,217,0.05)"
                : "rgba(234,214,183,0.05)"
            } 1px, transparent 1px), linear-gradient(to bottom, ${
              isWhitePurple
                ? "rgba(109,40,217,0.05)"
                : "rgba(234,214,183,0.05)"
            } 1px, transparent 1px)`,
            backgroundSize: "60px 60px",
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#d8ba8e]/65 to-transparent"
        />

        <div className="relative z-10 mx-auto w-full max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
          <div className="grid gap-8 lg:grid-cols-12 lg:items-end">
            {/* Left: Large Two-Weight Headline */}
            <div className="lg:col-span-7">
              <div
                className={`inline-flex items-center gap-2 text-[11px] font-semibold tracking-[0.16em] uppercase ${
                  isWhitePurple
                    ? "text-[var(--gold-eyebrow)]"
                    : "text-[#ead6b7]"
                }`}
              >
                <GraduationCap className="h-3.5 w-3.5" />
                <span>
                  {t(
                    `${BRAND_NAME} • คณะวิทยาศาสตร์และเทคโนโลยี มทร.พระนคร`,
                    `${BRAND_NAME} • RMUTP Faculty of Science & Technology`
                  )}
                </span>
              </div>
              <h2
                className={`mt-4 text-3xl leading-[1.15] tracking-tight sm:text-5xl ${
                  isWhitePurple ? "text-[var(--text-primary)]" : "text-[#ffffff]"
                }`}
              >
                <span
                  className={`block font-light ${
                    isWhitePurple ? "text-[var(--text-primary)]" : "text-white/95"
                  }`}
                >
                  {t("พร้อมแลกเปลี่ยน", "Ready to exchange")}
                </span>
                <span
                  className={`mt-1 block font-semibold ${
                    isWhitePurple ? "text-[#5b21b6]" : "text-[#ffffff]"
                  }`}
                >
                  {t("ความรู้หรือยัง?", "skills with RMUTP peers?")}
                </span>
              </h2>
            </div>

            {/* Mid-Right: Concise Subcopy & Gold CTA */}
            <div className="lg:col-span-5">
              <p
                className={`text-sm leading-relaxed sm:text-base ${
                  isWhitePurple
                    ? "text-[var(--text-secondary)]"
                    : "text-white/80"
                }`}
              >
                {t(
                  "เริ่มต้นด้วยอีเมล @mail.rmutp.ac.th หรือ @rmutp.ac.th ยืนยันสกิลแรกของคุณ หรือจับคู่พี่ติวเตอร์ที่ว่างตรงกันได้ทันทีในไม่กี่นาที",
                  "Sign in with your @mail.rmutp.ac.th or @rmutp.ac.th email to verify your first skill badge or match with a compatible CS mentor tonight."
                )}
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3.5">
                <Link
                  href={isLoggedIn ? "/match" : "/register"}
                  className="rmutp-btn-gold inline-flex items-center gap-2 rounded-full px-7 py-3.5 text-xs font-bold tracking-[0.12em] uppercase shadow-xl"
                >
                  <span>
                    {isLoggedIn
                      ? t("เริ่มจับคู่ติวเตอร์เลย", "Start Matching Mentors")
                      : t(
                          "เริ่มใช้งาน / สมัครด้วยอีเมล RMUTP",
                          "Get Started with RMUTP Email"
                        )}
                  </span>
                  <ArrowUpRight className="h-4 w-4" />
                </Link>

                <Link
                  href={isLoggedIn ? "/quiz" : "/match"}
                  className={`inline-flex items-center gap-2 rounded-full border px-6 py-3.5 text-xs font-semibold tracking-[0.08em] uppercase backdrop-blur-md transition-colors ${
                    isWhitePurple
                      ? "border-[var(--border-strong)] bg-white/90 text-[#4c1d95] shadow-sm hover:border-[#6d28d9] hover:bg-white"
                      : "border-white/30 bg-[#120c22]/55 text-[#ffffff] hover:border-[#ead6b7] hover:bg-[#120c22]/80"
                  }`}
                >
                  <span>
                    {isLoggedIn
                      ? t("ทดสอบยืนยันสกิล", "Verify a Skill")
                      : t("สำรวจผู้สอนทั้งหมด", "Browse Mentors")}
                  </span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
