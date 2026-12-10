"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowUpRight,
  Award,
  Calendar,
  Clock,
  HelpCircle,
  MapPin,
  MessageSquare,
  Search,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import {
  type AppLanguage,
  type AppTheme,
  type AppThemeMode,
  COMMON_LABELS,
  DEFAULT_LANGUAGE,
  DEFAULT_THEME,
  DEFAULT_THEME_MODE,
  LANG_STORAGE_KEY,
  NAV_LABELS,
  THEME_STORAGE_KEY,
  getNextThemeMode,
  isValidAppLanguage,
  normalizeStoredThemeMode,
  pickText,
  resolveThemeFromMode,
} from "@/lib/i18n";
import { BRAND_NAME } from "@/lib/skills";

export interface PreferencesContextValue {
  lang: AppLanguage;
  setLang: (nextLang: AppLanguage) => void;
  toggleLang: () => void;
  theme: AppTheme;
  themeMode: AppThemeMode;
  setTheme: (nextTheme: AppTheme) => void;
  setThemeMode: (nextMode: AppThemeMode) => void;
  cycleThemeMode: () => void;
  toggleTheme: () => void;
  t: (th: string, en: string) => string;
}

const DEFAULT_CONTEXT: PreferencesContextValue = {
  lang: DEFAULT_LANGUAGE,
  setLang: () => {},
  toggleLang: () => {},
  theme: DEFAULT_THEME,
  themeMode: DEFAULT_THEME_MODE,
  setTheme: () => {},
  setThemeMode: () => {},
  cycleThemeMode: () => {},
  toggleTheme: () => {},
  t: (th, en) => pickText(DEFAULT_LANGUAGE, th, en),
};

const PreferencesContext = createContext<PreferencesContextValue>(DEFAULT_CONTEXT);

function getSystemPrefersDark(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

function syncDocumentPreferences(lang: AppLanguage, theme: AppTheme) {
  if (typeof document === "undefined") return;
  const colorScheme = theme === "purple-dark" ? "dark" : "light";
  document.documentElement.lang = lang;
  document.documentElement.setAttribute("data-theme", theme);
  document.documentElement.style.colorScheme = colorScheme;
  if (document.body) {
    document.body.setAttribute("data-theme", theme);
    document.body.style.colorScheme = colorScheme;
  }
}

function writeStorage(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage access errors in restricted/private environments.
  }
}

