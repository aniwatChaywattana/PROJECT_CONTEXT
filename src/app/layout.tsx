import type { Metadata } from "next";
import { Inter, Noto_Sans_Thai } from "next/font/google";
import Navbar from "@/components/Navbar";
import { AppFooter, PreferencesProvider } from "@/components/PreferencesProvider";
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
    icon: "/university-logo.png",
    apple: "/university-logo.png",
  },
};

const PREFERENCE_INIT_SCRIPT = `(function(){try{var raw=localStorage.getItem("rmutp-theme");var resolved="white-purple";if(raw==="dark"||raw==="purple-dark"){resolved="purple-dark";}else if(raw==="system"){resolved=window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)").matches?"purple-dark":"white-purple";}else{resolved="white-purple";}document.documentElement.setAttribute("data-theme",resolved);document.documentElement.style.colorScheme=resolved==="purple-dark"?"dark":"light";var l=localStorage.getItem("rmutp-lang");if(l==="th"||l==="en"){document.documentElement.lang=l;}}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="th"
      data-theme="white-purple"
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
          <Navbar />
          <main className="relative z-10 flex-1">{children}</main>
          <AppFooter />
        </PreferencesProvider>
      </body>
    </html>
  );
}
