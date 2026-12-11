"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  AlertTriangle,
  Award,
  Calendar,
  CheckCircle2,
  Compass,
  Home,
  Languages,
  LogIn,
  LogOut,
  Menu,
  MessageCircleQuestion,
  Monitor,
  Moon,
  ShieldAlert,
  Sparkles,
  Sun,
  User as UserIcon,
  UserPlus,
  X,
} from "lucide-react";
import { usePreferences } from "@/components/PreferencesProvider";
import {
  COMMON_LABELS,
  NAV_LABELS,
  THEME_MODE_LABELS,
  formatLocalizedName,
  pickText,
} from "@/lib/i18n";
import { BRAND_NAME } from "@/lib/skills";

interface NavUser {
  id: string;
  email: string;
  displayName: string;
  displayNameTh?: string | null;
  displayNameEn?: string | null;
  emailVerified: boolean;
  role: "STUDENT" | "ADMIN";
}

const NAV_LINKS = [
  { href: "/", labelTh: NAV_LABELS.home.th, labelEn: NAV_LABELS.home.en, icon: Home },
  {
    href: "/match",
    labelTh: NAV_LABELS.match.th,
    labelEn: NAV_LABELS.match.en,
    icon: Compass,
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
    icon: MessageCircleQuestion,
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
  const { lang, toggleLang, theme, themeMode, toggleTheme, t } = usePreferences();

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
  const currentThemeInfo = THEME_MODE_LABELS[themeMode];
  const currentThemeLabel = t(currentThemeInfo.th, currentThemeInfo.en);
  const currentThemeShortLabel = t(
    currentThemeInfo.shortTh,
    currentThemeInfo.shortEn
  );
  const localizedUserName = user ? formatLocalizedName(lang, user) : "";

  const renderThemeIcon = (sizeClass: string, animated = false) => {
    const motionClass = animated
      ? "transition-transform duration-300 ease-out group-hover:scale-110"
      : "";
    if (themeMode === "dark") {
      return (
        <Moon
          aria-hidden="true"
          className={`${sizeClass} shrink-0 ${
            isDarkTheme ? "text-[#FDE047]" : "text-[#5B21B6]"
          } ${animated ? `${motionClass} group-hover:-rotate-12` : ""}`}
        />
      );
    }
    if (themeMode === "system") {
      return (
        <Monitor
          aria-hidden="true"
          className={`${sizeClass} shrink-0 ${
            isDarkTheme ? "text-[#C084FC]" : "text-[#5B21B6]"
          } ${animated ? `${motionClass} group-hover:rotate-6` : ""}`}
        />
      );
    }
    return (
      <Sun
        aria-hidden="true"
        className={`${sizeClass} shrink-0 ${
          isDarkTheme ? "text-[#FACC15]" : "text-[#B45309]"
        } ${animated ? `${motionClass} group-hover:rotate-12` : ""}`}
      />
    );
  };

  const brandParts = BRAND_NAME.split(" ");
  const brandLead = brandParts[0] ?? "RMUTP";
  const brandRest = brandParts.slice(1).join(" ");

  return (
    <header
      className={`sticky top-0 inset-x-0 z-40 border-b transition-colors duration-200 ${
        isDarkTheme
          ? "border-[#FACC15]/25 bg-[#09090D]/95 text-[#FFFFFF] backdrop-blur-xl"
          : "border-[#5B21B6]/20 bg-gradient-to-r from-[#F9D448] via-[#F6C83A] to-[#EFC028] text-[#140F24] backdrop-blur-md"
      }`}
      style={{
        boxShadow: isDarkTheme
          ? "0 12px 32px -12px rgba(3, 2, 10, 0.88), 0 8px 24px -14px rgba(124, 58, 237, 0.42)"
          : "0 10px 26px -14px rgba(20, 15, 36, 0.2), 0 1px 0 rgba(91, 33, 182, 0.14)",
      }}
    >
      {/* Crisp RMUTP Science bottom hairline accent */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-0 bottom-0 h-[1.5px] ${
          isDarkTheme
            ? "bg-gradient-to-r from-[#7C3AED]/45 via-[#FACC15]/65 to-[#7C3AED]/45"
            : "bg-gradient-to-r from-[#5B21B6]/30 via-[#5B21B6]/70 to-[#5B21B6]/30"
        }`}
      />

      {/* Clean Single-Row Main Bar */}
      <div className="mx-auto flex h-16 max-w-[1560px] items-center justify-between gap-2.5 px-3 sm:px-6">
        {/* Left: Official RMUTP Crest + Brand */}
        <Link
          href="/"
          className={`group flex shrink-0 items-center gap-2.5 transition-all duration-200 active:scale-95 ${
            isDarkTheme ? "text-[#FFFFFF]" : "text-[#140F24]"
          }`}
        >
          <span className="rmutp-crest-frame flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#ffffff] p-1 shadow-sm transition-transform duration-300 ease-out group-hover:scale-105 group-hover:-rotate-3 xl:h-10 xl:w-10">
            <img
              src="/university-logo.png"
              alt="RMUTP Sci-ExchengeSkill Logo"
              className="h-full w-full object-contain"
            />
          </span>
          <span
            className={`whitespace-nowrap text-sm tracking-tight transition-colors duration-200 xl:text-[15px] ${
              isDarkTheme
                ? "text-[#FFFFFF] group-hover:text-[#FDE047]"
                : "text-[#140F24] group-hover:text-[#4C1D95]"
            }`}
          >
            <span className="font-semibold">{brandLead}</span>
            {brandRest ? <span className="font-light"> {brandRest}</span> : null}
          </span>
        </Link>

        {/* Center: Desktop Primary Navigation (airy icon + label links with animated gradient underline) */}
        <nav
          aria-label="Primary Navigation"
          className={`hidden min-w-0 flex-1 items-center gap-0.5 overflow-x-auto px-1.5 py-2.5 no-scrollbar lg:flex ${
            links.length > 7 ? "xl:gap-1 2xl:gap-1.5" : "xl:gap-1.5 2xl:gap-2"
          }`}
        >
          {links.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`group relative inline-flex shrink-0 items-center gap-1.5 rounded-lg pt-1.5 pb-2.5 tracking-[0.01em] whitespace-nowrap transition-colors duration-200 first:ml-auto last:mr-auto ${
                  links.length > 7
                    ? "px-1.5 text-[12px] xl:px-2 xl:text-[12.5px] 2xl:px-2.5 2xl:text-[13px]"
                    : "px-2 text-[12.5px] xl:px-2.5 xl:text-[13px]"
                } ${
                  active
                    ? isDarkTheme
                      ? "font-semibold text-[#FACC15] drop-shadow-[0_0_8px_rgba(250,204,21,0.28)]"
                      : "font-bold text-[#4C1D95]"
                    : isDarkTheme
                      ? "font-medium text-[#FFFFFF]/85 hover:text-[#FFFFFF]"
                      : "font-medium text-[#140F24]/90 hover:text-[#4C1D95]"
                }`}
              >
                <Icon
                  aria-hidden="true"
                  className={`h-3.5 w-3.5 shrink-0 transition-transform duration-200 ease-out group-hover:-translate-y-0.5 group-hover:scale-110 ${
                    active
                      ? isDarkTheme
                        ? "scale-105 text-[#FACC15]"
                        : "scale-105 text-[#5B21B6]"
                      : isDarkTheme
                        ? "text-[#C4B5FD]/85 group-hover:text-[#FACC15]"
                        : "text-[#140F24]/75 group-hover:text-[#4C1D95]"
                  }`}
                />
                <span>{pickText(lang, item.labelTh, item.labelEn)}</span>
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-x-1.5 bottom-0.5 h-[3px] origin-center rounded-full transition-all duration-300 ease-out ${
                    isDarkTheme
                      ? "bg-gradient-to-r from-[#FACC15] via-[#A855F7] to-[#38BDF8] shadow-[0_2px_12px_rgba(250,204,21,0.45)]"
                      : "bg-gradient-to-r from-[#4C1D95] via-[#7C3AED] to-[#0EA5E9] shadow-[0_2px_10px_rgba(109,40,217,0.45)]"
                  } ${
                    active
                      ? "rmutp-nav-underline-flow scale-x-100 opacity-100"
                      : "scale-x-0 opacity-0 group-hover:scale-x-75 group-hover:opacity-65"
                  }`}
                />
              </Link>
            );
          })}
        </nav>

        {/* Right: Theme Switcher + Language Switcher + Compact Auth Controls */}
        <div className="hidden shrink-0 items-center gap-1.5 lg:flex">
          {/* Theme Switcher (Light / Dark / System) */}
          <button
            type="button"
            onClick={toggleTheme}
            title={t(
              COMMON_LABELS.switchThemeTitle.th,
              COMMON_LABELS.switchThemeTitle.en
            )}
            aria-label={`${t(
              COMMON_LABELS.switchThemeTitle.th,
              COMMON_LABELS.switchThemeTitle.en
            )}: ${currentThemeLabel}`}
            className={`group rmutp-pill-pop inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1.5 text-[11.5px] font-semibold transition-all duration-200 ease-out hover:-translate-y-0.5 active:scale-95 xl:text-xs ${
              isDarkTheme
                ? "border-[#A855F7]/30 bg-[#141220] text-[#F8F7FF] hover:border-[#FACC15]/55 hover:bg-[#1C182D]"
                : "border-[#5B21B6]/25 bg-white/95 text-[#140F24] shadow-sm hover:border-[#5B21B6]/55 hover:bg-white"
            }`}
          >
            {renderThemeIcon("h-3.5 w-3.5", true)}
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
            className={`group rmutp-pill-pop inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-2 py-1 text-[11.5px] font-semibold transition-all duration-200 ease-out hover:-translate-y-0.5 active:scale-95 xl:text-xs ${
              isDarkTheme
                ? "border-[#A855F7]/30 bg-[#141220] text-[#F8F7FF] hover:border-[#FACC15]/55 hover:bg-[#1C182D]"
                : "border-[#5B21B6]/25 bg-white/95 text-[#140F24] shadow-sm hover:border-[#5B21B6]/55 hover:bg-white"
            }`}
          >
            <Languages
              aria-hidden="true"
              className={`h-3.5 w-3.5 shrink-0 transition-transform duration-200 ease-out group-hover:-rotate-6 group-hover:scale-110 ${
                isDarkTheme ? "text-[#C084FC]" : "text-[#5B21B6]"
              }`}
            />
            <span
              className={`rounded-full transition-colors duration-200 ${
                lang === "th"
                  ? isDarkTheme
                    ? "bg-[#FACC15]/20 px-1.5 py-0.5 font-bold text-[#FACC15]"
                    : "bg-[#5B21B6]/15 px-1.5 py-0.5 font-bold text-[#4C1D95]"
                  : isDarkTheme
                    ? "px-0.5 text-[#9E95BE]"
                    : "px-0.5 text-[#140F24]/45"
              }`}
            >
              TH
            </span>
            <span
              aria-hidden="true"
              className={isDarkTheme ? "text-[#9E95BE]/60" : "text-[#140F24]/30"}
            >
              /
            </span>
            <span
              className={`rounded-full transition-colors duration-200 ${
                lang === "en"
                  ? isDarkTheme
                    ? "bg-[#FACC15]/20 px-1.5 py-0.5 font-bold text-[#FACC15]"
                    : "bg-[#5B21B6]/15 px-1.5 py-0.5 font-bold text-[#4C1D95]"
                  : isDarkTheme
                    ? "px-0.5 text-[#9E95BE]"
                    : "px-0.5 text-[#140F24]/45"
              }`}
            >
              EN
            </span>
          </button>

          <span
            aria-hidden="true"
            className={`mx-0.5 h-5 w-px ${
              isDarkTheme ? "bg-[#A855F7]/25" : "bg-[#140F24]/20"
            }`}
          />

          {loading ? (
            <div
              className={`h-8 w-24 animate-pulse rounded-full ${
                isDarkTheme ? "bg-[#1C182D]" : "bg-[#140F24]/15"
              }`}
            />
          ) : user ? (
            <>
              <Link
                href="/profile"
                title={`${localizedUserName} — ${
                  user.emailVerified
                    ? t(NAV_LABELS.verifiedTitle.th, NAV_LABELS.verifiedTitle.en)
                    : t(
                        NAV_LABELS.verifyEmailTitle.th,
                        NAV_LABELS.verifyEmailTitle.en
                      )
                }`}
                className={`group rmutp-pill-pop inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-xs font-semibold transition-all duration-200 ease-out hover:-translate-y-0.5 active:scale-95 ${
                  isDarkTheme
                    ? user.emailVerified
                      ? "border-[#A855F7]/30 bg-[#141220] text-[#F8F7FF] hover:border-[#FACC15]/55 hover:bg-[#1C182D] hover:ring-2 hover:ring-[#FACC15]/30"
                      : "border-[#FACC15]/55 bg-[#FACC15]/15 text-[#FDE047] hover:border-[#FACC15] hover:ring-2 hover:ring-[#FACC15]/40"
                    : user.emailVerified
                      ? "border-[#5B21B6]/25 bg-white/95 text-[#140F24] shadow-sm hover:border-[#5B21B6]/60 hover:bg-white hover:ring-2 hover:ring-[#5B21B6]/25"
                      : "border-[#92400E]/40 bg-[#FEF3C7] text-[#140F24] shadow-sm hover:bg-white hover:ring-2 hover:ring-[#B45309]/30"
                }`}
              >
                {user.emailVerified ? (
                  <CheckCircle2
                    aria-hidden="true"
                    className={`h-3.5 w-3.5 shrink-0 transition-transform duration-200 group-hover:scale-110 ${
                      isDarkTheme ? "text-emerald-400" : "text-emerald-600"
                    }`}
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    className="h-2 w-2 shrink-0 rounded-full bg-amber-500 ring-2 ring-amber-400/40 transition-transform duration-200 group-hover:scale-125"
                  />
                )}
                <span className="max-w-[115px] truncate">{localizedUserName}</span>
              </Link>

              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                title={t(NAV_LABELS.logout.th, NAV_LABELS.logout.en)}
                aria-label={t(NAV_LABELS.logout.th, NAV_LABELS.logout.en)}
                className={`group rmutp-btn-pop inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1.5 text-xs font-semibold transition-all duration-200 ease-out hover:-translate-y-0.5 active:scale-95 disabled:opacity-50 ${
                  isDarkTheme
                    ? "border-[#A855F7]/30 bg-[#141220] text-[#D4CDF2] hover:border-[#FACC15]/50 hover:bg-[#1C182D] hover:text-[#FFFFFF]"
                    : "border-[#140F24]/25 bg-[#140F24]/10 text-[#140F24] hover:border-[#140F24]/45 hover:bg-[#140F24]/18"
                }`}
              >
                <LogOut
                  aria-hidden="true"
                  className="h-3.5 w-3.5 shrink-0 transition-transform duration-200 ease-out group-hover:translate-x-0.5"
                />
                {loggingOut ? (
                  <span>
                    {t(NAV_LABELS.loggingOut.th, NAV_LABELS.loggingOut.en)}
                  </span>
                ) : lang === "th" ? (
                  <>
                    <span className="2xl:hidden">ออก</span>
                    <span className="hidden 2xl:inline">
                      {NAV_LABELS.logout.th}
                    </span>
                  </>
                ) : (
                  <span>Logout</span>
                )}
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className={`group rmutp-pill-pop inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-semibold transition-all duration-200 ease-out hover:-translate-y-0.5 active:scale-95 ${
                  isDarkTheme
                    ? "border-[#A855F7]/35 bg-[#141220] text-[#F8F7FF] hover:border-[#FACC15]/55 hover:bg-[#7C3AED]/20"
                    : "border-[#5B21B6]/30 bg-white/95 text-[#140F24] shadow-sm hover:border-[#5B21B6] hover:bg-white"
                }`}
              >
                <LogIn
                  aria-hidden="true"
                  className="h-3.5 w-3.5 shrink-0 transition-transform duration-200 ease-out group-hover:translate-x-0.5"
                />
                <span>{t(NAV_LABELS.login.th, NAV_LABELS.login.en)}</span>
              </Link>
              <Link
                href="/register"
                className={
                  isDarkTheme
                    ? "group rmutp-btn-gold inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold tracking-[0.01em] transition-all duration-200 ease-out hover:-translate-y-0.5 active:scale-95"
                    : "group rmutp-btn-pop inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-[#4C1D95]/30 bg-gradient-to-r from-[#5B21B6] to-[#6D28D9] px-3.5 py-1.5 text-xs font-semibold tracking-[0.01em] text-[#FFFFFF] shadow-[0_6px_18px_-4px_rgba(91,33,182,0.45)] transition-all duration-200 ease-out hover:-translate-y-0.5 hover:from-[#4C1D95] hover:to-[#5B21B6] hover:shadow-[0_10px_24px_-4px_rgba(91,33,182,0.55)] active:scale-95"
                }
              >
                <UserPlus
                  aria-hidden="true"
                  className="h-3.5 w-3.5 shrink-0 transition-transform duration-200 ease-out group-hover:scale-110"
                />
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
            aria-label={`${t(
              COMMON_LABELS.switchThemeTitle.th,
              COMMON_LABELS.switchThemeTitle.en
            )}: ${currentThemeLabel}`}
            className={`group rmutp-pill-pop inline-flex items-center justify-center rounded-full border p-2 transition-all duration-200 ease-out hover:-translate-y-0.5 active:scale-95 ${
              isDarkTheme
                ? "border-[#A855F7]/30 bg-[#141220] text-[#F8F7FF]"
                : "border-[#5B21B6]/25 bg-white/95 text-[#140F24] shadow-sm"
            }`}
          >
            {renderThemeIcon("h-4 w-4", true)}
          </button>

          <button
            type="button"
            onClick={toggleLang}
            aria-label={t(NAV_LABELS.languageLabel.th, NAV_LABELS.languageLabel.en)}
            className={`group rmutp-pill-pop inline-flex items-center gap-1 rounded-full border px-2.5 py-2 text-xs font-semibold transition-all duration-200 ease-out hover:-translate-y-0.5 active:scale-95 ${
              isDarkTheme
                ? "border-[#A855F7]/30 bg-[#141220] text-[#FACC15]"
                : "border-[#5B21B6]/25 bg-white/95 text-[#5B21B6] shadow-sm"
            }`}
          >
            <Languages
              aria-hidden="true"
              className="h-3.5 w-3.5 transition-transform duration-200 ease-out group-hover:-rotate-6 group-hover:scale-110"
            />
            <span>{lang.toUpperCase()}</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={t(NAV_LABELS.toggleMenu.th, NAV_LABELS.toggleMenu.en)}
            aria-expanded={mobileOpen}
            className={`group rmutp-pill-pop inline-flex items-center justify-center rounded-full border p-2 transition-all duration-200 ease-out hover:-translate-y-0.5 active:scale-95 ${
              isDarkTheme
                ? "border-[#A855F7]/30 bg-[#141220] text-[#FFFFFF]"
                : "border-[#5B21B6]/25 bg-white/95 text-[#140F24] shadow-sm"
            }`}
          >
            {mobileOpen ? (
              <X className="h-5 w-5 transition-transform duration-200 group-hover:rotate-90" />
            ) : (
              <Menu className="h-5 w-5 transition-transform duration-200 group-hover:scale-110" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          className={`rmutp-fade-up border-t px-4 py-4 shadow-2xl lg:hidden ${
            isDarkTheme
              ? "border-[#FACC15]/20 bg-[#0F0E17] text-[#F8F7FF] shadow-black/60"
              : "border-[#5B21B6]/20 bg-[#FFFFFF] text-[#140F24] shadow-[#5B21B6]/15"
          }`}
        >
          {/* Mobile Subtitle */}
          <div className="mb-3 px-1">
            <span className="rmutp-eyebrow">
              {t(NAV_LABELS.brandSubtitle.th, NAV_LABELS.brandSubtitle.en)}
            </span>
          </div>

          {/* Mobile Theme & Language Switcher Bar */}
          <div className="mb-3 grid grid-cols-2 gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2">
            <button
              type="button"
              onClick={toggleTheme}
              className="group rmutp-pill-pop flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--border-strong)] active:scale-95"
            >
              <span className="flex items-center gap-1.5">
                {renderThemeIcon("h-3.5 w-3.5", true)}
                <span>{t(NAV_LABELS.themeLabel.th, NAV_LABELS.themeLabel.en)}</span>
              </span>
              <span
                className={`font-semibold ${
                  isDarkTheme ? "text-[#FACC15]" : "text-[#5B21B6]"
                }`}
              >
                {currentThemeLabel}
              </span>
            </button>

            <button
              type="button"
              onClick={toggleLang}
              className="group rmutp-pill-pop flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--border-strong)] active:scale-95"
            >
              <span className="flex items-center gap-1.5">
                <Languages
                  aria-hidden="true"
                  className={`h-3.5 w-3.5 transition-transform duration-200 group-hover:-rotate-6 group-hover:scale-110 ${
                    isDarkTheme ? "text-[#C084FC]" : "text-[#5B21B6]"
                  }`}
                />
                <span>
                  {t(NAV_LABELS.languageLabel.th, NAV_LABELS.languageLabel.en)}
                </span>
              </span>
              <span
                className={`font-semibold ${
                  isDarkTheme ? "text-[#FACC15]" : "text-[#5B21B6]"
                }`}
              >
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
                  aria-current={active ? "page" : undefined}
                  className={`group relative flex items-center justify-between overflow-hidden rounded-xl border px-3.5 py-2.5 text-sm transition-all duration-200 active:scale-[0.99] ${
                    active
                      ? isDarkTheme
                        ? "border-[#A855F7]/35 bg-[#7C3AED]/15 font-semibold text-[#FACC15]"
                        : "border-[#5B21B6]/20 bg-[#5B21B6]/[0.07] font-semibold text-[#4C1D95]"
                      : "border-transparent font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {/* Sleek gradient left indicator on active mobile item */}
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-y-2 left-1 w-[3.5px] rounded-full transition-all duration-300 ${
                      isDarkTheme
                        ? "bg-gradient-to-b from-[#FACC15] via-[#A855F7] to-[#38BDF8]"
                        : "bg-gradient-to-b from-[#4C1D95] via-[#7C3AED] to-[#0EA5E9]"
                    } ${active ? "scale-y-100 opacity-100" : "scale-y-0 opacity-0 group-hover:scale-y-50 group-hover:opacity-60"}`}
                  />

                  <span className="flex items-center gap-2.5 pl-1.5">
                    <Icon
                      aria-hidden="true"
                      className={`h-4 w-4 shrink-0 transition-transform duration-200 ease-out group-hover:-translate-y-0.5 group-hover:scale-110 ${
                        active
                          ? isDarkTheme
                            ? "text-[#FACC15]"
                            : "text-[#5B21B6]"
                          : isDarkTheme
                            ? "text-[#C4B5FD]/85 group-hover:text-[#FACC15]"
                            : "text-[#5B21B6]/75 group-hover:text-[#4C1D95]"
                      }`}
                    />
                    <span>{pickText(lang, item.labelTh, item.labelEn)}</span>
                  </span>
                  <span
                    className={`text-xs ${
                      active
                        ? isDarkTheme
                          ? "text-[#FDE047]/80"
                          : "text-[#5B21B6]/75"
                        : "text-[var(--text-muted)]"
                    }`}
                  >
                    {lang === "th" ? item.labelEn : item.labelTh}
                  </span>

                  {/* Subtle gradient bottom hairline on active mobile item */}
                  {active && (
                    <span
                      aria-hidden="true"
                      className={`rmutp-nav-underline-flow pointer-events-none absolute inset-x-3 bottom-0 h-[2px] rounded-full ${
                        isDarkTheme
                          ? "bg-gradient-to-r from-[#FACC15] via-[#A855F7] to-[#38BDF8]"
                          : "bg-gradient-to-r from-[#4C1D95] via-[#7C3AED] to-[#0EA5E9]"
                      }`}
                    />
                  )}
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
                      {localizedUserName}
                    </p>
                    <p className="truncate text-xs text-[var(--text-muted)]">
                      {user.email}
                    </p>
                  </div>
                  {user.emailVerified ? (
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-1 text-xs font-medium ${
                        isDarkTheme ? "text-emerald-300" : "text-emerald-700"
                      }`}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {t(NAV_LABELS.verifiedShort.th, NAV_LABELS.verifiedShort.en)}
                    </span>
                  ) : (
                    <Link
                      href="/profile"
                      className={`rmutp-pill-pop inline-flex items-center gap-1 rounded-full border border-amber-400/40 bg-amber-500/15 px-2.5 py-1 text-xs font-medium transition-all duration-200 hover:-translate-y-0.5 active:scale-95 ${
                        isDarkTheme ? "text-[#FDE047]" : "text-amber-800"
                      }`}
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
                  className="group rmutp-btn-pop flex w-full items-center justify-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm font-medium text-[var(--text-primary)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--border-strong)] active:scale-95 disabled:opacity-50"
                >
                  <LogOut className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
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
                  className="group rmutp-btn-pop flex items-center justify-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm font-medium text-[var(--text-primary)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--border-strong)] active:scale-95"
                >
                  <LogIn className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                  <span>{t(NAV_LABELS.login.th, NAV_LABELS.login.en)}</span>
                </Link>
                <Link
                  href="/register"
                  className="group rmutp-btn-gold flex items-center justify-center gap-1.5 rounded-full px-3 py-2 text-sm font-semibold transition-all duration-200 hover:-translate-y-0.5 active:scale-95"
                >
                  <UserPlus className="h-4 w-4 transition-transform duration-200 group-hover:scale-110" />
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
