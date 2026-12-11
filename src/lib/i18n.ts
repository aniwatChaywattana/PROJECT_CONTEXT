import { ACADEMIC_INTEGRITY_PLEDGE } from "@/lib/skills";

export type AppLanguage = "th" | "en";
export type AppTheme = "purple-dark" | "white-purple";
export type AppThemeMode = "light" | "dark" | "system";

export const DEFAULT_LANGUAGE: AppLanguage = "th";
export const DEFAULT_THEME: AppTheme = "white-purple";
export const DEFAULT_THEME_MODE: AppThemeMode = "light";

export const LANG_STORAGE_KEY = "rmutp-lang";
export const THEME_STORAGE_KEY = "rmutp-theme";

export interface BilingualLabel {
  th: string;
  en: string;
}

export function pickText(lang: AppLanguage, th: string, en: string): string {
  return lang === "en" ? en : th;
}

export interface BilingualNameInput {
  displayName?: string | null;
  displayNameTh?: string | null;
  displayNameEn?: string | null;
}

const THAI_SCRIPT_REGEX = /[\u0E00-\u0E7F]/;

export function splitBilingualName(raw: string | null | undefined): {
  nameTh: string;
  nameEn: string;
} {
  if (!raw || typeof raw !== "string") {
    return { nameTh: "", nameEn: "" };
  }

  const trimmed = raw.trim();
  if (!trimmed) {
    return { nameTh: "", nameEn: "" };
  }

  const parenMatch = trimmed.match(/^(.+?)\s*\(([^()]+)\)\s*$/);
  if (parenMatch) {
    const outside = parenMatch[1].trim();
    const inside = parenMatch[2].trim();
    const outsideHasThai = THAI_SCRIPT_REGEX.test(outside);
    const insideHasThai = THAI_SCRIPT_REGEX.test(inside);

    if (!outsideHasThai && insideHasThai) {
      return { nameTh: inside, nameEn: outside };
    }
    if (outsideHasThai && !insideHasThai) {
      return { nameTh: outside, nameEn: inside };
    }
  }

  if (THAI_SCRIPT_REGEX.test(trimmed)) {
    return { nameTh: trimmed, nameEn: "" };
  }
  return { nameTh: "", nameEn: trimmed };
}

export function formatLocalizedName(
  lang: AppLanguage,
  input: BilingualNameInput | string | null | undefined
): string {
  if (!input) return "";

  if (typeof input === "string") {
    const trimmed = input.trim();
    if (!trimmed) return "";
    const { nameTh, nameEn } = splitBilingualName(trimmed);
    return lang === "th"
      ? nameTh || nameEn || trimmed
      : nameEn || nameTh || trimmed;
  }

  const rawDisplay =
    typeof input.displayName === "string" ? input.displayName.trim() : "";
  const split = splitBilingualName(rawDisplay);

  const explicitTh =
    typeof input.displayNameTh === "string" ? input.displayNameTh.trim() : "";
  const explicitEn =
    typeof input.displayNameEn === "string" ? input.displayNameEn.trim() : "";

  const nameTh = explicitTh
    ? splitBilingualName(explicitTh).nameTh || explicitTh
    : split.nameTh;
  const nameEn = explicitEn
    ? splitBilingualName(explicitEn).nameEn || explicitEn
    : split.nameEn;

  if (lang === "th") {
    return nameTh || nameEn || rawDisplay || "";
  }
  return nameEn || nameTh || rawDisplay || "";
}

export function composeDisplayName(
  nameTh?: string | null,
  nameEn?: string | null,
  fallback?: string | null
): string {
  const th = typeof nameTh === "string" ? nameTh.trim() : "";
  const en = typeof nameEn === "string" ? nameEn.trim() : "";
  const fb = typeof fallback === "string" ? fallback.trim() : "";

  if (th && en) {
    return `${en} (${th})`;
  }
  return th || en || fb || "";
}

export function isValidAppLanguage(value: unknown): value is AppLanguage {
  return value === "th" || value === "en";
}

export function isValidAppTheme(value: unknown): value is AppTheme {
  return value === "purple-dark" || value === "white-purple";
}

export function isValidAppThemeMode(value: unknown): value is AppThemeMode {
  return value === "light" || value === "dark" || value === "system";
}

export function normalizeStoredThemeMode(value: unknown): AppThemeMode | null {
  if (value === "light" || value === "white-purple") return "light";
  if (value === "dark" || value === "purple-dark") return "dark";
  if (value === "system") return "system";
  return null;
}

export function resolveThemeFromMode(
  mode: AppThemeMode,
  prefersDark: boolean
): AppTheme {
  if (mode === "dark") return "purple-dark";
  if (mode === "light") return "white-purple";
  return prefersDark ? "purple-dark" : "white-purple";
}

export function getNextThemeMode(mode: AppThemeMode): AppThemeMode {
  if (mode === "light") return "dark";
  if (mode === "dark") return "system";
  return "light";
}

