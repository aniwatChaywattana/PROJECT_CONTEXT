"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Award,
  Ban,
  BookOpen,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileCode2,
  Flag,
  GitMerge,
  Layers,
  Lock,
  PlusCircle,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Star,
  ThumbsUp,
  UserCheck,
  Users,
  XCircle,
} from "lucide-react";
import { BRAND_NAME, SKILL_REQUEST_ADMIN_THRESHOLD } from "@/lib/skills";

interface AdminStats {
  totalUsers: number;
  verifiedSkillCount: number;
  autoApprovedAttempts: number;
  totalSessions: number;
  openReportsCount: number;
  flaggedUsersCount: number;
  suspendedUsersCount: number;
  pendingHighDemandCount: number;
}

interface SkillCategoryItem {
  id: string;
  slug: string;
  name: string;
  nameTh: string | null;
  description: string;
  sortOrder: number;
}

interface SkillTagItem {
  id: string;
  categoryId: string;
  slug: string;
  name: string;
  nameTh: string | null;
  description: string;
  isCore: boolean;
  category?: {
    id: string;
    name: string;
    nameTh: string | null;
  };
  _count: {
    quizQuestions: number;
  };
}

interface SkillRequestItem {
  id: string;
  normalizedSlug: string;
  displayName: string;
  nameTh: string | null;
  categoryId: string;
  description: string;
  requestCount: number;
  status: "PENDING" | "APPROVED" | "MERGED" | "REJECTED";
  mergedSkillTagId: string | null;
  createdAt: string;
  category: {
    id: string;
    name: string;
    nameTh: string | null;
  };
  createdBy: {
    id: string;
    displayName: string;
    email: string;
  };
}

interface FlaggedUserItem {
  id: string;
  email: string;
  displayName: string;
  studentCode: string | null;
  major: string;
  yearLevel: number;
  avgRating: number;
  punctualityScore: number;
  reviewCount: number;
  isFlagged: boolean;
  flagReason: string | null;
  isSuspended: boolean;
  role: "STUDENT" | "ADMIN";
  _count?: {
    reportsTargeted: number;
  };
}

interface ReportItem {
  id: string;
  reason: string;
  details: string;
  status: "OPEN" | "RESOLVED" | "DISMISSED";
  adminNote: string | null;
  createdAt: string;
  reporter: {
    id: string;
    displayName: string;
    email: string;
    major: string;
    yearLevel: number;
  };
  targetUser: {
    id: string;
    displayName: string;
    email: string;
    major: string;
    yearLevel: number;
    avgRating: number;
    punctualityScore: number;
    isFlagged: boolean;
    isSuspended: boolean;
  } | null;
  session: {
    id: string;
    status: string;
    mode: string;
    scheduledStart: string;
    skillTag: {
      id: string;
      name: string;
      slug: string;
    };
  } | null;
  post: {
    id: string;
    title: string;
    isResolved: boolean;
    skillTag: {
      id: string;
      name: string;
      slug: string;
    };
  } | null;
}

function buildSampleQuizTemplate(skillName: string): string {
  const safeName = skillName || "Selected Skill";
  const sample = [
    {
      questionType: "SINGLE_CHOICE",
      difficulty: "EASY",
      prompt: `[${safeName}] ข้อใดคือแนวทางที่ถูกต้องเมื่อเริ่มต้นให้คำแนะนำเพื่อนในหัวข้อนี้?`,
      options: [
        { id: "a", label: "ทำโจทย์หรือเขียนโค้ดส่งแทนเพื่อนทั้งหมดเพื่อความรวดเร็ว" },
        { id: "b", label: "อธิบายแนวคิดพื้นฐานและชวนเพื่อนลงมือทำทีละขั้นตอน" },
        { id: "c", label: "ข้ามการตรวจสอบความถูกต้องของผลลัพธ์" },
        { id: "d", label: "ไม่อธิบายเหตุผลเบื้องหลังการแก้ปัญหา" },
      ],
      correctAnswer: "b",
      explanation: "การติวแบบ Peer Mentoring เน้นสร้างความเข้าใจและให้ผู้เรียนลงมือทำด้วยตนเอง",
    },
    {
      questionType: "MULTI_CHOICE",
      difficulty: "MEDIUM",
      prompt: `[${safeName}] สิ่งใดบ้างที่ควรตรวจสอบก่อนสรุปคำตอบหรือส่งมอบงาน? (เลือกได้มากกว่า 1 ข้อ)`,
      options: [
        { id: "a", label: "ความถูกต้องของผลลัพธ์และ Edge Cases" },
        { id: "b", label: "ความชัดเจนในการอธิบายขั้นตอนให้ผู้เรียนเข้าใจ" },
        { id: "c", label: "การคัดลอกโค้ดโดยไม่ทดสอบการทำงาน" },
        { id: "d", label: "ความสอดคล้องกับหลักจริยธรรมทางวิชาการ" },
      ],
      correctAnswer: ["a", "b", "d"],
      explanation: "ควรตรวจสอบความถูกต้อง การอธิบายอย่างเป็นระบบ และยึดหลักความซื่อสัตย์ทางวิชาการ",
    },
    {
      questionType: "MATCHING",
      difficulty: "MEDIUM",
      prompt: `[${safeName}] จับคู่ขั้นตอนการเรียนรู้กับเป้าหมายที่เหมาะสม`,
      options: {
        left: [
          { id: "L1", label: "Diagnostic Check" },
          { id: "L2", label: "Guided Practice" },
          { id: "L3", label: "Recap & Next Steps" },
        ],
        right: [
          { id: "R1", label: "สรุปประเด็นสำคัญและหัวข้อสำหรับฝึกต่อ" },
          { id: "R2", label: "ประเมินพื้นฐานของผู้เรียนก่อนเริ่มติว" },
          { id: "R3", label: "พาทำโจทย์ตัวอย่างพร้อมให้ผู้เรียนลองแก้เอง" },
        ],
      },
      correctAnswer: { L1: "R2", L2: "R3", L3: "R1" },
      explanation: "โครงสร้างการติวที่ดีเริ่มจากประเมินพื้นฐาน ฝึกทำจริง และสรุปทบทวนท้ายคาบ",
    },
  ];
  return JSON.stringify(sample, null, 2);
}

function formatDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString("th-TH", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

export default function AdminModerationPage() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [flaggedUsers, setFlaggedUsers] = useState<FlaggedUserItem[]>([]);
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [skillRequests, setSkillRequests] = useState<SkillRequestItem[]>([]);
  const [skillTags, setSkillTags] = useState<SkillTagItem[]>([]);

  const [loading, setLoading] = useState<boolean>(true);
  const [accessDenied, setAccessDenied] = useState<"unauthenticated" | "forbidden" | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [actionBanner, setActionBanner] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<
    "flagged" | "reports" | "skillRequests" | "quizBank"
  >("flagged");
  const [reportFilter, setReportFilter] = useState<"ALL" | "OPEN" | "RESOLVED" | "DISMISSED">("ALL");
  const [requestFilter, setRequestFilter] = useState<
    "ALL" | "HIGH_DEMAND" | "PENDING" | "APPROVED" | "MERGED" | "REJECTED"
  >("ALL");

  const [userNotes, setUserNotes] = useState<Record<string, string>>({});
  const [reportNotes, setReportNotes] = useState<Record<string, string>>({});
  const [mergeTargets, setMergeTargets] = useState<Record<string, string>>({});
  const [busyKey, setBusyKey] = useState<string | null>(null);

  // Quiz Bank Importer state
  const [selectedSkillTagId, setSelectedSkillTagId] = useState<string>("");
  const [quizImportMode, setQuizImportMode] = useState<"FORM" | "JSON">("FORM");
  const [quickPrompt, setQuickPrompt] = useState<string>("");
  const [quickDifficulty, setQuickDifficulty] = useState<"EASY" | "MEDIUM" | "HARD">("MEDIUM");
  const [quickOptions, setQuickOptions] = useState<{ a: string; b: string; c: string; d: string }>({
    a: "",
    b: "",
    c: "",
    d: "",
  });
  const [quickCorrectAnswer, setQuickCorrectAnswer] = useState<"a" | "b" | "c" | "d">("a");
  const [quickExplanation, setQuickExplanation] = useState<string>("");
  const [bulkJsonText, setBulkJsonText] = useState<string>("");

  const loadAdminData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    setAccessDenied(null);

    try {
      const res = await fetch("/api/admin", { cache: "no-store" });
      if (res.status === 401) {
        setAccessDenied("unauthenticated");
        return;
      }
      if (res.status === 403) {
        setAccessDenied("forbidden");
        return;
      }

      const data = (await res.json()) as {
        stats?: AdminStats;
        flaggedUsers?: FlaggedUserItem[];
        reports?: ReportItem[];
        skillRequests?: SkillRequestItem[];
        categories?: SkillCategoryItem[];
        skillTags?: SkillTagItem[];
        error?: string;
      };

      if (!res.ok || !data.stats) {
        setErrorMsg(data.error ?? "Failed to load admin console.");
        return;
      }

      const loadedTags = data.skillTags ?? [];
      const loadedRequests = data.skillRequests ?? [];

      setStats(data.stats);
      setFlaggedUsers(data.flaggedUsers ?? []);
      setReports(data.reports ?? []);
      setSkillRequests(loadedRequests);
      setSkillTags(loadedTags);

      if (loadedTags.length > 0) {
        setSelectedSkillTagId((prev) => {
          if (prev && loadedTags.some((t) => t.id === prev)) return prev;
          const lowBankTag = loadedTags.find((t) => t._count.quizQuestions < 5);
          return (lowBankTag ?? loadedTags[0]).id;
        });

        setMergeTargets((prev) => {
          const next = { ...prev };
          for (const req of loadedRequests) {
            if (!next[req.id]) {
              next[req.id] = req.mergedSkillTagId || loadedTags[0].id;
            }
          }
          return next;
        });
      }

      const initialReportNotes: Record<string, string> = {};
      for (const r of data.reports ?? []) {
        if (r.adminNote) initialReportNotes[r.id] = r.adminNote;
      }
      setReportNotes((prev) => ({ ...initialReportNotes, ...prev }));
    } catch {
      setErrorMsg("Network error while loading moderation console.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAdminData();
  }, [loadAdminData]);

  const filteredReports = useMemo(() => {
    if (reportFilter === "ALL") return reports;
    return reports.filter((r) => r.status === reportFilter);
  }, [reports, reportFilter]);

  const filteredSkillRequests = useMemo(() => {
    if (requestFilter === "ALL") return skillRequests;
    if (requestFilter === "HIGH_DEMAND") {
      return skillRequests.filter(
        (r) =>
          r.status === "PENDING" &&
          r.requestCount >= SKILL_REQUEST_ADMIN_THRESHOLD
      );
    }
    return skillRequests.filter((r) => r.status === requestFilter);
  }, [skillRequests, requestFilter]);

  const lowQuizTags = useMemo(
    () => skillTags.filter((t) => t._count.quizQuestions < 5),
    [skillTags]
  );

  const selectedSkillTag = useMemo(
    () => skillTags.find((t) => t.id === selectedSkillTagId) ?? null,
    [skillTags, selectedSkillTagId]
  );

  async function handleUserAction(
    userId: string,
    action: "SUSPEND" | "UNSUSPEND" | "CLEAR_FLAG"
  ) {
    setBusyKey(`user-${userId}-${action}`);
    setErrorMsg(null);
    setActionBanner(null);

    try {
      const res = await fetch("/api/admin", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "USER",
          userId,
          action,
          adminNote: userNotes[userId]?.trim() || undefined,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setErrorMsg(data.error ?? "Failed to update user moderation status.");
        return;
      }

      setActionBanner(`Account moderation action (${action}) saved.`);
      await loadAdminData();
    } catch {
      setErrorMsg("Network error while updating user status.");
    } finally {
      setBusyKey(null);
    }
  }

  async function handleReportAction(
    reportId: string,
    status: "RESOLVED" | "DISMISSED"
  ) {
    setBusyKey(`report-${reportId}-${status}`);
    setErrorMsg(null);
    setActionBanner(null);

    try {
      const res = await fetch("/api/admin", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "REPORT",
          reportId,
          status,
          adminNote: reportNotes[reportId]?.trim() ?? "",
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setErrorMsg(data.error ?? "Failed to update report.");
        return;
      }

      setActionBanner(`Report marked as ${status}.`);
      await loadAdminData();
    } catch {
      setErrorMsg("Network error while updating report.");
    } finally {
      setBusyKey(null);
    }
  }

  async function handleSkillRequestAction(
    req: SkillRequestItem,
    action: "APPROVE" | "MERGE" | "REJECT"
  ) {
    setBusyKey(`skillreq-${req.id}-${action}`);
    setErrorMsg(null);
    setActionBanner(null);

    try {
      const mergedSkillTagId =
        action === "MERGE" ? mergeTargets[req.id] || "" : undefined;
      if (action === "MERGE" && !mergedSkillTagId) {
        setErrorMsg("กรุณาเลือกแท็กปลายทางก่อนกดรวมแท็ก (Merge)");
        setBusyKey(null);
        return;
      }

      const res = await fetch("/api/admin", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "SKILL_REQUEST",
          requestId: req.id,
          action,
          ...(mergedSkillTagId ? { mergedSkillTagId } : {}),
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        skillTag?: { id: string; name: string };
        mergedSkillTag?: { id: string; name: string };
      };
      if (!res.ok) {
        setErrorMsg(data.error ?? "ไม่สามารถดำเนินการกับคำขอทักษะได้");
        return;
      }

      if (action === "APPROVE") {
        setActionBanner(
          `อนุมัติ "${req.displayName}" เป็นแท็กแลกเปลี่ยน (Peer Tag) เรียบร้อยแล้ว — สามารถใช้งานจับคู่ได้ทันทีหรือเพิ่มข้อสอบใน Quiz Bank Importer`
        );
        if (data.skillTag?.id) {
          setSelectedSkillTagId(data.skillTag.id);
        }
      } else if (action === "MERGE") {
        setActionBanner(
          `รวมคำขอ "${req.displayName}" เข้ากับแท็ก "${data.mergedSkillTag?.name ?? ""}" เรียบร้อยแล้ว`
        );
      } else {
        setActionBanner(`ปฏิเสธคำขอ "${req.displayName}" เรียบร้อยแล้ว`);
      }

      await loadAdminData();
    } catch {
      setErrorMsg("Network error while processing skill request.");
    } finally {
      setBusyKey(null);
    }
  }

  async function handleQuickSingleQuestionSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedSkillTagId) {
      setErrorMsg("กรุณาเลือก SkillTag ก่อนเพิ่มคำถาม");
      return;
    }

    const trimmedPrompt = quickPrompt.trim();
    const opts = [
      { id: "a", label: quickOptions.a.trim() },
      { id: "b", label: quickOptions.b.trim() },
      { id: "c", label: quickOptions.c.trim() },
      { id: "d", label: quickOptions.d.trim() },
    ];

    if (!trimmedPrompt || opts.some((o) => !o.label)) {
      setErrorMsg("กรุณากรอกคำถามและตัวเลือก a, b, c, d ให้ครบทุกช่อง");
      return;
    }

    setBusyKey("quiz-import-form");
    setErrorMsg(null);
    setActionBanner(null);

    try {
      const res = await fetch("/api/admin", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "ADD_QUIZ_QUESTIONS",
          skillTagId: selectedSkillTagId,
          questions: [
            {
              questionType: "SINGLE_CHOICE",
              difficulty: quickDifficulty,
              prompt: trimmedPrompt,
              options: opts,
              correctAnswer: quickCorrectAnswer,
              explanation: quickExplanation.trim(),
            },
          ],
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        createdCount?: number;
        totalQuestions?: number;
        skillTag?: { name: string };
      };
      if (!res.ok) {
        setErrorMsg(data.error ?? "ไม่สามารถบันทึกคำถามได้");
        return;
      }

      setActionBanner(
        `เพิ่มคำถาม 1 ข้อเข้าคลังข้อสอบ "${data.skillTag?.name ?? ""}" สำเร็จ (รวมทั้งหมด ${data.totalQuestions ?? 0} ข้อ)`
      );
      setQuickPrompt("");
      setQuickOptions({ a: "", b: "", c: "", d: "" });
      setQuickExplanation("");
      setQuickCorrectAnswer("a");
      await loadAdminData();
    } catch {
      setErrorMsg("Network error while adding quiz question.");
    } finally {
      setBusyKey(null);
    }
  }

  async function handleBulkJsonImport() {
    if (!selectedSkillTagId) {
      setErrorMsg("กรุณาเลือก SkillTag ก่อนนำเข้าชุดคำถาม");
      return;
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(bulkJsonText);
    } catch {
      setErrorMsg("รูปแบบ JSON ไม่ถูกต้อง กรุณาตรวจสอบเครื่องหมายวงเล็บและเครื่องหมายคำพูด");
      return;
    }

    if (!Array.isArray(parsed) || parsed.length === 0) {
      setErrorMsg("JSON ต้องเป็น Array ของคำถามอย่างน้อย 1 ข้อ");
      return;
    }

    setBusyKey("quiz-import-json");
    setErrorMsg(null);
    setActionBanner(null);

    try {
      const res = await fetch("/api/admin", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "ADD_QUIZ_QUESTIONS",
          skillTagId: selectedSkillTagId,
          questions: parsed,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        createdCount?: number;
        totalQuestions?: number;
        skillTag?: { name: string };
      };
      if (!res.ok) {
        setErrorMsg(data.error ?? "ไม่สามารถนำเข้าชุดคำถาม JSON ได้");
        return;
      }

      setActionBanner(
        `นำเข้าคำถาม ${data.createdCount ?? 0} ข้อเข้าคลัง "${data.skillTag?.name ?? ""}" สำเร็จ (รวมทั้งหมด ${data.totalQuestions ?? 0} ข้อ)`
      );
      await loadAdminData();
    } catch {
      setErrorMsg("Network error while importing quiz JSON.");
    } finally {
      setBusyKey(null);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
            />
          ))}
        </div>
        <div className="mt-6 h-80 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      </div>
    );
  }

  if (accessDenied) {
    return (
      <div className="mx-auto max-w-xl px-4 py-14 sm:px-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <Lock className="mx-auto h-12 w-12 text-blue-900" />
          <h1 className="mt-4 text-2xl font-bold text-slate-900">
            Admin access required
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            {accessDenied === "unauthenticated"
              ? `Please sign in with an RMUTP Administrator account to access the ${BRAND_NAME} Moderation Console.`
              : `Your current account is a student account. Only ${BRAND_NAME} administrators can review escalated disputes and flagged accounts.`}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              href="/login"
              className="rounded-xl bg-[#1e3a8a] px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-900"
            >
              Sign In as Admin
            </Link>
            <Link
              href="/"
              className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Return Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      {/* Header & Low-Admin Architecture Callout */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-900">
              <ShieldAlert className="h-3.5 w-3.5" />
              {BRAND_NAME} · Minimal Admin Moderation Console
            </div>
            <h1 className="mt-2.5 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Exception-Based Moderation &amp; Dispute Queue
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Human admins only review rule-flagged accounts and escalated reports — skill verifications are 100% automated by the quiz engine.
            </p>
          </div>

          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900">
            <div className="flex items-center gap-1.5 font-bold">
              <Sparkles className="h-4 w-4 text-emerald-700" />
              0 Manual Skill Approvals Needed
            </div>
            <p className="mt-0.5 text-emerald-800">
              Automated 70%+ quiz engine verified{" "}
              <strong>{stats?.verifiedSkillCount ?? 0}</strong> mentor skills automatically.
            </p>
          </div>
        </div>
      </section>

      {errorMsg && (
        <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {errorMsg}
        </div>
      )}

      {actionBanner && (
        <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {actionBanner}
        </div>
      )}

      {/* Stats Grid */}
      {stats && (
        <section className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="rounded-2xl border border-teal-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-teal-700">
              <span>Verified Skills Auto-Approved</span>
              <Award className="h-4 w-4" />
            </div>
            <div className="mt-2 text-3xl font-bold text-slate-900">
              {stats.verifiedSkillCount}
            </div>
            <p className="mt-1 text-xs text-slate-600">
              {stats.autoApprovedAttempts} passed quizzes · 0 manual reviews
            </p>
          </div>

          <div className="rounded-2xl border border-amber-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-amber-700">
              <span>Open Reports</span>
              <Flag className="h-4 w-4" />
            </div>
            <div className="mt-2 text-3xl font-bold text-slate-900">
              {stats.openReportsCount}
            </div>
            <p className="mt-1 text-xs text-slate-600">
              {reports.length} total reports logged
            </p>
          </div>

          <div className="rounded-2xl border border-rose-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-rose-700">
              <span>Flagged Accounts</span>
              <AlertTriangle className="h-4 w-4" />
            </div>
            <div className="mt-2 text-3xl font-bold text-slate-900">
              {stats.flaggedUsersCount}
            </div>
            <p className="mt-1 text-xs text-slate-600">
              {stats.suspendedUsersCount} currently suspended
            </p>
          </div>

          <div className="rounded-2xl border border-indigo-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-indigo-700">
              <span>High-Demand Skills</span>
              <ThumbsUp className="h-4 w-4" />
            </div>
            <div className="mt-2 text-3xl font-bold text-slate-900">
              {stats.pendingHighDemandCount}
            </div>
            <p className="mt-1 text-xs text-slate-600">
              ≥ {SKILL_REQUEST_ADMIN_THRESHOLD} votes ready for 1-click approve
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-slate-500">
              <span>Platform Activity</span>
              <Users className="h-4 w-4" />
            </div>
            <div className="mt-2 text-3xl font-bold text-slate-900">
              {stats.totalUsers}
            </div>
            <p className="mt-1 text-xs text-slate-600">
              Users · {stats.totalSessions} mentoring sessions
            </p>
          </div>
        </section>
      )}

      {/* Queue Tabs */}
      <div className="mt-6 flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setActiveTab("flagged")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
            activeTab === "flagged"
              ? "bg-[#1e3a8a] text-white shadow-sm"
              : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          }`}
        >
          <ShieldAlert className="h-4 w-4" />
          Flagged Accounts (Rule-based)
          <span className="rounded-full bg-white/20 px-2 py-0.5 text-xs">
            {flaggedUsers.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("reports")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
            activeTab === "reports"
              ? "bg-[#1e3a8a] text-white shadow-sm"
              : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          }`}
        >
          <Flag className="h-4 w-4" />
          Dispute &amp; Report Queue
          <span className="rounded-full bg-white/20 px-2 py-0.5 text-xs">
            {reports.filter((r) => r.status === "OPEN").length} open
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("skillRequests")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
            activeTab === "skillRequests"
              ? "bg-[#1e3a8a] text-white shadow-sm"
              : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          }`}
        >
          <Layers className="h-4 w-4" />
          คำขอทักษะใหม่ (Demand-Triggered)
          <span
            className={`rounded-full px-2 py-0.5 text-xs ${
              activeTab === "skillRequests"
                ? "bg-white/20 text-white"
                : (stats?.pendingHighDemandCount ?? 0) > 0
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-slate-100 text-slate-700"
            }`}
          >
            {skillRequests.filter((r) => r.status === "PENDING").length} pending
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("quizBank")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
            activeTab === "quizBank"
              ? "bg-[#1e3a8a] text-white shadow-sm"
              : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          }`}
        >
          <BookOpen className="h-4 w-4" />
          เพิ่มคำถามคลังข้อสอบ (Quiz Bank Importer)
          {lowQuizTags.length > 0 && (
            <span
              className={`rounded-full px-2 py-0.5 text-xs ${
                activeTab === "quizBank"
                  ? "bg-white/20 text-white"
                  : "bg-amber-100 text-amber-800"
              }`}
            >
              {lowQuizTags.length} &lt; 5 Qs
            </span>
          )}
        </button>
      </div>

      {/* Tab 1: Flagged Accounts */}
      {activeTab === "flagged" && (
        <section className="mt-5 space-y-4">
          {flaggedUsers.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <ShieldCheck className="mx-auto h-10 w-10 text-emerald-600" />
              <h2 className="mt-3 text-base font-semibold text-slate-900">
                No flagged or suspended accounts
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Accounts automatically appear here when rule thresholds trigger (repeated low reviews, no-shows, or multiple reports).
              </p>
            </div>
          ) : (
            flaggedUsers.map((u) => (
              <div
                key={u.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-bold text-slate-900">
                        {u.displayName}
                      </h2>
                      {u.isFlagged && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          Rule-Flagged
                        </span>
                      )}
                      {u.isSuspended && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-800">
                          <Ban className="h-3.5 w-3.5" />
                          Suspended
                        </span>
                      )}
                    </div>

                    <div className="text-xs text-slate-600">
                      {u.email} · {u.major} (Year {u.yearLevel})
                      {u.studentCode ? ` · ID: ${u.studentCode}` : ""}
                    </div>

                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-700">
                      <span className="inline-flex items-center gap-1 font-medium">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                        Rating: {u.avgRating.toFixed(1)}/5 ({u.reviewCount} reviews)
                      </span>
                      <span className="inline-flex items-center gap-1 font-medium">
                        <Clock className="h-3.5 w-3.5 text-teal-700" />
                        Punctuality: {Math.round(u.punctualityScore)}%
                      </span>
                      {u._count && (
                        <span className="inline-flex items-center gap-1 font-medium text-rose-700">
                          <Flag className="h-3.5 w-3.5" />
                          Reports against user: {u._count.reportsTargeted}
                        </span>
                      )}
                    </div>

                    {u.flagReason && (
                      <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2 text-xs text-amber-950">
                        <strong>Flag Reason:</strong> {u.flagReason}
                      </div>
                    )}
                  </div>

                  <div className="w-full space-y-2.5 lg:w-80">
                    <input
                      type="text"
                      value={userNotes[u.id] ?? ""}
                      onChange={(e) =>
                        setUserNotes((prev) => ({
                          ...prev,
                          [u.id]: e.target.value,
                        }))
                      }
                      placeholder="Optional admin note for suspension..."
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-blue-800 focus:outline-none"
                    />
                    <div className="flex flex-wrap gap-2">
                      {u.isSuspended ? (
                        <button
                          type="button"
                          onClick={() => handleUserAction(u.id, "UNSUSPEND")}
                          disabled={busyKey === `user-${u.id}-UNSUSPEND`}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                        >
                          <UserCheck className="h-3.5 w-3.5" />
                          Unsuspend
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleUserAction(u.id, "SUSPEND")}
                          disabled={busyKey === `user-${u.id}-SUSPEND`}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-rose-700 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-800 disabled:opacity-50"
                        >
                          <Ban className="h-3.5 w-3.5" />
                          Suspend
                        </button>
                      )}

                      {u.isFlagged && (
                        <button
                          type="button"
                          onClick={() => handleUserAction(u.id, "CLEAR_FLAG")}
                          disabled={busyKey === `user-${u.id}-CLEAR_FLAG`}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
                          Clear Flag
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </section>
      )}

      {/* Tab 2: Dispute & Report Queue */}
      {activeTab === "reports" && (
        <section className="mt-5 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {(["ALL", "OPEN", "RESOLVED", "DISMISSED"] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setReportFilter(status)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  reportFilter === status
                    ? "bg-slate-900 text-white"
                    : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                {status}
              </button>
            ))}
          </div>

          {filteredReports.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-600">
              No reports matching this status filter.
            </div>
          ) : (
            filteredReports.map((report) => {
              const statusBadge =
                report.status === "OPEN"
                  ? "border-amber-200 bg-amber-50 text-amber-800"
                  : report.status === "RESOLVED"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-slate-200 bg-slate-100 text-slate-600";

              return (
                <div
                  key={report.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                >
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusBadge}`}
                        >
                          {report.status}
                        </span>
                        <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-800">
                          {report.reason}
                        </span>
                        <span className="text-xs text-slate-400">
                          {formatDateTime(report.createdAt)}
                        </span>
                      </div>

                      <p className="text-sm text-slate-800">
                        {report.details || "No additional details provided."}
                      </p>

                      <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-600">
                        <span>
                          <strong>Reporter:</strong> {report.reporter.displayName} (
                          {report.reporter.email})
                        </span>
                        {report.targetUser && (
                          <span>
                            <strong>Reported User:</strong>{" "}
                            {report.targetUser.displayName} (
                            {report.targetUser.email})
                            {report.targetUser.isFlagged ? " · Flagged" : ""}
                            {report.targetUser.isSuspended ? " · Suspended" : ""}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-3 text-xs">
                        {report.session && (
                          <Link
                            href={`/sessions/${report.session.id}`}
                            className="inline-flex items-center gap-1 font-semibold text-blue-900 hover:underline"
                          >
                            View Session ({report.session.skillTag.name})
                            <ExternalLink className="h-3 w-3" />
                          </Link>
                        )}
                        {report.post && (
                          <Link
                            href={`/qna/${report.post.id}`}
                            className="inline-flex items-center gap-1 font-semibold text-blue-900 hover:underline"
                          >
                            View Q&amp;A Post: {report.post.title}
                            <ExternalLink className="h-3 w-3" />
                          </Link>
                        )}
                      </div>
                    </div>

                    <div className="w-full space-y-2.5 lg:w-80">
                      <textarea
                        rows={2}
                        value={reportNotes[report.id] ?? ""}
                        onChange={(e) =>
                          setReportNotes((prev) => ({
                            ...prev,
                            [report.id]: e.target.value,
                          }))
                        }
                        placeholder="Moderator resolution note..."
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-blue-800 focus:outline-none"
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => handleReportAction(report.id, "RESOLVED")}
                          disabled={busyKey === `report-${report.id}-RESOLVED`}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0f766e] px-3 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Resolve
                        </button>
                        <button
                          type="button"
                          onClick={() => handleReportAction(report.id, "DISMISSED")}
                          disabled={busyKey === `report-${report.id}-DISMISSED`}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Dismiss
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </section>
      )}

      {/* Tab 3: Demand-Triggered Skill Requests */}
      {activeTab === "skillRequests" && (
        <section className="mt-5 space-y-4">
          <div className="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-4 text-xs text-indigo-950">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-indigo-950">
                  คำขอทักษะใหม่ตามความต้องการ (Demand-Triggered Skill Requests)
                </h2>
                <p className="mt-0.5 text-indigo-900">
                  เพื่อลดภาระ Admin คำขอที่ได้รับโหวตครบ{" "}
                  <strong>≥ {SKILL_REQUEST_ADMIN_THRESHOLD} คน</strong>{" "}
                  จะถูกไฮไลต์เป็น{" "}
                  <strong>Ready for 1-Click Approval</strong>{" "}
                  เพื่อให้เปิดเป็น Peer Tag (`isCore: false`) หรือรวมเข้าแท็กมาตรฐานที่มีอยู่ได้ทันที
                </p>
              </div>
              <span className="rounded-full border border-indigo-300 bg-white px-3 py-1 font-semibold text-indigo-900">
                เกณฑ์แนะนำ: ≥ {SKILL_REQUEST_ADMIN_THRESHOLD} โหวต
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { key: "ALL", label: "ทั้งหมด" },
                {
                  key: "HIGH_DEMAND",
                  label: `Ready for 1-Click Approval (≥ ${SKILL_REQUEST_ADMIN_THRESHOLD} โหวต)`,
                },
                { key: "PENDING", label: "PENDING" },
                { key: "APPROVED", label: "APPROVED" },
                { key: "MERGED", label: "MERGED" },
                { key: "REJECTED", label: "REJECTED" },
              ] as const
            ).map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => setRequestFilter(f.key)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  requestFilter === f.key
                    ? "bg-slate-900 text-white"
                    : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {filteredSkillRequests.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-600">
              ไม่มีคำขอทักษะใหม่ในตัวกรองนี้
            </div>
          ) : (
            filteredSkillRequests.map((req) => {
              const isHighDemand =
                req.status === "PENDING" &&
                req.requestCount >= SKILL_REQUEST_ADMIN_THRESHOLD;
              const mergedTag = req.mergedSkillTagId
                ? skillTags.find((t) => t.id === req.mergedSkillTagId)
                : null;
              const approvedTag =
                req.status === "APPROVED"
                  ? skillTags.find((t) => t.slug === req.normalizedSlug)
                  : null;

              const statusBadge =
                req.status === "PENDING"
                  ? isHighDemand
                    ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                    : "border-amber-200 bg-amber-50 text-amber-800"
                  : req.status === "APPROVED"
                    ? "border-teal-200 bg-teal-50 text-teal-800"
                    : req.status === "MERGED"
                      ? "border-blue-200 bg-blue-50 text-blue-800"
                      : "border-slate-200 bg-slate-100 text-slate-600";

              return (
                <div
                  key={req.id}
                  className={`rounded-2xl border bg-white p-5 shadow-sm ${
                    isHighDemand
                      ? "border-emerald-300 ring-1 ring-emerald-200"
                      : "border-slate-200"
                  }`}
                >
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusBadge}`}
                        >
                          {req.status}
                        </span>

                        {req.status === "PENDING" && isHighDemand && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-600 px-2.5 py-0.5 text-xs font-semibold text-white">
                            <Sparkles className="h-3 w-3" />
                            Ready for 1-Click Approval ({req.requestCount} votes)
                          </span>
                        )}

                        {req.status === "PENDING" && !isHighDemand && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                            ต่ำกว่าเกณฑ์ ({req.requestCount}/{SKILL_REQUEST_ADMIN_THRESHOLD} votes)
                          </span>
                        )}

                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                          {req.category.name}
                          {req.category.nameTh ? ` (${req.category.nameTh})` : ""}
                        </span>

                        <span className="text-xs text-slate-400">
                          {formatDateTime(req.createdAt)}
                        </span>
                      </div>

                      <div>
                        <h3 className="text-lg font-bold text-slate-900">
                          {req.displayName}
                          {req.nameTh ? (
                            <span className="ml-2 text-sm font-medium text-slate-600">
                              ({req.nameTh})
                            </span>
                          ) : null}
                        </h3>
                        <div className="text-xs text-slate-500">
                          Slug: <code className="rounded bg-slate-100 px-1.5 py-0.5">{req.normalizedSlug}</code> · เสนอโดย:{" "}
                          {req.createdBy.displayName} ({req.createdBy.email})
                        </div>
                      </div>

                      {req.description && (
                        <p className="text-sm text-slate-700">{req.description}</p>
                      )}

                      <div className="flex flex-wrap items-center gap-3 text-xs">
                        <span className="inline-flex items-center gap-1 font-semibold text-indigo-800">
                          <ThumbsUp className="h-3.5 w-3.5" />
                          ความต้องการรวม: {req.requestCount} คนโหวต
                        </span>

                        {mergedTag && (
                          <span className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1 font-medium text-blue-900">
                            <GitMerge className="h-3.5 w-3.5" />
                            รวมเข้ากับ: {mergedTag.name}
                          </span>
                        )}

                        {approvedTag && (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedSkillTagId(approvedTag.id);
                              setActiveTab("quizBank");
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1 font-semibold text-teal-900 hover:bg-teal-100"
                          >
                            <BookOpen className="h-3.5 w-3.5" />
                            เพิ่มข้อสอบให้แท็กนี้ ({approvedTag._count.quizQuestions} ข้อ)
                          </button>
                        )}
                      </div>
                    </div>

                    {req.status === "PENDING" && (
                      <div className="w-full space-y-2.5 lg:w-96">
                        <button
                          type="button"
                          onClick={() => handleSkillRequestAction(req, "APPROVE")}
                          disabled={busyKey === `skillreq-${req.id}-APPROVE`}
                          className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#0f766e] px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          อนุมัติเป็นแท็กแลกเปลี่ยน (Peer Tag)
                        </button>

                        <div className="flex gap-2">
                          <select
                            aria-label={`Select merge target for ${req.displayName}`}
                            value={mergeTargets[req.id] ?? ""}
                            onChange={(e) =>
                              setMergeTargets((prev) => ({
                                ...prev,
                                [req.id]: e.target.value,
                              }))
                            }
                            className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs focus:border-blue-800 focus:outline-none"
                          >
                            {skillTags.map((tag) => (
                              <option key={tag.id} value={tag.id}>
                                {tag.name}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => handleSkillRequestAction(req, "MERGE")}
                            disabled={busyKey === `skillreq-${req.id}-MERGE`}
                            className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-blue-300 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-900 hover:bg-blue-100 disabled:opacity-50"
                          >
                            <GitMerge className="h-3.5 w-3.5" />
                            รวมเข้าแท็กที่มีอยู่ (Merge)
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleSkillRequestAction(req, "REJECT")}
                          disabled={busyKey === `skillreq-${req.id}-REJECT`}
                          className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                        >
                          <XCircle className="h-3.5 w-3.5 text-rose-600" />
                          ปฏิเสธ
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </section>
      )}

      {/* Tab 4: Quiz Bank Importer */}
      {activeTab === "quizBank" && (
        <section className="mt-5 space-y-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  เพิ่มคำถามคลังข้อสอบ (Quiz Bank Importer)
                </h2>
                <p className="mt-1 text-xs text-slate-600">
                  สำหรับ Admin / อาจารย์ / TA เพิ่มคำถามยืนยันทักษะให้แท็กใหม่หรือแท็กที่มีข้อสอบน้อยกว่า 5 ข้อ (ต้องมีข้อสอบอย่างน้อย 5 ข้อเพื่อสุ่มแบบทดสอบ 5 ข้อได้อย่างสมดุล)
                </p>
              </div>

              <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
                <button
                  type="button"
                  onClick={() => setQuizImportMode("FORM")}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    quizImportMode === "FORM"
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <PlusCircle className="h-3.5 w-3.5" />
                  เพิ่มทีละข้อ (SINGLE_CHOICE)
                </button>
                <button
                  type="button"
                  onClick={() => setQuizImportMode("JSON")}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    quizImportMode === "JSON"
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <FileCode2 className="h-3.5 w-3.5" />
                  นำเข้า JSON Array
                </button>
              </div>
            </div>

            {/* Highlight tags with < 5 questions */}
            {lowQuizTags.length > 0 && (
              <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/70 p-3.5">
                <div className="text-xs font-bold text-amber-900">
                  แท็กที่ยังมีข้อสอบน้อยกว่า 5 ข้อ (คลิกเพื่อเลือก):
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {lowQuizTags.map((tag) => (
                    <button
                      key={tag.id}
                      type="button"
                      onClick={() => setSelectedSkillTagId(tag.id)}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition ${
                        selectedSkillTagId === tag.id
                          ? "border-amber-700 bg-amber-700 text-white"
                          : "border-amber-300 bg-white text-amber-900 hover:bg-amber-100"
                      }`}
                    >
                      <span>{tag.name}</span>
                      <span className="rounded-full bg-black/10 px-1.5 py-0.5 text-[10px]">
                        {tag._count.quizQuestions} ข้อ
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* SkillTag selector */}
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="quiz-skill-tag"
                  className="block text-xs font-semibold text-slate-700"
                >
                  เลือกแท็กทักษะ (SkillTag)
                </label>
                <select
                  id="quiz-skill-tag"
                  value={selectedSkillTagId}
                  onChange={(e) => setSelectedSkillTagId(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-blue-800 focus:outline-none"
                >
                  {skillTags.map((tag) => {
                    const count = tag._count.quizQuestions;
                    const needsMore = count < 5;
                    return (
                      <option key={tag.id} value={tag.id}>
                        {tag.name} — {count} ข้อ
                        {needsMore ? " (แนะนำเพิ่ม < 5)" : ""}
                        {!tag.isCore ? " [Peer Tag]" : ""}
                      </option>
                    );
                  })}
                </select>
              </div>

              {selectedSkillTag && (
                <div className="flex items-end">
                  <div
                    className={`w-full rounded-xl border px-4 py-2.5 text-xs ${
                      selectedSkillTag._count.quizQuestions < 5
                        ? "border-amber-200 bg-amber-50 text-amber-900"
                        : "border-emerald-200 bg-emerald-50 text-emerald-900"
                    }`}
                  >
                    <div className="font-bold">
                      {selectedSkillTag.name}
                      {selectedSkillTag.nameTh
                        ? ` (${selectedSkillTag.nameTh})`
                        : ""}
                    </div>
                    <div className="mt-0.5">
                      คลังข้อสอบปัจจุบัน:{" "}
                      <strong>{selectedSkillTag._count.quizQuestions}</strong> ข้อ{" "}
                      {selectedSkillTag._count.quizQuestions < 5
                        ? "· แนะนำให้เพิ่มอย่างน้อย 5 ข้อ"
                        : "· พร้อมสำหรับระบบสุ่มแบบทดสอบอัตโนมัติ"}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {quizImportMode === "FORM" ? (
              <form
                onSubmit={handleQuickSingleQuestionSubmit}
                className="mt-5 space-y-4 border-t border-slate-100 pt-5"
              >
                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700">
                      โจทย์คำถาม (SINGLE_CHOICE)
                    </label>
                    <textarea
                      rows={2}
                      value={quickPrompt}
                      onChange={(e) => setQuickPrompt(e.target.value)}
                      placeholder="เช่น: ข้อใดคือแนวปฏิบัติที่ถูกต้องในการตั้งค่า Network Firewall พื้นฐาน?"
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-blue-800 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      ระดับความยาก
                    </label>
                    <select
                      value={quickDifficulty}
                      onChange={(e) =>
                        setQuickDifficulty(
                          e.target.value as "EASY" | "MEDIUM" | "HARD"
                        )
                      }
                      className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-800 focus:outline-none"
                    >
                      <option value="EASY">EASY</option>
                      <option value="MEDIUM">MEDIUM</option>
                      <option value="HARD">HARD</option>
                    </select>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  {(["a", "b", "c", "d"] as const).map((optKey) => (
                    <div key={optKey}>
                      <label className="block text-xs font-semibold text-slate-700">
                        ตัวเลือก {optKey.toUpperCase()}
                      </label>
                      <input
                        type="text"
                        value={quickOptions[optKey]}
                        onChange={(e) =>
                          setQuickOptions((prev) => ({
                            ...prev,
                            [optKey]: e.target.value,
                          }))
                        }
                        placeholder={`คำตอบตัวเลือก ${optKey.toUpperCase()}`}
                        className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-blue-800 focus:outline-none"
                      />
                    </div>
                  ))}
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      เฉลยที่ถูกต้อง
                    </label>
                    <select
                      value={quickCorrectAnswer}
                      onChange={(e) =>
                        setQuickCorrectAnswer(
                          e.target.value as "a" | "b" | "c" | "d"
                        )
                      }
                      className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-800 focus:outline-none"
                    >
                      <option value="a">ตัวเลือก A</option>
                      <option value="b">ตัวเลือก B</option>
                      <option value="c">ตัวเลือก C</option>
                      <option value="d">ตัวเลือก D</option>
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700">
                      คำอธิบายเฉลย (Explanation)
                    </label>
                    <input
                      type="text"
                      value={quickExplanation}
                      onChange={(e) => setQuickExplanation(e.target.value)}
                      placeholder="เหตุผลสั้นๆ ที่จะแสดงหลังส่งคำตอบ..."
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-blue-800 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={busyKey === "quiz-import-form"}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#1e3a8a] px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-900 disabled:opacity-50"
                  >
                    <PlusCircle className="h-4 w-4" />
                    เพิ่มคำถามเข้าคลังข้อสอบ
                  </button>
                </div>
              </form>
            ) : (
              <div className="mt-5 space-y-3 border-t border-slate-100 pt-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-700">
                    วาง JSON Array ของคำถาม (`SINGLE_CHOICE`, `MULTI_CHOICE`, `MATCHING`)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setBulkJsonText(
                        buildSampleQuizTemplate(
                          selectedSkillTag?.name ?? "New Skill"
                        )
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-300 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-900 hover:bg-indigo-100"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    โหลดเทมเพลต JSON ตัวอย่าง (Prefill Sample Template)
                  </button>
                </div>

                <textarea
                  rows={12}
                  value={bulkJsonText}
                  onChange={(e) => setBulkJsonText(e.target.value)}
                  placeholder='[{"questionType": "SINGLE_CHOICE", "difficulty": "MEDIUM", "prompt": "...", "options": [{"id":"a","label":"..."},{"id":"b","label":"..."}], "correctAnswer": "a", "explanation": "..."}]'
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 p-3 font-mono text-xs text-slate-900 focus:border-blue-800 focus:bg-white focus:outline-none"
                />

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleBulkJsonImport}
                    disabled={busyKey === "quiz-import-json"}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#0f766e] px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                  >
                    <FileCode2 className="h-4 w-4" />
                    นำเข้าชุดคำถาม JSON (1-Click Import)
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
