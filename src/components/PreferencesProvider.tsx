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
  Snowflake,
  Sparkles,
  X,
} from "lucide-react";
import {
  type AppLanguage,
  type AppTheme,
  COMMON_LABELS,
  DEFAULT_LANGUAGE,
  DEFAULT_THEME,
  LANG_STORAGE_KEY,
  NAV_LABELS,
  THEME_STORAGE_KEY,
  isValidAppLanguage,
  isValidAppTheme,
  pickText,
} from "@/lib/i18n";
import { BRAND_NAME } from "@/lib/skills";

const SNOW_STORAGE_KEY = "rmutp-snow";

export interface PreferencesContextValue {
  lang: AppLanguage;
  setLang: (nextLang: AppLanguage) => void;
  toggleLang: () => void;
  theme: AppTheme;
  setTheme: (nextTheme: AppTheme) => void;
  toggleTheme: () => void;
  snowEnabled: boolean;
  toggleSnow: () => void;
  t: (th: string, en: string) => string;
}

const DEFAULT_CONTEXT: PreferencesContextValue = {
  lang: DEFAULT_LANGUAGE,
  setLang: () => {},
  toggleLang: () => {},
  theme: DEFAULT_THEME,
  setTheme: () => {},
  toggleTheme: () => {},
  snowEnabled: true,
  toggleSnow: () => {},
  t: (th, en) => pickText(DEFAULT_LANGUAGE, th, en),
};

const PreferencesContext = createContext<PreferencesContextValue>(DEFAULT_CONTEXT);

