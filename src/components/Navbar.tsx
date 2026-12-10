"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  AlertTriangle,
  Award,
  Calendar,
  CheckCircle2,
  Home,
  Languages,
  LogIn,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  Search,
  ShieldAlert,
  Sparkles,
  Sun,
  User as UserIcon,
  UserPlus,
  X,
} from "lucide-react";
import { usePreferences } from "@/components/PreferencesProvider";
import { COMMON_LABELS, NAV_LABELS, THEME_LABELS, pickText } from "@/lib/i18n";
import { BRAND_NAME } from "@/lib/skills";

interface NavUser {
  id: string;
  email: string;
  displayName: string;
  emailVerified: boolean;
  role: "STUDENT" | "ADMIN";
}

const NAV_LINKS = [
  { href: "/", labelTh: NAV_LABELS.home.th, labelEn: NAV_LABELS.home.en, icon: Home },
  {
    href: "/match",
    labelTh: NAV_LABELS.match.th,
    labelEn: NAV_LABELS.match.en,
    icon: Search,
  },
  {
    href: "/quiz",
    labelTh: NAV_LABELS.quiz.th,
    labelEn: NAV_LABELS.quiz.en,
    icon: Award,
  },
  {
    href: "/request-skill",
    labelTh: NAV_LABELS.requestSkill.th,
    labelEn: NAV_LABELS.requestSkill.en,
    icon: Sparkles,
  },
  {
    href: "/sessions",
    labelTh: NAV_LABELS.sessions.th,
    labelEn: NAV_LABELS.sessions.en,
    icon: Calendar,
  },
  {
    href: "/qna",
    labelTh: NAV_LABELS.qna.th,
    labelEn: NAV_LABELS.qna.en,
    icon: MessageSquare,
  },
  {
    href: "/profile",
    labelTh: NAV_LABELS.profile.th,
    labelEn: NAV_LABELS.profile.en,
    icon: UserIcon,
  },
];

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { lang, toggleLang, theme, toggleTheme, t } = usePreferences();

  const [user, setUser] = useState<NavUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const fetchMe = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (!res.ok) {
        setUser(null);
        return;
      }
      const data = (await res.json()) as { user: NavUser | null };
      setUser(data.user ?? null);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchMe();
  }, [fetchMe, pathname]);

  useEffect(() => {
    const handleAuthChanged = () => {
      void fetchMe();
    };
    window.addEventListener("rmutp-auth-changed", handleAuthChanged);
    return () => {
      window.removeEventListener("rmutp-auth-changed", handleAuthChanged);
    };
  }, [fetchMe]);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      setUser(null);
      window.dispatchEvent(new Event("rmutp-auth-changed"));
      router.push("/");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  };

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const links = [
    ...NAV_LINKS,
    ...(user?.role === "ADMIN"
      ? [
          {
            href: "/admin",
            labelTh: NAV_LABELS.admin.th,
            labelEn: NAV_LABELS.admin.en,
            icon: ShieldAlert,
          },
        ]
      : []),
  ];

  const isDarkTheme = theme === "purple-dark";
  const currentThemeInfo = THEME_LABELS[theme];
  const currentThemeLabel = t(currentThemeInfo.th, currentThemeInfo.en);
  const currentThemeShortLabel = t(
    currentThemeInfo.shortTh,
    currentThemeInfo.shortEn
  );

  const brandParts = BRAND_NAME.split(" ");
  const brandLead = brandParts[0] ?? "RMUTP";
  const brandRest = brandParts.slice(1).join(" ");

  return (
    <header
      className="sticky top-0 inset-x-0 z-40 border-b border-[var(--border-subtle)] bg-[var(--nav-scrolled-bg)] text-[var(--text-primary)] backdrop-blur-xl transition-colors duration-200"
      style={{ boxShadow: "var(--nav-shadow)" }}
    >
      {/* Subtle champagne-gold hairline accent along bottom edge */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-[#d8ba8e]/50 to-transparent"
      />

      {/* Clean Single-Row Main Bar */}
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-2 px-3 sm:px-6">
        {/* Left: Official RMUTP Crest + Brand */}
        <Link
          href="/"
          className="group flex shrink-0 items-center gap-2.5 text-[var(--text-primary)] transition-colors"
        >
          <span className="rmutp-crest-frame flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#ffffff] p-1 shadow-sm transition-transform duration-300 ease-out group-hover:scale-105 group-hover:-rotate-3 xl:h-10 xl:w-10">
            <img
              src="/university-logo.jpg"
              alt="RMUTP Sci-ExchengeSkill Logo"
              className="h-full w-full object-contain"
            />
          </span>
          <span className="whitespace-nowrap text-sm tracking-tight text-[var(--text-primary)] transition-colors group-hover:text-[var(--accent-primary-hover)] xl:text-[15px]">
            <span className="font-semibold">{brandLead}</span>
            {brandRest ? <span className="font-light"> {brandRest}</span> : null}
          </span>
        </Link>

        {/* Center: Desktop Primary Navigation */}
        <nav
          aria-label="Primary Navigation"
          className="hidden min-w-0 items-center gap-0.5 lg:flex xl:gap-1"
        >
          {links.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`group relative inline-flex items-center gap-1 rounded-full px-1.5 py-2 text-[11.5px] tracking-[0.01em] whitespace-nowrap transition-colors xl:px-2.5 xl:text-xs 2xl:px-3 ${
                  active
                    ? isDarkTheme
                      ? "font-semibold text-[var(--text-primary)]"
                      : "font-semibold text-[#5b21b6]"
                    : "font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Icon
                  className={`hidden h-3.5 w-3.5 shrink-0 transition-transform duration-200 group-hover:scale-110 2xl:inline-block ${
                    active
                      ? isDarkTheme
                        ? "text-[#d8ba8e]"
                        : "text-[#6d28d9]"
                      : "text-[var(--text-muted)] group-hover:text-[var(--accent-secondary)]"
                  }`}
                />
                <span>{pickText(lang, item.labelTh, item.labelEn)}</span>
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-x-2 bottom-0.5 h-[2px] rounded-full transition-all duration-300 ${
                    active
                      ? "scale-x-100 bg-gradient-to-r from-[#b89460] via-[#d8ba8e] to-[var(--accent-primary)] opacity-100"
                      : "scale-x-0 bg-[var(--accent-secondary)]/60 opacity-0 group-hover:scale-x-75 group-hover:opacity-70"
                  }`}
                />
              </Link>
            );
          })}
        </nav>

        {/* Right: Theme Switcher + Language Switcher + Compact Auth Controls */}
        <div className="hidden shrink-0 items-center gap-1.5 lg:flex">
          {/* Theme Switcher */}
          <button
            type="button"
            onClick={toggleTheme}
            title={t(
              COMMON_LABELS.switchThemeTitle.th,
              COMMON_LABELS.switchThemeTitle.en
            )}
            aria-label={t(
              COMMON_LABELS.switchThemeTitle.th,
              COMMON_LABELS.switchThemeTitle.en
            )}
            className="group rmutp-pill-pop inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-[11.5px] font-medium text-[var(--text-secondary)] shadow-[inset_0_1px_0_var(--surface-specular)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] xl:text-xs"
          >
            {isDarkTheme ? (
              <Moon className="h-3.5 w-3.5 shrink-0 text-[#d8ba8e] transition-transform duration-300 group-hover:-rotate-12 group-hover:scale-110" />
            ) : (
              <Sun className="h-3.5 w-3.5 shrink-0 text-violet-600 transition-transform duration-300 group-hover:rotate-12 group-hover:scale-110" />
            )}
            <span className="xl:hidden">{currentThemeShortLabel}</span>
            <span className="hidden xl:inline">{currentThemeLabel}</span>
          </button>

          {/* Language Switcher */}
          <button
            type="button"
            onClick={toggleLang}
            title={
              lang === "th"
                ? COMMON_LABELS.switchToEnglish.th
                : COMMON_LABELS.switchToThai.en
            }
            aria-label={t(NAV_LABELS.languageLabel.th, NAV_LABELS.languageLabel.en)}
            className="group rmutp-pill-pop inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-[11.5px] font-semibold shadow-[inset_0_1px_0_var(--surface-specular)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)] xl:text-xs"
          >
            <Languages className="h-3.5 w-3.5 shrink-0 text-[var(--accent-secondary)] transition-transform duration-200 group-hover:scale-110" />
            <span
              className={
                lang === "th"
                  ? "text-[var(--text-primary)]"
                  : "text-[var(--text-muted)]"
              }
            >
              TH
            </span>
            <span className="text-[var(--text-muted)]">/</span>
            <span
              className={
                lang === "en"
                  ? "text-[var(--text-primary)]"
                  : "text-[var(--text-muted)]"
              }
            >
              EN
            </span>
          </button>

          <span
            aria-hidden="true"
            className="mx-0.5 h-5 w-px bg-[var(--border-subtle)]"
          />

          {loading ? (
            <div className="h-8 w-24 animate-pulse rounded-full bg-[var(--bg-elevated)]" />
          ) : user ? (
            <>
              {user.emailVerified ? (
                <span
                  title={t(NAV_LABELS.verifiedTitle.th, NAV_LABELS.verifiedTitle.en)}
                  className="inline-flex h-7 shrink-0 items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2 text-[11px] font-medium text-emerald-700"
                >
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 rounded-full bg-emerald-500"
                  />
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  <span className="hidden 2xl:inline">
                    {t(NAV_LABELS.verifiedShort.th, NAV_LABELS.verifiedShort.en)}
                  </span>
                </span>
              ) : (
                <Link
                  href="/profile"
                  title={t(
                    NAV_LABELS.verifyEmailTitle.th,
                    NAV_LABELS.verifyEmailTitle.en
                  )}
                  className="rmutp-pill-pop inline-flex h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-amber-400/35 bg-amber-500/15 px-2 text-[11px] font-medium text-amber-700 hover:bg-amber-500/25"
                >
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  <span className="hidden xl:inline">
                    {t(NAV_LABELS.verifyEmail.th, NAV_LABELS.verifyEmail.en)}
                  </span>
                </Link>
              )}

              <Link
                href="/profile"
                className="rmutp-pill-pop max-w-[90px] truncate rounded-full px-2 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--accent-soft)] xl:max-w-[115px] 2xl:max-w-[140px]"
                title={user.displayName}
              >
                {user.displayName}
              </Link>

              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                title={t(NAV_LABELS.logout.th, NAV_LABELS.logout.en)}
                aria-label={t(NAV_LABELS.logout.th, NAV_LABELS.logout.en)}
                className="rmutp-btn-pop inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] disabled:opacity-50"
              >
                <LogOut className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden xl:inline">
                  {loggingOut
                    ? t(NAV_LABELS.loggingOut.th, NAV_LABELS.loggingOut.en)
                    : t(NAV_LABELS.logout.th, NAV_LABELS.logout.en)}
                </span>
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="rmutp-pill-pop inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
              >
                <LogIn className="h-3.5 w-3.5 shrink-0" />
                <span>{t(NAV_LABELS.login.th, NAV_LABELS.login.en)}</span>
              </Link>
              <Link
                href="/register"
                className="rmutp-btn-gold inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold tracking-[0.01em]"
              >
                <UserPlus className="h-3.5 w-3.5 shrink-0" />
                <span>{t(NAV_LABELS.register.th, NAV_LABELS.register.en)}</span>
              </Link>
            </>
          )}
        </div>

        {/* Mobile Quick Controls + Menu Toggle */}
        <div className="flex items-center gap-1.5 lg:hidden">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={t(
              COMMON_LABELS.switchThemeTitle.th,
              COMMON_LABELS.switchThemeTitle.en
            )}
            className="rmutp-pill-pop inline-flex items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2 text-[var(--text-secondary)] shadow-[inset_0_1px_0_var(--surface-specular)]"
          >
            {isDarkTheme ? (
              <Moon className="h-4 w-4 text-[#d8ba8e]" />
            ) : (
              <Sun className="h-4 w-4 text-violet-600" />
            )}
          </button>

          <button
            type="button"
            onClick={toggleLang}
            aria-label={t(NAV_LABELS.languageLabel.th, NAV_LABELS.languageLabel.en)}
            className="rmutp-pill-pop inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-2 text-xs font-semibold text-[var(--text-primary)] shadow-[inset_0_1px_0_var(--surface-specular)]"
          >
            <span>{lang.toUpperCase()}</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={t(NAV_LABELS.toggleMenu.th, NAV_LABELS.toggleMenu.en)}
            aria-expanded={mobileOpen}
            className="rmutp-pill-pop inline-flex items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2 text-[var(--text-primary)] shadow-[inset_0_1px_0_var(--surface-specular)]"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="rmutp-fade-up border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-4 text-[var(--text-primary)] shadow-2xl shadow-violet-950/20 lg:hidden">
          {/* Mobile Subtitle */}
          <div className="mb-3 px-1">
            <span className="rmutp-eyebrow">
              {t(NAV_LABELS.brandSubtitle.th, NAV_LABELS.brandSubtitle.en)}
            </span>
          </div>

          {/* Mobile Theme & Language Switcher Bar */}
          <div className="mb-3 grid grid-cols-2 gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2 shadow-[inset_0_1px_0_var(--surface-specular)]">
            <button
              type="button"
              onClick={toggleTheme}
              className="rmutp-pill-pop flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)]"
            >
              <span className="flex items-center gap-1.5">
                {isDarkTheme ? (
                  <Moon className="h-3.5 w-3.5 text-[#d8ba8e]" />
                ) : (
                  <Sun className="h-3.5 w-3.5 text-violet-600" />
                )}
                <span>{t(NAV_LABELS.themeLabel.th, NAV_LABELS.themeLabel.en)}</span>
              </span>
              <span className="font-semibold text-[var(--accent-secondary)]">
                {currentThemeLabel}
              </span>
            </button>

            <button
              type="button"
              onClick={toggleLang}
              className="rmutp-pill-pop flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)]"
            >
              <span className="flex items-center gap-1.5">
                <Languages className="h-3.5 w-3.5 text-[var(--accent-secondary)]" />
                <span>
                  {t(NAV_LABELS.languageLabel.th, NAV_LABELS.languageLabel.en)}
                </span>
              </span>
              <span className="font-semibold text-[var(--accent-secondary)]">
                {lang === "th" ? "TH → EN" : "EN → TH"}
              </span>
            </button>
          </div>

          <nav className="grid gap-1" aria-label="Mobile Navigation">
            {links.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`group flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition-all ${
                    active
                      ? "bg-[var(--accent-soft)] font-semibold text-[var(--text-primary)] ring-1 ring-[#d8ba8e]/45 shadow-[0_4px_14px_-4px_rgba(124,58,237,0.3)]"
                      : "text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon
                      className={`h-4 w-4 transition-transform duration-200 group-hover:scale-110 ${
                        active ? "text-[#b89460]" : ""
                      }`}
                    />
                    <span>{pickText(lang, item.labelTh, item.labelEn)}</span>
                  </span>
                  <span className="text-xs text-[var(--text-muted)]">
                    {lang === "th" ? item.labelEn : item.labelTh}
                  </span>
                </Link>
              );
            })}
          </nav>

          <div className="mt-3 border-t border-[var(--border-subtle)] pt-3">
            {user ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between px-1">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                      {user.displayName}
                    </p>
                    <p className="truncate text-xs text-[var(--text-muted)]">
                      {user.email}
                    </p>
                  </div>
                  {user.emailVerified ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-1 text-xs font-medium text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {t(NAV_LABELS.verifiedShort.th, NAV_LABELS.verifiedShort.en)}
                    </span>
                  ) : (
                    <Link
                      href="/profile"
                      className="rmutp-pill-pop inline-flex items-center gap-1 rounded-full border border-amber-400/30 bg-amber-500/15 px-2.5 py-1 text-xs font-medium text-amber-700"
                    >
                      <AlertTriangle className="h-3.5 w-3.5" />
                      {t(NAV_LABELS.verifyEmail.th, NAV_LABELS.verifyEmail.en)}
                    </Link>
                  )}
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={loggingOut}
                  className="rmutp-btn-pop flex w-full items-center justify-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)] disabled:opacity-50"
                >
                  <LogOut className="h-4 w-4" />
                  <span>
                    {loggingOut
                      ? t(NAV_LABELS.loggingOut.th, NAV_LABELS.loggingOut.en)
                      : t(NAV_LABELS.logout.th, NAV_LABELS.logout.en)}
                  </span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Link
                  href="/login"
                  className="rmutp-btn-pop flex items-center justify-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)]"
                >
                  <LogIn className="h-4 w-4" />
                  <span>{t(NAV_LABELS.login.th, NAV_LABELS.login.en)}</span>
                </Link>
                <Link
                  href="/register"
                  className="rmutp-btn-gold flex items-center justify-center gap-1.5 rounded-full px-3 py-2 text-sm font-semibold"
                >
                  <UserPlus className="h-4 w-4" />
                  <span>{t(NAV_LABELS.register.th, NAV_LABELS.register.en)}</span>
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
