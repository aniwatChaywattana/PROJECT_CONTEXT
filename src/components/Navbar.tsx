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
  Snowflake,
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

const FAIRY_BULBS = [
  { darkColor: "#d8ba8e", lightColor: "#b89460", glow: "rgba(216, 186, 142, 0.72)", delay: "0s", duration: "2.8s" },
  { darkColor: "#c084fc", lightColor: "#7c3aed", glow: "rgba(192, 132, 252, 0.72)", delay: "0.45s", duration: "3.1s" },
  { darkColor: "#34d399", lightColor: "#059669", glow: "rgba(52, 211, 153, 0.68)", delay: "0.9s", duration: "2.9s" },
  { darkColor: "#ead6b7", lightColor: "#b89460", glow: "rgba(234, 214, 183, 0.72)", delay: "1.35s", duration: "3.4s" },
  { darkColor: "#a855f7", lightColor: "#6d28d9", glow: "rgba(168, 85, 247, 0.72)", delay: "0.25s", duration: "2.7s" },
  { darkColor: "#d8ba8e", lightColor: "#b89460", glow: "rgba(216, 186, 142, 0.75)", delay: "0.75s", duration: "3.2s" },
  { darkColor: "#34d399", lightColor: "#059669", glow: "rgba(52, 211, 153, 0.68)", delay: "1.15s", duration: "2.95s" },
  { darkColor: "#ead6b7", lightColor: "#b89460", glow: "rgba(234, 214, 183, 0.75)", delay: "0.55s", duration: "3.3s" },
  { darkColor: "#c084fc", lightColor: "#7c3aed", glow: "rgba(192, 132, 252, 0.72)", delay: "1.5s", duration: "2.85s" },
  { darkColor: "#e0e7ff", lightColor: "#6366f1", glow: "rgba(167, 139, 250, 0.68)", delay: "0.35s", duration: "3.05s" },
  { darkColor: "#d8ba8e", lightColor: "#b89460", glow: "rgba(216, 186, 142, 0.72)", delay: "0.95s", duration: "3.25s" },
] as const;

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { lang, toggleLang, theme, toggleTheme, snowEnabled, toggleSnow, t } =
    usePreferences();

  const [user, setUser] = useState<NavUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  const isHome = pathname === "/";
  const isOverlay = isHome && !scrolled;
  const isGlassOverlay = isOverlay && !mobileOpen;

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

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 36);
    };
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", handleScroll);
    };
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
  const snowToggleTitle = snowEnabled
    ? t("ปิดเอฟเฟกต์หิมะตก", "Turn off falling snow")
    : t("เปิดเอฟเฟกต์หิมะตก", "Turn on falling snow");

  const brandParts = BRAND_NAME.split(" ");
  const brandLead = brandParts[0] ?? "RMUTP";
  const brandRest = brandParts.slice(1).join(" ");

  const headerPositionClass = isHome ? "fixed top-0 inset-x-0" : "sticky top-0";
  const headerSurfaceClass = isGlassOverlay
    ? "border-b border-white/10 bg-gradient-to-b from-black/75 via-black/40 to-transparent text-white"
    : "border-b border-[var(--border-subtle)] bg-[var(--nav-scrolled-bg)] text-[var(--text-primary)] backdrop-blur-xl";

  return (
    <header
      className={`${headerPositionClass} z-40 transition-all duration-300 ${headerSurfaceClass}`}
      style={!isGlassOverlay ? { boxShadow: "var(--nav-shadow)" } : undefined}
    >
      {/* Delicate Rajamangala festive fairy-light string */}
      <div
        aria-hidden="true"
        className={`rmutp-festive-garland pointer-events-none absolute inset-x-0 top-0 h-[2px] transition-opacity duration-300 ${
          isGlassOverlay ? "opacity-80" : "opacity-100"
        }`}
      />
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-0 top-[1px] mx-auto flex max-w-7xl items-center justify-around px-6 transition-opacity duration-300 sm:px-12 ${
          isGlassOverlay ? "opacity-75" : "opacity-95"
        }`}
      >
        {FAIRY_BULBS.map((bulb, idx) => (
          <span
            key={idx}
            className="rmutp-fairy-bulb h-1.5 w-1.5 rounded-full"
            style={{
              backgroundColor:
                isGlassOverlay || isDarkTheme ? bulb.darkColor : bulb.lightColor,
              boxShadow: `0 0 6px ${bulb.glow}`,
              animationDelay: bulb.delay,
              animationDuration: bulb.duration,
            }}
          />
        ))}
      </div>

      {/* Bottom hairline accent when collapsed */}
      {!isGlassOverlay && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-[#d8ba8e]/45 to-transparent"
        />
      )}

      {/* Tier 1: Top Editorial Utility Strip (visible only in Home overlay state on desktop) */}
      {isOverlay && (
        <div className="hidden border-b border-white/12 lg:block">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-6 py-1.5 text-[11px] text-white/85">
            {/* Left: RMUTP CS subtitle + Festive Christmas twinkle badge */}
            <div className="flex items-center gap-3">
              <span className="font-medium tracking-[0.06em] text-white/85">
                {t(NAV_LABELS.brandSubtitle.th, NAV_LABELS.brandSubtitle.en)}
              </span>
              <span aria-hidden="true" className="h-3 w-px bg-white/20" />
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#d8ba8e]/35 bg-white/10 px-2.5 py-0.5 text-[10px] font-medium tracking-[0.05em] text-[#ead6b7] backdrop-blur-sm">
                <Snowflake className="h-3 w-3 text-[#ead6b7]" />
                <span>
                  {t(
                    "เทศกาลคริสต์มาส • RMUTP Winter Exchange",
                    "Christmas Edition • RMUTP Winter Exchange"
                  )}
                </span>
                <Sparkles className="h-2.5 w-2.5 text-violet-300" />
              </span>
            </div>

            {/* Right: Quick Snow, Theme, and Language switches */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={toggleSnow}
                title={snowToggleTitle}
                aria-label={snowToggleTitle}
                aria-pressed={snowEnabled}
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
                  snowEnabled
                    ? "border-[#d8ba8e]/45 bg-white/15 text-white hover:bg-white/20"
                    : "border-white/15 bg-black/20 text-white/65 hover:border-white/30 hover:text-white"
                }`}
              >
                <Snowflake
                  className={`h-3 w-3 ${
                    snowEnabled ? "text-[#ead6b7]" : "opacity-60"
                  }`}
                />
                <span>{snowEnabled ? t("หิมะ ❄️", "Snow ❄️") : t("ปิดหิมะ", "Snow Off")}</span>
              </button>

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
                className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 text-[11px] font-medium text-white/90 transition-colors hover:border-[#d8ba8e]/45 hover:bg-white/20 hover:text-white"
              >
                {isDarkTheme ? (
                  <Moon className="h-3 w-3 text-[#ead6b7]" />
                ) : (
                  <Sun className="h-3 w-3 text-[#ead6b7]" />
                )}
                <span>{currentThemeLabel}</span>
              </button>

              <button
                type="button"
                onClick={toggleLang}
                title={
                  lang === "th"
                    ? COMMON_LABELS.switchToEnglish.th
                    : COMMON_LABELS.switchToThai.en
                }
                aria-label={t(NAV_LABELS.languageLabel.th, NAV_LABELS.languageLabel.en)}
                className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold tracking-wider text-white/90 transition-colors hover:border-[#d8ba8e]/45 hover:bg-white/20"
              >
                <Languages className="h-3 w-3 text-[#ead6b7]" />
                <span className={lang === "th" ? "text-[#ead6b7]" : "text-white/55"}>
                  TH
                </span>
                <span className="text-white/40">/</span>
                <span className={lang === "en" ? "text-[#ead6b7]" : "text-white/55"}>
                  EN
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tier 2 / Main Single-Row Nav */}
      <div
        className={`mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 transition-all duration-300 sm:px-6 ${
          isOverlay ? "py-3 lg:py-3.5" : "py-2.5"
        }`}
      >
        {/* Brand */}
        <Link
          href="/"
          className={`group flex shrink-0 items-center gap-2.5 transition-colors ${
            isGlassOverlay ? "text-white" : "text-[var(--text-primary)]"
          }`}
        >
          <span
            className={`rmutp-crest-frame flex shrink-0 items-center justify-center rounded-xl bg-[#ffffff] p-1 shadow-sm transition-transform duration-300 ease-out group-hover:scale-105 group-hover:-rotate-3 ${
              isOverlay ? "h-11 w-11" : "h-10 w-10"
            }`}
          >
            <img
              src="/university-logo.jpg"
              alt="RMUTP Sci-ExchengeSkill Logo"
              className="h-full w-full object-contain"
            />
          </span>
          <div className="leading-tight">
            <div
              className={`text-sm tracking-tight transition-colors sm:text-[15px] ${
                isGlassOverlay
                  ? "text-white group-hover:text-[#ead6b7]"
                  : "text-[var(--text-primary)] group-hover:text-[var(--accent-primary-hover)]"
              }`}
            >
              <span className="font-semibold">{brandLead}</span>
              {brandRest ? (
                <span className="font-light"> {brandRest}</span>
              ) : null}
            </div>
            {!isOverlay && (
              <div className="hidden text-[10px] font-medium tracking-[0.04em] text-[var(--gold-eyebrow)] 2xl:block">
                {t(NAV_LABELS.brandSubtitle.th, NAV_LABELS.brandSubtitle.en)}
              </div>
            )}
          </div>
        </Link>

        {/* Desktop Nav Links */}
        <nav
          aria-label="Primary Navigation"
          className="hidden items-center gap-0.5 lg:flex xl:gap-1"
        >
          {links.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`group relative inline-flex items-center gap-1 rounded-full px-2.5 py-2 text-xs tracking-[0.02em] whitespace-nowrap transition-colors xl:px-3 ${
                  isGlassOverlay
                    ? active
                      ? "font-semibold text-white"
                      : "font-medium text-white/80 hover:text-white"
                    : active
                      ? "font-semibold text-[var(--text-primary)]"
                      : "font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Icon
                  className={`hidden h-3.5 w-3.5 shrink-0 transition-transform duration-200 group-hover:scale-110 2xl:inline-block ${
                    active
                      ? isGlassOverlay
                        ? "text-[#ead6b7]"
                        : "text-[var(--gold-deep)]"
                      : isGlassOverlay
                        ? "text-white/70 group-hover:text-[#ead6b7]"
                        : "text-[var(--text-muted)] group-hover:text-[var(--accent-secondary)]"
                  }`}
                />
                <span>{pickText(lang, item.labelTh, item.labelEn)}</span>
                {/* Signature champagne-gold / royal-purple editorial active underline */}
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-x-2.5 bottom-0.5 h-[2px] rounded-full transition-all duration-300 ${
                    active
                      ? isGlassOverlay
                        ? "scale-x-100 bg-gradient-to-r from-[#d8ba8e] via-[#ead6b7] to-violet-300 opacity-100"
                        : "scale-x-100 bg-gradient-to-r from-[#b89460] via-[#d8ba8e] to-[var(--accent-primary)] opacity-100"
                      : isGlassOverlay
                        ? "scale-x-0 bg-white/60 opacity-0 group-hover:scale-x-75 group-hover:opacity-70"
                        : "scale-x-0 bg-[var(--accent-secondary)]/60 opacity-0 group-hover:scale-x-75 group-hover:opacity-70"
                  }`}
                />
              </Link>
            );
          })}
        </nav>

        {/* Desktop Preferences (collapsed single-row mode) + Auth Area */}
        <div className="hidden shrink-0 items-center gap-1.5 lg:flex">
          {!isOverlay && (
            <>
              {/* Snowfall Toggle */}
              <button
                type="button"
                onClick={toggleSnow}
                title={snowToggleTitle}
                aria-label={snowToggleTitle}
                aria-pressed={snowEnabled}
                className={`group rmutp-pill-pop inline-flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-xs font-medium shadow-[inset_0_1px_0_var(--surface-specular)] ${
                  snowEnabled
                    ? "border-[var(--border-strong)] bg-[var(--accent-soft)] text-[var(--text-primary)] hover:bg-[var(--accent-soft-hover)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Snowflake
                  className={`h-3.5 w-3.5 transition-transform duration-300 group-hover:rotate-45 group-hover:scale-110 ${
                    snowEnabled
                      ? isDarkTheme
                        ? "text-[#ead6b7]"
                        : "text-violet-600"
                      : "opacity-60"
                  }`}
                />
                <span className="hidden 2xl:inline">
                  {snowEnabled ? t("หิมะ", "Snow") : t("ปิด", "Off")}
                </span>
              </button>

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
                className="group rmutp-pill-pop inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] shadow-[inset_0_1px_0_var(--surface-specular)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
              >
                {isDarkTheme ? (
                  <Moon className="h-3.5 w-3.5 text-[#d8ba8e] transition-transform duration-300 group-hover:-rotate-12 group-hover:scale-110" />
                ) : (
                  <Sun className="h-3.5 w-3.5 text-violet-600 transition-transform duration-300 group-hover:rotate-12 group-hover:scale-110" />
                )}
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
                className="group rmutp-pill-pop inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-semibold shadow-[inset_0_1px_0_var(--surface-specular)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)]"
              >
                <Languages className="h-3.5 w-3.5 text-[var(--accent-secondary)] transition-transform duration-200 group-hover:scale-110" />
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
            </>
          )}

          {loading ? (
            <div
              className={`h-8 w-28 animate-pulse rounded-full ${
                isGlassOverlay ? "bg-white/15" : "bg-[var(--bg-elevated)]"
              }`}
            />
          ) : user ? (
            <>
              {user.emailVerified ? (
                <span
                  title={t(NAV_LABELS.verifiedTitle.th, NAV_LABELS.verifiedTitle.en)}
                  className={`rmutp-pill-pop inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium ${
                    isGlassOverlay
                      ? "border-emerald-300/35 bg-emerald-500/20 text-emerald-200 backdrop-blur-sm"
                      : "border-emerald-400/30 bg-emerald-500/15 text-emerald-700"
                  }`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  <span className="hidden 2xl:inline">
                    {t(NAV_LABELS.verifiedFull.th, NAV_LABELS.verifiedFull.en)}
                  </span>
                  <span className="2xl:hidden">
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
                  className={`rmutp-pill-pop inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium ${
                    isGlassOverlay
                      ? "border-amber-300/40 bg-amber-500/20 text-amber-200 backdrop-blur-sm hover:bg-amber-500/30"
                      : "border-amber-400/35 bg-amber-500/15 text-amber-700 hover:bg-amber-500/25"
                  }`}
                >
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  <span>{t(NAV_LABELS.verifyEmail.th, NAV_LABELS.verifyEmail.en)}</span>
                </Link>
              )}

              <Link
                href="/profile"
                className={`rmutp-pill-pop max-w-[110px] truncate rounded-full px-2.5 py-1.5 text-xs font-semibold xl:max-w-[135px] ${
                  isGlassOverlay
                    ? "text-white hover:bg-white/15"
                    : "text-[var(--text-primary)] hover:bg-[var(--accent-soft)]"
                }`}
                title={user.displayName}
              >
                {user.displayName}
              </Link>

              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                className={`rmutp-btn-pop inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-medium disabled:opacity-50 ${
                  isGlassOverlay
                    ? "border-white/25 bg-white/10 text-white backdrop-blur-sm hover:border-[#d8ba8e]/60 hover:bg-white/20"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                }`}
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>{t(NAV_LABELS.logout.th, NAV_LABELS.logout.en)}</span>
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className={`rmutp-pill-pop inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                  isGlassOverlay
                    ? "border-white/30 bg-white/10 text-white backdrop-blur-sm hover:border-[#d8ba8e]/65 hover:bg-white/20"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                }`}
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>{t(NAV_LABELS.login.th, NAV_LABELS.login.en)}</span>
              </Link>
              <Link
                href="/register"
                className="rmutp-btn-gold inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold tracking-[0.01em]"
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>{t(NAV_LABELS.register.th, NAV_LABELS.register.en)}</span>
              </Link>
            </>
          )}
        </div>

        {/* Mobile Quick Controls + Menu Toggle */}
        <div className="flex items-center gap-1.5 lg:hidden">
          <button
            type="button"
            onClick={toggleSnow}
            title={snowToggleTitle}
            aria-label={snowToggleTitle}
            aria-pressed={snowEnabled}
            className={`rmutp-pill-pop inline-flex items-center justify-center rounded-full border p-2 ${
              isGlassOverlay
                ? snowEnabled
                  ? "border-[#d8ba8e]/50 bg-white/15 text-[#ead6b7] backdrop-blur-md"
                  : "border-white/20 bg-black/30 text-white/70 backdrop-blur-md"
                : snowEnabled
                  ? "border-[var(--border-strong)] bg-[var(--accent-soft)] text-[var(--text-primary)] shadow-[inset_0_1px_0_var(--surface-specular)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)] shadow-[inset_0_1px_0_var(--surface-specular)]"
            }`}
          >
            <Snowflake
              className={`h-4 w-4 ${
                isGlassOverlay
                  ? snowEnabled
                    ? "text-[#ead6b7]"
                    : "opacity-65"
                  : snowEnabled
                    ? isDarkTheme
                      ? "text-[#ead6b7]"
                      : "text-violet-600"
                    : "opacity-60"
              }`}
            />
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={t(
              COMMON_LABELS.switchThemeTitle.th,
              COMMON_LABELS.switchThemeTitle.en
            )}
            className={`rmutp-pill-pop inline-flex items-center justify-center rounded-full border p-2 ${
              isGlassOverlay
                ? "border-white/25 bg-black/30 text-white backdrop-blur-md"
                : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] shadow-[inset_0_1px_0_var(--surface-specular)]"
            }`}
          >
            {isDarkTheme ? (
              <Moon
                className={`h-4 w-4 ${
                  isGlassOverlay ? "text-[#ead6b7]" : "text-[#d8ba8e]"
                }`}
              />
            ) : (
              <Sun
                className={`h-4 w-4 ${
                  isGlassOverlay ? "text-[#ead6b7]" : "text-violet-600"
                }`}
              />
            )}
          </button>

          <button
            type="button"
            onClick={toggleLang}
            aria-label={t(NAV_LABELS.languageLabel.th, NAV_LABELS.languageLabel.en)}
            className={`rmutp-pill-pop inline-flex items-center gap-1 rounded-full border px-2.5 py-2 text-xs font-semibold ${
              isGlassOverlay
                ? "border-white/25 bg-black/30 text-white backdrop-blur-md"
                : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[inset_0_1px_0_var(--surface-specular)]"
            }`}
          >
            <span>{lang.toUpperCase()}</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={t(NAV_LABELS.toggleMenu.th, NAV_LABELS.toggleMenu.en)}
            aria-expanded={mobileOpen}
            className={`rmutp-pill-pop inline-flex items-center justify-center rounded-full border p-2 ${
              isGlassOverlay
                ? "border-white/25 bg-black/30 text-white backdrop-blur-md"
                : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[inset_0_1px_0_var(--surface-specular)]"
            }`}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="rmutp-fade-up border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-4 text-[var(--text-primary)] shadow-2xl shadow-violet-950/25 lg:hidden">
          {/* Mobile Festive Subtitle */}
          <div className="mb-3 flex items-center justify-between gap-2 px-1">
            <span className="rmutp-eyebrow">
              {t(NAV_LABELS.brandSubtitle.th, NAV_LABELS.brandSubtitle.en)}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-medium text-[var(--text-secondary)]">
              <Snowflake className="h-3 w-3 text-[#d8ba8e]" />
              <span>{t("คริสต์มาส", "Festive")}</span>
            </span>
          </div>

          {/* Mobile Theme, Language & Snow Switcher Bar */}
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

            <button
              type="button"
              onClick={toggleSnow}
              aria-pressed={snowEnabled}
              className="rmutp-pill-pop col-span-2 flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)]"
            >
              <span className="flex items-center gap-1.5">
                <Snowflake
                  className={`h-3.5 w-3.5 ${
                    snowEnabled
                      ? isDarkTheme
                        ? "text-[#ead6b7]"
                        : "text-violet-600"
                      : "text-[var(--text-muted)]"
                  }`}
                />
                <span>{t("เอฟเฟกต์หิมะตก ❄️", "Falling Snow ❄️")}</span>
              </span>
              <span className="font-semibold text-[var(--accent-secondary)]">
                {snowEnabled ? t("เปิดอยู่", "On") : t("ปิดอยู่", "Off")}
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
