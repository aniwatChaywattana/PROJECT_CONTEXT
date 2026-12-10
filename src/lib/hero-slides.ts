/**
 * Dynamic Hero Background Slides for RMUTP Sci-ExchengeSkill
 *
 * - Currently renders pure dual-theme architectural gradients & ambient lighting
 *   (no placeholder photos — only /university-logo.png is displayed on the site).
 * - To add real campus photos later:
 *   1) Place images in `public/images/` (e.g. `public/images/rmutp-1.jpg`)
 *   2) Set `imageUrl: "/images/rmutp-1.jpg"` on each slide below.
 *   The Hero background slideshow will automatically cross-fade those photos
 *   with theme-aware scrims.
 */

export interface HeroBgSlide {
  id: string;
  indexLabel: string;
  labelTh: string;
  labelEn: string;
  /** Optional photo path in `public/images/...` — set to `null` for clean gradient-only mode */
  imageUrl: string | null;
  imagePosition?: string;
  /** Purple-Dark theme multi-layer CSS background */
  darkBackdrop: string;
  /** White-Purple theme multi-layer CSS background */
  lightBackdrop: string;
  /** Accent orb 1 (top-left/right floating ambient glow) */
  darkOrbPrimary: string;
  lightOrbPrimary: string;
  /** Accent orb 2 (counter-balance ambient glow) */
  darkOrbSecondary: string;
  lightOrbSecondary: string;
  /** Position classes for the two ambient orbs so each slide shifts depth & motion */
  orbPrimaryPos: string;
  orbSecondaryPos: string;
  /** Subtle architectural grid opacity */
  gridTintDark: string;
  gridTintLight: string;
}

export const HERO_SLIDE_INTERVAL_MS = 4500;

