"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import Link from "next/link";
import { Snowflake, Sparkles } from "lucide-react";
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
    </PreferencesContext.Provider>
  );
}

export function usePreferences(): PreferencesContextValue {
  return useContext(PreferencesContext);
}

export function AppFooter() {
  const { t } = usePreferences();

  const footerLinkClass =
    "rmutp-pill-pop inline-flex items-center rounded-full border border-transparent px-3 py-1 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--border-subtle)] hover:bg-[var(--accent-soft)] hover:text-[var(--text-primary)]";

  return (
    <footer
      className="relative z-10 border-t border-[var(--border-subtle)] bg-[var(--bg-glass)] backdrop-blur-xl transition-colors"
      style={{ boxShadow: "var(--footer-shadow)" }}
    >
      {/* Layered top purple specular accent */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-violet-500/60 to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-12 top-px h-px bg-gradient-to-r from-transparent via-amber-300/35 to-transparent"
      />

      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-7 text-xs text-[var(--text-secondary)] sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="rmutp-crest-frame inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl p-1">
              <img
                src="/university-logo.jpg"
                alt="Rajamangala University Crest"
                className="h-9 w-9 object-contain"
              />
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-bold tracking-tight text-[var(--text-primary)]">
                {BRAND_NAME}
              </span>
              <span className="rmutp-pill-pop inline-flex items-center gap-1 rounded-full border border-[var(--border-strong)] bg-[var(--accent-soft)] px-2.5 py-0.5 text-[10px] font-semibold text-[var(--text-primary)] shadow-[inset_0_1px_0_var(--surface-specular)]">
                <Sparkles className="h-3 w-3 text-[var(--accent-secondary)]" />
                <span>{t("เครือข่ายวิทย์คอม มทร.พระนคร", "RMUTP CS Peer Network")}</span>
              </span>
            </div>
          </div>
          <p className="text-[var(--text-secondary)]">
            {t(COMMON_LABELS.footerTagline.th, COMMON_LABELS.footerTagline.en)}
          </p>
          <p className="text-[11px] text-[var(--text-muted)]">
            {t(COMMON_LABELS.footerIntegrity.th, COMMON_LABELS.footerIntegrity.en)}
          </p>
          <p className="inline-flex items-center gap-1.5 pt-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
            <Snowflake className="h-3 w-3 shrink-0 text-amber-400" />
            <span>
              {t(
                "สุขสันต์เทศกาลคริสต์มาส • RMUTP Sci-ExchengeSkill",
                "Merry Christmas • RMUTP Sci-ExchengeSkill"
              )}
            </span>
            <Sparkles className="h-3 w-3 shrink-0 text-[var(--accent-secondary)]" />
          </p>
        </div>

        <nav
          aria-label="Footer Navigation"
          className="flex flex-wrap items-center gap-1.5"
        >
          <Link href="/match" className={footerLinkClass}>
            {t(NAV_LABELS.match.th, NAV_LABELS.match.en)}
          </Link>
          <Link href="/quiz" className={footerLinkClass}>
            {t(NAV_LABELS.quiz.th, NAV_LABELS.quiz.en)}
          </Link>
          <Link href="/request-skill" className={footerLinkClass}>
            {t(NAV_LABELS.requestSkill.th, NAV_LABELS.requestSkill.en)}
          </Link>
          <Link href="/qna" className={footerLinkClass}>
            {t(NAV_LABELS.qna.th, NAV_LABELS.qna.en)}
          </Link>
          <Link href="/sessions" className={footerLinkClass}>
            {t(
              COMMON_LABELS.footerSessionsShort.th,
              COMMON_LABELS.footerSessionsShort.en
            )}
          </Link>
        </nav>
      </div>
    </footer>
  );
}

export default PreferencesProvider;
