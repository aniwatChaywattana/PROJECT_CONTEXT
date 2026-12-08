import type { Metadata } from "next";
import { Inter, Noto_Sans_Thai } from "next/font/google";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import { ACADEMIC_INTEGRITY_PLEDGE, BRAND_NAME } from "@/lib/skills";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const notoSansThai = Noto_Sans_Thai({
  subsets: ["thai", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-noto-thai",
  display: "swap",
});

export const metadata: Metadata = {
  title: `${BRAND_NAME} | Peer Skill Exchange & Mentoring`,
  description:
    "RMUTP Computer Science peer-to-peer skill exchange, verified skill quizzes, scheduling, and mentoring platform. Learning & mentoring only — never homework-for-hire.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="th" className={`${inter.variable} ${notoSansThai.variable}`}>
      <body className="flex min-h-screen flex-col antialiased bg-[var(--bg-page)] text-[var(--text-primary)]">
        <Navbar />
        <main className="flex-1">{children}</main>
        <footer className="border-t border-slate-200 bg-white">
          <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-6 text-xs text-slate-600 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <div>
              <span className="font-semibold text-slate-900">{BRAND_NAME}</span>{" "}
              — แลกเปลี่ยนความรู้เพื่อการเรียนรู้และแนะแนว ไม่ใช่การรับจ้างทำการบ้าน
              <p className="mt-0.5 text-[11px] text-slate-500">
                {ACADEMIC_INTEGRITY_PLEDGE}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-slate-500">
              <Link href="/match" className="hover:text-blue-900">
                จับคู่ติวเตอร์
              </Link>
              <Link href="/quiz" className="hover:text-blue-900">
                ทดสอบยืนยันสกิล
              </Link>
              <Link href="/qna" className="hover:text-blue-900">
                ถาม-ตอบ
              </Link>
              <Link href="/sessions" className="hover:text-blue-900">
                นัดหมาย
              </Link>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
