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
    labelTh: "ม่วงราชมงคล",
    labelEn: "Royal RMUTP",
    imageUrl: null,
    darkBackdrop:
      "radial-gradient(ellipse 85% 65% at 50% 10%, rgba(124, 58, 237, 0.36) 0%, rgba(30, 16, 62, 0.72) 48%, rgba(9, 6, 18, 0.98) 100%), linear-gradient(135deg, #0b0618 0%, #1d103b 48%, #100822 100%)",
    lightBackdrop:
      "radial-gradient(ellipse 85% 65% at 50% 8%, rgba(124, 58, 237, 0.17) 0%, rgba(237, 233, 254, 0.72) 52%, rgba(250, 248, 255, 0.98) 100%), linear-gradient(135deg, #fbfaff 0%, #efe8ff 50%, #f8f5ff 100%)",
    darkOrbPrimary:
      "radial-gradient(circle, rgba(216, 186, 142, 0.28) 0%, rgba(216, 186, 142, 0) 70%)",
    lightOrbPrimary:
      "radial-gradient(circle, rgba(167, 139, 250, 0.32) 0%, rgba(167, 139, 250, 0) 70%)",
    darkOrbSecondary:
      "radial-gradient(circle, rgba(139, 92, 246, 0.34) 0%, rgba(139, 92, 246, 0) 70%)",
    lightOrbSecondary:
      "radial-gradient(circle, rgba(216, 186, 142, 0.28) 0%, rgba(216, 186, 142, 0) 70%)",
    orbPrimaryPos: "-top-24 left-[12%]",
    orbSecondaryPos: "bottom-[-6rem] right-[10%]",
    gridTintDark: "rgba(234, 214, 183, 0.055)",
    gridTintLight: "rgba(109, 40, 217, 0.055)",
  },
  {
    id: "cs-nebula",
    indexLabel: "02",
    labelTh: "ห้องแล็บวิทย์คอม",
    labelEn: "CS Innovation",
    imageUrl: null,
    darkBackdrop:
      "radial-gradient(ellipse 80% 60% at 80% 18%, rgba(56, 189, 248, 0.22) 0%, rgba(30, 17, 64, 0.72) 50%, rgba(8, 6, 18, 0.98) 100%), linear-gradient(145deg, #070918 0%, #161038 52%, #1a0f34 100%)",
    lightBackdrop:
      "radial-gradient(ellipse 80% 60% at 80% 16%, rgba(99, 102, 241, 0.16) 0%, rgba(238, 242, 255, 0.75) 52%, rgba(250, 248, 255, 0.98) 100%), linear-gradient(145deg, #f8faff 0%, #ede9fe 52%, #f5f3ff 100%)",
    darkOrbPrimary:
      "radial-gradient(circle, rgba(99, 102, 241, 0.36) 0%, rgba(99, 102, 241, 0) 70%)",
    lightOrbPrimary:
      "radial-gradient(circle, rgba(99, 102, 241, 0.25) 0%, rgba(99, 102, 241, 0) 70%)",
    darkOrbSecondary:
      "radial-gradient(circle, rgba(56, 189, 248, 0.24) 0%, rgba(56, 189, 248, 0) 70%)",
    lightOrbSecondary:
      "radial-gradient(circle, rgba(139, 92, 246, 0.24) 0%, rgba(139, 92, 246, 0) 70%)",
    orbPrimaryPos: "-top-16 right-[14%]",
    orbSecondaryPos: "bottom-[-5rem] left-[16%]",
    gridTintDark: "rgba(165, 180, 252, 0.06)",
    gridTintLight: "rgba(79, 70, 229, 0.055)",
  },
  {
    id: "champagne-twilight",
    indexLabel: "03",
    labelTh: "แสงเย็นทอง-ม่วง",
    labelEn: "Champagne Dusk",
    imageUrl: null,
    darkBackdrop:
      "radial-gradient(ellipse 85% 65% at 22% 24%, rgba(216, 186, 142, 0.24) 0%, rgba(46, 20, 74, 0.72) 52%, rgba(10, 6, 20, 0.98) 100%), linear-gradient(125deg, #12091f 0%, #24123d 50%, #0d0718 100%)",
    lightBackdrop:
      "radial-gradient(ellipse 85% 65% at 22% 20%, rgba(216, 186, 142, 0.28) 0%, rgba(245, 240, 255, 0.78) 54%, rgba(250, 248, 255, 0.98) 100%), linear-gradient(125deg, #fdfaf5 0%, #f3ecff 50%, #faf8ff 100%)",
    darkOrbPrimary:
      "radial-gradient(circle, rgba(234, 214, 183, 0.28) 0%, rgba(234, 214, 183, 0) 70%)",
    lightOrbPrimary:
      "radial-gradient(circle, rgba(216, 186, 142, 0.34) 0%, rgba(216, 186, 142, 0) 70%)",
    darkOrbSecondary:
      "radial-gradient(circle, rgba(168, 85, 247, 0.30) 0%, rgba(168, 85, 247, 0) 70%)",
    lightOrbSecondary:
      "radial-gradient(circle, rgba(147, 51, 234, 0.20) 0%, rgba(147, 51, 234, 0) 70%)",
    orbPrimaryPos: "top-[6%] left-[6%]",
    orbSecondaryPos: "bottom-[-4rem] right-[18%]",
    gridTintDark: "rgba(234, 214, 183, 0.06)",
    gridTintLight: "rgba(140, 103, 50, 0.055)",
  },
  {
    id: "emerald-mentoring",
    indexLabel: "04",
    labelTh: "เครือข่ายการเรียนรู้",
    labelEn: "Peer Network",
    imageUrl: null,
    darkBackdrop:
      "radial-gradient(ellipse 85% 65% at 65% 75%, rgba(16, 185, 129, 0.22) 0%, rgba(30, 16, 62, 0.74) 52%, rgba(9, 6, 18, 0.98) 100%), linear-gradient(160deg, #090716 0%, #191036 52%, #0c1722 100%)",
    lightBackdrop:
      "radial-gradient(ellipse 85% 65% at 65% 72%, rgba(16, 185, 129, 0.14) 0%, rgba(240, 236, 255, 0.78) 54%, rgba(250, 248, 255, 0.98) 100%), linear-gradient(160deg, #faf8ff 0%, #efeaff 52%, #f0fdf8 100%)",
    darkOrbPrimary:
      "radial-gradient(circle, rgba(52, 211, 153, 0.24) 0%, rgba(52, 211, 153, 0) 70%)",
    lightOrbPrimary:
      "radial-gradient(circle, rgba(16, 185, 129, 0.20) 0%, rgba(16, 185, 129, 0) 70%)",
    darkOrbSecondary:
      "radial-gradient(circle, rgba(124, 58, 237, 0.34) 0%, rgba(124, 58, 237, 0) 70%)",
    lightOrbSecondary:
      "radial-gradient(circle, rgba(124, 58, 237, 0.22) 0%, rgba(124, 58, 237, 0) 70%)",
    orbPrimaryPos: "bottom-[-6rem] right-[14%]",
    orbSecondaryPos: "-top-20 left-[22%]",
    gridTintDark: "rgba(110, 231, 183, 0.055)",
    gridTintLight: "rgba(16, 185, 129, 0.05)",
  },
];
