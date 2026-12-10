"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  CircleDot,
  MessageCircle,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Star,
  Tag,
  X,
} from "lucide-react";
import { usePreferences } from "@/components/PreferencesProvider";
import type { AppLanguage } from "@/lib/i18n";
import { detectsHomeworkForHireText } from "@/lib/rules";
import { ACADEMIC_INTEGRITY_PLEDGE, BRAND_NAME } from "@/lib/skills";

interface SkillTagItem {
  id: string;
  slug: string;
  name: string;
  nameTh: string | null;
}

interface SkillCategoryResponse {
  id: string;
  slug: string;
  name: string;
  skills: SkillTagItem[];
}

interface QnAPostItem {
  id: string;
  title: string;
  body: string;
  isResolved: boolean;
  createdAt: string;
  author: {
    id: string;
    displayName: string;
    major: string;
    yearLevel: number;
    avgRating: number;
  };
  skillTag: {
    id: string;
    slug: string;
    name: string;
    nameTh: string | null;
  };
  _count: {
    comments: number;
  };
}

interface CurrentUserSummary {
  id: string;
  displayName: string;
  role: "STUDENT" | "ADMIN";
}

function formatDate(iso: string, lang: AppLanguage): string {
  try {
    return new Date(iso).toLocaleDateString(lang === "th" ? "th-TH" : "en-GB", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return iso;
  }
}

export default function QnABoardPage() {
  const { lang, theme, t } = usePreferences();
  const isWhitePurple = theme === "white-purple";

  const [posts, setPosts] = useState<QnAPostItem[]>([]);
  const [skillTags, setSkillTags] = useState<SkillTagItem[]>([]);
  const [currentUser, setCurrentUser] = useState<CurrentUserSummary | null>(null);

  const [selectedSkill, setSelectedSkill] = useState<string>("all");
  const [resolvedFilter, setResolvedFilter] = useState<"all" | "false" | "true">("all");
  const [searchInput, setSearchInput] = useState<string>("");
  const [activeQuery, setActiveQuery] = useState<string>("");

  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Ask a Question collapsible form
  const [composerOpen, setComposerOpen] = useState<boolean>(false);
  const [skillTagId, setSkillTagId] = useState<string>("");
  const [title, setTitle] = useState<string>("");
  const [body, setBody] = useState<string>("");
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);

  const liveIntegrityFlagged = useMemo(() => {
    const combined = `${title} ${body}`.trim();
    return combined.length > 0 && detectsHomeworkForHireText(combined);
  }, [title, body]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const initialSkill = params.get("skill")?.trim();
    if (initialSkill) {
      setSelectedSkill(initialSkill);
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function loadMeta() {
      try {
        const [skillsRes, meRes] = await Promise.all([
          fetch("/api/skills", { cache: "no-store" }),
          fetch("/api/auth/me", { cache: "no-store" }),
        ]);

        if (skillsRes.ok) {
          const data = (await skillsRes.json()) as {
            categories?: SkillCategoryResponse[];
          };
          const flattened = (data.categories ?? []).flatMap((c) => c.skills);
          if (active) {
            setSkillTags(flattened);
            if (flattened.length > 0) {
              setSkillTagId((prev) => prev || flattened[0].id);
            }
          }
        }

        if (meRes.ok) {
          const meData = (await meRes.json()) as {
            user?: CurrentUserSummary | null;
          };
          if (active) {
            setCurrentUser(meData.user ?? null);
          }
        }
      } catch {
        // Non-blocking metadata load
      }
    }
    void loadMeta();
    return () => {
      active = false;
    };
  }, []);

  const loadPosts = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const params = new URLSearchParams();
      if (selectedSkill && selectedSkill !== "all") {
        params.set("skill", selectedSkill);
      }
      if (resolvedFilter !== "all") {
        params.set("resolved", resolvedFilter);
      }
      if (activeQuery.trim()) {
        params.set("q", activeQuery.trim());
      }

      const qs = params.toString();
      const res = await fetch(`/api/qna${qs ? `?${qs}` : ""}`, {
        cache: "no-store",
      });
      const data = (await res.json()) as {
        posts?: QnAPostItem[];
        error?: string;
      };
      if (!res.ok) {
        setErrorMsg(
          data.error ?? t("ไม่สามารถโหลดกระทู้ถาม-ตอบได้", "Failed to load Q&A posts.")
        );
        return;
      }
      setPosts(data.posts ?? []);
    } catch {
      setErrorMsg(
        t(
          "เกิดข้อผิดพลาดเครือข่ายขณะโหลดกระทู้ถาม-ตอบ",
          "Network error while loading Q&A posts."
        )
      );
    } finally {
      setLoading(false);
    }
  }, [selectedSkill, resolvedFilter, activeQuery, t]);

  useEffect(() => {
    void loadPosts();
  }, [loadPosts]);

  function handleSearchSubmit(e: FormEvent) {
    e.preventDefault();
    setActiveQuery(searchInput.trim());
  }

  async function handleCreatePost(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    setSuccessBanner(null);

    if (!currentUser) {
      setFormError(
        t("กรุณาเข้าสู่ระบบก่อนตั้งคำถาม", "Please sign in to post a question.")
      );
      return;
    }

    if (!skillTagId || !title.trim() || !body.trim()) {
      setFormError(
        t(
          "กรุณาเลือกหมวดทักษะ พร้อมกรอกหัวข้อและรายละเอียดคำถาม",
          "Please choose a skill tag and enter both title and question details."
        )
      );
      return;
    }

    if (detectsHomeworkForHireText(`${title} ${body}`)) {
      setFormError(
        t(
          `ระบบตรวจสอบความซื่อสัตย์ทางวิชาการ: ${BRAND_NAME} มีไว้สำหรับแลกเปลี่ยนความรู้และการเรียนรู้ร่วมกันเท่านั้น ห้ามรับจ้างทำการบ้านหรือทำข้อสอบแทน`,
          `Academic integrity block: ${BRAND_NAME} is strictly for peer learning and mentoring — NOT homework-for-hire or paid assignment/exam completion.`
        )
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/qna", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          skillTagId,
          title: title.trim(),
          body: body.trim(),
        }),
      });

      const data = (await res.json()) as {
        post?: QnAPostItem;
        error?: string;
      };

      if (!res.ok) {
        setFormError(
          data.error ?? t("ไม่สามารถโพสต์คำถามได้", "Unable to post question.")
        );
        return;
      }

      setTitle("");
      setBody("");
      setComposerOpen(false);
      setSuccessBanner(
        t(
          "โพสต์คำถามเพื่อการเรียนรู้ลงในบอร์ดชุมชนเรียบร้อยแล้ว",
          "Your learning question has been posted to the community board."
        )
      );
      await loadPosts();
    } catch {
      setFormError(
        t(
          "เกิดข้อผิดพลาดเครือข่ายขณะสร้างคำถาม",
          "Network error while creating question."
        )
      );
    } finally {
      setSubmitting(false);
    }
  }

  const resolvedCount = posts.filter((p) => p.isResolved).length;
  const openCount = posts.length - resolvedCount;

  return (
    <div className="w-full overflow-x-clip">
      {/* =====================================================================
          EDITORIAL HERO BANNER (Hero Campus + Dual-Theme Scrim)
         ===================================================================== */}
      <section className="relative w-full overflow-hidden border-b border-[var(--border-subtle)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          <img
            src="/images/hero-campus.jpg"
            alt=""
            className="h-full w-full scale-[1.02] object-cover object-center"
          />
          {isWhitePurple ? (
            <>
              <div className="absolute inset-0 bg-gradient-to-b from-[#faf8ff]/90 via-[#f4efff]/82 to-[#faf8ff]/96" />
              <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(109,40,217,0.12)_0%,rgba(250,248,255,0.28)_68%)]" />
            </>
          ) : (
            <>
              <div className="absolute inset-0 bg-gradient-to-b from-[#0a0614]/85 via-[#120b24]/60 to-[#090612]/90" />
              <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(124,58,237,0.18)_0%,rgba(9,6,18,0.45)_70%)]" />
            </>
          )}
        </div>

        <div className="relative z-10 mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div className="max-w-2xl">
              <p className="rmutp-eyebrow flex items-center gap-2">
                <BookOpen className="h-3.5 w-3.5" />
                <span>
                  {t(
                    `${BRAND_NAME} • บอร์ดถาม-ตอบชุมชนวิทย์คอม`,
                    `${BRAND_NAME} • COMMUNITY Q&A BOARD`
                  )}
                </span>
              </p>

              <h1
                className={`rmutp-heading-editorial mt-3 text-3xl sm:text-4xl lg:text-[2.75rem] ${
                  isWhitePurple ? "text-[var(--text-primary)]" : "text-[#ffffff]"
                }`}
              >
                <span
                  className={
                    isWhitePurple ? "text-[var(--text-primary)]" : "text-white/95"
                  }
                >
                  {t("ถาม-ตอบและแลกเปลี่ยน", "Community Q&A")}
                </span>{" "}
                <strong
                  className={
                    isWhitePurple ? "text-[#5b21b6]" : "text-[#ffffff]"
                  }
                >
                  {t("แนวคิดการเรียนรู้", "& Concept Exchange")}
                </strong>
              </h1>

              <p
                className={`mt-3 text-sm leading-relaxed sm:text-base ${
                  isWhitePurple ? "text-[var(--text-secondary)]" : "text-white/80"
                }`}
              >
                {t(
                  "สอบถามแนวคิดพื้นฐาน แลกเปลี่ยนวิธีแก้บั๊ก และรับคำแนะนำจากพี่เลี้ยง RMUTP ที่ผ่านการยืนยันทักษะ",
                  "Ask conceptual questions, share debugging insights, and get guidance from verified RMUTP peer mentors."
                )}
              </p>

              {/* Editorial Board Stats Chips */}
              <div className="mt-5 flex flex-wrap items-center gap-2.5">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold backdrop-blur-md ${
                    isWhitePurple
                      ? "border-amber-300/80 bg-amber-50/90 text-amber-900"
                      : "border-amber-400/35 bg-amber-500/15 text-amber-200"
                  }`}
                >
                  <CircleDot className="h-3.5 w-3.5" />
                  {t(`${openCount} รอคำตอบ`, `${openCount} Open`)}
                </span>

                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold backdrop-blur-md ${
                    isWhitePurple
                      ? "border-emerald-300/80 bg-emerald-50/90 text-emerald-900"
                      : "border-emerald-400/35 bg-emerald-500/15 text-emerald-200"
                  }`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {t(`${resolvedCount} แก้ไขแล้ว`, `${resolvedCount} Resolved`)}
                </span>

                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold backdrop-blur-md ${
                    isWhitePurple
                      ? "border-[var(--border-strong)] bg-white/88 text-[#4c1d95]"
                      : "border-[#d8ba8e]/45 bg-[#120c22]/75 text-[#f5e7cf]"
                  }`}
                >
                  <MessageCircle className="h-3.5 w-3.5 text-[var(--gold-eyebrow)]" />
                  {t(`${posts.length} กระทู้ที่แสดง`, `${posts.length} Threads`)}
                </span>
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setFormError(null);
                  setComposerOpen((prev) => !prev);
                }}
                className="rmutp-btn-gold inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-semibold"
              >
                {composerOpen ? (
                  <>
                    <X className="h-4 w-4" />
                    <span>{t("ปิดแบบฟอร์ม", "Close Form")}</span>
                  </>
                ) : (
                  <>
                    <Plus className="h-4 w-4" />
                    <span>{t("ตั้งคำถามใหม่", "Ask a Question")}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {/* Learning-Only Integrity Reminder */}
        <div
          className={`flex items-start gap-3 rounded-2xl border px-4 py-3.5 text-xs sm:text-sm ${
            isWhitePurple
              ? "border-[#d8ba8e]/65 bg-[#fbf6ec] text-[#5c3d12]"
              : "border-[#d8ba8e]/30 bg-[#d8ba8e]/10 text-[#f5e7cf]"
          }`}
        >
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--gold-eyebrow)]" />
          <div>
            <span className="font-semibold">
              {t("เพื่อการเรียนรู้และแนะแนวเท่านั้น: ", "Learning & Mentoring Only: ")}
            </span>
            {t(
              "เพื่อการเรียนรู้และแนะแนวร่วมกันเท่านั้น — ห้ามรับจ้างทำการบ้าน โกงข้อสอบ หรือทำชิ้นงานแทนกัน",
              ACADEMIC_INTEGRITY_PLEDGE
            )}
          </div>
        </div>

        {successBanner && (
          <div className="mt-4 flex items-center justify-between rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            <span>{successBanner}</span>
            <button
              type="button"
              onClick={() => setSuccessBanner(null)}
              aria-label={t("ปิดการแจ้งเตือน", "Dismiss notice")}
              className="text-emerald-700 hover:opacity-80"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Collapsible Ask a Question Form */}
        {composerOpen && (
          <section className="rmutp-card-3d mt-6 rounded-[1.5rem] border border-[var(--border-strong)] bg-[var(--bg-surface)] p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="rmutp-eyebrow">
                  {t("สร้างกระทู้เรียนรู้ใหม่", "NEW LEARNING THREAD")}
                </p>
                <h2 className="rmutp-heading-editorial mt-1 text-xl text-[var(--text-primary)]">
                  <span>{t("ตั้งคำถาม", "Ask a")}</span>{" "}
                  <strong
                    className={
                      isWhitePurple ? "text-[#5b21b6]" : "text-white"
                    }
                  >
                    {t("เพื่อการเรียนรู้", "Learning Question")}
                  </strong>
                </h2>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  {t(
                    "เน้นการทำความเข้าใจหลักการ โครงสร้าง หรืออธิบายข้อผิดพลาด — ไม่ใช่การจ้างทำการบ้าน",
                    "Focus on understanding concepts, architecture, or error explanations — never homework-for-hire."
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setComposerOpen(false)}
                aria-label={t("ปิดแบบฟอร์ม", "Close form")}
                className="rounded-full p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="rmutp-hairline my-4" />

            {!currentUser ? (
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-6 text-center">
                <p className="text-sm text-[var(--text-secondary)]">
                  {t(
                    "กรุณาเข้าสู่ระบบด้วยบัญชี RMUTP ก่อนตั้งคำถามบนบอร์ด",
                    "Please sign in with your RMUTP account before posting a question."
                  )}
                </p>
                <Link
                  href="/login"
                  className="rmutp-btn-gold mt-4 inline-flex items-center rounded-full px-5 py-2 text-sm font-semibold"
                >
                  {t("เข้าสู่ระบบเพื่อตั้งคำถาม", "Sign In to Ask")}
                </Link>
              </div>
            ) : (
              <form onSubmit={handleCreatePost} className="space-y-4">
                {liveIntegrityFlagged && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs text-rose-900 sm:text-sm"
                  >
                    <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
                    <div>
                      <p className="font-semibold">
                        {t(
                          `ถูกระงับโดยระบบความซื่อสัตย์ทางวิชาการ (${BRAND_NAME})`,
                          `Blocked by Academic Integrity Rule (${BRAND_NAME})`
                        )}
                      </p>
                      <p className="mt-0.5">
                        {t(
                          "ตรวจพบข้อความเข้าข่ายจ้างทำการบ้านหรือทำข้อสอบแทน กรุณาปรับคำถามให้เน้นการอธิบายแนวคิดหรือขอคำแนะนำการเรียนรู้",
                          "Detected homework-for-hire or exam-completion phrasing. Please rephrase to ask for concept explanations or learning guidance only."
                        )}
                      </p>
                    </div>
                  </div>
                )}

                {formError && !liveIntegrityFlagged && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
                  >
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                    <span>{formError}</span>
                  </div>
                )}

                {formError && liveIntegrityFlagged && (
                  <p className="text-xs font-medium text-rose-700">{formError}</p>
                )}

                <div className="grid gap-4 sm:grid-cols-3">
                  <div>
                    <label
                      htmlFor="qna-skill-select"
                      className="block text-xs font-semibold text-[var(--text-secondary)]"
                    >
                      {t("หมวดทักษะ", "Skill Tag")}
                    </label>
                    <select
                      id="qna-skill-select"
                      value={skillTagId}
                      onChange={(e) => setSkillTagId(e.target.value)}
                      required
                      className="mt-1.5 w-full rounded-xl border border-[var(--input-border)] px-3.5 py-2.5 text-sm"
                    >
                      {skillTags.map((tag) => (
                        <option key={tag.id} value={tag.id}>
                          {tag.name} {tag.nameTh ? `(${tag.nameTh})` : ""}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="qna-title-input"
                      className="block text-xs font-semibold text-[var(--text-secondary)]"
                    >
                      {t("หัวข้อคำถาม", "Question Title")}
                    </label>
                    <input
                      id="qna-title-input"
                      type="text"
                      required
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder={t(
                        "เช่น Prisma จัดการความสัมพันธ์ 1-to-many ต่างจากตารางเชื่อมอย่างไร?",
                        "e.g. How does Prisma handle 1-to-many relations vs join tables?"
                      )}
                      className="mt-1.5 w-full rounded-xl border border-[var(--input-border)] px-3.5 py-2.5 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="qna-body-input"
                    className="block text-xs font-semibold text-[var(--text-secondary)]"
                  >
                    {t(
                      "รายละเอียดคำถามและสิ่งที่ลองทำแล้ว",
                      "Question Details & What You've Tried"
                    )}
                  </label>
                  <textarea
                    id="qna-body-input"
                    rows={4}
                    required
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    placeholder={t(
                      "อธิบายแนวคิดที่กำลังศึกษา สิ่งที่ได้ลองทำไปแล้ว และจุดที่ยังติดปัญหา...",
                      "Explain the concept you are exploring, what you tried, and where you got stuck..."
                    )}
                    className="mt-1.5 w-full rounded-xl border border-[var(--input-border)] px-3.5 py-2.5 text-sm"
                  />
                </div>

                <div className="rmutp-hairline" />

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <span className="text-xs text-[var(--text-muted)]">
                    {t("โพสต์ในชื่อ", "Posting as")}{" "}
                    <strong className="text-[var(--text-primary)]">
                      {currentUser.displayName}
                    </strong>{" "}
                    ·{" "}
                    {t("เพื่อการเรียนรู้และแนะแนวเท่านั้น", "Learning & mentoring only")}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setComposerOpen(false)}
                      className="rmutp-pill-pop rounded-full border border-[var(--border-strong)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                    >
                      {t("ยกเลิก", "Cancel")}
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="rmutp-btn-gold rounded-full px-6 py-2 text-sm font-semibold disabled:opacity-50"
                    >
                      {submitting
                        ? t("กำลังโพสต์...", "Posting...")
                        : t("เผยแพร่คำถาม", "Publish Question")}
                    </button>
                  </div>
                </div>
              </form>
            )}
          </section>
        )}

        {/* Search & Filters */}
        <section className="mt-7 space-y-5">
          {/* Wide Floating Pill Search Bar (.rmutp-pill-search) + Status Filter */}
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <form
              onSubmit={handleSearchSubmit}
              className="rmutp-pill-search flex flex-1 flex-col gap-2 p-2 sm:flex-row sm:items-center"
            >
              <div className="relative flex flex-1 items-center gap-2.5 px-3 py-1">
                <Search className="h-4 w-4 shrink-0 text-[var(--gold-eyebrow)]" />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder={t(
                    "ค้นหาคำถามด้วยคีย์เวิร์ด (เช่น SQL, Next.js, Figma)...",
                    "Search questions by keyword (e.g., SQL, Next.js, Figma)..."
                  )}
                  className="w-full border-0 bg-transparent p-0 text-sm font-medium text-[var(--text-primary)] placeholder:text-[var(--input-placeholder)] focus:outline-none focus:ring-0"
                />
                {(searchInput || activeQuery) && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchInput("");
                      setActiveQuery("");
                    }}
                    aria-label={t("ล้างคำค้น", "Clear search")}
                    className="rounded-full p-1 text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <button
                type="submit"
                className="rmutp-btn-gold inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full px-5 py-2.5 text-xs font-bold uppercase tracking-[0.12em]"
              >
                <Search className="h-3.5 w-3.5" />
                <span>{t("ค้นหา", "Search")}</span>
              </button>
            </form>

            {/* Resolved Status Filter */}
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { key: "all", label: t("คำถามทั้งหมด", "All Questions") },
                  { key: "false", label: t("รอคำตอบ", "Unresolved") },
                  { key: "true", label: t("แก้ไขแล้ว", "Resolved") },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setResolvedFilter(opt.key)}
                  className={`rmutp-pill-pop rounded-full px-4 py-2 text-xs font-semibold ${
                    resolvedFilter === opt.key
                      ? "rmutp-btn-gold"
                      : "border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Skill Tag Filter Pills */}
          <div className="rmutp-card-3d rounded-[1.5rem] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-1 inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--gold-eyebrow)]">
                <Tag className="h-3.5 w-3.5" />
                {t("กรองตามทักษะ:", "FILTER BY SKILL:")}
              </span>
              <button
                type="button"
                onClick={() => setSelectedSkill("all")}
                className={`rmutp-pill-pop rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                  selectedSkill === "all"
                    ? "bg-[var(--accent-primary)] text-white shadow-sm shadow-violet-600/25"
                    : "border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)]"
                }`}
              >
                {t("ทักษะทั้งหมด", "All Skills")}
              </button>
              {skillTags.map((tag) => (
                <button
                  key={tag.id}
                  type="button"
                  onClick={() => setSelectedSkill(tag.slug)}
                  className={`rmutp-pill-pop rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                    selectedSkill === tag.slug
                      ? "bg-[var(--accent-primary)] text-white shadow-sm shadow-violet-600/25"
                      : "border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)]"
                  }`}
                >
                  {lang === "th" && tag.nameTh ? tag.nameTh : tag.name}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Feed Summary */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
          <span>
            {lang === "th" ? (
              <>
                กำลังแสดง{" "}
                <strong className="text-[var(--text-primary)]">
                  {posts.length}
                </strong>{" "}
                คำถาม ({openCount} รอคำตอบ · {resolvedCount} แก้ไขแล้ว)
              </>
            ) : (
              <>
                Showing{" "}
                <strong className="text-[var(--text-primary)]">
                  {posts.length}
                </strong>{" "}
                question{posts.length === 1 ? "" : "s"} ({openCount} open ·{" "}
                {resolvedCount} resolved)
              </>
            )}
          </span>
          <Link
            href="/match"
            className="inline-flex items-center gap-1 font-semibold text-[var(--gold-eyebrow)] hover:underline"
          >
            <span>
              {t(
                "ต้องการติวแบบ 1 ต่อ 1? ค้นหาติวเตอร์ที่ผ่านการยืนยัน",
                "Need 1-on-1 mentoring? Find a Verified Mentor"
              )}
            </span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {/* Questions List */}
        {errorMsg && (
          <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            {errorMsg}
          </div>
        )}

        {loading ? (
          <div className="mt-4 space-y-4">
            {[1, 2, 3].map((item) => (
              <div
                key={item}
                className="h-40 animate-pulse rounded-[1.5rem] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6"
              />
            ))}
          </div>
        ) : posts.length === 0 ? (
          <div className="rmutp-card-3d mt-4 rounded-[1.5rem] border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] p-10 text-center">
            <MessageCircle className="mx-auto h-10 w-10 text-[var(--gold-eyebrow)]" />
            <h2 className="mt-3 text-base font-semibold text-[var(--text-primary)]">
              {t("ไม่พบคำถามที่ตรงกับตัวกรอง", "No matching questions found")}
            </h2>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              {t(
                "ลองล้างตัวกรอง หรือเป็นคนแรกที่ตั้งคำถามเชิงแนวคิดสำหรับทักษะนี้!",
                "Try clearing filters or be the first to ask a conceptual question for this skill!"
              )}
            </p>
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            {posts.map((post) => {
              const excerpt =
                post.body.length > 180
                  ? `${post.body.slice(0, 180).trimEnd()}...`
                  : post.body;
              return (
                <Link
                  key={post.id}
                  href={`/qna/${post.id}`}
                  className="rmutp-card-3d group block rounded-[1.5rem] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center rounded-full border px-3 py-0.5 text-xs font-semibold ${
                          isWhitePurple
                            ? "border-[#d8ba8e]/75 bg-[#fbf4e7] text-[#7c5620]"
                            : "border-[#d8ba8e]/45 bg-[#d8ba8e]/15 text-[#f5e7cf]"
                        }`}
                      >
                        {lang === "th" && post.skillTag.nameTh
                          ? `${post.skillTag.nameTh} (${post.skillTag.name})`
                          : post.skillTag.name}
                      </span>
                      {post.isResolved ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {t("แก้ไขแล้ว", "Resolved")}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                          <CircleDot className="h-3.5 w-3.5" />
                          {t("รอคำตอบ", "Open")}
                        </span>
                      )}
                    </div>

                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-1 text-xs font-semibold text-[var(--text-secondary)]">
                      <MessageCircle className="h-3.5 w-3.5 text-[var(--gold-eyebrow)]" />
                      {post._count.comments}{" "}
                      {lang === "th"
                        ? "คำตอบ"
                        : post._count.comments === 1
                          ? "reply"
                          : "replies"}
                    </span>
                  </div>

                  <h2 className="mt-3 text-lg font-semibold tracking-tight text-[var(--text-primary)] transition-colors group-hover:text-[var(--accent-secondary)] sm:text-xl">
                    {post.title}
                  </h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
                    {excerpt}
                  </p>

                  <div className="rmutp-hairline my-4" />

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                      <span className="font-semibold text-[var(--text-primary)]">
                        {post.author.displayName}
                      </span>
                      <span>·</span>
                      <span>
                        {post.author.major} ({t("ชั้นปีที่", "Year")}{" "}
                        {post.author.yearLevel})
                      </span>
                      {post.author.avgRating > 0 && (
                        <>
                          <span>·</span>
                          <span className="inline-flex items-center gap-0.5 font-semibold text-amber-500">
                            <Star className="h-3 w-3 fill-amber-400 text-amber-500" />
                            {post.author.avgRating.toFixed(1)}
                          </span>
                        </>
                      )}
                      <span>·</span>
                      <span>{formatDate(post.createdAt, lang)}</span>
                    </div>

                    <div className="inline-flex items-center gap-2.5 text-xs font-semibold text-[var(--text-primary)] transition-colors group-hover:text-[var(--accent-secondary)]">
                      <span className="tracking-[0.04em]">
                        {t("เปิดกระทู้", "Open Thread")}
                      </span>
                      <span aria-hidden="true" className="rmutp-circle-arrow">
                        <ArrowUpRight className="h-4 w-4" />
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
