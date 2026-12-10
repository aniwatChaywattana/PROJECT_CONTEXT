"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  GitMerge,
  Layers,
  Lightbulb,
  LogIn,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Tag,
  ThumbsUp,
  Users,
} from "lucide-react";
import { usePreferences } from "@/components/PreferencesProvider";
import { detectsHomeworkForHireText } from "@/lib/rules";
import {
  SKILL_REQUEST_ADMIN_THRESHOLD,
  fuzzyMatchRequests,
  fuzzyMatchSkills,
  type FuzzyMatchKind,
  type FuzzySkillCandidate,
  type FuzzySkillMatch,
} from "@/lib/skills";

interface SkillTagSummary {
  id: string;
  categoryId: string;
  slug: string;
  name: string;
  nameTh: string | null;
  description: string;
  isCore: boolean;
  verifiedMentorCount: number;
  quizQuestionCount: number;
  subtopicPresets?: string[];
}

interface SkillCategorySummary {
  id: string;
  slug: string;
  name: string;
  nameTh: string | null;
  description: string;
  sortOrder: number;
  skills: SkillTagSummary[];
}

interface SkillRequestItem {
  id: string;
  normalizedSlug: string;
  displayName: string;
  nameTh: string | null;
  categoryId: string;
  category: {
    id: string;
    slug: string;
    name: string;
    nameTh: string | null;
  };
  description: string;
  requestCount: number;
  status: "PENDING" | "APPROVED" | "MERGED" | "REJECTED";
  mergedSkillTagId: string | null;
  createdAt: string;
  updatedAt: string;
  hasVoted: boolean;
  thresholdReached: boolean;
}

interface MatchedExistingTag {
  id: string;
  slug: string;
  name: string;
  nameTh: string | null;
}

interface ServerFuzzyRequestSuggestion {
  id: string;
  normalizedSlug: string;
  displayName: string;
  nameTh: string | null;
  categoryId: string;
  category: {
    id: string;
    slug: string;
    name: string;
    nameTh: string | null;
  };
  description: string;
  requestCount: number;
  status: "PENDING" | "APPROVED" | "MERGED" | "REJECTED";
  hasVoted: boolean;
  thresholdReached: boolean;
  distance: number;
  matchKind: FuzzyMatchKind;
  matchedTerm: string;
}

const MATCH_KIND_PRIORITY: Record<FuzzyMatchKind, number> = {
  EXACT: 0,
  ALIAS: 1,
  PREFIX: 2,
  SUBSTRING: 3,
  FUZZY: 4,
};

function formatFuzzyMatchBadge(
  matchKind: FuzzyMatchKind,
  distance: number,
  matchedTerm: string,
  t: (th: string, en: string) => string
): string {
  switch (matchKind) {
    case "EXACT":
      return t("ตรงชื่อเดิม", "Exact match");
    case "ALIAS":
      return t(`ตรงคำพ้อง • ${matchedTerm}`, `Alias • ${matchedTerm}`);
    case "PREFIX":
      return t(`ขึ้นต้นตรงกัน • ${matchedTerm}`, `Prefix • ${matchedTerm}`);
    case "SUBSTRING":
      return t(`คำคล้ายกัน • ${matchedTerm}`, `Similar • ${matchedTerm}`);
    case "FUZZY":
    default:
      return t(
        `ต่าง ${distance} ตัวอักษร • ${matchedTerm}`,
        `${distance} ${distance === 1 ? "char" : "chars"} diff • ${matchedTerm}`
      );
  }
}

type BoardTab = "PENDING" | "RESOLVED";