export const NAV_LABELS = {
  home: { th: "หน้าหลัก", en: "Home" },
  match: { th: "ค้นหาผู้สอน", en: "Match" },
  quiz: { th: "แบบทดสอบ", en: "Quiz" },
  requestSkill: { th: "เสนอทักษะใหม่", en: "Request Skill" },
  sessions: { th: "แชทสนทนา", en: "Sessions" },
  qna: { th: "Q&A", en: "Q&A" },
  profile: { th: "โปรไฟล์", en: "Profile" },
  admin: { th: "ผู้ดูแลระบบ", en: "Admin" },
  brandSubtitle: {
    th: "แลกเปลี่ยนทักษะ CS มทร.พระนคร",
    en: "RMUTP CS Peer Mentoring",
  },
  verifiedFull: { th: "ยืนยัน RMUTP แล้ว", en: "RMUTP Verified" },
  verifiedShort: { th: "ยืนยันแล้ว", en: "Verified" },
  verifiedTitle: {
    th: "ยืนยันอีเมล มทร.พระนคร แล้ว",
    en: "RMUTP email verified",
  },
  verifyEmail: { th: "ยืนยันอีเมล", en: "Verify Email" },
  verifyEmailTitle: {
    th: "กรุณายืนยันอีเมล มทร.พระนคร",
    en: "Please verify your RMUTP email",
  },
  login: { th: "เข้าสู่ระบบ", en: "Log In" },
  register: { th: "สมัครสมาชิก", en: "Sign Up" },
  logout: { th: "ออกจากระบบ", en: "Log Out" },
  loggingOut: { th: "กำลังออก...", en: "Signing out..." },
  languageLabel: { th: "ภาษา", en: "Language" },
  themeLabel: { th: "ธีมสี", en: "Theme" },
  toggleMenu: { th: "สลับเมนูนำทาง", en: "Toggle navigation menu" },
} as const satisfies Record<string, BilingualLabel>;

export const THEME_LABELS: Record<
  AppTheme,
  { th: string; en: string; shortTh: string; shortEn: string; descTh: string; descEn: string }
> = {
  "purple-dark": {
    th: "มืด",
    en: "Dark",
    shortTh: "มืด",
    shortEn: "Dark",
    descTh: "โหมดมืด (ดำ-ม่วง-เหลือง)",
    descEn: "Dark Mode (Black-Purple-Yellow)",
  },
  "white-purple": {
    th: "สว่าง",
    en: "Light",
    shortTh: "สว่าง",
    shortEn: "Light",
    descTh: "โหมดสว่าง (ขาว-เหลือง-ม่วง)",
    descEn: "Light Mode (White-Yellow-Purple)",
  },
};

export const THEME_MODE_LABELS: Record<
  AppThemeMode,
  { th: string; en: string; shortTh: string; shortEn: string; descTh: string; descEn: string }
> = {
  light: {
    th: "สว่าง",
    en: "Light",
    shortTh: "สว่าง",
    shortEn: "Light",
    descTh: "โหมดสว่าง (ขาว-เหลือง-ม่วง)",
    descEn: "Light Mode",
  },
  dark: {
    th: "มืด",
    en: "Dark",
    shortTh: "มืด",
    shortEn: "Dark",
    descTh: "โหมดมืด (ดำ-ม่วง-เหลือง)",
    descEn: "Dark Mode",
  },
  system: {
    th: "ตามระบบ",
    en: "System",
    shortTh: "ระบบ",
    shortEn: "Auto",
    descTh: "ปรับตามธีมของระบบอัตโนมัติ",
    descEn: "Follow OS color scheme automatically",
  },
};

export const COMMON_LABELS = {
  footerTagline: {
    th: "แลกเปลี่ยนความรู้ซึ่งกันและกัน",
    en: "Peer knowledge exchange for learning and mentoring — never homework-for-hire",
  },
  footerIntegrity: {
    th: "เพื่อการเรียนรู้และแนะแนวร่วมกันแบบเป็นกันเอง",
    en: ACADEMIC_INTEGRITY_PLEDGE,
  },
  footerSessionsShort: { th: "นัดหมาย", en: "Sessions" },
  learningOnlyBadge: {
    th: "Learning-Only • ไม่ใช่การรับจ้างทำการบ้าน",
    en: "Learning-Only • Peer Mentoring",
  },
  loading: { th: "กำลังโหลด...", en: "Loading..." },
  save: { th: "บันทึก", en: "Save" },
  cancel: { th: "ยกเลิก", en: "Cancel" },
  submit: { th: "ส่งข้อมูล", en: "Submit" },
  close: { th: "ปิด", en: "Close" },
  backHome: { th: "กลับหน้าหลัก", en: "Back to Home" },
  retry: { th: "ลองใหม่", en: "Try Again" },
  switchToEnglish: { th: "เปลี่ยนเป็นภาษาอังกฤษ", en: "Switch to English" },
  switchToThai: { th: "เปลี่ยนเป็นภาษาไทย", en: "Switch to Thai" },
  switchThemeTitle: {
    th: "สลับธีม (สว่าง / มืด / ตามระบบ)",
    en: "Switch theme (Light / Dark / System)",
  },
} as const satisfies Record<string, BilingualLabel>;
