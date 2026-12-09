import { ACADEMIC_INTEGRITY_PLEDGE } from "@/lib/skills";

export type AppLanguage = "th" | "en";
export type AppTheme = "purple-dark" | "white-purple";

export const DEFAULT_LANGUAGE: AppLanguage = "th";
export const DEFAULT_THEME: AppTheme = "purple-dark";

export const LANG_STORAGE_KEY = "rmutp-lang";
export const THEME_STORAGE_KEY = "rmutp-theme";

export interface BilingualLabel {
  th: string;
  en: string;
}

export function pickText(lang: AppLanguage, th: string, en: string): string {
  return lang === "en" ? en : th;
}

export function isValidAppLanguage(value: unknown): value is AppLanguage {
  return value === "th" || value === "en";
}

export function isValidAppTheme(value: unknown): value is AppTheme {
  return value === "purple-dark" || value === "white-purple";
}

export const NAV_LABELS = {
  home: { th: "หน้าหลัก", en: "Home" },
  match: { th: "จับคู่ติวเตอร์", en: "Match" },
  quiz: { th: "ทดสอบยืนยันสกิล", en: "Quiz" },
  requestSkill: { th: "เสนอทักษะใหม่", en: "Request Skill" },
  sessions: { th: "นัดหมาย & แชท", en: "Sessions" },
  qna: { th: "ถาม-ตอบ", en: "Q&A" },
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
    th: "ม่วง-ดำ",
    en: "Purple-Black",
    shortTh: "ม่วง-ดำ",
    shortEn: "Dark",
    descTh: "ธีมมืดโมเดิร์น ม่วง-ดำ",
    descEn: "Modern sleek purple & black",
  },
  "white-purple": {
    th: "ขาว-ม่วง",
    en: "White-Purple",
    shortTh: "ขาว-ม่วง",
    shortEn: "RMUTP",
    descTh: "ธีมสว่าง สีประจำ มทร.พระนคร ขาว-ม่วง",
    descEn: "RMUTP university white & royal purple",
  },
};

export const COMMON_LABELS = {
  footerTagline: {
    th: "แลกเปลี่ยนความรู้เพื่อการเรียนรู้และแนะแนว ไม่ใช่การรับจ้างทำการบ้าน",
    en: "Peer knowledge exchange for learning and mentoring — never homework-for-hire",
  },
  footerIntegrity: {
    th: "เพื่อการเรียนรู้และแนะแนวร่วมกันเท่านั้น — ห้ามรับจ้างทำการบ้าน โกงข้อสอบ หรือทำชิ้นงานแทนกัน",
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
    th: "สลับธีม ม่วง-ดำ / ขาว-ม่วง",
    en: "Switch theme: Purple-Black / White-Purple",
  },
} as const satisfies Record<string, BilingualLabel>;