export function PreferencesProvider({ children }: { children: ReactNode }) {
  // Always initialize to deterministic defaults so SSR and initial hydration match cleanly.
  const [lang, setLangState] = useState<AppLanguage>(DEFAULT_LANGUAGE);
  const [themeMode, setThemeModeState] = useState<AppThemeMode>(DEFAULT_THEME_MODE);
  const [theme, setThemeState] = useState<AppTheme>(DEFAULT_THEME);
  const [hydrated, setHydrated] = useState(false);

  const mountedRef = useRef(false);
  const langRef = useRef<AppLanguage>(DEFAULT_LANGUAGE);
  const themeModeRef = useRef<AppThemeMode>(DEFAULT_THEME_MODE);
  const themeRef = useRef<AppTheme>(DEFAULT_THEME);

  useEffect(() => {
    let resolvedLang: AppLanguage = DEFAULT_LANGUAGE;
    let resolvedMode: AppThemeMode = DEFAULT_THEME_MODE;

    try {
      const storedLang = window.localStorage.getItem(LANG_STORAGE_KEY);
      if (isValidAppLanguage(storedLang)) {
        resolvedLang = storedLang;
      }
      const storedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
      const normalizedMode = normalizeStoredThemeMode(storedTheme);
      if (normalizedMode) {
        resolvedMode = normalizedMode;
      }
    } catch {
      // Ignore storage access errors and keep defaults.
    }

    const resolvedTheme = resolveThemeFromMode(
      resolvedMode,
      getSystemPrefersDark()
    );

    langRef.current = resolvedLang;
    themeModeRef.current = resolvedMode;
    themeRef.current = resolvedTheme;
    mountedRef.current = true;

    setLangState(resolvedLang);
    setThemeModeState(resolvedMode);
    setThemeState(resolvedTheme);
    setHydrated(true);
    syncDocumentPreferences(resolvedLang, resolvedTheme);

    const handleStorage = (event: StorageEvent) => {
      if (event.key === LANG_STORAGE_KEY && isValidAppLanguage(event.newValue)) {
        langRef.current = event.newValue;
        setLangState(event.newValue);
        syncDocumentPreferences(event.newValue, themeRef.current);
      }
      if (event.key === THEME_STORAGE_KEY) {
        const nextMode =
          normalizeStoredThemeMode(event.newValue) ?? DEFAULT_THEME_MODE;
        const nextResolved = resolveThemeFromMode(
          nextMode,
          getSystemPrefersDark()
        );
        themeModeRef.current = nextMode;
        themeRef.current = nextResolved;
        setThemeModeState(nextMode);
        setThemeState(nextResolved);
        syncDocumentPreferences(langRef.current, nextResolved);
      }
    };

    window.addEventListener("storage", handleStorage);

    const mediaQuery =
      typeof window.matchMedia === "function"
        ? window.matchMedia("(prefers-color-scheme: dark)")
        : null;

    const handleSystemColorSchemeChange = (event: MediaQueryListEvent) => {
      if (themeModeRef.current !== "system") return;
      const nextResolved = resolveThemeFromMode("system", event.matches);
      themeRef.current = nextResolved;
      setThemeState(nextResolved);
      syncDocumentPreferences(langRef.current, nextResolved);
    };

    if (mediaQuery) {
      if (typeof mediaQuery.addEventListener === "function") {
        mediaQuery.addEventListener("change", handleSystemColorSchemeChange);
      } else if (typeof mediaQuery.addListener === "function") {
        mediaQuery.addListener(handleSystemColorSchemeChange);
      }
    }

    return () => {
      window.removeEventListener("storage", handleStorage);
      if (mediaQuery) {
        if (typeof mediaQuery.removeEventListener === "function") {
          mediaQuery.removeEventListener("change", handleSystemColorSchemeChange);
        } else if (typeof mediaQuery.removeListener === "function") {
          mediaQuery.removeListener(handleSystemColorSchemeChange);
        }
      }
    };
  }, []);

  useEffect(() => {
    if (!mountedRef.current || !hydrated) return;
    langRef.current = lang;
    themeModeRef.current = themeMode;
    themeRef.current = theme;
    syncDocumentPreferences(lang, theme);
  }, [lang, themeMode, theme, hydrated]);

  const setLang = useCallback((nextLang: AppLanguage) => {
    langRef.current = nextLang;
    setLangState(nextLang);
    writeStorage(LANG_STORAGE_KEY, nextLang);
    syncDocumentPreferences(nextLang, themeRef.current);
  }, []);

  const toggleLang = useCallback(() => {
    const next: AppLanguage = langRef.current === "th" ? "en" : "th";
    langRef.current = next;
    setLangState(next);
    writeStorage(LANG_STORAGE_KEY, next);
    syncDocumentPreferences(next, themeRef.current);
  }, []);

  const setThemeMode = useCallback((nextMode: AppThemeMode) => {
    const nextResolved = resolveThemeFromMode(nextMode, getSystemPrefersDark());
    themeModeRef.current = nextMode;
    themeRef.current = nextResolved;
    setThemeModeState(nextMode);
    setThemeState(nextResolved);
    writeStorage(THEME_STORAGE_KEY, nextMode);
    syncDocumentPreferences(langRef.current, nextResolved);
  }, []);

  const setTheme = useCallback(
    (nextTheme: AppTheme) => {
      const nextMode: AppThemeMode =
        nextTheme === "purple-dark" ? "dark" : "light";
      setThemeMode(nextMode);
    },
    [setThemeMode]
  );

  const cycleThemeMode = useCallback(() => {
    const nextMode = getNextThemeMode(themeModeRef.current);
    setThemeMode(nextMode);
  }, [setThemeMode]);

  const toggleTheme = useCallback(() => {
    cycleThemeMode();
  }, [cycleThemeMode]);

  const t = useCallback(
    (th: string, en: string) => pickText(lang, th, en),
    [lang]
  );

  const value = useMemo<PreferencesContextValue>(
    () => ({
      lang,
      setLang,
      toggleLang,
      theme,
      themeMode,
      setTheme,
      setThemeMode,
      cycleThemeMode,
      toggleTheme,
      t,
    }),
    [
      lang,
      setLang,
      toggleLang,
      theme,
      themeMode,
      setTheme,
      setThemeMode,
      cycleThemeMode,
      toggleTheme,
      t,
    ]
  );

  return (
    <PreferencesContext.Provider value={value}>
      {children}
      <FloatingConcierge />
    </PreferencesContext.Provider>
  );
}

