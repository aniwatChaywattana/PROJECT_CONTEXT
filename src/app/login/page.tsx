"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  GraduationCap,
  Lock,
  LogIn,
  Mail,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { BRAND_NAME } from "@/lib/skills";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fillDemoStudent = () => {
    setEmail("somchai.demo@mail.rmutp.ac.th");
    setPassword("RmutpDemo2026!");
    setError(null);
  };

  const fillDemoAdmin = () => {
    setEmail("admin.cs@rmutp.ac.th");
    setPassword("RmutpAdmin2026!");
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = (await res.json()) as {
        user?: { role: "STUDENT" | "ADMIN" };
        error?: string;
      };

      if (!res.ok) {
        setError(data.error ?? "เข้าสู่ระบบไม่สำเร็จ (Login failed)");
        return;
      }

      window.dispatchEvent(new Event("rmutp-auth-changed"));
      if (data.user?.role === "ADMIN") {
        router.push("/admin");
      } else {
        router.push("/profile");
      }
      router.refresh();
    } catch {
      setError("เกิดข้อผิดพลาดในการเชื่อมต่อ กรุณาลองใหม่อีกครั้ง");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-10 sm:px-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-900 text-white">
            <GraduationCap className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              เข้าสู่ระบบ {BRAND_NAME}
            </h1>
            <p className="text-xs text-slate-500">
              Sign in with your RMUTP university email
            </p>
          </div>
        </div>

        {/* One-Click Demo Quick Fill */}
        <div className="mt-5 rounded-xl border border-blue-100 bg-blue-50/70 p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-blue-900">
            <Sparkles className="h-3.5 w-3.5" />
            <span>บัญชีทดลองสำหรับผู้ประเมิน (Quick Demo Login)</span>
          </div>
          <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={fillDemoStudent}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-blue-200 bg-white px-3 py-2 text-xs font-semibold text-blue-900 shadow-xs transition-colors hover:bg-blue-50"
            >
              <UserCheck className="h-3.5 w-3.5 text-teal-700" />
              <span>Fill Demo Student</span>
            </button>
            <button
              type="button"
              onClick={fillDemoAdmin}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-blue-200 bg-white px-3 py-2 text-xs font-semibold text-blue-900 shadow-xs transition-colors hover:bg-blue-50"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-blue-800" />
              <span>Fill Demo Admin</span>
            </button>
          </div>
          <p className="mt-2 text-[11px] text-slate-600">
            Student: <code className="font-mono">somchai.demo@mail.rmutp.ac.th</code>
            <br />
            Admin: <code className="font-mono">admin.cs@rmutp.ac.th</code>
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="login-email"
              className="block text-xs font-semibold text-slate-700"
            >
              อีเมลมหาวิทยาลัย (RMUTP Email)
            </label>
            <div className="relative mt-1.5">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name.s@mail.rmutp.ac.th"
                className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 outline-none focus:border-blue-900 focus:ring-2 focus:ring-blue-900/10"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="block text-xs font-semibold text-slate-700"
            >
              รหัสผ่าน (Password)
            </label>
            <div className="relative mt-1.5">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="login-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 outline-none focus:border-blue-900 focus:ring-2 focus:ring-blue-900/10"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-800 disabled:opacity-60"
          >
            <LogIn className="h-4 w-4" />
            <span>{loading ? "กำลังเข้าสู่ระบบ..." : "เข้าสู่ระบบ (Sign In)"}</span>
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-slate-600">
          ยังไม่มีบัญชีนักศึกษา มทร.พระนคร?{" "}
          <Link
            href="/register"
            className="font-semibold text-blue-900 hover:underline"
          >
            สมัครสมาชิกที่นี่
          </Link>
        </p>
      </div>
    </div>
  );
}