export const HERO_BG_SLIDES: HeroBgSlide[] = [
  {
    id: "royal-rmutp",
    indexLabel: "01",
    labelTh: "ม่วง-เหลือง วิทยาศาสตร์ฯ",
    labelEn: "Royal Purple & Science Gold",
    imageUrl: null,
    darkBackdrop:
      "radial-gradient(ellipse 80% 62% at 50% 10%, rgba(124, 58, 237, 0.34) 0%, rgba(20, 15, 36, 0.78) 52%, rgba(8, 8, 12, 0.99) 100%), radial-gradient(ellipse 65% 50% at 82% 24%, rgba(250, 204, 21, 0.16) 0%, transparent 62%), linear-gradient(135deg, #08080c 0%, #140f24 50%, #0b0914 100%)",
    lightBackdrop:
      "radial-gradient(ellipse 75% 58% at 16% 18%, rgba(250, 204, 21, 0.24) 0%, transparent 58%), radial-gradient(ellipse 80% 62% at 84% 16%, rgba(109, 40, 217, 0.14) 0%, transparent 58%), linear-gradient(135deg, #ffffff 0%, #fcfbff 52%, #f8f5ff 100%)",
    darkOrbPrimary:
      "radial-gradient(circle, rgba(250, 204, 21, 0.24) 0%, rgba(250, 204, 21, 0) 70%)",
    lightOrbPrimary:
      "radial-gradient(circle, rgba(250, 204, 21, 0.30) 0%, rgba(250, 204, 21, 0) 70%)",
    darkOrbSecondary:
      "radial-gradient(circle, rgba(124, 58, 237, 0.36) 0%, rgba(124, 58, 237, 0) 70%)",
    lightOrbSecondary:
      "radial-gradient(circle, rgba(124, 58, 237, 0.20) 0%, rgba(124, 58, 237, 0) 70%)",
    orbPrimaryPos: "-top-24 left-[12%]",
    orbSecondaryPos: "bottom-[-6rem] right-[10%]",
    gridTintDark: "rgba(250, 204, 21, 0.065)",
    gridTintLight: "rgba(91, 33, 182, 0.06)",
  },
  {
    id: "cs-nebula",
    indexLabel: "02",
    labelTh: "ห้องแล็บวิทย์คอม",
    labelEn: "Science Lab Indigo",
    imageUrl: null,
    darkBackdrop:
      "radial-gradient(ellipse 78% 60% at 80% 18%, rgba(56, 189, 248, 0.20) 0%, rgba(17, 16, 25, 0.78) 52%, rgba(8, 8, 12, 0.99) 100%), radial-gradient(ellipse 62% 52% at 18% 76%, rgba(250, 204, 21, 0.14) 0%, transparent 60%), linear-gradient(145deg, #08080c 0%, #111019 52%, #140f24 100%)",
    lightBackdrop:
      "radial-gradient(ellipse 76% 58% at 82% 16%, rgba(14, 165, 233, 0.15) 0%, transparent 56%), radial-gradient(ellipse 72% 56% at 18% 78%, rgba(109, 40, 217, 0.13) 0%, transparent 58%), radial-gradient(ellipse 55% 45% at 50% 6%, rgba(245, 197, 49, 0.16) 0%, transparent 60%), linear-gradient(145deg, #ffffff 0%, #f9f8ff 52%, #f4f9ff 100%)",
    darkOrbPrimary:
      "radial-gradient(circle, rgba(56, 189, 248, 0.24) 0%, rgba(56, 189, 248, 0) 70%)",
    lightOrbPrimary:
      "radial-gradient(circle, rgba(14, 165, 233, 0.20) 0%, rgba(14, 165, 233, 0) 70%)",
    darkOrbSecondary:
      "radial-gradient(circle, rgba(250, 204, 21, 0.20) 0%, rgba(250, 204, 21, 0) 70%)",
    lightOrbSecondary:
      "radial-gradient(circle, rgba(109, 40, 217, 0.22) 0%, rgba(109, 40, 217, 0) 70%)",
    orbPrimaryPos: "-top-16 right-[14%]",
    orbSecondaryPos: "bottom-[-5rem] left-[16%]",
    gridTintDark: "rgba(56, 189, 248, 0.065)",
    gridTintLight: "rgba(91, 33, 182, 0.055)",
  },
  {
    id: "champagne-twilight",
    indexLabel: "03",
    labelTh: "แสงทอง-อเมทิสต์",
    labelEn: "Golden Amethyst",
    imageUrl: null,
    darkBackdrop:
      "radial-gradient(ellipse 82% 62% at 22% 22%, rgba(245, 197, 49, 0.22) 0%, rgba(20, 15, 36, 0.78) 54%, rgba(8, 8, 12, 0.99) 100%), radial-gradient(ellipse 68% 54% at 84% 74%, rgba(124, 58, 237, 0.30) 0%, transparent 60%), linear-gradient(125deg, #08080c 0%, #151024 50%, #0b0912 100%)",
    lightBackdrop:
      "radial-gradient(ellipse 80% 60% at 20% 20%, rgba(250, 204, 21, 0.28) 0%, transparent 56%), radial-gradient(ellipse 74% 58% at 82% 76%, rgba(124, 58, 237, 0.15) 0%, transparent 58%), linear-gradient(125deg, #ffffff 0%, #fffdf5 48%, #faf7ff 100%)",
    darkOrbPrimary:
      "radial-gradient(circle, rgba(245, 197, 49, 0.26) 0%, rgba(245, 197, 49, 0) 70%)",
    lightOrbPrimary:
      "radial-gradient(circle, rgba(250, 204, 21, 0.32) 0%, rgba(250, 204, 21, 0) 70%)",
    darkOrbSecondary:
      "radial-gradient(circle, rgba(147, 51, 234, 0.32) 0%, rgba(147, 51, 234, 0) 70%)",
    lightOrbSecondary:
      "radial-gradient(circle, rgba(109, 40, 217, 0.20) 0%, rgba(109, 40, 217, 0) 70%)",
    orbPrimaryPos: "top-[6%] left-[6%]",
    orbSecondaryPos: "bottom-[-4rem] right-[18%]",
    gridTintDark: "rgba(250, 204, 21, 0.07)",
    gridTintLight: "rgba(180, 130, 8, 0.065)",
  },
  {
    id: "emerald-mentoring",
    indexLabel: "04",
    labelTh: "เครือข่ายวิทยาศาสตร์ฯ",
    labelEn: "Peer Science Network",
    imageUrl: null,
    darkBackdrop:
      "radial-gradient(ellipse 80% 62% at 68% 74%, rgba(52, 211, 153, 0.20) 0%, rgba(17, 16, 25, 0.78) 54%, rgba(8, 8, 12, 0.99) 100%), radial-gradient(ellipse 68% 52% at 20% 22%, rgba(124, 58, 237, 0.30) 0%, transparent 58%), radial-gradient(ellipse 52% 44% at 84% 18%, rgba(250, 204, 21, 0.14) 0%, transparent 58%), linear-gradient(160deg, #08080c 0%, #111019 52%, #0a141c 100%)",
    lightBackdrop:
      "radial-gradient(ellipse 76% 58% at 72% 76%, rgba(16, 185, 129, 0.13) 0%, transparent 56%), radial-gradient(ellipse 72% 54% at 20% 18%, rgba(109, 40, 217, 0.13) 0%, transparent 58%), radial-gradient(ellipse 56% 44% at 84% 20%, rgba(250, 204, 21, 0.20) 0%, transparent 56%), linear-gradient(160deg, #ffffff 0%, #fcfbff 52%, #f4fdf9 100%)",
    darkOrbPrimary:
      "radial-gradient(circle, rgba(52, 211, 153, 0.24) 0%, rgba(52, 211, 153, 0) 70%)",
    lightOrbPrimary:
      "radial-gradient(circle, rgba(16, 185, 129, 0.18) 0%, rgba(16, 185, 129, 0) 70%)",
    darkOrbSecondary:
      "radial-gradient(circle, rgba(250, 204, 21, 0.20) 0%, rgba(250, 204, 21, 0) 70%)",
    lightOrbSecondary:
      "radial-gradient(circle, rgba(250, 204, 21, 0.26) 0%, rgba(250, 204, 21, 0) 70%)",
    orbPrimaryPos: "bottom-[-6rem] right-[14%]",
    orbSecondaryPos: "-top-20 left-[22%]",
    gridTintDark: "rgba(52, 211, 153, 0.06)",
    gridTintLight: "rgba(91, 33, 182, 0.055)",
  },
];
