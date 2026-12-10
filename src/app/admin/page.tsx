"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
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
import { usePreferences } from "@/components/PreferencesProvider";
import type { AppLanguage } from "@/lib/i18n";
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

function buildSampleQuizTemplate(skillName: string, lang: AppLanguage): string {
  const safeName = skillName || "Selected Skill";
  const sample =
    lang === "en"
      ? [
          {
            questionType: "SINGLE_CHOICE",
            difficulty: "EASY",
            prompt: `[${safeName}] Which approach is right when mentoring a peer on this topic?`,
            options: [
              { id: "a", label: "Complete the entire assignment for them to save time" },
              { id: "b", label: "Explain core concepts and guide them step-by-step" },
              { id: "c", label: "Skip verifying whether the output actually works" },
              { id: "d", label: "Avoid explaining the reasoning behind the solution" },
            ],
            correctAnswer: "b",
            explanation:
              "Peer mentoring focuses on building understanding and letting the learner practice hands-on.",
          },
          {
            questionType: "MULTI_CHOICE",
            difficulty: "MEDIUM",
            prompt: `[${safeName}] What should you verify before wrapping up a solution? (Select all that apply)`,
            options: [
              { id: "a", label: "Correctness of results and edge cases" },
              { id: "b", label: "Clarity of explanation so the learner understands" },
              { id: "c", label: "Copying code without running tests" },
              { id: "d", label: "Alignment with academic integrity principles" },
            ],
            correctAnswer: ["a", "b", "d"],
            explanation:
              "Always check correctness, explain clearly, and uphold academic integrity.",
          },
          {
            questionType: "MATCHING",
            difficulty: "MEDIUM",
            prompt: `[${safeName}] Match each mentoring stage with its primary goal`,
            options: {
              left: [
                { id: "L1", label: "Diagnostic Check" },
                { id: "L2", label: "Guided Practice" },
                { id: "L3", label: "Recap & Next Steps" },
              ],
              right: [
                { id: "R1", label: "Summarize key takeaways and topics for further practice" },
                { id: "R2", label: "Assess the learner's current foundation before starting" },
                { id: "R3", label: "Walk through an example and let the learner solve it" },
              ],
            },
            correctAnswer: { L1: "R2", L2: "R3", L3: "R1" },
            explanation:
              "Effective mentoring starts with assessment, guided practice, and a clear recap.",
          },
        ]
      : [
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
            explanation:
              "การติวแบบ Peer Mentoring เน้นสร้างความเข้าใจและให้ผู้เรียนลงมือทำด้วยตนเอง",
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
            explanation:
              "ควรตรวจสอบความถูกต้อง การอธิบายอย่างเป็นระบบ และยึดหลักความซื่อสัตย์ทางวิชาการ",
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
            explanation:
              "โครงสร้างการติวที่ดีเริ่มจากประเมินพื้นฐาน ฝึกทำจริง และสรุปทบทวนท้ายคาบ",
          },
        ];
  return JSON.stringify(sample, null, 2);
}

