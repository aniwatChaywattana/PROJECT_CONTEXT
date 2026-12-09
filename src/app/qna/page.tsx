"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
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
  const { lang, t } = usePreferences();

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
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      {/* Header */}
      <section className="rmutp-banner-pop relative overflow-hidden rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-[var(--card-shadow)] sm:p-7">
        <div className="pointer-events-none absolute -right-20 -top-20 h-56 w-56 rounded-full bg-violet-600/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 h-48 w-48 rounded-full bg-teal-500/10 blur-3xl" />

        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800 shadow-xs">
                <BookOpen className="h-3.5 w-3.5" />
                {t(`${BRAND_NAME} · บอร์ดถาม-ตอบชุมชน`, `${BRAND_NAME} · Community Q&A Board`)}
              </div>
              <span className="rmutp-float inline-flex items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--accent-soft)] px-3 py-1 text-xs font-bold text-[var(--accent-secondary)] shadow-sm">
                <MessageCircle className="h-3.5 w-3.5" />
                {t(
                  `${openCount} รอคำตอบ • ${resolvedCount} แก้ไขแล้ว`,
                  `${openCount} Open • ${resolvedCount} Resolved`
                )}
              </span>
            </div>
            <h1 className="mt-3 text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
              {t("ถาม-ตอบและแลกเปลี่ยนแนวคิดการเรียนรู้", "Community Q&A & Concept Exchange")}
            </h1>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              {t(
                "สอบถามแนวคิดพื้นฐาน แลกเปลี่ยนวิธีแก้บั๊ก และรับคำแนะนำจากพี่เลี้ยง RMUTP ที่ผ่านการยืนยันทักษะ",
                "Ask conceptual questions, share debugging insights, and get guidance from verified RMUTP peer mentors."
              )}
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setFormError(null);
              setComposerOpen((prev) => !prev);
            }}
            className="rmutp-btn-pop relative inline-flex shrink-0 items-center justify-center gap-2 overflow-hidden rounded-xl bg-[var(--accent-primary)] px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-violet-600/25 hover:bg-[var(--accent-primary-hover)]"
          >
            {composerOpen ? (
              <>
                <X className="h-4 w-4" />
                {t("ปิดแบบฟอร์ม", "Close Form")}
              </>
            ) : (
              <>
                <Plus className="h-4 w-4" />
                {t("ตั้งคำถามใหม่", "Ask a Question")}
              </>
            )}
          </button>
        </div>

        {/* Learning-Only Integrity Reminder */}
        <div className="relative mt-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 sm:text-sm">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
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
      </section>

      {successBanner && (
        <div className="mt-4 flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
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
        <section className="rmutp-banner-pop mt-6 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-6 shadow-[var(--card-shadow)]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-[var(--text-primary)]">
                {t("ตั้งคำถามเพื่อการเรียนรู้", "Ask a Learning Question")}
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                {t(
                  "เน้นการทำความเข้าใจหลักการ โครงสร้าง หรืออธิบายข้อผิดพลาด — ไม่ใช่การจ้างทำการบ้าน",
                  "Focus on understanding concepts, architecture, or error explanations — never homework-for-hire."
                )}
              </p>
            </div>
          </div>

          {!currentUser ? (
            <div className="mt-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-5 text-center">
              <p className="text-sm text-[var(--text-secondary)]">
                {t(
                  "กรุณาเข้าสู่ระบบด้วยบัญชี RMUTP ก่อนตั้งคำถามบนบอร์ด",
                  "Please sign in with your RMUTP account before posting a question."
                )}
              </p>
              <Link
                href="/login"
                className="rmutp-btn-pop relative mt-3 inline-flex items-center overflow-hidden rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--accent-primary-hover)]"
              >
                {t("เข้าสู่ระบบเพื่อตั้งคำถาม", "Sign In to Ask")}
              </Link>
            </div>
          ) : (
            <form onSubmit={handleCreatePost} className="mt-4 space-y-4">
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
                    className="mt-1 w-full rounded-xl border border-[var(--input-border)] px-3 py-2.5 text-sm"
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
                    className="mt-1 w-full rounded-xl border border-[var(--input-border)] px-3.5 py-2.5 text-sm"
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
                  className="mt-1 w-full rounded-xl border border-[var(--input-border)] px-3.5 py-2.5 text-sm"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <span className="text-xs text-[var(--text-muted)]">
                  {t("โพสต์ในชื่อ", "Posting as")}{" "}
                  <strong className="text-[var(--text-primary)]">
                    {currentUser.displayName}
                  </strong>{" "}
                  · {t("เพื่อการเรียนรู้และแนะแนวเท่านั้น", "Learning & mentoring only")}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setComposerOpen(false)}
                    className="rounded-xl border border-[var(--border-strong)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                  >
                    {t("ยกเลิก", "Cancel")}
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rmutp-btn-pop relative overflow-hidden rounded-xl bg-[var(--accent-primary)] px-5 py-2 text-sm font-semibold text-white hover:bg-[var(--accent-primary-hover)] disabled:opacity-50"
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
      <section className="mt-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[var(--card-shadow)]">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          {/* Search Bar */}
          <form onSubmit={handleSearchSubmit} className="flex flex-1 gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder={t(
                  "ค้นหาคำถามด้วยคีย์เวิร์ด (เช่น SQL, Next.js, Figma)...",
                  "Search questions by keyword (e.g., SQL, Next.js, Figma)..."
                )}
                className="w-full rounded-xl border border-[var(--input-border)] py-2.5 pl-10 pr-4 text-sm"
              />
            </div>
            <button
              type="submit"
              className="rmutp-btn-pop relative overflow-hidden rounded-xl bg-[var(--accent-primary)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--accent-primary-hover)]"
            >
              {t("ค้นหา", "Search")}
            </button>
            {activeQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput("");
                  setActiveQuery("");
                }}
                className="rmutp-pill-pop rounded-xl border border-[var(--border-strong)] px-3 py-2.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              >
                {t("ล้างคำค้น", "Clear")}
              </button>
            )}
          </form>

          {/* Resolved Status Filter */}
          <div className="flex flex-wrap items-center gap-1.5">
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
                className={`rmutp-pill-pop rounded-xl px-3 py-2 text-xs font-semibold ${
                  resolvedFilter === opt.key
                    ? "bg-teal-600 text-white shadow-xs"
                    : "border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Skill Tag Filter Pills */}
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[var(--border-subtle)] pt-4">
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--text-muted)]">
            <Tag className="h-3.5 w-3.5" />
            {t("ทักษะ:", "Skills:")}
          </span>
          <button
            type="button"
            onClick={() => setSelectedSkill("all")}
            className={`rmutp-pill-pop rounded-full px-3 py-1 text-xs font-semibold ${
              selectedSkill === "all"
                ? "bg-[var(--accent-primary)] text-white shadow-sm shadow-violet-600/25"
                : "border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
            }`}
          >
            {t("ทักษะทั้งหมด", "All Skills")}
          </button>
          {skillTags.map((tag) => (
            <button
              key={tag.id}
              type="button"
              onClick={() => setSelectedSkill(tag.slug)}
              className={`rmutp-pill-pop rounded-full px-3 py-1 text-xs font-semibold ${
                selectedSkill === tag.slug
                  ? "bg-[var(--accent-primary)] text-white shadow-sm shadow-violet-600/25"
                  : "border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
              }`}
            >
              {lang === "th" && tag.nameTh ? tag.nameTh : tag.name}
            </button>
          ))}
        </div>
      </section>

      {/* Feed Summary */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
        <span>
          {lang === "th" ? (
            <>
              กำลังแสดง <strong>{posts.length}</strong> คำถาม ({openCount} รอคำตอบ ·{" "}
              {resolvedCount} แก้ไขแล้ว)
            </>
          ) : (
            <>
              Showing <strong>{posts.length}</strong> question
              {posts.length === 1 ? "" : "s"} ({openCount} open · {resolvedCount}{" "}
              resolved)
            </>
          )}
        </span>
        <Link
          href="/match"
          className="font-semibold text-[var(--accent-secondary)] hover:text-[var(--accent-primary-hover)] hover:underline"
        >
          {t(
            "ต้องการติวแบบ 1 ต่อ 1? ค้นหาติวเตอร์ที่ผ่านการยืนยัน →",
            "Need 1-on-1 mentoring? Find a Verified Mentor →"
          )}
        </Link>
      </div>

      {/* Questions List */}
      {errorMsg && (
        <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {errorMsg}
        </div>
      )}

      {loading ? (
        <div className="mt-4 space-y-4">
          {[1, 2, 3].map((item) => (
            <div
              key={item}
              className="h-36 animate-pulse rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
            />
          ))}
        </div>
      ) : posts.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] p-10 text-center">
          <MessageCircle className="mx-auto h-10 w-10 text-[var(--text-muted)]" />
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
                className="rmutp-card-3d group block rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center rounded-full border border-[var(--border-strong)] bg-[var(--accent-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--text-secondary)]">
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

                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--bg-elevated)] px-3 py-1 text-xs font-semibold text-[var(--text-secondary)]">
                    <MessageCircle className="h-3.5 w-3.5 text-teal-600" />
                    {post._count.comments}{" "}
                    {lang === "th"
                      ? "คำตอบ"
                      : post._count.comments === 1
                        ? "reply"
                        : "replies"}
                  </span>
                </div>

                <h2 className="mt-3 flex items-center justify-between gap-3 text-lg font-bold text-[var(--text-primary)] transition-colors group-hover:text-[var(--accent-secondary)]">
                  <span>{post.title}</span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[var(--text-muted)] transition-transform duration-200 group-hover:translate-x-1.5 group-hover:text-[var(--accent-secondary)]" />
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
                  {excerpt}
                </p>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3 text-xs text-[var(--text-muted)]">
                  <div className="flex flex-wrap items-center gap-2">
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
                        <span className="inline-flex items-center gap-0.5 font-medium text-amber-600">
                          <Star className="h-3 w-3 fill-amber-400 text-amber-500" />
                          {post.author.avgRating.toFixed(1)}
                        </span>
                      </>
                    )}
                  </div>
                  <span>{formatDate(post.createdAt, lang)}</span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
