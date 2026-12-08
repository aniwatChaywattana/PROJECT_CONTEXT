"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Award,
  Calendar,
  CheckCircle2,
  GraduationCap,
  Home,
  LogIn,
  LogOut,
  Menu,
  MessageSquare,
  Search,
  ShieldAlert,
  User as UserIcon,
  UserPlus,
  X,
  AlertTriangle,
} from "lucide-react";
import { BRAND_NAME } from "@/lib/skills";

interface NavUser {
  id: string;
  email: string;
  displayName: string;
  emailVerified: boolean;
  role: "STUDENT" | "ADMIN";
}

const NAV_LINKS = [
  { href: "/", labelTh: "หน้าหลัก", labelEn: "Home", icon: Home },
  { href: "/match", labelTh: "จับคู่ติวเตอร์", labelEn: "Match", icon: Search },
  { href: "/quiz", labelTh: "ทดสอบยืนยันสกิล", labelEn: "Quiz", icon: Award },
  { href: "/sessions", labelTh: "นัดหมาย & แชท", labelEn: "Sessions", icon: Calendar },
  { href: "/qna", labelTh: "ถาม-ตอบ", labelEn: "Q&A", icon: MessageSquare },
  { href: "/profile", labelTh: "โปรไฟล์", labelEn: "Profile", icon: UserIcon },
];

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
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
            labelTh: "ผู้ดูแลระบบ",
            labelEn: "Admin",
            icon: ShieldAlert,
          },
        ]
      : []),
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        {/* Brand */}
        <Link
          href="/"
          className="flex shrink-0 items-center gap-2.5 text-slate-900 transition-opacity hover:opacity-90"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-900 text-white shadow-sm">
            <GraduationCap className="h-5 w-5" />
          </span>
          <div className="leading-tight">
            <div className="text-sm font-bold tracking-tight text-slate-900 sm:text-base">
              {BRAND_NAME}
            </div>
            <div className="hidden text-[11px] font-medium text-teal-700 sm:block">
              RMUTP CS Peer Mentoring
            </div>
          </div>
        </Link>

        {/* Desktop Nav Links */}
        <nav
          aria-label="Primary Navigation"
          className="hidden items-center gap-1 lg:flex"
        >
          {links.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors xl:text-sm ${
                  active
                    ? "bg-blue-50 text-blue-900 font-semibold"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.labelTh}</span>
              </Link>
            );
          })}
        </nav>

        {/* Desktop Auth Area */}
        <div className="hidden items-center gap-2 lg:flex">
          {loading ? (
            <div className="h-8 w-36 animate-pulse rounded-lg bg-slate-100" />
          ) : user ? (
            <>
              {user.emailVerified ? (
                <span
                  title="ยืนยันอีเมล มทร.พระนคร แล้ว"
                  className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800"
                >
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  <span className="hidden xl:inline">RMUTP Verified</span>
                  <span className="xl:hidden">Verified</span>
                </span>
              ) : (
                <Link
                  href="/profile"
                  title="กรุณายืนยันอีเมล มทร.พระนคร"
                  className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800 hover:bg-amber-100"
                >
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                  <span>ยืนยันอีเมล</span>
                </Link>
              )}

              <Link
                href="/profile"
                className="max-w-[150px] truncate rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                title={user.displayName}
              >
                {user.displayName}
              </Link>

              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>ออกจากระบบ</span>
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>เข้าสู่ระบบ</span>
              </Link>
              <Link
                href="/register"
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-blue-800"
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>สมัครสมาชิก</span>
              </Link>
            </>
          )}
        </div>

        {/* Mobile Menu Toggle */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label="Toggle navigation menu"
          aria-expanded={mobileOpen}
          className="inline-flex items-center justify-center rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-100 lg:hidden"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-3 lg:hidden">
          <nav className="grid gap-1" aria-label="Mobile Navigation">
            {links.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium ${
                    active
                      ? "bg-blue-50 text-blue-900 font-semibold"
                      : "text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4" />
                    <span>{item.labelTh}</span>
                  </span>
                  <span className="text-xs text-slate-400">{item.labelEn}</span>
                </Link>
              );
            })}
          </nav>

          <div className="mt-3 border-t border-slate-100 pt-3">
            {user ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between px-1">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">
                      {user.displayName}
                    </p>
                    <p className="truncate text-xs text-slate-500">{user.email}</p>
                  </div>
                  {user.emailVerified ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Verified
                    </span>
                  ) : (
                    <Link
                      href="/profile"
                      className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800"
                    >
                      <AlertTriangle className="h-3.5 w-3.5" />
                      ยืนยันอีเมล
                    </Link>
                  )}
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={loggingOut}
                  className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
                >
                  <LogOut className="h-4 w-4" />
                  <span>ออกจากระบบ (Logout)</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Link
                  href="/login"
                  className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  <LogIn className="h-4 w-4" />
                  <span>เข้าสู่ระบบ</span>
                </Link>
                <Link
                  href="/register"
                  className="flex items-center justify-center gap-1.5 rounded-lg bg-blue-900 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-800"
                >
                  <UserPlus className="h-4 w-4" />
                  <span>สมัครสมาชิก</span>
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