export function usePreferences(): PreferencesContextValue {
  return useContext(PreferencesContext);
}

const CONCIERGE_LINKS = [
  {
    href: "/match",
    icon: Search,
    titleTh: NAV_LABELS.match.th,
    titleEn: "Find a Mentor",
    descTh: "ค้นหาผู้สอนด้วยคะแนนจับคู่และ Fuzzy Search",
    descEn: "Weighted matching & fuzzy skill search",
  },
  {
    href: "/quiz",
    icon: Award,
    titleTh: NAV_LABELS.quiz.th,
    titleEn: "Skill Verification Quiz",
    descTh: "ทำข้อสอบ 20 ข้อ รับเหรียญยืนยันอัตโนมัติ",
    descEn: "20-question auto-approve verified badge",
  },
  {
    href: "/request-skill",
    icon: Sparkles,
    titleTh: NAV_LABELS.requestSkill.th,
    titleEn: "Request a New Skill",
    descTh: "เสนอหรือโหวตทักษะใหม่จากเพื่อนร่วมสาขา",
    descEn: "Propose or upvote community peer skills",
  },
  {
    href: "/qna",
    icon: MessageSquare,
    titleTh: NAV_LABELS.qna.th,
    titleEn: "Campus Q&A Forum",
    descTh: "ตั้งคำถามและช่วยตอบปัญหาการเรียน CS",
    descEn: "Ask concepts & collaborate with CS peers",
  },
  {
    href: "/sessions",
    icon: Calendar,
    titleTh: NAV_LABELS.sessions.th,
    titleEn: "Sessions & Chat",
    descTh: "จัดการนัดหมายติว แชท และรีวิวหลังเรียน",
    descEn: "Manage bookings, mentoring chat & reviews",
  },
] as const;

