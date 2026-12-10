import type { Metadata } from "next";
import { Inter, Noto_Sans_Thai } from "next/font/google";
import Navbar from "@/components/Navbar";
import { AppFooter, PreferencesProvider } from "@/components/PreferencesProvider";
import SnowfallBackground from "@/components/SnowfallBackground";
import { BRAND_NAME } from "@/lib/skills";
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
  icons: {
    icon: "/university-logo.jpg",
    apple: "/university-logo.jpg",
  },
};

const PREFERENCE_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem("rmutp-theme");if(t==="purple-dark"||t==="white-purple"){document.documentElement.dataset.theme=t;document.documentElement.style.colorScheme=t==="purple-dark"?"dark":"light";}var l=localStorage.getItem("rmutp-lang");if(l==="th"||l==="en"){document.documentElement.lang=l;}}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="th"
      data-theme="purple-dark"
      suppressHydrationWarning
      className={`${inter.variable} ${notoSansThai.variable}`}
    >
      <head>
        <script
          dangerouslySetInnerHTML={{ __html: PREFERENCE_INIT_SCRIPT }}
        />
      </head>
      <body className="flex min-h-screen flex-col antialiased bg-[var(--bg-page)] text-[var(--text-primary)]">
        <PreferencesProvider>
          <SnowfallBackground />
          <Navbar />
          <main className="relative z-10 flex-1">{children}</main>
          <AppFooter />
        </PreferencesProvider>
      </body>
    </html>
  );
}