function syncDocumentPreferences(lang: AppLanguage, theme: AppTheme) {
  if (typeof document === "undefined") return;
  document.documentElement.lang = lang;
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme =
    theme === "purple-dark" ? "dark" : "light";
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
  const [theme, setThemeState] = useState<AppTheme>(DEFAULT_THEME);
  const [snowEnabled, setSnowEnabled] = useState<boolean>(true);

  useEffect(() => {
    let resolvedLang: AppLanguage = DEFAULT_LANGUAGE;
    let resolvedTheme: AppTheme = DEFAULT_THEME;
    let resolvedSnow = true;

    try {
      const storedLang = window.localStorage.getItem(LANG_STORAGE_KEY);
      if (isValidAppLanguage(storedLang)) {
        resolvedLang = storedLang;
      }
      const storedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (isValidAppTheme(storedTheme)) {
        resolvedTheme = storedTheme;
      }
      const storedSnow = window.localStorage.getItem(SNOW_STORAGE_KEY);
      if (storedSnow === "false") {
        resolvedSnow = false;
      } else if (storedSnow === "true") {
        resolvedSnow = true;
      }
    } catch {
      // Ignore storage access errors and keep defaults.
    }

    setLangState(resolvedLang);
    setThemeState(resolvedTheme);
    setSnowEnabled(resolvedSnow);
    syncDocumentPreferences(resolvedLang, resolvedTheme);

    const handleStorage = (event: StorageEvent) => {
      if (event.key === LANG_STORAGE_KEY && isValidAppLanguage(event.newValue)) {
        setLangState(event.newValue);
      }
      if (event.key === THEME_STORAGE_KEY && isValidAppTheme(event.newValue)) {
        setThemeState(event.newValue);
      }
      if (event.key === SNOW_STORAGE_KEY) {
        if (event.newValue === "false") {
          setSnowEnabled(false);
        } else if (event.newValue === "true") {
          setSnowEnabled(true);
        }
      }
    };

    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  useEffect(() => {
    syncDocumentPreferences(lang, theme);
  }, [lang, theme]);

  const setLang = useCallback((nextLang: AppLanguage) => {
    setLangState(nextLang);
    writeStorage(LANG_STORAGE_KEY, nextLang);
    if (typeof document !== "undefined") {
      document.documentElement.lang = nextLang;
    }
  }, []);

  const toggleLang = useCallback(() => {
    setLangState((prev) => {
      const next: AppLanguage = prev === "th" ? "en" : "th";
      writeStorage(LANG_STORAGE_KEY, next);
      if (typeof document !== "undefined") {
        document.documentElement.lang = next;
      }
      return next;
    });
  }, []);

  const setTheme = useCallback((nextTheme: AppTheme) => {
    setThemeState(nextTheme);
    writeStorage(THEME_STORAGE_KEY, nextTheme);
    if (typeof document !== "undefined") {
      document.documentElement.dataset.theme = nextTheme;
      document.documentElement.style.colorScheme =
        nextTheme === "purple-dark" ? "dark" : "light";
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const next: AppTheme = prev === "purple-dark" ? "white-purple" : "purple-dark";
      writeStorage(THEME_STORAGE_KEY, next);
      if (typeof document !== "undefined") {
        document.documentElement.dataset.theme = next;
        document.documentElement.style.colorScheme =
          next === "purple-dark" ? "dark" : "light";
      }
      return next;
    });
  }, []);

  const toggleSnow = useCallback(() => {
    setSnowEnabled((prev) => {
      const next = !prev;
      writeStorage(SNOW_STORAGE_KEY, String(next));
      return next;
    });
  }, []);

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
      setTheme,
      toggleTheme,
      snowEnabled,
      toggleSnow,
      t,
    }),
    [lang, setLang, toggleLang, theme, setTheme, toggleTheme, snowEnabled, toggleSnow, t]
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
              ? "0 24px 60px -12px rgba(3, 2, 12, 0.8), 0 0 0 1px rgba(216, 186, 142, 0.16)"
              : "0 22px 54px -14px rgba(45, 22, 92, 0.22), 0 0 0 1px rgba(184, 148, 96, 0.22)",
          }}
        >
          {/* Top champagne-gold editorial hairline */}
          <div
            aria-hidden="true"
            className="h-[2px] w-full bg-gradient-to-r from-[#b89460] via-[#ead6b7] to-[var(--accent-primary)]"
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
                      <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#d8ba8e]/35 bg-[var(--accent-soft)] text-[var(--gold-eyebrow)] transition-colors group-hover:border-[#d8ba8e]/70">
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
              <span className="inline-flex items-center gap-1 text-[var(--gold-eyebrow)]">
                <Snowflake className="h-3 w-3" />
                <span>RMUTP</span>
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
        className="group inline-flex items-center gap-2.5 rounded-full border border-[#d8ba8e]/45 bg-[var(--nav-scrolled-bg)] py-1.5 pl-4 pr-1.5 text-xs font-medium text-[var(--text-primary)] backdrop-blur-xl transition-all duration-300 hover:-translate-y-0.5 hover:border-[#d8ba8e]/80"
        style={{
          boxShadow: isDarkTheme
            ? "0 16px 36px -10px rgba(3, 2, 12, 0.78), 0 0 0 1px rgba(216, 186, 142, 0.14)"
            : "0 16px 34px -10px rgba(45, 22, 92, 0.2), 0 4px 12px -4px rgba(184, 148, 96, 0.22)",
        }}
      >
        <span className="tracking-[0.01em]">
          {t("ต้องการความช่วยเหลือ?", "Need help?")}
        </span>
        <span
          aria-hidden="true"
          className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#ead6b7]/70 bg-gradient-to-br from-[#d8ba8e] via-[#ead6b7] to-[#b89460] text-[#1a1228] shadow-sm transition-transform duration-300 group-hover:scale-105"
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
  const { lang, t } = usePreferences();

  const brandParts = BRAND_NAME.split(" ");
  const brandLead = brandParts[0] ?? "RMUTP";
  const brandRest = brandParts.slice(1).join(" ");

  const editorialLinkClass =
    "group inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]";

  return (
    <footer
      className="relative z-10 border-t border-[var(--border-subtle)] bg-[var(--bg-glass)] backdrop-blur-xl transition-colors"
      style={{ boxShadow: "var(--footer-shadow)" }}
    >
      {/* Layered architectural top specular hairline */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#d8ba8e]/55 to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-16 top-px h-px bg-gradient-to-r from-transparent via-violet-500/45 to-transparent"
      />

      <div className="mx-auto max-w-7xl px-4 pb-20 pt-14 sm:px-6 sm:pb-10 lg:pt-16">
        {/* Crisp 5-Column Editorial Desktop Grid */}
        <div className="grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-[1.55fr_1fr_1fr_1fr_1.25fr] lg:gap-8">
          {/* Column 1: Brand, Official Crest, Two-Weight Tagline & Christmas Badge */}
          <div className="space-y-4 sm:col-span-2 lg:col-span-1">
            <Link href="/" className="group inline-flex items-center gap-3">
              <span className="rmutp-crest-frame inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#ffffff] p-1 transition-transform duration-300 group-hover:scale-105">
                <img
                  src="/university-logo.jpg"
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

            <div className="inline-flex items-center gap-1.5 rounded-full border border-[#d8ba8e]/35 bg-[var(--accent-soft)] px-3 py-1 text-[11px] font-medium text-[var(--text-primary)]">
              <Snowflake className="h-3.5 w-3.5 shrink-0 text-[#d8ba8e]" />
              <span>
                {t(
                  "สุขสันต์เทศกาลคริสต์มาส • RMUTP",
                  "Merry Christmas • RMUTP"
                )}
              </span>
              <Sparkles className="h-3 w-3 shrink-0 text-[var(--accent-secondary)]" />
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