export function FloatingConcierge() {
  const { lang, theme, t } = usePreferences();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };

    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [open]);

  const isDarkTheme = theme === "purple-dark";

  return (
    <div
      ref={containerRef}
      className="fixed bottom-5 right-5 z-40 flex flex-col items-end sm:bottom-6 sm:right-6"
    >
      {/* Expandable Editorial Quick-Navigation Popover */}
      {open && (
        <div
          id="rmutp-concierge-popover"
          role="dialog"
          aria-label={t("เมนูลัดช่วยเหลือนักศึกษา", "Student Support Quick Navigation")}
          className="rmutp-fade-up mb-3 w-[calc(100vw-2.5rem)] max-w-[320px] overflow-hidden rounded-3xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] backdrop-blur-xl"
          style={{
            boxShadow: isDarkTheme
              ? "0 24px 60px -12px rgba(3, 2, 10, 0.86), 0 0 0 1px rgba(250, 204, 21, 0.22)"
              : "0 22px 54px -14px rgba(20, 15, 36, 0.18), 0 0 0 1px rgba(91, 33, 182, 0.16)",
          }}
        >
          {/* Top RMUTP Science Purple-Yellow hairline */}
          <div
            aria-hidden="true"
            className="h-[2.5px] w-full bg-gradient-to-r from-[#5B21B6] via-[#FACC15] to-[#7C3AED]"
          />

          <div className="p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="rmutp-eyebrow">
                  {t("ศูนย์ช่วยเหลือนักศึกษา", "Student Support")}
                </p>
                <h3 className="rmutp-heading-editorial mt-1 text-base text-[var(--text-primary)]">
                  {lang === "th" ? (
                    <>
                      เลือกเส้นทาง{" "}
                      <span className="font-semibold">ที่ต้องการ</span>
                    </>
                  ) : (
                    <>
                      Quick <span className="font-semibold">Navigation</span>
                    </>
                  )}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={t(COMMON_LABELS.close.th, COMMON_LABELS.close.en)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="rmutp-hairline my-3" />

            <nav
              aria-label={t("ทางลัดช่วยเหลือนักศึกษา", "Student Support Links")}
              className="space-y-1"
            >
              {CONCIERGE_LINKS.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setOpen(false)}
                    className="group flex items-center justify-between gap-3 rounded-2xl border border-transparent px-2.5 py-2 transition-colors hover:border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)]"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition-colors ${
                          isDarkTheme
                            ? "border-[#FACC15]/30 bg-[#7C3AED]/20 text-[#FDE047] group-hover:border-[#FACC15]/70 group-hover:bg-[#FACC15]/15"
                            : "border-[#5B21B6]/20 bg-[#F3EEFF] text-[#5B21B6] group-hover:border-[#EAB308]/70 group-hover:bg-[#FEF9C3] group-hover:text-[#140F24]"
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold text-[var(--text-primary)]">
                          {pickText(lang, item.titleTh, item.titleEn)}
                        </div>
                        <div className="truncate text-[11px] text-[var(--text-muted)]">
                          {pickText(lang, item.descTh, item.descEn)}
                        </div>
                      </div>
                    </div>
                    <ArrowUpRight className="h-4 w-4 shrink-0 text-[var(--text-muted)] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--gold-eyebrow)]" />
                  </Link>
                );
              })}
            </nav>

            <div className="rmutp-hairline my-3" />

            <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[var(--gold-eyebrow)]" />
                <span>{t("เพื่อการเรียนรู้เท่านั้น", "Learning & Mentoring Only")}</span>
              </span>
              <span className="inline-flex items-center gap-1 font-medium text-[var(--gold-eyebrow)]">
                <Sparkles className="h-3 w-3" />
                <span>RMUTP CS</span>
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Floating Concierge Pill Trigger */}
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-controls="rmutp-concierge-popover"
        aria-label={t(
          "ต้องการความช่วยเหลือ? เปิดเมนูลัดนักศึกษา",
          "Student Support — Open quick navigation"
        )}
        className={`group inline-flex items-center gap-2.5 rounded-full border py-1.5 pl-4 pr-1.5 text-xs font-semibold backdrop-blur-xl transition-all duration-300 hover:-translate-y-0.5 ${
          isDarkTheme
            ? "border-[#FACC15]/40 bg-[#111019]/95 text-[#F8F7FF] hover:border-[#FACC15]/80"
            : "border-[#5B21B6]/25 bg-white/95 text-[#140F24] hover:border-[#5B21B6]/60"
        }`}
        style={{
          boxShadow: isDarkTheme
            ? "0 16px 36px -10px rgba(3, 2, 10, 0.82), 0 0 0 1px rgba(168, 85, 247, 0.24)"
            : "0 16px 34px -10px rgba(20, 15, 36, 0.16), 0 4px 12px -4px rgba(234, 179, 8, 0.24)",
        }}
      >
        <span className="tracking-[0.01em]">
          {t("ต้องการความช่วยเหลือ?", "Need help?")}
        </span>
        <span
          aria-hidden="true"
          className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#CA8A04]/45 bg-gradient-to-br from-[#FDE047] via-[#FACC15] to-[#EAB308] text-[#140F24] shadow-sm transition-transform duration-300 group-hover:scale-105"
        >
          {open ? (
            <X className="h-4 w-4" />
          ) : (
            <HelpCircle className="h-4 w-4" />
          )}
        </span>
      </button>
    </div>
  );
}