function formatDateTime(iso: string, lang: AppLanguage): string {
  try {
    return new Date(iso).toLocaleString(lang === "th" ? "th-TH" : "en-GB", {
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
  const { lang, theme, t } = usePreferences();
  const isWhitePurple = theme === "white-purple";

  const [stats, setStats] = useState<AdminStats | null>(null);
  const [flaggedUsers, setFlaggedUsers] = useState<FlaggedUserItem[]>([]);
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [skillRequests, setSkillRequests] = useState<SkillRequestItem[]>([]);
  const [skillTags, setSkillTags] = useState<SkillTagItem[]>([]);

  const [loading, setLoading] = useState<boolean>(true);
  const [accessDenied, setAccessDenied] = useState<
    "unauthenticated" | "forbidden" | null
  >(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [actionBanner, setActionBanner] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<
    "flagged" | "reports" | "skillRequests" | "quizBank"
  >("flagged");
  const [reportFilter, setReportFilter] = useState<
    "ALL" | "OPEN" | "RESOLVED" | "DISMISSED"
  >("ALL");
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
  const [quickDifficulty, setQuickDifficulty] = useState<
    "EASY" | "MEDIUM" | "HARD"
  >("MEDIUM");
  const [quickOptions, setQuickOptions] = useState<{
    a: string;
    b: string;
    c: string;
    d: string;
  }>({
    a: "",
    b: "",
    c: "",
    d: "",
  });
  const [quickCorrectAnswer, setQuickCorrectAnswer] = useState<
    "a" | "b" | "c" | "d"
  >("a");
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
        setErrorMsg(
          data.error ??
            t("ไม่สามารถโหลดคอนโซลผู้ดูแลระบบได้", "Failed to load admin console.")
        );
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
          if (prev && loadedTags.some((tag) => tag.id === prev)) return prev;
          const lowBankTag = loadedTags.find(
            (tag) => tag._count.quizQuestions < 5
          );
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
      setErrorMsg(
        t(
          "เกิดข้อผิดพลาดเครือข่ายขณะโหลดคอนโซลผู้ดูแลระบบ",
          "Network error while loading moderation console."
        )
      );
    } finally {
      setLoading(false);
    }
  }, [t]);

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
    () => skillTags.filter((tag) => tag._count.quizQuestions < 5),
    [skillTags]
  );

  const selectedSkillTag = useMemo(
    () => skillTags.find((tag) => tag.id === selectedSkillTagId) ?? null,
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
        setErrorMsg(
          data.error ??
            t(
              "ไม่สามารถอัปเดตสถานะการดูแลบัญชีได้",
              "Failed to update user moderation status."
            )
        );
        return;
      }

      const actionLabel =
        action === "SUSPEND"
          ? t("ระงับบัญชี", "Suspend")
          : action === "UNSUSPEND"
            ? t("ปลดระงับบัญชี", "Unsuspend")
            : t("ล้างสถานะแจ้งเตือน", "Clear Flag");

      setActionBanner(
        t(
          `บันทึกการดำเนินการ (${actionLabel}) เรียบร้อยแล้ว`,
          `Account moderation action (${action}) saved.`
        )
      );
      await loadAdminData();
    } catch {
      setErrorMsg(
        t(
          "เกิดข้อผิดพลาดเครือข่ายขณะอัปเดตสถานะผู้ใช้",
          "Network error while updating user status."
        )
      );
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
        setErrorMsg(
          data.error ?? t("ไม่สามารถอัปเดตรายงานได้", "Failed to update report.")
        );
        return;
      }

      setActionBanner(
        status === "RESOLVED"
          ? t("ดำเนินการแก้ไขรายงานเรียบร้อยแล้ว", "Report marked as RESOLVED.")
          : t("ปิดคำร้องรายงานเรียบร้อยแล้ว", "Report marked as DISMISSED.")
      );
      await loadAdminData();
    } catch {
      setErrorMsg(
        t(
          "เกิดข้อผิดพลาดเครือข่ายขณะอัปเดตรายงาน",
          "Network error while updating report."
        )
      );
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
        setErrorMsg(
          t(
            "กรุณาเลือกแท็กปลายทางก่อนกดรวมแท็ก (Merge)",
            "Please select a target skill tag before merging."
          )
        );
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
        setErrorMsg(
          data.error ??
            t(
              "ไม่สามารถดำเนินการกับคำขอทักษะได้",
              "Unable to process skill request."
            )
        );
        return;
      }

      if (action === "APPROVE") {
        setActionBanner(
          t(
            `อนุมัติ "${req.displayName}" เป็นแท็กแลกเปลี่ยน (Peer Tag) เรียบร้อยแล้ว — สามารถใช้งานจับคู่ได้ทันทีหรือเพิ่มข้อสอบใน Quiz Bank Importer`,
            `Approved "${req.displayName}" as a Peer Tag — it is now live for matching and ready for questions in Quiz Bank Importer.`
          )
        );
        if (data.skillTag?.id) {
          setSelectedSkillTagId(data.skillTag.id);
        }
      } else if (action === "MERGE") {
        setActionBanner(
          t(
            `รวมคำขอ "${req.displayName}" เข้ากับแท็ก "${data.mergedSkillTag?.name ?? ""}" เรียบร้อยแล้ว`,
            `Merged "${req.displayName}" into "${data.mergedSkillTag?.name ?? ""}".`
          )
        );
      } else {
        setActionBanner(
          t(
            `ปฏิเสธคำขอ "${req.displayName}" เรียบร้อยแล้ว`,
            `Rejected skill request "${req.displayName}".`
          )
        );
      }

      await loadAdminData();
    } catch {
      setErrorMsg(
        t(
          "เกิดข้อผิดพลาดเครือข่ายขณะดำเนินการคำขอทักษะ",
          "Network error while processing skill request."
        )
      );
    } finally {
      setBusyKey(null);
    }
  }

  async function handleQuickSingleQuestionSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedSkillTagId) {
      setErrorMsg(
        t(
          "กรุณาเลือก SkillTag ก่อนเพิ่มคำถาม",
          "Please select a SkillTag before adding a question."
        )
      );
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
      setErrorMsg(
        t(
          "กรุณากรอกคำถามและตัวเลือก a, b, c, d ให้ครบทุกช่อง",
          "Please enter the question prompt and all options (A, B, C, D)."
        )
      );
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
        setErrorMsg(
          data.error ??
            t("ไม่สามารถบันทึกคำถามได้", "Unable to save quiz question.")
        );
        return;
      }

      setActionBanner(
        t(
          `เพิ่มคำถาม 1 ข้อเข้าคลังข้อสอบ "${data.skillTag?.name ?? ""}" สำเร็จ (รวมทั้งหมด ${data.totalQuestions ?? 0} ข้อ)`,
          `Added 1 question to "${data.skillTag?.name ?? ""}" quiz bank (${data.totalQuestions ?? 0} total).`
        )
      );
      setQuickPrompt("");
      setQuickOptions({ a: "", b: "", c: "", d: "" });
      setQuickExplanation("");
      setQuickCorrectAnswer("a");
      await loadAdminData();
    } catch {
      setErrorMsg(
        t(
          "เกิดข้อผิดพลาดเครือข่ายขณะเพิ่มคำถาม",
          "Network error while adding quiz question."
        )
      );
    } finally {
      setBusyKey(null);
    }
  }

  async function handleBulkJsonImport() {
    if (!selectedSkillTagId) {
      setErrorMsg(
        t(
          "กรุณาเลือก SkillTag ก่อนนำเข้าชุดคำถาม",
          "Please select a SkillTag before importing questions."
        )
      );
      return;
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(bulkJsonText);
    } catch {
      setErrorMsg(
        t(
          "รูปแบบ JSON ไม่ถูกต้อง กรุณาตรวจสอบเครื่องหมายวงเล็บและเครื่องหมายคำพูด",
          "Invalid JSON syntax. Please verify brackets and quotation marks."
        )
      );
      return;
    }

    if (!Array.isArray(parsed) || parsed.length === 0) {
      setErrorMsg(
        t(
          "JSON ต้องเป็น Array ของคำถามอย่างน้อย 1 ข้อ",
          "JSON must be a non-empty array of quiz questions."
        )
      );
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
        setErrorMsg(
          data.error ??
            t("ไม่สามารถนำเข้าชุดคำถาม JSON ได้", "Failed to import JSON quiz questions.")
        );
        return;
      }

      setActionBanner(
        t(
          `นำเข้าคำถาม ${data.createdCount ?? 0} ข้อเข้าคลัง "${data.skillTag?.name ?? ""}" สำเร็จ (รวมทั้งหมด ${data.totalQuestions ?? 0} ข้อ)`,
          `Imported ${data.createdCount ?? 0} questions into "${data.skillTag?.name ?? ""}" (${data.totalQuestions ?? 0} total).`
        )
      );
      await loadAdminData();
    } catch {
      setErrorMsg(
        t(
          "เกิดข้อผิดพลาดเครือข่ายขณะนำเข้าชุดคำถาม JSON",
          "Network error while importing quiz JSON."
        )
      );
    } finally {
      setBusyKey(null);
    }
  }

  function renderReportStatusLabel(status: ReportItem["status"]): string {
    if (status === "OPEN") return t("รอตรวจสอบ", "OPEN");
    if (status === "RESOLVED") return t("แก้ไขแล้ว", "RESOLVED");
    return t("ยกคำร้อง", "DISMISSED");
  }

  function renderSkillRequestStatusLabel(
    status: SkillRequestItem["status"]
  ): string {
    if (status === "PENDING") return t("รอดำเนินการ", "PENDING");
    if (status === "APPROVED") return t("อนุมัติแล้ว", "APPROVED");
    if (status === "MERGED") return t("รวมแท็กแล้ว", "MERGED");
    return t("ปฏิเสธแล้ว", "REJECTED");
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
        <div className="h-52 animate-pulse rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {[1, 2, 3, 4, 5].map((n) => (
            <div
              key={n}
              className="h-28 animate-pulse rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
            />
          ))}
        </div>
        <div className="h-80 animate-pulse rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]" />
      </div>
    );
  }

  if (accessDenied) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6 sm:py-16">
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
                <div className="absolute inset-0 bg-gradient-to-tr from-[#faf8ff]/96 via-[#f3ecff]/90 to-[#ede6fe]/84" />
                <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(109,40,217,0.12)_0%,rgba(250,248,255,0.28)_68%)]" />
              </>
            ) : (
              <>
                <div className="absolute inset-0 bg-gradient-to-tr from-[#080511]/95 via-[#130b26]/82 to-[#0b0718]/72" />
                <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(124,58,237,0.2)_0%,rgba(9,6,18,0.52)_70%)]" />
              </>
            )}
            <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#d8ba8e]/65 to-transparent" />
          </div>

          <div className="relative z-10 p-8 text-center sm:p-10">
            <div
              className={`mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl border backdrop-blur-md ${
                isWhitePurple
                  ? "border-[var(--border-strong)] bg-white/90 text-[#6d28d9] shadow-sm"
                  : "border-[#d8ba8e]/40 bg-[#120c22]/80 text-[#ead6b7]"
              }`}
            >
              <Lock className="h-7 w-7" />
            </div>

            <div className="mt-4">
              <span
                className={`rmutp-eyebrow inline-flex items-center gap-1.5 ${
                  isWhitePurple ? "" : "!text-[#ead6b7]"
                }`}
              >
                <ShieldAlert className="h-3.5 w-3.5" />
                <span>
                  {t(
                    `${BRAND_NAME} • RESTRICTED MODERATION CONSOLE`,
                    `${BRAND_NAME} • RESTRICTED MODERATION CONSOLE`
                  )}
                </span>
              </span>
            </div>

            <h1
              className={`rmutp-heading-editorial mt-3 text-2xl sm:text-3xl ${
                isWhitePurple ? "text-[var(--text-primary)]" : "text-[#ffffff]"
              }`}
            >
              <span
                className={`font-light ${
                  isWhitePurple ? "text-[var(--text-primary)]" : "text-white/95"
                }`}
              >
                {t("จำกัดสิทธิ์เฉพาะ ", "Admin Access ")}
              </span>
              <span
                className={`font-semibold ${
                  isWhitePurple ? "text-[#5b21b6]" : "text-[#ffffff]"
                }`}
              >
                {t("ผู้ดูแลระบบ", "Required")}
              </span>
            </h1>

            <p
              className={`mx-auto mt-3 max-w-lg text-sm leading-relaxed ${
                isWhitePurple
                  ? "text-[var(--text-secondary)]"
                  : "text-white/80"
              }`}
            >
              {accessDenied === "unauthenticated"
                ? t(
                    `กรุณาเข้าสู่ระบบด้วยบัญชีผู้ดูแลระบบ RMUTP เพื่อเข้าใช้งานคอนโซลดูแลความเรียบร้อยของ ${BRAND_NAME}`,
                    `Please sign in with an RMUTP Administrator account to access the ${BRAND_NAME} Moderation Console.`
                  )
                : t(
                    `บัญชีของคุณเป็นบัญชีนักศึกษา เฉพาะผู้ดูแลระบบของ ${BRAND_NAME} เท่านั้นที่สามารถตรวจสอบข้อร้องเรียนและบัญชีที่ถูกแจ้งเตือนได้`,
                    `Your current account is a student account. Only ${BRAND_NAME} administrators can review escalated disputes and flagged accounts.`
                  )}
            </p>

            <div className="rmutp-hairline my-6 opacity-60" />

            <div className="flex flex-wrap justify-center gap-3">
              <Link
                href="/login"
                className="rmutp-btn-gold inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-sm font-semibold"
              >
                <span>{t("เข้าสู่ระบบผู้ดูแล", "Sign In as Admin")}</span>
                <ArrowUpRight className="h-4 w-4" />
              </Link>
              <Link
                href="/"
                className={`rmutp-pill-pop inline-flex items-center gap-2 rounded-full border px-6 py-2.5 text-sm font-semibold backdrop-blur-md transition-colors ${
                  isWhitePurple
                    ? "border-[var(--border-strong)] bg-white/90 text-[#4c1d95] shadow-sm hover:bg-white"
                    : "border-white/25 bg-[#120c22]/65 text-white hover:border-[#ead6b7]/70 hover:bg-[#120c22]/85"
                }`}
              >
                {t("กลับหน้าหลัก", "Return Home")}
              </Link>
            </div>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      {/* Unified Editorial Hero Banner & Low-Admin Architecture Callout */}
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
                <ShieldAlert className="h-3.5 w-3.5" />
                <span>
                  {t(
                    `${BRAND_NAME} • LOW-ADMIN MODERATION CONSOLE`,
                    `${BRAND_NAME} • MINIMAL ADMIN MODERATION CONSOLE`
                  )}
                </span>
              </span>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold backdrop-blur-md ${
                  isWhitePurple
                    ? "border-[var(--border-strong)] bg-white/90 text-[#5b21b6] shadow-sm"
                    : "border-[#d8ba8e]/40 bg-[#120c22]/75 text-[#f5e7cf]"
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>
                  {t("Rule-Based Auto-Flag", "Rule-Based Auto-Flag")}
                </span>
              </span>
            </div>

            <h1
              className={`rmutp-heading-editorial mt-3.5 text-3xl sm:text-4xl lg:text-[2.6rem] ${
                isWhitePurple ? "text-[var(--text-primary)]" : "text-[#ffffff]"
              }`}
            >
              <span
                className={`font-light ${
                  isWhitePurple ? "text-[var(--text-primary)]" : "text-white/95"
                }`}
              >
                {t("ศูนย์ตรวจสอบ ", "Exception-Based Moderation ")}
              </span>
              <span
                className={`font-semibold ${
                  isWhitePurple ? "text-[#5b21b6]" : "text-[#ffffff]"
                }`}
              >
                {t("บัญชีแจ้งเตือนและข้อร้องเรียน", "& Dispute Queue")}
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
                "ผู้ดูแลระบบตรวจสอบเฉพาะบัญชีที่เข้าเกณฑ์แจ้งเตือนและรายงานที่ถูกส่งเข้ามา ส่วนการยืนยันทักษะดำเนินการอัตโนมัติ 100% ผ่านระบบแบบทดสอบ",
                "Human admins only review rule-flagged accounts and escalated reports — skill verifications are 100% automated by the quiz engine."
              )}
            </p>
          </div>

          <div
            className={`rmutp-card-3d shrink-0 rounded-2xl border px-5 py-4 text-xs backdrop-blur-md lg:max-w-sm ${
              isWhitePurple
                ? "border-emerald-300 bg-white/90 text-emerald-950 shadow-sm"
                : "border-emerald-400/35 bg-[#0c1e1a]/80 text-emerald-100"
            }`}
          >
            <div
              className={`flex items-center gap-1.5 font-bold ${
                isWhitePurple ? "text-emerald-800" : "text-emerald-300"
              }`}
            >
              <Sparkles className="h-4 w-4 shrink-0" />
              <span>
                {t(
                  "0 งานอนุมัติทักษะด้วยตนเอง",
                  "0 Manual Skill Approvals Needed"
                )}
              </span>
            </div>
            <p
              className={`mt-1 leading-relaxed ${
                isWhitePurple ? "text-emerald-900" : "text-emerald-100/85"
              }`}
            >
              {lang === "th" ? (
                <>
                  ระบบแบบทดสอบเกณฑ์ 70%+ ยืนยันทักษะติวเตอร์อัตโนมัติแล้ว{" "}
                  <strong>{stats?.verifiedSkillCount ?? 0}</strong> รายการ
                </>
              ) : (
                <>
                  Automated 70%+ quiz engine verified{" "}
                  <strong>{stats?.verifiedSkillCount ?? 0}</strong> mentor skills
                  automatically.
                </>
              )}
            </p>
          </div>
        </div>
      </section>

      {errorMsg && (
        <div
          role="alert"
          className="mt-4 flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
        >
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {actionBanner && (
        <div className="mt-4 flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{actionBanner}</span>
        </div>
      )}

      {/* Editorial KPI Stat Strip (.rmutp-card-3d) */}
      {stats && (
        <section className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="rmutp-card-3d rounded-2xl border border-teal-200 bg-[var(--bg-surface)] p-5">
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-teal-700">
              <span>{t("ทักษะที่ยืนยันอัตโนมัติ", "Verified Auto-Approved")}</span>
              <Award className="h-4 w-4 shrink-0" />
            </div>
            <div className="mt-2.5 text-3xl font-bold tabular-nums text-[var(--text-primary)]">
              {stats.verifiedSkillCount}
            </div>
            <div className="rmutp-hairline my-2.5" />
            <p className="text-xs text-[var(--text-secondary)]">
              {t(
                `สอบผ่าน ${stats.autoApprovedAttempts} ครั้ง · 0 การตรวจด้วยมือ`,
                `${stats.autoApprovedAttempts} passed quizzes · 0 manual reviews`
              )}
            </p>
          </div>

          <div className="rmutp-card-3d rounded-2xl border border-amber-200 bg-[var(--bg-surface)] p-5">
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-amber-700">
              <span>{t("รายงานรอตรวจสอบ", "Open Reports")}</span>
              <Flag className="h-4 w-4 shrink-0" />
            </div>
            <div className="mt-2.5 text-3xl font-bold tabular-nums text-[var(--text-primary)]">
              {stats.openReportsCount}
            </div>
            <div className="rmutp-hairline my-2.5" />
            <p className="text-xs text-[var(--text-secondary)]">
              {t(
                `ทั้งหมด ${reports.length} รายงานในระบบ`,
                `${reports.length} total reports logged`
              )}
            </p>
          </div>

          <div className="rmutp-card-3d rounded-2xl border border-rose-200 bg-[var(--bg-surface)] p-5">
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-rose-700">
              <span>{t("บัญชีที่ถูกแจ้งเตือน", "Flagged Accounts")}</span>
              <AlertTriangle className="h-4 w-4 shrink-0" />
            </div>
            <div className="mt-2.5 text-3xl font-bold tabular-nums text-[var(--text-primary)]">
              {stats.flaggedUsersCount}
            </div>
            <div className="rmutp-hairline my-2.5" />
            <p className="text-xs text-[var(--text-secondary)]">
              {t(
                `ถูกระงับใช้งาน ${stats.suspendedUsersCount} บัญชี`,
                `${stats.suspendedUsersCount} currently suspended`
              )}
            </p>
          </div>

          <div className="rmutp-card-3d rounded-2xl border border-[#d8ba8e]/55 bg-[var(--bg-surface)] p-5">
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[var(--gold-eyebrow)]">
              <span>{t("ทักษะที่คนขอสูง", "High-Demand Skills")}</span>
              <ThumbsUp className="h-4 w-4 shrink-0" />
            </div>
            <div className="mt-2.5 text-3xl font-bold tabular-nums text-[var(--text-primary)]">
              {stats.pendingHighDemandCount}
            </div>
            <div className="rmutp-hairline my-2.5" />
            <p className="text-xs text-[var(--text-secondary)]">
              {t(
                `≥ ${SKILL_REQUEST_ADMIN_THRESHOLD} โหวต พร้อมอนุมัติในคลิกเดียว`,
                `≥ ${SKILL_REQUEST_ADMIN_THRESHOLD} votes ready for 1-click approve`
              )}
            </p>
          </div>

          <div className="rmutp-card-3d rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              <span>{t("ภาพรวมแพลตฟอร์ม", "Platform Activity")}</span>
              <Users className="h-4 w-4 shrink-0" />
            </div>
            <div className="mt-2.5 text-3xl font-bold tabular-nums text-[var(--text-primary)]">
              {stats.totalUsers}
            </div>
            <div className="rmutp-hairline my-2.5" />
            <p className="text-xs text-[var(--text-secondary)]">
              {t(
                `ผู้ใช้ · ${stats.totalSessions} นัดหมายติว`,
                `Users · ${stats.totalSessions} mentoring sessions`
              )}
            </p>
          </div>
        </section>
      )}

      {/* Moderation Queue Tabs (.rmutp-pill-pop + .rmutp-hairline) */}
      <div className="mt-7">
        <div className="flex flex-wrap items-center gap-2.5 pb-4">
          <button
            type="button"
            onClick={() => setActiveTab("flagged")}
            className={`rmutp-pill-pop inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-xs font-semibold sm:text-sm ${
              activeTab === "flagged"
                ? "bg-[var(--accent-primary)] text-white shadow-sm shadow-violet-600/25"
                : "border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
            }`}
          >
            <ShieldAlert className="h-4 w-4" />
            <span>
              {t("บัญชีที่ถูกแจ้งเตือน (ตามกฎ)", "Flagged Accounts")}
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                activeTab === "flagged"
                  ? "bg-white/20 text-white"
                  : "bg-[var(--bg-elevated)] text-[var(--text-primary)]"
              }`}
            >
              {flaggedUsers.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("reports")}
            className={`rmutp-pill-pop inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-xs font-semibold sm:text-sm ${
              activeTab === "reports"
                ? "bg-[var(--accent-primary)] text-white shadow-sm shadow-violet-600/25"
                : "border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Flag className="h-4 w-4" />
            <span>{t("คิวข้อร้องเรียนและรายงาน", "Reports")}</span>
            <span
              className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                activeTab === "reports"
                  ? "bg-white/20 text-white"
                  : "bg-[var(--bg-elevated)] text-[var(--text-primary)]"
              }`}
            >
              {reports.filter((r) => r.status === "OPEN").length}{" "}
              {t("รอตรวจ", "open")}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("skillRequests")}
            className={`rmutp-pill-pop inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-xs font-semibold sm:text-sm ${
              activeTab === "skillRequests"
                ? "bg-[var(--accent-primary)] text-white shadow-sm shadow-violet-600/25"
                : "border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Layers className="h-4 w-4" />
            <span>
              {t(
                "คำขอทักษะใหม่ (Demand-Triggered)",
                "High-Demand Skill Requests"
              )}
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                activeTab === "skillRequests"
                  ? "bg-white/20 text-white"
                  : (stats?.pendingHighDemandCount ?? 0) > 0
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-[var(--bg-elevated)] text-[var(--text-primary)]"
              }`}
            >
              {skillRequests.filter((r) => r.status === "PENDING").length}{" "}
              {t("รอดำเนินการ", "pending")}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("quizBank")}
            className={`rmutp-pill-pop inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-xs font-semibold sm:text-sm ${
              activeTab === "quizBank"
                ? "bg-[var(--accent-primary)] text-white shadow-sm shadow-violet-600/25"
                : "border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
            }`}
          >
            <BookOpen className="h-4 w-4" />
            <span>{t("เพิ่มคำถามคลังข้อสอบ", "Quiz Bank Importer")}</span>
            {lowQuizTags.length > 0 && (
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                  activeTab === "quizBank"
                    ? "bg-white/20 text-white"
                    : "bg-amber-100 text-amber-800"
                }`}
              >
                {lowQuizTags.length} &lt; 5 {t("ข้อ", "Qs")}
              </span>
            )}
          </button>
        </div>
        <div className="rmutp-hairline" />
      </div>

      {/* Tab 1: Flagged Accounts */}
      {activeTab === "flagged" && (
        <section className="mt-5 space-y-4">
          {flaggedUsers.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] p-10 text-center">
              <ShieldCheck className="mx-auto h-10 w-10 text-emerald-500" />
              <h2 className="mt-3 text-base font-semibold text-[var(--text-primary)]">
                {t(
                  "ไม่มีบัญชีที่ถูกแจ้งเตือนหรือถูกระงับ",
                  "No flagged or suspended accounts"
                )}
              </h2>
              <p className="mt-1 text-sm text-[var(--text-secondary)]">
                {t(
                  "บัญชีจะปรากฏที่นี่โดยอัตโนมัติเมื่อเข้าเกณฑ์กฎเกณฑ์ (เช่น คะแนนรีวิวต่ำซ้ำซาก ไม่มาตามนัด หรือถูกรายงานหลายครั้ง)",
                  "Accounts automatically appear here when rule thresholds trigger (repeated low reviews, no-shows, or multiple reports)."
                )}
              </p>
            </div>
          ) : (
            flaggedUsers.map((u) => (
              <div
                key={u.id}
                className="rmutp-card-3d rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6"
              >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-bold text-[var(--text-primary)]">
                        {u.displayName}
                      </h2>
                      {u.isFlagged && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          {t("แจ้งเตือนตามกฎ", "Rule-Flagged")}
                        </span>
                      )}
                      {u.isSuspended && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-800">
                          <Ban className="h-3.5 w-3.5" />
                          {t("ถูกระงับใช้งาน", "Suspended")}
                        </span>
                      )}
                    </div>

                    <div className="text-xs text-[var(--text-secondary)]">
                      {u.email} · {u.major} ({t("ชั้นปีที่", "Year")}{" "}
                      {u.yearLevel})
                      {u.studentCode ? ` · ID: ${u.studentCode}` : ""}
                    </div>

                    <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--text-secondary)]">
                      <span className="inline-flex items-center gap-1 font-medium">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                        {t("คะแนน:", "Rating:")} {u.avgRating.toFixed(1)}/5 (
                        {u.reviewCount} {t("รีวิว", "reviews")})
                      </span>
                      <span className="inline-flex items-center gap-1 font-medium">
                        <Clock className="h-3.5 w-3.5 text-teal-600" />
                        {t("ตรงต่อเวลา:", "Punctuality:")}{" "}
                        {Math.round(u.punctualityScore)}%
                      </span>
                      {u._count && (
                        <span className="inline-flex items-center gap-1 font-medium text-rose-600">
                          <Flag className="h-3.5 w-3.5" />
                          {t("รายงานที่ถูกแจ้ง:", "Reports against user:")}{" "}
                          {u._count.reportsTargeted}
                        </span>
                      )}
                    </div>

                    {u.flagReason && (
                      <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs text-amber-950">
                        <strong>{t("สาเหตุที่แจ้งเตือน:", "Flag Reason:")}</strong>{" "}
                        {u.flagReason}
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
                      placeholder={t(
                        "หมายเหตุผู้ดูแลสำหรับการระงับบัญชี (ถ้ามี)...",
                        "Optional admin note for suspension..."
                      )}
                      className="w-full rounded-xl border border-[var(--input-border)] px-3 py-2 text-xs"
                    />
                    <div className="flex flex-wrap gap-2">
                      {u.isSuspended ? (
                        <button
                          type="button"
                          onClick={() => handleUserAction(u.id, "UNSUSPEND")}
                          disabled={busyKey === `user-${u.id}-UNSUSPEND`}
                          className="rmutp-btn-pop inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
                        >
                          <UserCheck className="h-3.5 w-3.5" />
                          {t("ปลดระงับบัญชี", "Unsuspend")}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleUserAction(u.id, "SUSPEND")}
                          disabled={busyKey === `user-${u.id}-SUSPEND`}
                          className="rmutp-btn-pop inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-50"
                        >
                          <Ban className="h-3.5 w-3.5" />
                          {t("ระงับบัญชี", "Suspend")}
                        </button>
                      )}

                      {u.isFlagged && (
                        <button
                          type="button"
                          onClick={() => handleUserAction(u.id, "CLEAR_FLAG")}
                          disabled={busyKey === `user-${u.id}-CLEAR_FLAG`}
                          className="rmutp-pill-pop inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] disabled:opacity-50"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                          {t("ล้างการแจ้งเตือน", "Clear Flag")}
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
            {(
              [
                { key: "ALL", label: t("ทั้งหมด", "ALL") },
                { key: "OPEN", label: t("รอตรวจสอบ", "OPEN") },
                { key: "RESOLVED", label: t("แก้ไขแล้ว", "RESOLVED") },
                { key: "DISMISSED", label: t("ยกคำร้อง", "DISMISSED") },
              ] as const
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setReportFilter(opt.key)}
                className={`rmutp-pill-pop rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                  reportFilter === opt.key
                    ? "bg-[var(--accent-primary)] text-white shadow-sm shadow-violet-600/25"
                    : "border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {filteredReports.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] p-10 text-center text-sm text-[var(--text-secondary)]">
              {t(
                "ไม่มีรายงานที่ตรงกับตัวกรองสถานะนี้",
                "No reports matching this status filter."
              )}
            </div>
          ) : (
            filteredReports.map((report) => {
              const statusBadge =
                report.status === "OPEN"
                  ? "border-amber-200 bg-amber-50 text-amber-800"
                  : report.status === "RESOLVED"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]";

              return (
                <div
                  key={report.id}
                  className="rmutp-card-3d rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6"
                >
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusBadge}`}
                        >
                          {renderReportStatusLabel(report.status)}
                        </span>
                        <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-800">
                          {report.reason}
                        </span>
                        <span className="text-xs text-[var(--text-muted)]">
                          {formatDateTime(report.createdAt, lang)}
                        </span>
                      </div>

                      <p className="text-sm text-[var(--text-primary)]">
                        {report.details ||
                          t(
                            "ไม่มีรายละเอียดเพิ่มเติม",
                            "No additional details provided."
                          )}
                      </p>

                      <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-[var(--text-secondary)]">
                        <span>
                          <strong>{t("ผู้แจ้ง:", "Reporter:")}</strong>{" "}
                          {report.reporter.displayName} ({report.reporter.email})
                        </span>
                        {report.targetUser && (
                          <span>
                            <strong>{t("ผู้ถูกรายงาน:", "Reported User:")}</strong>{" "}
                            {report.targetUser.displayName} (
                            {report.targetUser.email})
                            {report.targetUser.isFlagged
                              ? t(" · ถูกแจ้งเตือน", " · Flagged")
                              : ""}
                            {report.targetUser.isSuspended
                              ? t(" · ถูกระงับ", " · Suspended")
                              : ""}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-3 text-xs">
                        {report.session && (
                          <Link
                            href={`/sessions/${report.session.id}`}
                            className="inline-flex items-center gap-1 font-semibold text-[var(--accent-secondary)] hover:underline"
                          >
                            {t("ดูห้องนัดหมาย", "View Session")} (
                            {report.session.skillTag.name})
                            <ExternalLink className="h-3 w-3" />
                          </Link>
                        )}
                        {report.post && (
                          <Link
                            href={`/qna/${report.post.id}`}
                            className="inline-flex items-center gap-1 font-semibold text-[var(--accent-secondary)] hover:underline"
                          >
                            {t("ดูโพสต์ถาม-ตอบ:", "View Q&A Post:")}{" "}
                            {report.post.title}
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
                        placeholder={t(
                          "บันทึกการดำเนินการของผู้ดูแล...",
                          "Moderator resolution note..."
                        )}
                        className="w-full rounded-xl border border-[var(--input-border)] px-3 py-2 text-xs"
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            handleReportAction(report.id, "RESOLVED")
                          }
                          disabled={busyKey === `report-${report.id}-RESOLVED`}
                          className="rmutp-btn-pop inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-500 disabled:opacity-50"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {t("ดำเนินการแก้ไข", "Resolve")}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleReportAction(report.id, "DISMISSED")
                          }
                          disabled={busyKey === `report-${report.id}-DISMISSED`}
                          className="rmutp-pill-pop inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] disabled:opacity-50"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          {t("ยกคำร้อง", "Dismiss")}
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
          <div className="rounded-2xl border border-[var(--border-strong)] bg-[var(--accent-soft)] p-4 text-xs text-[var(--text-primary)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-[var(--text-primary)]">
                  {t(
                    "คำขอทักษะใหม่ตามความต้องการ (Demand-Triggered Skill Requests)",
                    "Demand-Triggered Skill Requests"
                  )}
                </h2>
                <p className="mt-0.5 text-[var(--text-secondary)]">
                  {lang === "th" ? (
                    <>
                      เพื่อลดภาระ Admin คำขอที่ได้รับโหวตครบ{" "}
                      <strong>≥ {SKILL_REQUEST_ADMIN_THRESHOLD} คน</strong>{" "}
                      จะถูกไฮไลต์เป็น{" "}
                      <strong>Ready for 1-Click Approval</strong>{" "}
                      เพื่อให้เปิดเป็น Peer Tag (<code>isCore: false</code>)
                      หรือรวมเข้าแท็กมาตรฐานที่มีอยู่ได้ทันที
                    </>
                  ) : (
                    <>
                      To minimize admin workload, requests reaching{" "}
                      <strong>≥ {SKILL_REQUEST_ADMIN_THRESHOLD} votes</strong>{" "}
                      are highlighted as{" "}
                      <strong>Ready for 1-Click Approval</strong> so you can
                      publish them as a Peer Tag (<code>isCore: false</code>) or
                      merge them into an existing tag immediately.
                    </>
                  )}
                </p>
              </div>
              <span className="rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1 font-semibold text-[var(--text-primary)]">
                {t(
                  `เกณฑ์แนะนำ: ≥ ${SKILL_REQUEST_ADMIN_THRESHOLD} โหวต`,
                  `Threshold: ≥ ${SKILL_REQUEST_ADMIN_THRESHOLD} votes`
                )}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { key: "ALL", label: t("ทั้งหมด", "All") },
                {
                  key: "HIGH_DEMAND",
                  label: t(
                    `พร้อมอนุมัติ 1 คลิก (≥ ${SKILL_REQUEST_ADMIN_THRESHOLD} โหวต)`,
                    `Ready for 1-Click Approval (≥ ${SKILL_REQUEST_ADMIN_THRESHOLD} votes)`
                  ),
                },
                { key: "PENDING", label: t("รอดำเนินการ", "PENDING") },
                { key: "APPROVED", label: t("อนุมัติแล้ว", "APPROVED") },
                { key: "MERGED", label: t("รวมแท็กแล้ว", "MERGED") },
                { key: "REJECTED", label: t("ปฏิเสธแล้ว", "REJECTED") },
              ] as const
            ).map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => setRequestFilter(f.key)}
                className={`rmutp-pill-pop rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                  requestFilter === f.key
                    ? "bg-[var(--accent-primary)] text-white shadow-sm shadow-violet-600/25"
                    : "border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {filteredSkillRequests.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] p-10 text-center text-sm text-[var(--text-secondary)]">
              {t(
                "ไม่มีคำขอทักษะใหม่ในตัวกรองนี้",
                "No skill requests found in this filter."
              )}
            </div>
          ) : (
            filteredSkillRequests.map((req) => {
              const isHighDemand =
                req.status === "PENDING" &&
                req.requestCount >= SKILL_REQUEST_ADMIN_THRESHOLD;
              const mergedTag = req.mergedSkillTagId
                ? skillTags.find((tag) => tag.id === req.mergedSkillTagId)
                : null;
              const approvedTag =
                req.status === "APPROVED"
                  ? skillTags.find((tag) => tag.slug === req.normalizedSlug)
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
                      : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]";

              return (
                <div
                  key={req.id}
                  className={`rmutp-card-3d rounded-3xl border bg-[var(--bg-surface)] p-5 sm:p-6 ${
                    isHighDemand
                      ? "border-[#d8ba8e]/75 ring-1 ring-[#d8ba8e]/35"
                      : "border-[var(--border-subtle)]"
                  }`}
                >
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusBadge}`}
                        >
                          {renderSkillRequestStatusLabel(req.status)}
                        </span>

                        {req.status === "PENDING" && isHighDemand && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400 bg-emerald-600 px-2.5 py-0.5 text-xs font-semibold text-white">
                            <Sparkles className="h-3 w-3" />
                            {t(
                              `พร้อมอนุมัติ 1 คลิก (${req.requestCount} โหวต)`,
                              `Ready for 1-Click Approval (${req.requestCount} votes)`
                            )}
                          </span>
                        )}

                        {req.status === "PENDING" && !isHighDemand && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-0.5 text-xs font-medium text-[var(--text-secondary)]">
                            {t(
                              `ต่ำกว่าเกณฑ์ (${req.requestCount}/${SKILL_REQUEST_ADMIN_THRESHOLD} โหวต)`,
                              `Below threshold (${req.requestCount}/${SKILL_REQUEST_ADMIN_THRESHOLD} votes)`
                            )}
                          </span>
                        )}

                        <span className="rounded-full bg-[var(--bg-elevated)] px-2.5 py-0.5 text-xs font-medium text-[var(--text-secondary)]">
                          {lang === "th" && req.category.nameTh
                            ? `${req.category.nameTh} (${req.category.name})`
                            : req.category.name}
                        </span>

                        <span className="text-xs text-[var(--text-muted)]">
                          {formatDateTime(req.createdAt, lang)}
                        </span>
                      </div>

                      <div>
                        <h3 className="text-lg font-bold text-[var(--text-primary)]">
                          {req.displayName}
                          {req.nameTh ? (
                            <span className="ml-2 text-sm font-medium text-[var(--text-secondary)]">
                              ({req.nameTh})
                            </span>
                          ) : null}
                        </h3>
                        <div className="text-xs text-[var(--text-muted)]">
                          {t("Slug:", "Slug:")}{" "}
                          <code className="rounded bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[var(--text-primary)]">
                            {req.normalizedSlug}
                          </code>{" "}
                          · {t("เสนอโดย:", "Proposed by:")}{" "}
                          {req.createdBy.displayName} ({req.createdBy.email})
                        </div>
                      </div>

                      {req.description && (
                        <p className="text-sm text-[var(--text-secondary)]">
                          {req.description}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-3 text-xs">
                        <span className="inline-flex items-center gap-1 font-semibold text-[var(--accent-secondary)]">
                          <ThumbsUp className="h-3.5 w-3.5" />
                          {t(
                            `ความต้องการรวม: ${req.requestCount} คนโหวต`,
                            `Total demand: ${req.requestCount} votes`
                          )}
                        </span>

                        {mergedTag && (
                          <span className="inline-flex items-center gap-1 rounded-lg bg-[var(--accent-soft)] px-2.5 py-1 font-medium text-[var(--text-primary)]">
                            <GitMerge className="h-3.5 w-3.5" />
                            {t("รวมเข้ากับ:", "Merged into:")} {mergedTag.name}
                          </span>
                        )}

                        {approvedTag && (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedSkillTagId(approvedTag.id);
                              setActiveTab("quizBank");
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1 font-semibold text-teal-800 hover:bg-teal-100"
                          >
                            <BookOpen className="h-3.5 w-3.5" />
                            {t(
                              `เพิ่มข้อสอบให้แท็กนี้ (${approvedTag._count.quizQuestions} ข้อ)`,
                              `Add questions (${approvedTag._count.quizQuestions} Qs)`
                            )}
                          </button>
                        )}
                      </div>
                    </div>

                    {req.status === "PENDING" && (
                      <div className="w-full space-y-2.5 lg:w-96">
                        <button
                          type="button"
                          onClick={() =>
                            handleSkillRequestAction(req, "APPROVE")
                          }
                          disabled={busyKey === `skillreq-${req.id}-APPROVE`}
                          className="rmutp-btn-gold inline-flex w-full items-center justify-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-bold disabled:opacity-50"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          {t(
                            "อนุมัติเป็นแท็กแลกเปลี่ยน (Peer Tag)",
                            "Approve as Peer Tag"
                          )}
                        </button>

                        <div className="flex gap-2">
                          <select
                            aria-label={t(
                              `เลือกแท็กปลายทางสำหรับ ${req.displayName}`,
                              `Select merge target for ${req.displayName}`
                            )}
                            value={mergeTargets[req.id] ?? ""}
                            onChange={(e) =>
                              setMergeTargets((prev) => ({
                                ...prev,
                                [req.id]: e.target.value,
                              }))
                            }
                            className="min-w-0 flex-1 rounded-xl border border-[var(--input-border)] px-2.5 py-2 text-xs"
                          >
                            {skillTags.map((tag) => (
                              <option key={tag.id} value={tag.id}>
                                {tag.name}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() =>
                              handleSkillRequestAction(req, "MERGE")
                            }
                            disabled={busyKey === `skillreq-${req.id}-MERGE`}
                            className="rmutp-pill-pop inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--border-strong)] bg-[var(--accent-soft)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--accent-soft-hover)] disabled:opacity-50"
                          >
                            <GitMerge className="h-3.5 w-3.5" />
                            {t("รวมแท็ก (Merge)", "Merge")}
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            handleSkillRequestAction(req, "REJECT")
                          }
                          disabled={busyKey === `skillreq-${req.id}-REJECT`}
                          className="rmutp-pill-pop inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] disabled:opacity-50"
                        >
                          <XCircle className="h-3.5 w-3.5 text-rose-500" />
                          {t("ปฏิเสธคำขอ", "Reject")}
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
          <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-[var(--card-shadow)] sm:p-7">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div>
                <div className="rmutp-eyebrow">
                  {t("VERIFICATION BANK • QUIZ IMPORTER", "VERIFICATION BANK • QUIZ IMPORTER")}
                </div>
                <h2 className="rmutp-heading-editorial mt-1.5 text-xl text-[var(--text-primary)] sm:text-2xl">
                  <span className="font-light">
                    {t("เพิ่มคำถามคลังข้อสอบ ", "Quiz Bank ")}
                  </span>
                  <span className="font-semibold">
                    {t("(Quiz Bank Importer)", "Importer")}
                  </span>
                </h2>
                <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
                  {t(
                    "สำหรับ Admin / อาจารย์ / TA เพิ่มคำถามยืนยันทักษะให้แท็กใหม่หรือแท็กที่มีข้อสอบน้อยกว่า 5 ข้อ (ต้องมีข้อสอบอย่างน้อย 5 ข้อเพื่อสุ่มแบบทดสอบ 5 ข้อได้อย่างสมดุล)",
                    "For Admins / Faculty / TAs to add verification questions to new tags or tags with fewer than 5 questions (at least 5 questions are recommended for balanced 5-question quizzes)."
                  )}
                </p>
              </div>

              <div className="inline-flex rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-1">
                <button
                  type="button"
                  onClick={() => setQuizImportMode("FORM")}
                  className={`rmutp-pill-pop inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                    quizImportMode === "FORM"
                      ? "bg-[var(--accent-primary)] text-white shadow-sm"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <PlusCircle className="h-3.5 w-3.5" />
                  {t("เพิ่มทีละข้อ (SINGLE_CHOICE)", "Single Question Form")}
                </button>
                <button
                  type="button"
                  onClick={() => setQuizImportMode("JSON")}
                  className={`rmutp-pill-pop inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                    quizImportMode === "JSON"
                      ? "bg-[var(--accent-primary)] text-white shadow-sm"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <FileCode2 className="h-3.5 w-3.5" />
                  {t("นำเข้า JSON Array", "Import JSON Array")}
                </button>
              </div>
            </div>
            <div className="rmutp-hairline mt-5" />

            {/* Highlight tags with < 5 questions */}
            {lowQuizTags.length > 0 && (
              <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3.5">
                <div className="text-xs font-bold text-amber-900">
                  {t(
                    "แท็กที่ยังมีข้อสอบน้อยกว่า 5 ข้อ (คลิกเพื่อเลือก):",
                    "Skill tags with fewer than 5 questions (click to select):"
                  )}
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {lowQuizTags.map((tag) => (
                    <button
                      key={tag.id}
                      type="button"
                      onClick={() => setSelectedSkillTagId(tag.id)}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition ${
                        selectedSkillTagId === tag.id
                          ? "border-amber-600 bg-amber-600 text-white"
                          : "border-amber-300 bg-[var(--bg-surface)] text-amber-900 hover:bg-amber-100"
                      }`}
                    >
                      <span>{tag.name}</span>
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                          selectedSkillTagId === tag.id
                            ? "bg-white/20 text-white"
                            : "bg-amber-500/20 text-amber-900"
                        }`}
                      >
                        {tag._count.quizQuestions} {t("ข้อ", "Qs")}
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
                  className="block text-xs font-semibold text-[var(--text-secondary)]"
                >
                  {t("เลือกแท็กทักษะ (SkillTag)", "Select Skill Tag")}
                </label>
                <select
                  id="quiz-skill-tag"
                  value={selectedSkillTagId}
                  onChange={(e) => setSelectedSkillTagId(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[var(--input-border)] px-3 py-2.5 text-sm"
                >
                  {skillTags.map((tag) => {
                    const count = tag._count.quizQuestions;
                    const needsMore = count < 5;
                    return (
                      <option key={tag.id} value={tag.id}>
                        {tag.name} — {count} {t("ข้อ", "Qs")}
                        {needsMore
                          ? t(" (แนะนำเพิ่ม < 5)", " (needs < 5)")
                          : ""}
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
                      {t("คลังข้อสอบปัจจุบัน:", "Current bank:")}{" "}
                      <strong>{selectedSkillTag._count.quizQuestions}</strong>{" "}
                      {t("ข้อ", "questions")}{" "}
                      {selectedSkillTag._count.quizQuestions < 5
                        ? t(
                            "· แนะนำให้เพิ่มอย่างน้อย 5 ข้อ",
                            "· Recommend adding at least 5 questions"
                          )
                        : t(
                            "· พร้อมสำหรับระบบสุ่มแบบทดสอบอัตโนมัติ",
                            "· Ready for automated randomized quizzes"
                          )}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {quizImportMode === "FORM" ? (
              <form
                onSubmit={handleQuickSingleQuestionSubmit}
                className="mt-5 space-y-4 border-t border-[var(--border-subtle)] pt-5"
              >
                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                      {t(
                        "โจทย์คำถาม (SINGLE_CHOICE)",
                        "Question Prompt (SINGLE_CHOICE)"
                      )}
                    </label>
                    <textarea
                      rows={2}
                      value={quickPrompt}
                      onChange={(e) => setQuickPrompt(e.target.value)}
                      placeholder={t(
                        "เช่น: ข้อใดคือแนวปฏิบัติที่ถูกต้องในการตั้งค่า Network Firewall พื้นฐาน?",
                        "e.g., Which practice is recommended when configuring a basic network firewall?"
                      )}
                      className="mt-1 w-full rounded-xl border border-[var(--input-border)] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                      {t("ระดับความยาก", "Difficulty")}
                    </label>
                    <select
                      value={quickDifficulty}
                      onChange={(e) =>
                        setQuickDifficulty(
                          e.target.value as "EASY" | "MEDIUM" | "HARD"
                        )
                      }
                      className="mt-1 w-full rounded-xl border border-[var(--input-border)] px-3 py-2 text-sm"
                    >
                      <option value="EASY">{t("ง่าย (EASY)", "EASY")}</option>
                      <option value="MEDIUM">
                        {t("ปานกลาง (MEDIUM)", "MEDIUM")}
                      </option>
                      <option value="HARD">{t("ยาก (HARD)", "HARD")}</option>
                    </select>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  {(["a", "b", "c", "d"] as const).map((optKey) => (
                    <div key={optKey}>
                      <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                        {t(
                          `ตัวเลือก ${optKey.toUpperCase()}`,
                          `Option ${optKey.toUpperCase()}`
                        )}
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
                        placeholder={t(
                          `คำตอบตัวเลือก ${optKey.toUpperCase()}`,
                          `Answer for option ${optKey.toUpperCase()}`
                        )}
                        className="mt-1 w-full rounded-xl border border-[var(--input-border)] px-3 py-2 text-sm"
                      />
                    </div>
                  ))}
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <div>
                    <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                      {t("เฉลยที่ถูกต้อง", "Correct Answer")}
                    </label>
                    <select
                      value={quickCorrectAnswer}
                      onChange={(e) =>
                        setQuickCorrectAnswer(
                          e.target.value as "a" | "b" | "c" | "d"
                        )
                      }
                      className="mt-1 w-full rounded-xl border border-[var(--input-border)] px-3 py-2 text-sm"
                    >
                      <option value="a">{t("ตัวเลือก A", "Option A")}</option>
                      <option value="b">{t("ตัวเลือก B", "Option B")}</option>
                      <option value="c">{t("ตัวเลือก C", "Option C")}</option>
                      <option value="d">{t("ตัวเลือก D", "Option D")}</option>
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                      {t("คำอธิบายเฉลย (Explanation)", "Explanation")}
                    </label>
                    <input
                      type="text"
                      value={quickExplanation}
                      onChange={(e) => setQuickExplanation(e.target.value)}
                      placeholder={t(
                        "เหตุผลสั้นๆ ที่จะแสดงหลังส่งคำตอบ...",
                        "Brief explanation shown after submitting..."
                      )}
                      className="mt-1 w-full rounded-xl border border-[var(--input-border)] px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={busyKey === "quiz-import-form"}
                    className="rmutp-btn-gold inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-sm font-bold disabled:opacity-50"
                  >
                    <PlusCircle className="h-4 w-4" />
                    {t("เพิ่มคำถามเข้าคลังข้อสอบ", "Add Question to Bank")}
                  </button>
                </div>
              </form>
            ) : (
              <div className="mt-5 space-y-3 border-t border-[var(--border-subtle)] pt-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--text-secondary)]">
                    {t(
                      "วาง JSON Array ของคำถาม (SINGLE_CHOICE, MULTI_CHOICE, MATCHING)",
                      "Paste a JSON array of questions (SINGLE_CHOICE, MULTI_CHOICE, MATCHING)"
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setBulkJsonText(
                        buildSampleQuizTemplate(
                          selectedSkillTag?.name ?? "New Skill",
                          lang
                        )
                      )
                    }
                    className="rmutp-pill-pop inline-flex items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--accent-soft)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--accent-soft-hover)]"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[var(--accent-secondary)]" />
                    {t(
                      "โหลดเทมเพลต JSON ตัวอย่าง",
                      "Prefill Sample JSON Template"
                    )}
                  </button>
                </div>

                <textarea
                  rows={12}
                  value={bulkJsonText}
                  onChange={(e) => setBulkJsonText(e.target.value)}
                  placeholder='[{"questionType": "SINGLE_CHOICE", "difficulty": "MEDIUM", "prompt": "...", "options": [{"id":"a","label":"..."},{"id":"b","label":"..."}], "correctAnswer": "a", "explanation": "..."}]'
                  className="w-full rounded-xl border border-[var(--input-border)] p-3 font-mono text-xs"
                />

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleBulkJsonImport}
                    disabled={busyKey === "quiz-import-json"}
                    className="rmutp-btn-gold inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-sm font-bold disabled:opacity-50"
                  >
                    <FileCode2 className="h-4 w-4" />
                    {t(
                      "นำเข้าชุดคำถาม JSON (1-Click Import)",
                      "1-Click Import JSON Questions"
                    )}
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
