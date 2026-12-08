"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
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

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString("th-TH", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return iso;
  }
}

export default function QnABoardPage() {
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
        setErrorMsg(data.error ?? "Failed to load Q&A posts.");
        return;
      }
      setPosts(data.posts ?? []);
    } catch {
      setErrorMsg("Network error while loading Q&A posts.");
    } finally {
      setLoading(false);
    }
  }, [selectedSkill, resolvedFilter, activeQuery]);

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
      setFormError("Please sign in to post a question.");
      return;
    }

    if (!skillTagId || !title.trim() || !body.trim()) {
      setFormError("Please choose a skill tag and enter both title and question details.");
      return;
    }

    if (detectsHomeworkForHireText(`${title} ${body}`)) {
      setFormError(
        `Academic integrity block: ${BRAND_NAME} is strictly for peer learning and mentoring — NOT homework-for-hire or paid assignment/exam completion.`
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
        setFormError(data.error ?? "Unable to post question.");
        return;
      }

      setTitle("");
      setBody("");
      setComposerOpen(false);
      setSuccessBanner("Your learning question has been posted to the community board.");
      await loadPosts();
    } catch {
      setFormError("Network error while creating question.");
    } finally {
      setSubmitting(false);
    }
  }

  const resolvedCount = posts.filter((p) => p.isResolved).length;
  const openCount = posts.length - resolvedCount;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      {/* Header */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800">
              <BookOpen className="h-3.5 w-3.5" />
              {BRAND_NAME} · Community Q&amp;A Board
            </div>
            <h1 className="mt-2.5 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              ถาม-ตอบและแลกเปลี่ยนแนวคิดการเรียนรู้
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Ask conceptual questions, share debugging insights, and get guidance from verified RMUTP peer mentors.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setFormError(null);
              setComposerOpen((prev) => !prev);
            }}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#1e3a8a] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-900"
          >
            {composerOpen ? (
              <>
                <X className="h-4 w-4" />
                Close Form
              </>
            ) : (
              <>
                <Plus className="h-4 w-4" />
                Ask a Question
              </>
            )}
          </button>
        </div>

        {/* Learning-Only Integrity Reminder */}
        <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 sm:text-sm">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <div>
            <span className="font-semibold">Learning &amp; Mentoring Only: </span>
            {ACADEMIC_INTEGRITY_PLEDGE}
          </div>
        </div>
      </section>

      {successBanner && (
        <div className="mt-4 flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <span>{successBanner}</span>
          <button
            type="button"
            onClick={() => setSuccessBanner(null)}
            className="text-emerald-700 hover:text-emerald-950"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Collapsible Ask a Question Form */}
      {composerOpen && (
        <section className="mt-6 rounded-2xl border border-blue-200 bg-white p-6 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Ask a Learning Question (ตั้งคำถามเพื่อการเรียนรู้)
              </h2>
              <p className="mt-0.5 text-xs text-slate-600">
                Focus on understanding concepts, architecture, or error explanations — never homework-for-hire.
              </p>
            </div>
          </div>

          {!currentUser ? (
            <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-5 text-center">
              <p className="text-sm text-slate-700">
                กรุณาเข้าสู่ระบบด้วยบัญชี RMUTP ก่อนตั้งคำถามบนบอร์ด
              </p>
              <Link
                href="/login"
                className="mt-3 inline-flex items-center rounded-xl bg-[#1e3a8a] px-4 py-2 text-sm font-semibold text-white hover:bg-blue-900"
              >
                Sign In to Ask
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
                      Blocked by Academic Integrity Rule ({BRAND_NAME})
                    </p>
                    <p className="mt-0.5">
                      Detected homework-for-hire or exam-completion phrasing. Please rephrase to ask for concept explanations or learning guidance only.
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
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Skill Tag / หมวดทักษะ
                  </label>
                  <select
                    id="qna-skill-select"
                    value={skillTagId}
                    onChange={(e) => setSkillTagId(e.target.value)}
                    required
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-blue-800 focus:outline-none"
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
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Question Title / หัวข้อคำถาม
                  </label>
                  <input
                    id="qna-title-input"
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. How does Prisma handle 1-to-many relations vs join tables?"
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-800 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="qna-body-input"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Question Details &amp; What You&apos;ve Tried / รายละเอียดและสิ่งที่ลองทำแล้ว
                </label>
                <textarea
                  id="qna-body-input"
                  rows={4}
                  required
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder="Explain the concept you are exploring, what you tried, and where you got stuck..."
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-800 focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <span className="text-xs text-slate-500">
                  Posting as <strong>{currentUser.displayName}</strong> · Learning &amp; mentoring only
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setComposerOpen(false)}
                    className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-xl bg-[#1e3a8a] px-5 py-2 text-sm font-semibold text-white hover:bg-blue-900 disabled:opacity-50"
                  >
                    {submitting ? "Posting..." : "Publish Question"}
                  </button>
                </div>
              </div>
            </form>
          )}
        </section>
      )}

      {/* Search & Filters */}
      <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          {/* Search Bar */}
          <form onSubmit={handleSearchSubmit} className="flex flex-1 gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search questions by keyword (e.g., SQL, Next.js, Figma)..."
                className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-4 text-sm focus:border-blue-800 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800"
            >
              Search
            </button>
            {activeQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput("");
                  setActiveQuery("");
                }}
                className="rounded-xl border border-slate-300 px-3 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Clear
              </button>
            )}
          </form>

          {/* Resolved Status Filter */}
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { key: "all", label: "All Questions" },
                { key: "false", label: "Unresolved" },
                { key: "true", label: "Resolved" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setResolvedFilter(opt.key)}
                className={`rounded-xl px-3 py-2 text-xs font-semibold transition ${
                  resolvedFilter === opt.key
                    ? "bg-[#0f766e] text-white"
                    : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Skill Tag Filter Pills */}
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500">
            <Tag className="h-3.5 w-3.5" />
            Skills:
          </span>
          <button
            type="button"
            onClick={() => setSelectedSkill("all")}
            className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
              selectedSkill === "all"
                ? "bg-[#1e3a8a] text-white"
                : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
            }`}
          >
            All Skills
          </button>
          {skillTags.map((tag) => (
            <button
              key={tag.id}
              type="button"
              onClick={() => setSelectedSkill(tag.slug)}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                selectedSkill === tag.slug
                  ? "bg-[#1e3a8a] text-white"
                  : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
              }`}
            >
              {tag.name}
            </button>
          ))}
        </div>
      </section>

      {/* Feed Summary */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
        <span>
          Showing <strong>{posts.length}</strong> question
          {posts.length === 1 ? "" : "s"} ({openCount} open · {resolvedCount} resolved)
        </span>
        <Link
          href="/match"
          className="font-semibold text-blue-900 hover:underline"
        >
          Need 1-on-1 mentoring? Find a Verified Mentor →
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
              className="h-36 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
            />
          ))}
        </div>
      ) : posts.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <MessageCircle className="mx-auto h-10 w-10 text-slate-400" />
          <h2 className="mt-3 text-base font-semibold text-slate-900">
            No matching questions found
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Try clearing filters or be the first to ask a conceptual question for this skill!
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
                className="block rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-blue-300 hover:shadow-md"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-900">
                      {post.skillTag.name}
                    </span>
                    {post.isResolved ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Resolved
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                        <CircleDot className="h-3.5 w-3.5" />
                        Open
                      </span>
                    )}
                  </div>

                  <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                    <MessageCircle className="h-3.5 w-3.5 text-teal-700" />
                    {post._count.comments}{" "}
                    {post._count.comments === 1 ? "reply" : "replies"}
                  </span>
                </div>

                <h2 className="mt-3 text-lg font-bold text-slate-900">
                  {post.title}
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  {excerpt}
                </p>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-slate-800">
                      {post.author.displayName}
                    </span>
                    <span>·</span>
                    <span>
                      {post.author.major} (Year {post.author.yearLevel})
                    </span>
                    {post.author.avgRating > 0 && (
                      <>
                        <span>·</span>
                        <span className="inline-flex items-center gap-0.5 font-medium text-amber-700">
                          <Star className="h-3 w-3 fill-amber-400 text-amber-500" />
                          {post.author.avgRating.toFixed(1)}
                        </span>
                      </>
                    )}
                  </div>
                  <span>{formatDate(post.createdAt)}</span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