export function AppFooter() {
  const { lang, theme, t } = usePreferences();
  const isDarkTheme = theme === "purple-dark";

  const brandParts = BRAND_NAME.split(" ");
  const brandLead = brandParts[0] ?? "RMUTP";
  const brandRest = brandParts.slice(1).join(" ");

  const editorialLinkClass =
    "group inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]";

  return (
    <footer
      className={`relative z-10 border-t backdrop-blur-xl transition-colors ${
        isDarkTheme
          ? "border-[#A855F7]/20 bg-[#0A0910]/95"
          : "border-[#E5DDFB] bg-[#FCFBFF]/95"
      }`}
      style={{ boxShadow: "var(--footer-shadow)" }}
    >
      {/* Layered RMUTP Science top specular hairline (Yellow + Royal Purple) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#5B21B6]/50 via-[#FACC15]/80 to-[#5B21B6]/50"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-16 top-[2px] h-px bg-gradient-to-r from-transparent via-[#7C3AED]/40 to-transparent"
      />

      <div className="mx-auto max-w-7xl px-4 pb-20 pt-14 sm:px-6 sm:pb-10 lg:pt-16">
        {/* Crisp 5-Column Editorial Desktop Grid */}
        <div className="grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-[1.55fr_1fr_1fr_1fr_1.25fr] lg:gap-8">
          {/* Column 1: Brand, Official Crest & Two-Weight Tagline */}
          <div className="space-y-4 sm:col-span-2 lg:col-span-1">
            <Link href="/" className="group inline-flex items-center gap-3">
              <span className="rmutp-crest-frame inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#ffffff] p-1 transition-transform duration-300 group-hover:scale-105">
                <img
                  src="/university-logo.png"
                  alt="Rajamangala University Crest"
                  className="h-10 w-10 object-contain"
                />
              </span>
              <div className="leading-tight">
                <div className="text-base tracking-tight text-[var(--text-primary)]">
                  <span className="font-semibold">{brandLead}</span>
                  {brandRest ? (
                    <span className="font-light"> {brandRest}</span>
                  ) : null}
                </div>
                <div className="mt-0.5 text-[11px] font-medium tracking-[0.04em] text-[var(--gold-eyebrow)]">
                  {t(NAV_LABELS.brandSubtitle.th, NAV_LABELS.brandSubtitle.en)}
                </div>
              </div>
            </Link>

            <p className="rmutp-heading-editorial max-w-xs text-sm leading-relaxed text-[var(--text-secondary)]">
              {lang === "th" ? (
                <>
                  แลกเปลี่ยนความรู้{" "}
                  <span className="font-semibold text-[var(--text-primary)]">
                    เพื่อการเรียนรู้และแนะแนว
                  </span>{" "}
                  ของนักศึกษาวิทยาการคอมพิวเตอร์ มทร.พระนคร
                </>
              ) : (
                <>
                  Peer knowledge exchange{" "}
                  <span className="font-semibold text-[var(--text-primary)]">
                    for learning &amp; mentoring
                  </span>{" "}
                  — never homework-for-hire.
                </>
              )}
            </p>

            <div
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-medium ${
                isDarkTheme
                  ? "border-[#FACC15]/35 bg-[#7C3AED]/15 text-[#F8F7FF]"
                  : "border-[#5B21B6]/20 bg-[#FEF9C3]/80 text-[#140F24]"
              }`}
            >
              <ShieldCheck
                className={`h-3.5 w-3.5 shrink-0 ${
                  isDarkTheme ? "text-[#FACC15]" : "text-[#5B21B6]"
                }`}
              />
              <span>
                {t(
                  "วิทยาการคอมพิวเตอร์ • มทร.พระนคร",
                  "Computer Science • RMUTP"
                )}
              </span>
            </div>
          </div>

          {/* Column 2: Skills */}
          <div className="space-y-3.5">
            <h2 className="rmutp-eyebrow">
              {t("ทักษะ & การสอบ", "Skills")}
            </h2>
            <ul className="space-y-2.5">
              <li>
                <Link href="/match" className={editorialLinkClass}>
                  <span>{t(NAV_LABELS.match.th, "Find Mentors")}</span>
                </Link>
              </li>
              <li>
                <Link href="/match?skill=python" className={editorialLinkClass}>
                  <span>{t("Python & วิทยาการข้อมูล", "Python & Data")}</span>
                </Link>
              </li>
              <li>
                <Link href="/match?skill=web-dev" className={editorialLinkClass}>
                  <span>{t("พัฒนาเว็บสมัยใหม่", "Web Development")}</span>
                </Link>
              </li>
              <li>
                <Link href="/quiz" className={editorialLinkClass}>
                  <span>{t(NAV_LABELS.quiz.th, "Skill Verification Quiz")}</span>
                </Link>
              </li>
              <li>
                <Link href="/request-skill" className={editorialLinkClass}>
                  <span>{t(NAV_LABELS.requestSkill.th, "Request New Skill")}</span>
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 3: Community */}
          <div className="space-y-3.5">
            <h2 className="rmutp-eyebrow">
              {t("ชุมชนวิทย์คอม", "Community")}
            </h2>
            <ul className="space-y-2.5">
              <li>
                <Link href="/qna" className={editorialLinkClass}>
                  <span>{t(NAV_LABELS.qna.th, "Q&A Forum")}</span>
                </Link>
              </li>
              <li>
                <Link href="/sessions" className={editorialLinkClass}>
                  <span>{t(NAV_LABELS.sessions.th, "Sessions & Chat")}</span>
                </Link>
              </li>
              <li>
                <Link href="/profile" className={editorialLinkClass}>
                  <span>{t("โปรไฟล์และเหรียญยืนยัน", "Profile & Badges")}</span>
                </Link>
              </li>
              <li>
                <Link href="/request-skill" className={editorialLinkClass}>
                  <span>{t("โหวตทักษะจากเพื่อน", "Peer Skill Voting")}</span>
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 4: Platform */}
          <div className="space-y-3.5">
            <h2 className="rmutp-eyebrow">
              {t("แพลตฟอร์ม", "Platform")}
            </h2>
            <ul className="space-y-2.5">
              <li>
                <Link href="/" className={editorialLinkClass}>
                  <span>{t(NAV_LABELS.home.th, NAV_LABELS.home.en)}</span>
                </Link>
              </li>
              <li>
                <Link href="/login" className={editorialLinkClass}>
                  <span>{t(NAV_LABELS.login.th, NAV_LABELS.login.en)}</span>
                </Link>
              </li>
              <li>
                <Link href="/register" className={editorialLinkClass}>
                  <span>{t(NAV_LABELS.register.th, NAV_LABELS.register.en)}</span>
                </Link>
              </li>
              <li className="pt-1">
                <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[var(--gold-eyebrow)]" />
                  <span>
                    {t(
                      COMMON_LABELS.learningOnlyBadge.th,
                      COMMON_LABELS.learningOnlyBadge.en
                    )}
                  </span>
                </span>
              </li>
            </ul>
          </div>

          {/* Column 5: RMUTP Campus Hours */}
          <div className="space-y-3.5">
            <h2 className="rmutp-eyebrow">
              {t("เวลาติว & วิทยาเขต", "RMUTP Campus Hours")}
            </h2>
            <div className="space-y-2.5 text-xs text-[var(--text-secondary)]">
              <div className="flex items-start gap-2">
                <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--gold-eyebrow)]" />
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[var(--text-muted)]">
                      {t("จ.–ศ. (ช่วงค่ำ)", "Mon–Fri (Eve)")}
                    </span>
                    <span className="font-medium text-[var(--text-primary)]">
                      19:00 – 22:00
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[var(--text-muted)]">
                      {t("เสาร์–อาทิตย์", "Sat–Sun")}
                    </span>
                    <span className="font-medium text-[var(--text-primary)]">
                      09:00 – 21:00
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--gold-eyebrow)]" />
                <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
                  {t(
                    "คณะวิทยาศาสตร์และเทคโนโลยี มทร.พระนคร (ศูนย์พระนครเหนือ) • Online & Onsite",
                    "Faculty of Science & Technology, RMUTP • Online & Onsite"
                  )}
                </p>
              </div>

              <div className="pt-1">
                <Link
                  href="/match"
                  className="group inline-flex items-center gap-2.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:text-[var(--gold-eyebrow)]"
                >
                  <span>{t("นัดติวกับเพื่อนเลย", "Book a Peer Session")}</span>
                  <span className="rmutp-circle-arrow">
                    <ArrowUpRight className="h-4 w-4" />
                  </span>
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* Crisp Hairline Bottom Legal Bar */}
        <div className="rmutp-hairline my-8" />

        <div className="flex flex-col gap-3 text-[11px] text-[var(--text-muted)] sm:flex-row sm:items-center sm:justify-between">
          <p className="max-w-2xl leading-relaxed">
            {t(COMMON_LABELS.footerIntegrity.th, COMMON_LABELS.footerIntegrity.en)}
          </p>
          <p className="shrink-0 font-medium tracking-[0.03em] text-[var(--text-secondary)]">
            © 2026 {BRAND_NAME} • {t("วิทยาการคอมพิวเตอร์ มทร.พระนคร", "RMUTP CS")}
          </p>
        </div>
      </div>
    </footer>
  );
}

export default PreferencesProvider;