export default function RequestSkillPage() {
  const { lang, theme, t } = usePreferences();
  const isWhitePurple = theme === "white-purple";

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);

  const [categories, setCategories] = useState<SkillCategorySummary[]>([]);
  const [requests, setRequests] = useState<SkillRequestItem[]>([]);
  const [demandThreshold, setDemandThreshold] = useState<number>(
    SKILL_REQUEST_ADMIN_THRESHOLD
  );

  // Proposal form state
  const [displayName, setDisplayName] = useState("");
  const [nameTh, setNameTh] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);
  const [requiresAuthPrompt, setRequiresAuthPrompt] = useState(false);
  const [matchedTagHint, setMatchedTagHint] = useState<{
    tag: MatchedExistingTag;
    message: string;
  } | null>(null);
  const [serverConfirmation, setServerConfirmation] = useState<{
    message: string;
    fuzzySkillSuggestions: FuzzySkillMatch[];
    fuzzyRequestSuggestions: ServerFuzzyRequestSuggestion[];
  } | null>(null);

  // Voting board state
  const [activeTab, setActiveTab] = useState<BoardTab>("PENDING");
  const [searchQuery, setSearchQuery] = useState("");
  const [votingId, setVotingId] = useState<string | null>(null);
  const [boardFeedback, setBoardFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const fetchAllData = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setLoadError(null);

    try {
      const [skillsRes, requestsRes, meRes] = await Promise.all([
        fetch("/api/skills", { cache: "no-store" }),
        fetch("/api/skills/requests", { cache: "no-store" }),
        fetch("/api/auth/me", { cache: "no-store" }),
      ]);

      if (!skillsRes.ok || !requestsRes.ok) {
        const errPayload = (await (
          !skillsRes.ok ? skillsRes : requestsRes
        )
          .json()
          .catch(() => ({}))) as { error?: string };
        throw new Error(
          errPayload.error || "Unable to load skills and requests."
        );
      }

      const skillsPayload = (await skillsRes.json()) as {
        categories?: SkillCategorySummary[];
        demandThreshold?: number;
      };
      const requestsPayload = (await requestsRes.json()) as {
        requests?: SkillRequestItem[];
        demandThreshold?: number;
      };

      const loadedCategories = skillsPayload.categories ?? [];
      setCategories(loadedCategories);
      if (loadedCategories.length > 0) {
        setCategoryId((prev) => prev || loadedCategories[0].id);
      }

      setRequests(requestsPayload.requests ?? []);
      const threshold =
        requestsPayload.demandThreshold ??
        skillsPayload.demandThreshold ??
        SKILL_REQUEST_ADMIN_THRESHOLD;
      setDemandThreshold(threshold);

      if (meRes.ok) {
        const meData = (await meRes.json()) as { user?: { id: string } | null };
        setIsAuthenticated(Boolean(meData.user));
      } else {
        setIsAuthenticated(false);
      }
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : "เกิดข้อผิดพลาดในการโหลดข้อมูลทักษะ"
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void fetchAllData(false);
  }, [fetchAllData]);

  // Prefill skill name from optional ?q= query param (e.g. arriving from /match)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const prefill = params.get("q")?.trim();
    if (prefill) {
      setDisplayName((prev) => prev || prefill.slice(0, 80));
    }
  }, []);

  const refreshRequestsOnly = useCallback(async () => {
    try {
      const res = await fetch("/api/skills/requests", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as {
        requests?: SkillRequestItem[];
        demandThreshold?: number;
      };
      setRequests(data.requests ?? []);
      if (typeof data.demandThreshold === "number") {
        setDemandThreshold(data.demandThreshold);
      }
    } catch {
      // Keep current list if background refresh fails
    }
  }, []);

  const pendingRequests = useMemo(
    () => requests.filter((req) => req.status === "PENDING"),
    [requests]
  );

  const resolvedRequests = useMemo(
    () =>
      requests.filter(
        (req) => req.status === "APPROVED" || req.status === "MERGED"
      ),
    [requests]
  );

  const filteredRequests = useMemo(() => {
    const source = activeTab === "PENDING" ? pendingRequests : resolvedRequests;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return source;
    return source.filter((req) => {
      const hay = [
        req.displayName,
        req.nameTh ?? "",
        req.description,
        req.category.name,
        req.category.nameTh ?? "",
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [activeTab, pendingRequests, resolvedRequests, searchQuery]);

  const allTagsById = useMemo(() => {
    const map = new Map<string, SkillTagSummary>();
    for (const cat of categories) {
      for (const skill of cat.skills) {
        map.set(skill.id, skill);
      }
    }
    return map;
  }, [categories]);

  const allSkillCandidates = useMemo<FuzzySkillCandidate[]>(() => {
    const candidates: FuzzySkillCandidate[] = [];
    for (const cat of categories) {
      for (const skill of cat.skills) {
        candidates.push({
          id: skill.id,
          slug: skill.slug,
          name: skill.name,
          nameTh: skill.nameTh,
          isCore: skill.isCore,
          subtopics: skill.subtopicPresets,
        });
      }
    }
    return candidates;
  }, [categories]);

  const liveFuzzySkills = useMemo<FuzzySkillMatch[]>(() => {
    const qEn = displayName.trim();
    const qTh = nameTh.trim();
    if (qEn.length < 2 && qTh.length < 2) return [];
    if (allSkillCandidates.length === 0) return [];

    const combined: FuzzySkillMatch[] = [
      ...(qEn.length >= 2
        ? fuzzyMatchSkills(qEn, allSkillCandidates, {
            maxDistance: 2,
            limit: 3,
          })
        : []),
      ...(qTh.length >= 2
        ? fuzzyMatchSkills(qTh, allSkillCandidates, {
            maxDistance: 2,
            limit: 3,
          })
        : []),
    ];

    const bestBySlug = new Map<string, FuzzySkillMatch>();
    for (const match of combined) {
      const existing = bestBySlug.get(match.slug);
      if (
        !existing ||
        match.score > existing.score ||
        (match.score === existing.score && match.distance < existing.distance)
      ) {
        bestBySlug.set(match.slug, match);
      }
    }

    return Array.from(bestBySlug.values())
      .sort(
        (a, b) =>
          b.score - a.score ||
          a.distance - b.distance ||
          a.slug.localeCompare(b.slug)
      )
      .slice(0, 3);
  }, [displayName, nameTh, allSkillCandidates]);

  const liveFuzzyRequests = useMemo(() => {
    const qEn = displayName.trim();
    const qTh = nameTh.trim();
    if (qEn.length < 2 && qTh.length < 2) return [];
    if (pendingRequests.length === 0) return [];

    const combined = [
      ...(qEn.length >= 2
        ? fuzzyMatchRequests(qEn, pendingRequests, {
            maxDistance: 2,
            limit: 3,
          })
        : []),
      ...(qTh.length >= 2
        ? fuzzyMatchRequests(qTh, pendingRequests, {
            maxDistance: 2,
            limit: 3,
          })
        : []),
    ];

    const bestById = new Map<string, (typeof combined)[number]>();
    for (const match of combined) {
      const existing = bestById.get(match.item.id);
      if (
        !existing ||
        MATCH_KIND_PRIORITY[match.matchKind] <
          MATCH_KIND_PRIORITY[existing.matchKind] ||
        (match.matchKind === existing.matchKind &&
          match.distance < existing.distance)
      ) {
        bestById.set(match.item.id, match);
      }
    }

    return Array.from(bestById.values())
      .sort(
        (a, b) =>
          MATCH_KIND_PRIORITY[a.matchKind] -
            MATCH_KIND_PRIORITY[b.matchKind] ||
          a.distance - b.distance ||
          b.item.requestCount - a.item.requestCount
      )
      .slice(0, 3);
  }, [displayName, nameTh, pendingRequests]);

  const requestsById = useMemo(() => {
    const map = new Map<string, SkillRequestItem>();
    for (const req of requests) {
      map.set(req.id, req);
    }
    return map;
  }, [requests]);

  const homeworkIntegrityWarning = useMemo(
    () =>
      detectsHomeworkForHireText(
        `${displayName} ${nameTh} ${description}`.trim()
      ),
    [displayName, nameTh, description]
  );

  const submitSkillProposal = async (forceCreate = false) => {
    setSubmitting(true);
    setFormError(null);
    setFormSuccess(null);
    setRequiresAuthPrompt(false);
    setMatchedTagHint(null);
    setServerConfirmation(null);

    try {
      const res = await fetch("/api/skills/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: displayName.trim(),
          nameTh: nameTh.trim() || undefined,
          categoryId,
          description: description.trim() || undefined,
          ...(forceCreate ? { forceCreate: true } : {}),
        }),
      });

      const payload = (await res.json().catch(() => ({}))) as {
        error?: string;
        matchedExistingTag?: MatchedExistingTag;
        requiresConfirmation?: boolean;
        fuzzySkillSuggestions?: FuzzySkillMatch[];
        fuzzyRequestSuggestions?: ServerFuzzyRequestSuggestion[];
        message?: string;
        request?: SkillRequestItem;
        thresholdReached?: boolean;
      };

      if (res.status === 401) {
        setIsAuthenticated(false);
        setRequiresAuthPrompt(true);
        setFormError(
          payload.error ||
            t(
              "กรุณาเข้าสู่ระบบก่อนเสนอหรือโหวตทักษะใหม่",
              "Please log in before proposing or voting on new skills."
            )
        );
        return;
      }

      if (!res.ok) {
        setFormError(
          payload.error ||
            t(
              "ไม่สามารถส่งคำขอเพิ่มทักษะได้ กรุณาตรวจสอบข้อมูลอีกครั้ง",
              "Unable to submit skill request. Please verify your input."
            )
        );
        return;
      }

      if (payload.matchedExistingTag) {
        setMatchedTagHint({
          tag: payload.matchedExistingTag,
          message:
            payload.message ||
            t(
              "ทักษะนี้มีอยู่ในหมวดมาตรฐานแล้ว สามารถเลือกใช้งานหรือระบุเป็นหัวข้อย่อย (Sub-topic) ในโปรไฟล์ได้ทันที",
              "This skill already maps to an existing standardized category. You can use it immediately or add it as a sub-topic in your profile."
            ),
        });
        return;
      }

      if (payload.requiresConfirmation) {
        setServerConfirmation({
          message:
            payload.message ||
            t(
              "พบทักษะหรือคำขอที่สะกดใกล้เคียงในระบบ (Levenshtein Fuzzy Match) คุณหมายถึงรายการด้านล่างนี้หรือไม่?",
              "Close matches were found in the system (Levenshtein Fuzzy Match). Did you mean one of the items below?"
            ),
          fuzzySkillSuggestions: payload.fuzzySkillSuggestions ?? [],
          fuzzyRequestSuggestions: payload.fuzzyRequestSuggestions ?? [],
        });
        return;
      }

      const createdName = payload.request?.displayName || displayName.trim();
      setDisplayName("");
      setNameTh("");
      setDescription("");
      setActiveTab("PENDING");
      await refreshRequestsOnly();

      setFormSuccess(
        payload.thresholdReached
          ? t(
              `ส่งคำขอ "${createdName}" แล้ว — ครบ ${demandThreshold} โหวตและพร้อมส่งให้แอดมินพิจารณา!`,
              `Proposed "${createdName}" — reached ${demandThreshold} votes and ready for Admin review!`
            )
          : t(
              `บันทึกคำขอ "${createdName}" พร้อมโหวต +1 เรียบร้อยแล้ว`,
              `Proposed "${createdName}" and added your +1 vote!`
            )
      );
    } catch {
      setFormError(
        t(
          "เกิดข้อผิดพลาดในการเชื่อมต่อ กรุณาลองใหม่อีกครั้ง",
          "Network error while submitting skill request."
        )
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleProposeSkill = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitSkillProposal(false);
  };

  const handleToggleVote = async (requestId: string) => {
    setVotingId(requestId);
    setBoardFeedback(null);
    setRequiresAuthPrompt(false);

    try {
      const res = await fetch("/api/skills/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestId, action: "TOGGLE_VOTE" }),
      });

      const payload = (await res.json().catch(() => ({}))) as {
        error?: string;
        voted?: boolean;
        requestCount?: number;
        thresholdReached?: boolean;
      };

      if (res.status === 401) {
        setIsAuthenticated(false);
        setRequiresAuthPrompt(true);
        setBoardFeedback({
          type: "error",
          message:
            payload.error ||
            t(
              "กรุณาเข้าสู่ระบบก่อนกดโหวตทักษะ",
              "Please log in before voting for a skill request."
            ),
        });
        return;
      }

      if (!res.ok) {
        setBoardFeedback({
          type: "error",
          message:
            payload.error ||
            t("ไม่สามารถอัปเดตโหวตได้", "Unable to update vote."),
        });
        return;
      }

      await refreshRequestsOnly();
      setBoardFeedback({
        type: "success",
        message: payload.voted
          ? payload.thresholdReached
            ? t(
                `โหวตสำเร็จ (${payload.requestCount}/${demandThreshold}) — พร้อมส่งให้แอดมินพิจารณาแล้ว!`,
                `Vote recorded (${payload.requestCount}/${demandThreshold}) — ready for Admin review!`
              )
            : t(
                `โหวต +1 สำเร็จ (${payload.requestCount}/${demandThreshold})`,
                `+1 Vote recorded (${payload.requestCount}/${demandThreshold})`
              )
          : t("ยกเลิกโหวตเรียบร้อยแล้ว", "Vote removed."),
      });
    } catch {
      setBoardFeedback({
        type: "error",
        message: t(
          "เกิดข้อผิดพลาดในการส่งคะแนนโหวต",
          "Network error while updating vote."
        ),
      });
    } finally {
      setVotingId(null);
    }
  };

  const readyForAdminCount = useMemo(
    () =>
      pendingRequests.filter(
        (req) => req.thresholdReached || req.requestCount >= demandThreshold
      ).length,
    [pendingRequests, demandThreshold]
  );

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      {/* Unified Editorial Hero Banner */}
      <section
        className={`rmutp-banner-pop relative overflow-hidden rounded-3xl border shadow-[var(--card-shadow)] ${
          isWhitePurple
            ? "border-[var(--border-strong)]"
            : "border-[#d8ba8e]/25"
        }`}
      >
        {/* Background Twilight Lounge Photo & Dual-Theme Atmospheric Scrim */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          <img
            src="/images/twilight-lounge.jpg"
            alt=""
            className="h-full w-full scale-[1.02] object-cover object-center"
          />
          {isWhitePurple ? (
            <>
              <div className="absolute inset-0 bg-gradient-to-tr from-[#faf8ff]/95 via-[#f3ecff]/88 to-[#ede6fe]/80" />
              <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(109,40,217,0.12)_0%,rgba(250,248,255,0.28)_68%)]" />
            </>
          ) : (
            <>
              <div className="absolute inset-0 bg-gradient-to-tr from-[#080511]/94 via-[#130b26]/78 to-[#0b0718]/58" />
              <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(124,58,237,0.18)_0%,rgba(9,6,18,0.48)_70%)]" />
            </>
          )}
          <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#d8ba8e]/65 to-transparent" />
        </div>

        <div className="relative z-10 flex flex-col gap-6 p-6 sm:p-9 lg:flex-row lg:items-end lg:justify-between lg:p-10">
          <div className="max-w-3xl">
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className={`rmutp-eyebrow inline-flex items-center gap-1.5 ${
                  isWhitePurple ? "" : "!text-[#ead6b7]"
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>
                  {t(
                    "DEMAND-TRIGGERED SKILL EXPANSION • TWO-TIER SKILLS",
                    "DEMAND-TRIGGERED SKILL EXPANSION • COMMUNITY GOVERNANCE"
                  )}
                </span>
              </span>
              <div className="rmutp-btn-gold rmutp-float inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-bold shadow-sm">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>
                  {t(
                    `≥ ${demandThreshold} โหวต → Admin`,
                    `≥ ${demandThreshold} Votes → Admin`
                  )}
                </span>
              </div>
            </div>
            <h1
              className={`rmutp-heading-editorial mt-3.5 text-3xl sm:text-4xl lg:text-[2.65rem] ${
                isWhitePurple ? "text-[var(--text-primary)]" : "text-[#ffffff]"
              }`}
            >
              <span
                className={`font-light ${
                  isWhitePurple ? "text-[var(--text-primary)]" : "text-white/95"
                }`}
              >
                {t("เสนอทักษะใหม่ & ", "Request & Vote on ")}
              </span>
              <span
                className={`font-semibold ${
                  isWhitePurple ? "text-[#5b21b6]" : "text-[#ffffff]"
                }`}
              >
                {t("ร่วมโหวตเพิ่มหมวดหมู่ทักษะ", "New Skill Categories")}
              </span>
            </h1>
            <p
              className={`mt-3 text-sm leading-relaxed ${
                isWhitePurple
                  ? "text-[var(--text-secondary)]"
                  : "text-white/80"
              }`}
            >
              {t(
                `เพื่อรักษาความแม่นยำในการจับคู่และแบบทดสอบยืนยันความรู้ ระบบใช้ทักษะมาตรฐาน 2 ระดับ — หากหัวข้อย่อยยังไม่มีในหมวดหลัก คุณสามารถเสนอหรือโหวตให้ครบ ${demandThreshold} เสียง เพื่อส่งให้แอดมินเปิดเป็นทักษะใหม่พร้อมคลังข้อสอบได้ทันที`,
                `To keep mentor matching and skill quizzes accurate, we use a Two-Tier Skills system. Propose a new category tag or vote on peer requests — once a request reaches ${demandThreshold} votes, it enters Admin review.`
              )}
            </p>
          </div>

          <div className="grid shrink-0 grid-cols-3 gap-2.5 sm:min-w-[340px]">
            <div
              className={`rmutp-card-3d rounded-2xl border p-3.5 text-center backdrop-blur-md ${
                isWhitePurple
                  ? "border-[var(--border-strong)] bg-white/88"
                  : "border-white/15 bg-[#120c22]/76"
              }`}
            >
              <div
                className={`text-xl font-semibold tabular-nums ${
                  isWhitePurple ? "text-[var(--text-primary)]" : "text-white"
                }`}
              >
                {pendingRequests.length}
              </div>
              <div
                className={`mt-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                  isWhitePurple ? "text-[var(--text-muted)]" : "text-white/65"
                }`}
              >
                {t("กำลังเปิดโหวต", "Open Voting")}
              </div>
            </div>
            <div
              className={`rmutp-card-3d rounded-2xl border p-3.5 text-center backdrop-blur-md ${
                isWhitePurple
                  ? "border-[#b89460]/55 bg-white/90"
                  : "border-[#d8ba8e]/45 bg-[#120c22]/80"
              }`}
            >
              <div
                className={`text-xl font-semibold tabular-nums ${
                  isWhitePurple ? "text-[#9a743f]" : "text-[#ead6b7]"
                }`}
              >
                {readyForAdminCount}
              </div>
              <div
                className={`mt-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                  isWhitePurple ? "text-[var(--text-muted)]" : "text-white/65"
                }`}
              >
                {t("พร้อมส่งแอดมิน", "Ready for Admin")}
              </div>
            </div>
            <div
              className={`rmutp-card-3d rounded-2xl border p-3.5 text-center backdrop-blur-md ${
                isWhitePurple
                  ? "border-[var(--border-strong)] bg-white/88"
                  : "border-white/15 bg-[#120c22]/76"
              }`}
            >
              <div
                className={`text-xl font-semibold tabular-nums ${
                  isWhitePurple ? "text-[#6d28d9]" : "text-violet-300"
                }`}
              >
                {resolvedRequests.length}
              </div>
              <div
                className={`mt-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                  isWhitePurple ? "text-[var(--text-muted)]" : "text-white/65"
                }`}
              >
                {t("อนุมัติแล้ว", "Approved")}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Two-Tier Skills Guide */}
      <section className="grid gap-4 md:grid-cols-2">
        <div className="rmutp-card-3d group rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-secondary)] transition-transform group-hover:scale-105 group-hover:-rotate-3">
              <Tag className="h-4 w-4" />
            </span>
            <div className="flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-bold text-[var(--text-primary)]">
                  {t(
                    "ระดับที่ 2: ระบุเป็นหัวข้อย่อย (Sub-topic) ในโปรไฟล์",
                    "Tier 2: Add Sub-topics Directly in Profile"
                  )}
                </h2>
                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                  {t("ใช้งานได้ทันที", "Instant")}
                </span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                {t(
                  "ถ้าเป็นเฟรมเวิร์กหรือเครื่องมือที่อยู่ใต้หมวดหมู่หลักที่มีอยู่แล้ว (เช่น Next.js / Tailwind ใต้ Web Development, Figma ใต้ UX/UI หรือ Python ใต้ Programming) สามารถไปเลือกหมวดหลักและพิมพ์ Sub-topic ในหน้าโปรไฟล์ได้เลย ไม่ต้องรออนุมัติ",
                  "If your topic belongs under an existing standardized category (e.g., Next.js under Web Development, Figma under UX/UI, Python under Programming), select that skill in your profile and add it as a Sub-topic immediately."
                )}
              </p>
              <div className="mt-3">
                <Link
                  href="/profile#learn-skills-section"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-secondary)] hover:underline"
                >
                  <span>
                    {t(
                      "ไปตั้งค่า Sub-topic ในหน้าโปรไฟล์",
                      "Set Sub-topics in Profile"
                    )}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                </Link>
              </div>
            </div>
          </div>
        </div>

        <div className="rmutp-card-3d group rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-5">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-primary)] text-white shadow-sm shadow-violet-600/25 transition-transform group-hover:scale-105 group-hover:-rotate-3">
              <Layers className="h-4 w-4" />
            </span>
            <div className="flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-bold text-[var(--text-primary)]">
                  {t(
                    `ระดับที่ 1: เสนอแท็กทักษะใหม่ (≥ ${demandThreshold} โหวต)`,
                    `Tier 1: Propose a New Category Tag (≥ ${demandThreshold} Votes)`
                  )}
                </h2>
                <span className="rounded-full border border-[var(--border-strong)] bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-secondary)]">
                  {t("ส่งพิจารณาโดยแอดมิน", "Admin Review")}
                </span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                {t(
                  `หากเป็นศาสตร์ใหม่ที่ยังไม่ครอบคลุมในหมวดมาตรฐาน (เช่น Cybersecurity, Docker & Kubernetes, Game Dev) ให้เสนอคำขอในหน้านี้ เมื่อเพื่อนนักศึกษาโหวตร่วมกันครบ ${demandThreshold} คน จะขึ้นสถานะ "พร้อมส่งให้แอดมิน" เพื่อสร้างแท็กและแบบทดสอบ`,
                  `For distinct fields not yet covered by existing categories (e.g., Cybersecurity, Docker & Kubernetes, Game Dev), submit a proposal below. Reaching ${demandThreshold} community votes marks it ready for Admin approval.`
                )}
              </p>
              <div className="mt-3 flex items-center gap-3 text-[11px] font-medium text-[var(--text-muted)]">
                <span className="inline-flex items-center gap-1">
                  <Users className="h-3.5 w-3.5 text-[var(--accent-secondary)]" />
                  {t(
                    `เกณฑ์ขั้นต่ำ: ${demandThreshold} โหวต`,
                    `Threshold: ${demandThreshold} votes`
                  )}
                </span>
                <span className="inline-flex items-center gap-1">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
                  {t("ตรวจสอบคำซ้ำอัตโนมัติ", "Smart Duplicate Check")}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Auth Prompt Banner (if not signed in or triggered by 401) */}
      {(isAuthenticated === false || requiresAuthPrompt) && (
        <div
          role={requiresAuthPrompt ? "alert" : undefined}
          className="flex flex-col justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-2.5 text-xs">
            <LogIn className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <div>
              <div className="font-bold text-amber-950">
                {t(
                  "เข้าสู่ระบบด้วยบัญชี RMUTP เพื่อเสนอทักษะใหม่หรือกดโหวต +1",
                  "Log in with your RMUTP account to propose skills or cast +1 votes"
                )}
              </div>
              <p className="mt-0.5 text-amber-900">
                {t(
                  "คุณสามารถดูรายการคำขอและคะแนนโหวตทั้งหมดได้ทันที แต่การเสนอและโหวตต้องยืนยันตัวตนนักศึกษา",
                  "You can browse all proposals and vote counts freely, while submitting or voting requires signing in."
                )}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Link
              href="/login"
              className="rmutp-btn-gold rounded-full px-4 py-2 text-xs font-semibold"
            >
              {t("เข้าสู่ระบบ", "Log In")}
            </Link>
            <Link
              href="/register"
              className="rmutp-pill-pop rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
            >
              {t("สมัครสมาชิก", "Sign Up")}
            </Link>
          </div>
        </div>
      )}

      {loadError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-700"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{loadError}</span>
          </div>
          <button
            type="button"
            onClick={() => void fetchAllData(true)}
            className="rounded-lg border border-rose-300 bg-[var(--bg-surface)] px-3 py-1 font-semibold text-rose-700 hover:bg-rose-100"
          >
            {t("ลองใหม่", "Retry")}
          </button>
        </div>
      )}

      {/* Main Content Grid: Left = Propose Form, Right = Community Voting Board */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Column: Propose New Skill Form */}
        <div className="lg:col-span-5">
          <section className="rmutp-card-3d rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
            <div className="flex items-center gap-3 pb-4">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-secondary)]">
                <Lightbulb className="h-4 w-4" />
              </span>
              <div>
                <div className="rmutp-eyebrow">
                  {t("SKILL PROPOSAL", "SKILL PROPOSAL")}
                </div>
                <h2 className="mt-0.5 text-base font-semibold text-[var(--text-primary)]">
                  {t("เสนอเพิ่มทักษะใหม่", "Propose a New Skill")}
                </h2>
                <p className="text-[11px] text-[var(--text-muted)]">
                  {t(
                    "ระบบเช็คคำซ้ำกับทักษะมาตรฐานให้อัตโนมัติ",
                    "Automatically checks aliases against existing tags"
                  )}
                </p>
              </div>
            </div>
            <div className="rmutp-hairline h-px w-full bg-[var(--border-subtle)]" />

            {formError && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <div className="flex-1 space-y-2">
                  <p className="font-medium">{formError}</p>
                  {requiresAuthPrompt && (
                    <Link
                      href="/login"
                      className="inline-flex items-center gap-1 rounded-lg bg-[var(--accent-primary)] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[var(--accent-primary-hover)]"
                    >
                      <LogIn className="h-3 w-3" />
                      {t("เข้าสู่ระบบทันที", "Log In Now")}
                    </Link>
                  )}
                </div>
              </div>
            )}

            {formSuccess && (
              <div className="mt-4 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-700">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <span className="font-medium">{formSuccess}</span>
              </div>
            )}

            {matchedTagHint && (
              <div className="mt-4 rounded-2xl border border-[var(--border-strong)] bg-[var(--accent-soft)] p-4 text-xs">
                <div className="flex items-center gap-1.5 font-bold text-[var(--text-primary)]">
                  <Sparkles className="h-4 w-4 text-[var(--accent-secondary)]" />
                  <span>
                    {t(
                      `พบทักษะมาตรฐานที่ตรงกัน: ${matchedTagHint.tag.name}`,
                      `Matched Existing Tag: ${matchedTagHint.tag.name}`
                    )}
                    {matchedTagHint.tag.nameTh
                      ? ` (${matchedTagHint.tag.nameTh})`
                      : ""}
                  </span>
                </div>
                <p className="mt-1.5 leading-relaxed text-[var(--text-secondary)]">
                  {t(
                    matchedTagHint.message,
                    `"${matchedTagHint.tag.name}" is already available as a standardized skill tag! You can find mentors right away or add your specific topic as a Tier 2 Sub-topic in your profile.`
                  )}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Link
                    href={`/match?skill=${encodeURIComponent(
                      matchedTagHint.tag.slug
                    )}`}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--accent-primary-hover)]"
                  >
                    <Search className="h-3.5 w-3.5" />
                    <span>
                      {t(
                        `หาติวเตอร์ ${matchedTagHint.tag.name}`,
                        `Find ${matchedTagHint.tag.name} Mentors`
                      )}
                    </span>
                  </Link>
                  <Link
                    href="/profile#learn-skills-section"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-elevated)]"
                  >
                    <BookOpen className="h-3.5 w-3.5 text-[var(--accent-secondary)]" />
                    <span>
                      {t(
                        "ตั้งค่า Sub-topic ในโปรไฟล์",
                        "Set Sub-topic in Profile"
                      )}
                    </span>
                  </Link>
                </div>
              </div>
            )}

            {serverConfirmation && (
              <div
                role="alert"
                className="rmutp-banner-pop mt-4 space-y-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs shadow-sm"
              >
                <div className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-amber-950">
                        {t(
                          "คุณหมายถึงทักษะหรือคำขอเหล่านี้หรือไม่?",
                          "Did you mean one of these existing skills or requests?"
                        )}
                      </span>
                      <span className="rounded-full border border-amber-300 bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-900">
                        {t("ตรวจพบคำใกล้เคียง", "Fuzzy Match Check")}
                      </span>
                    </div>
                    <p className="mt-1 leading-relaxed text-amber-900">
                      {t(
                        serverConfirmation.message,
                        "Rule-based Levenshtein fuzzy matching found close existing skills or pending requests. Review them below or confirm to submit as a distinct new skill."
                      )}
                    </p>
                  </div>
                </div>

                {serverConfirmation.fuzzySkillSuggestions.length > 0 && (
                  <div className="space-y-2">
                    {serverConfirmation.fuzzySkillSuggestions.map((m) => (
                      <div
                        key={`srv-skill-${m.slug}`}
                        className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <div className="font-bold text-[var(--text-primary)]">
                            {t(
                              `คุณหมายถึง ${m.name}${m.nameTh ? ` (${m.nameTh})` : ""} หรือไม่?`,
                              `Did you mean ${m.name}${m.nameTh ? ` (${m.nameTh})` : ""}?`
                            )}
                          </div>
                          <span className="rounded-full border border-[var(--border-strong)] bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-secondary)]">
                            {formatFuzzyMatchBadge(
                              m.matchKind,
                              m.distance,
                              m.matchedTerm,
                              t
                            )}
                          </span>
                        </div>
                        <div className="mt-2 flex flex-wrap gap-2">
                          <Link
                            href={`/match?skill=${encodeURIComponent(m.slug)}`}
                            className="rmutp-btn-pop inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent-primary)] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[var(--accent-primary-hover)]"
                          >
                            <Search className="h-3 w-3" />
                            <span>
                              {t("ไปค้นหาผู้สอนเลย", "Find Mentors Now")}
                            </span>
                          </Link>
                          <Link
                            href="/profile#learn-skills-section"
                            className="rmutp-pill-pop inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-3 py-1.5 text-[11px] font-semibold text-[var(--text-primary)] hover:bg-[var(--accent-soft)]"
                          >
                            <BookOpen className="h-3 w-3 text-[var(--accent-secondary)]" />
                            <span>
                              {t("เพิ่มเป็นหัวข้อย่อย", "Add as Sub-topic")}
                            </span>
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {serverConfirmation.fuzzyRequestSuggestions.length > 0 && (
                  <div className="space-y-2">
                    {serverConfirmation.fuzzyRequestSuggestions.map((req) => {
                      const liveReq = requestsById.get(req.id);
                      const voteCount = liveReq
                        ? liveReq.requestCount
                        : req.requestCount;
                      const hasVoted = liveReq
                        ? liveReq.hasVoted
                        : req.hasVoted;

                      return (
                        <div
                          key={`srv-req-${req.id}`}
                          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-1.5">
                            <div className="font-bold text-[var(--text-primary)]">
                              {t(
                                `มีคำขอที่คล้ายกันอยู่แล้ว: ${req.displayName} (${voteCount}/${demandThreshold} โหวต)`,
                                `Similar request already exists: ${req.displayName} (${voteCount}/${demandThreshold} votes)`
                              )}
                            </div>
                            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                              {formatFuzzyMatchBadge(
                                req.matchKind,
                                req.distance,
                                req.matchedTerm,
                                t
                              )}
                            </span>
                          </div>
                          {req.nameTh && (
                            <div className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                              {req.nameTh}
                            </div>
                          )}
                          <div className="mt-2">
                            <button
                              type="button"
                              disabled={votingId === req.id}
                              onClick={() => void handleToggleVote(req.id)}
                              className={`rmutp-btn-pop inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-semibold disabled:opacity-60 ${
                                hasVoted
                                  ? "bg-[var(--accent-primary)] text-white hover:bg-[var(--accent-primary-hover)]"
                                  : "border border-[var(--border-strong)] bg-[var(--accent-soft)] text-[var(--accent-secondary)] hover:bg-[var(--accent-primary)] hover:text-white"
                              }`}
                            >
                              <ThumbsUp className="h-3 w-3" />
                              <span>
                                {hasVoted
                                  ? t("โหวตคำขอนี้แล้ว", "Voted on This Request")
                                  : t(
                                      "+1 โหวตคำขอนี้แทน",
                                      "+1 Vote This Request Instead"
                                    )}
                              </span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-amber-400/30 pt-3">
                  <button
                    type="button"
                    disabled={submitting || !categoryId}
                    onClick={() => void submitSkillProposal(true)}
                    className="rmutp-pill-pop inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent-primary)] hover:bg-[var(--accent-soft)] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <Plus className="h-3.5 w-3.5 text-[var(--accent-secondary)]" />
                    <span>
                      {submitting
                        ? t("กำลังบันทึกคำขอ...", "Submitting...")
                        : t(
                            "ยืนยันว่าไม่ใช่ทักษะเดิม — เสนอเป็นทักษะใหม่",
                            "Confirm Not a Duplicate — Propose as New Skill"
                          )}
                    </span>
                  </button>
                </div>
              </div>
            )}

            <form onSubmit={handleProposeSkill} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="req-skill-display-name"
                  className="block text-xs font-semibold text-[var(--text-secondary)]"
                >
                  {t(
                    "ชื่อทักษะ (ภาษาอังกฤษ) *",
                    "Skill Name (English) *"
                  )}
                </label>
                <input
                  id="req-skill-display-name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  value={displayName}
                  onChange={(e) => {
                    setDisplayName(e.target.value);
                    if (serverConfirmation) setServerConfirmation(null);
                    if (matchedTagHint) setMatchedTagHint(null);
                  }}
                  placeholder={t(
                    "เช่น Cybersecurity, Docker & Kubernetes, Unity",
                    "e.g. Cybersecurity, Docker & Kubernetes, Unity"
                  )}
                  className="mt-1.5 w-full rounded-xl border px-3.5 py-2.5 text-sm"
                />

                {!serverConfirmation &&
                  !matchedTagHint &&
                  (liveFuzzySkills.length > 0 ||
                    liveFuzzyRequests.length > 0) && (
                    <div className="rmutp-banner-pop mt-2.5 space-y-2.5 rounded-2xl border border-[var(--border-strong)] bg-[var(--accent-soft)] p-3.5 text-xs shadow-sm">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 font-bold text-[var(--text-primary)]">
                          <Sparkles className="h-3.5 w-3.5 text-[var(--accent-secondary)]" />
                          <span>
                            {t(
                              "คุณหมายถึงรายการที่มีอยู่แล้วหรือไม่?",
                              "Did you mean one of these?"
                            )}
                          </span>
                        </div>
                        <span className="rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-secondary)]">
                          {t("Levenshtein Fuzzy", "Levenshtein Fuzzy")}
                        </span>
                      </div>

                      {liveFuzzySkills.length > 0 && (
                        <div className="space-y-2">
                          {liveFuzzySkills.map((m) => (
                            <div
                              key={`live-skill-${m.slug}`}
                              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-1.5">
                                <div className="font-semibold text-[var(--text-primary)]">
                                  {t(
                                    `คุณหมายถึง ${m.name}${m.nameTh ? ` (${m.nameTh})` : ""} หรือไม่?`,
                                    `Did you mean ${m.name}${m.nameTh ? ` (${m.nameTh})` : ""}?`
                                  )}
                                </div>
                                <span className="rounded-full border border-[var(--border-strong)] bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-secondary)]">
                                  {formatFuzzyMatchBadge(
                                    m.matchKind,
                                    m.distance,
                                    m.matchedTerm,
                                    t
                                  )}
                                </span>
                              </div>
                              <div className="mt-2 flex flex-wrap gap-1.5">
                                <Link
                                  href={`/match?skill=${encodeURIComponent(
                                    m.slug
                                  )}`}
                                  className="rmutp-btn-pop inline-flex items-center gap-1 rounded-lg bg-[var(--accent-primary)] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[var(--accent-primary-hover)]"
                                >
                                  <Search className="h-3 w-3" />
                                  <span>
                                    {t("ไปค้นหาผู้สอนเลย", "Find Mentors Now")}
                                  </span>
                                </Link>
                                <Link
                                  href="/profile#learn-skills-section"
                                  className="rmutp-pill-pop inline-flex items-center gap-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-primary)] hover:bg-[var(--accent-soft)]"
                                >
                                  <BookOpen className="h-3 w-3 text-[var(--accent-secondary)]" />
                                  <span>
                                    {t(
                                      "เพิ่มเป็นหัวข้อย่อย",
                                      "Add as Sub-topic"
                                    )}
                                  </span>
                                </Link>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      {liveFuzzyRequests.length > 0 && (
                        <div className="space-y-2">
                          {liveFuzzyRequests.map((r) => (
                            <div
                              key={`live-req-${r.item.id}`}
                              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-1.5">
                                <div className="font-semibold text-[var(--text-primary)]">
                                  {t(
                                    `มีคำขอที่คล้ายกันอยู่แล้ว: ${r.item.displayName} (${r.item.requestCount}/${demandThreshold} โหวต)`,
                                    `Similar request already exists: ${r.item.displayName} (${r.item.requestCount}/${demandThreshold} votes)`
                                  )}
                                </div>
                                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                                  {formatFuzzyMatchBadge(
                                    r.matchKind,
                                    r.distance,
                                    r.matchedTerm,
                                    t
                                  )}
                                </span>
                              </div>
                              {r.item.nameTh && (
                                <div className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                                  {r.item.nameTh}
                                </div>
                              )}
                              <div className="mt-2">
                                <button
                                  type="button"
                                  disabled={votingId === r.item.id}
                                  onClick={() =>
                                    void handleToggleVote(r.item.id)
                                  }
                                  className={`rmutp-btn-pop inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold disabled:opacity-60 ${
                                    r.item.hasVoted
                                      ? "bg-[var(--accent-primary)] text-white hover:bg-[var(--accent-primary-hover)]"
                                      : "border border-[var(--border-strong)] bg-[var(--accent-soft)] text-[var(--accent-secondary)] hover:bg-[var(--accent-primary)] hover:text-white"
                                  }`}
                                >
                                  <ThumbsUp className="h-3 w-3" />
                                  <span>
                                    {r.item.hasVoted
                                      ? t(
                                          "โหวตคำขอนี้แล้ว",
                                          "Voted on This Request"
                                        )
                                      : t(
                                          "+1 โหวตคำขอนี้แทน",
                                          "+1 Vote This Request Instead"
                                        )}
                                  </span>
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
              </div>

              <div>
                <label
                  htmlFor="req-skill-name-th"
                  className="block text-xs font-semibold text-[var(--text-secondary)]"
                >
                  {t(
                    "ชื่อภาษาไทย (ไม่บังคับ)",
                    "Thai Name (Optional)"
                  )}
                </label>
                <input
                  id="req-skill-name-th"
                  type="text"
                  maxLength={100}
                  value={nameTh}
                  onChange={(e) => {
                    setNameTh(e.target.value);
                    if (serverConfirmation) setServerConfirmation(null);
                    if (matchedTagHint) setMatchedTagHint(null);
                  }}
                  placeholder={t(
                    "เช่น ความปลอดภัยไซเบอร์เบื้องต้น",
                    "e.g. ความปลอดภัยไซเบอร์เบื้องต้น"
                  )}
                  className="mt-1.5 w-full rounded-xl border px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="req-skill-category"
                  className="block text-xs font-semibold text-[var(--text-secondary)]"
                >
                  {t("หมวดหมู่ที่เกี่ยวข้อง *", "Category *")}
                </label>
                <select
                  id="req-skill-category"
                  required
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border px-3.5 py-2.5 text-sm"
                >
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {lang === "en"
                        ? cat.name
                        : `${cat.nameTh ?? cat.name} (${cat.name})`}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="req-skill-description"
                  className="block text-xs font-semibold text-[var(--text-secondary)]"
                >
                  {t(
                    "รายละเอียด / หัวข้อที่อยากแลกเปลี่ยน",
                    "Description / Topics to Exchange"
                  )}
                </label>
                <textarea
                  id="req-skill-description"
                  rows={3}
                  maxLength={400}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={t(
                    "อธิบายขอบเขตการติว/เรียนรู้ร่วมกัน (เพื่อการเรียนรู้เท่านั้น งดรับจ้างทำการบ้านหรือข้อสอบ)...",
                    "Describe peer mentoring scope & sub-topics (learning-only, never homework-for-hire)..."
                  )}
                  className="mt-1.5 w-full rounded-xl border px-3.5 py-2.5 text-sm"
                />
              </div>

              {homeworkIntegrityWarning && (
                <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    {t(
                      "ตรวจพบคำที่เข้าข่ายรับจ้างทำการบ้าน ทำโปรเจกต์ หรือทำข้อสอบแทน ระบบไม่อนุญาตให้ส่งคำขอประเภทนี้ (Academic Integrity Policy)",
                      "Homework-for-hire or exam-cheating phrasing detected. Please rephrase to focus on peer learning and mentoring."
                    )}
                  </span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || !categoryId}
                className="rmutp-btn-gold inline-flex w-full items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Plus className="h-4 w-4" />
                <span>
                  {submitting
                    ? t("กำลังส่งคำขอ...", "Submitting...")
                    : t(
                        "ส่งคำเสนอทักษะใหม่ (+1 Vote)",
                        "Submit Skill Proposal (+1 Vote)"
                      )}
                </span>
              </button>
            </form>
          </section>
        </div>

        {/* Right Column: Community Voting Board & Approved/Merged Tags */}
        <div className="lg:col-span-7">
          <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-[var(--card-shadow)]">
            <div className="flex flex-col gap-3 pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTab("PENDING")}
                  className={`rmutp-pill-pop inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold ${
                    activeTab === "PENDING"
                      ? "bg-[var(--accent-primary)] text-white shadow-sm shadow-violet-600/25"
                      : "border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <ThumbsUp className="h-3.5 w-3.5" />
                  <span>
                    {t("กำลังเปิดโหวต", "Voting Board")}
                  </span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                      activeTab === "PENDING"
                        ? "bg-white/20 text-white"
                        : "bg-[var(--bg-elevated)] text-[var(--text-primary)]"
                    }`}
                  >
                    {pendingRequests.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab("RESOLVED")}
                  className={`rmutp-pill-pop inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold ${
                    activeTab === "RESOLVED"
                      ? "bg-[var(--accent-primary)] text-white shadow-sm shadow-violet-600/25"
                      : "border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>
                    {t("อนุมัติแล้ว & รวมหมวด", "Approved & Merged")}
                  </span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                      activeTab === "RESOLVED"
                        ? "bg-white/20 text-white"
                        : "bg-[var(--bg-elevated)] text-[var(--text-primary)]"
                    }`}
                  >
                    {resolvedRequests.length}
                  </span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <div className="relative flex-1 sm:w-52">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t("ค้นหาคำขอ...", "Filter requests...")}
                    className="w-full rounded-xl border py-1.5 pl-8 pr-3 text-xs"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => void fetchAllData(true)}
                  disabled={refreshing}
                  title={t("รีเฟรชรายการ", "Refresh list")}
                  className="rmutp-pill-pop inline-flex items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-2 text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] disabled:opacity-50"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
                  />
                </button>
              </div>
            </div>
            <div className="rmutp-hairline" />

            {boardFeedback && (
              <div
                role={boardFeedback.type === "error" ? "alert" : undefined}
                className={`mt-4 flex items-center gap-2 rounded-xl border p-3 text-xs font-medium ${
                  boardFeedback.type === "error"
                    ? "border-rose-200 bg-rose-50 text-rose-700"
                    : "border-emerald-200 bg-emerald-50 text-emerald-700"
                }`}
              >
                {boardFeedback.type === "error" ? (
                  <AlertCircle className="h-4 w-4 shrink-0" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                )}
                <span>{boardFeedback.message}</span>
              </div>
            )}

            {loading ? (
              <div className="mt-4 space-y-3">
                {[1, 2, 3].map((idx) => (
                  <div
                    key={idx}
                    className="h-28 animate-pulse rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]"
                  />
                ))}
              </div>
            ) : filteredRequests.length === 0 ? (
              <div className="mt-5 rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-8 text-center">
                <Sparkles className="mx-auto h-8 w-8 text-[var(--accent-secondary)] opacity-70" />
                <p className="mt-2 text-sm font-semibold text-[var(--text-primary)]">
                  {activeTab === "PENDING"
                    ? t(
                        "ยังไม่มีคำขอเพิ่มทักษะที่ตรงกับการค้นหา",
                        "No pending skill requests match your filter"
                      )
                    : t(
                        "ยังไม่มีรายการทักษะที่อนุมัติหรือรวมหมวดในขณะนี้",
                        "No recently approved or merged skill requests yet"
                      )}
                </p>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  {t(
                    "คุณสามารถเป็นคนแรกที่เสนอทักษะใหม่ได้จากแบบฟอร์มด้านข้าง",
                    "Use the proposal form to suggest a new skill tag for the community."
                  )}
                </p>
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                {filteredRequests.map((req) => {
                  const isPending = req.status === "PENDING";
                  const isReadyForAdmin =
                    req.thresholdReached || req.requestCount >= demandThreshold;
                  const progressPct = Math.min(
                    100,
                    Math.round((req.requestCount / demandThreshold) * 100)
                  );
                  const mergedTargetTag = req.mergedSkillTagId
                    ? allTagsById.get(req.mergedSkillTagId)
                    : undefined;

                  return (
                    <article
                      key={req.id}
                      className={`rmutp-card-3d rounded-2xl border p-4 sm:p-5 ${
                        isPending && isReadyForAdmin
                          ? "border-[#d8ba8e]/65 bg-[var(--bg-subtle)] shadow-[0_8px_24px_-12px_rgba(216,186,142,0.4)]"
                          : "border-[var(--border-subtle)] bg-[var(--bg-subtle)]"
                      }`}
                    >
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-sm font-semibold tracking-tight text-[var(--text-primary)] sm:text-base">
                              {req.displayName}
                            </h3>
                            <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-0.5 text-[10px] font-semibold text-[var(--text-secondary)]">
                              {lang === "en"
                                ? req.category.name
                                : req.category.nameTh ?? req.category.name}
                            </span>

                            {isPending && isReadyForAdmin && (
                              <span
                                className="inline-flex items-center gap-1 rounded-full border border-[#d8ba8e]/70 px-2.5 py-0.5 text-[10px] font-bold text-[var(--gold-eyebrow)]"
                                style={{
                                  background:
                                    "linear-gradient(135deg, rgba(216, 186, 142, 0.22), rgba(234, 214, 183, 0.28))",
                                }}
                              >
                                <ShieldCheck className="h-3 w-3" />
                                {t("พร้อมส่งให้แอดมิน", "Ready for Admin")}
                              </span>
                            )}

                            {req.status === "APPROVED" && (
                              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">
                                <CheckCircle2 className="h-3 w-3" />
                                {t("อนุมัติแล้ว", "Approved")}
                              </span>
                            )}

                            {req.status === "MERGED" && (
                              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border-strong)] bg-[var(--accent-soft)] px-2.5 py-0.5 text-[10px] font-bold text-[var(--accent-secondary)]">
                                <GitMerge className="h-3 w-3" />
                                {t("รวมเข้าหมวดหลักแล้ว", "Merged")}
                              </span>
                            )}
                          </div>

                          {req.nameTh && (
                            <div className="mt-0.5 text-xs font-medium text-[var(--text-secondary)]">
                              {req.nameTh}
                            </div>
                          )}

                          {req.description && (
                            <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
                              {req.description}
                            </p>
                          )}
                        </div>

                        {isPending ? (
                          <button
                            type="button"
                            disabled={votingId === req.id}
                            onClick={() => void handleToggleVote(req.id)}
                            className={`group inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold disabled:opacity-60 ${
                              req.hasVoted
                                ? "rmutp-btn-gold"
                                : "rmutp-pill-pop border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--accent-soft)]"
                            }`}
                          >
                            <ThumbsUp className="h-3.5 w-3.5 transition-transform group-hover:-rotate-12 group-hover:scale-110" />
                            <span>
                              {req.hasVoted
                                ? t("โหวตแล้ว (Voted)", "Voted")
                                : "+1 Vote"}
                            </span>
                          </button>
                        ) : (
                          mergedTargetTag && (
                            <div className="flex shrink-0 items-center gap-2">
                              <Link
                                href={`/match?skill=${encodeURIComponent(
                                  mergedTargetTag.slug
                                )}`}
                                className="rmutp-pill-pop inline-flex items-center gap-1 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-1.5 text-xs font-semibold text-[var(--accent-secondary)] hover:bg-[var(--accent-soft)]"
                              >
                                <span>
                                  {t(
                                    `ดู ${mergedTargetTag.name}`,
                                    `Explore ${mergedTargetTag.name}`
                                  )}
                                </span>
                              </Link>
                              <Link
                                href={`/match?skill=${encodeURIComponent(
                                  mergedTargetTag.slug
                                )}`}
                                aria-label={t(
                                  `สำรวจติวเตอร์ ${mergedTargetTag.name}`,
                                  `Explore ${mergedTargetTag.name} mentors`
                                )}
                                className="rmutp-circle-arrow shrink-0"
                              >
                                <ArrowUpRight className="h-4 w-4" />
                              </Link>
                            </div>
                          )
                        )}
                      </div>

                      {isPending && (
                        <>
                          <div className="rmutp-hairline mt-3.5 h-px w-full bg-[var(--border-subtle)]" />
                          <div className="mt-3">
                            <div className="flex items-center justify-between text-[11px] font-medium">
                              <span className="text-[var(--text-secondary)]">
                                {t(
                                  `ความคืบหน้า: ${req.requestCount} / ${demandThreshold} โหวต`,
                                  `Progress: ${req.requestCount} / ${demandThreshold} votes`
                                )}
                              </span>
                              <span
                                className={
                                  isReadyForAdmin
                                    ? "font-bold text-[var(--gold-eyebrow)]"
                                    : "text-[var(--text-muted)]"
                                }
                              >
                                {isReadyForAdmin
                                  ? t(
                                      "ครบเกณฑ์ส่งต่อแอดมินแล้ว ★",
                                      "Threshold reached ★"
                                    )
                                  : t(
                                      `ต้องการอีก ${Math.max(
                                        0,
                                        demandThreshold - req.requestCount
                                      )} โหวต`,
                                      `${Math.max(
                                        0,
                                        demandThreshold - req.requestCount
                                      )} more needed`
                                    )}
                              </span>
                            </div>
                            <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-0.5">
                              <div
                                className={`h-full rounded-full transition-all duration-500 ease-out ${
                                  isReadyForAdmin
                                    ? ""
                                    : "bg-gradient-to-r from-violet-600 via-purple-500 to-fuchsia-500 shadow-[0_0_10px_rgba(139,92,246,0.4)]"
                                }`}
                                style={{
                                  width: `${progressPct}%`,
                                  ...(isReadyForAdmin
                                    ? {
                                        background:
                                          "linear-gradient(90deg, var(--gold-deep, #b89460) 0%, var(--gold-start, #d8ba8e) 55%, var(--gold-end, #ead6b7) 100%)",
                                        boxShadow:
                                          "0 0 12px rgba(216, 186, 142, 0.55)",
                                      }
                                    : {}),
                                }}
                              />
                            </div>
                          </div>
                        </>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Existing Standardized Skills Reference */}
      {categories.length > 0 && (
        <section className="rmutp-band-alt rounded-3xl border border-[var(--border-subtle)] p-6 shadow-xs sm:p-7">
          <div className="flex flex-wrap items-end justify-between gap-2 pb-4">
            <div>
              <div className="rmutp-eyebrow">
                {t("STANDARDIZED TAXONOMY", "STANDARDIZED TAXONOMY")}
              </div>
              <h2 className="mt-1 text-base text-[var(--text-primary)] sm:text-lg">
                <span className="font-light">
                  {t("คลังทักษะมาตรฐาน ", "Existing Standardized ")}
                </span>
                <span className="font-semibold">
                  {t("ที่มีอยู่แล้วในระบบ", "Skill Categories")}
                </span>
              </h2>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                {t(
                  "คลิกที่แท็กเพื่อไปหน้าจับคู่ติวเตอร์ในทักษะนั้น หรือใช้เป็นหมวดหลักสำหรับตั้ง Sub-topic ในโปรไฟล์",
                  "Click any tag to browse mentors or select it in your profile to attach custom Tier 2 Sub-topics."
                )}
              </p>
            </div>
            <Link
              href="/profile"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-secondary)] hover:underline"
            >
              <span>{t("จัดการทักษะในโปรไฟล์", "Manage Skills in Profile")}</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="rmutp-hairline h-px w-full bg-[var(--border-subtle)]" />

          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {categories.map((cat) => (
              <div
                key={cat.id}
                className="rmutp-card-3d rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
              >
                <div className="text-xs font-bold text-[var(--text-primary)]">
                  {lang === "en" ? cat.name : cat.nameTh ?? cat.name}
                </div>
                <div className="text-[11px] text-[var(--text-muted)]">
                  {lang === "en" ? cat.nameTh ?? "" : cat.name}
                </div>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {cat.skills.map((skill) => (
                    <Link
                      key={skill.id}
                      href={`/match?skill=${encodeURIComponent(skill.slug)}`}
                      className="rmutp-pill-pop inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:bg-[var(--accent-soft)] hover:text-[var(--text-primary)]"
                    >
                      <span>{skill.name}</span>
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
