"use client";

import type { ReactElement, ReactNode } from "react";

export interface PixelIconProps {
  className?: string;
}

/**
 * Retro 8-bit RMUTP CS Laptop Mascot
 * Integer 28x22 pixel grid with obsidian frame, glowing purple-to-cyan code
 * screen, happy `^ ^` pixel eyes, blinking yellow terminal cursor, royal purple
 * keyboard base, and yellow status LED.
 */
export function PixelLaptopMascot({
  className,
}: PixelIconProps): ReactElement {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 28 22"
      fill="none"
      shapeRendering="crispEdges"
      aria-hidden="true"
      focusable="false"
      className={className ? `shrink-0 ${className}` : "h-7 w-9 shrink-0"}
    >
      {/* Subtle grounding shadow */}
      <rect x="4" y="20" width="20" height="1" fill="#5B21B6" fillOpacity="0.22" />

      {/* Lid obsidian outline (rounded 1px pixel corners) */}
      <rect x="4" y="1" width="20" height="1" fill="#140F24" />
      <rect x="3" y="2" width="1" height="13" fill="#140F24" />
      <rect x="24" y="2" width="1" height="13" fill="#140F24" />
      <rect x="3" y="14" width="22" height="1" fill="#140F24" />

      {/* Lid inner bezel */}
      <rect x="4" y="2" width="20" height="12" fill="#2D1B54" />
      <rect x="5" y="2" width="18" height="1" fill="#4C1D95" />
      {/* Tiny webcam lens */}
      <rect x="13" y="2" width="1" height="1" fill="#38BDF8" />
      <rect x="14" y="2" width="1" height="1" fill="#140F24" />

      {/* Screen editor window chrome */}
      <rect x="5" y="3" width="18" height="1" fill="#5B21B6" />
      <rect x="6" y="3" width="1" height="1" fill="#FACC15" />
      <rect x="8" y="3" width="1" height="1" fill="#34D399" />
      <rect x="10" y="3" width="1" height="1" fill="#38BDF8" />

      {/* Glowing purple-to-cyan code screen bands */}
      <rect x="5" y="4" width="18" height="3" fill="#181230" />
      <rect x="5" y="7" width="18" height="3" fill="#221947" />
      <rect x="5" y="10" width="18" height="3" fill="#152B4A" />
      {/* Crisp screen corner glint */}
      <rect x="6" y="4" width="2" height="1" fill="#4C1D95" />

      {/* Cute happy pixel eyes (^ ^) in glowing cyan */}
      <rect x="9" y="6" width="1" height="1" fill="#38BDF8" />
      <rect x="8" y="7" width="1" height="1" fill="#38BDF8" />
      <rect x="10" y="7" width="1" height="1" fill="#38BDF8" />

      <rect x="18" y="6" width="1" height="1" fill="#38BDF8" />
      <rect x="17" y="7" width="1" height="1" fill="#38BDF8" />
      <rect x="19" y="7" width="1" height="1" fill="#38BDF8" />

      {/* Soft violet pixel cheeks */}
      <rect x="7" y="8" width="1" height="1" fill="#A855F7" />
      <rect x="20" y="8" width="1" height="1" fill="#A855F7" />

      {/* Friendly pixel smile */}
      <rect x="12" y="8" width="1" height="1" fill="#FFFFFF" />
      <rect x="15" y="8" width="1" height="1" fill="#FFFFFF" />
      <rect x="13" y="9" width="2" height="1" fill="#FFFFFF" />

      {/* Crisp bottom code prompt + blinking golden-yellow cursor */}
      <rect x="6" y="11" width="1" height="1" fill="#34D399" />
      <rect x="8" y="11" width="4" height="1" fill="#A855F7" />
      <rect x="13" y="11" width="3" height="1" fill="#38BDF8" />
      <rect
        x="17"
        y="11"
        width="2"
        height="1"
        fill="#FACC15"
        className="animate-pulse"
      />

      {/* Hinge strip */}
      <rect x="2" y="15" width="1" height="1" fill="#140F24" />
      <rect x="3" y="15" width="22" height="1" fill="#5B21B6" />
      <rect x="11" y="15" width="6" height="1" fill="#140F24" />
      <rect x="25" y="15" width="1" height="1" fill="#140F24" />

      {/* Royal purple keyboard base */}
      <rect x="1" y="16" width="1" height="3" fill="#140F24" />
      <rect x="26" y="16" width="1" height="3" fill="#140F24" />
      <rect x="2" y="16" width="24" height="2" fill="#7C3AED" />

      {/* Keyboard keycaps - row 1 */}
      <rect x="4" y="16" width="2" height="1" fill="#EDE9FE" />
      <rect x="7" y="16" width="2" height="1" fill="#EDE9FE" />
      <rect x="10" y="16" width="2" height="1" fill="#EDE9FE" />
      <rect x="13" y="16" width="2" height="1" fill="#EDE9FE" />
      <rect x="16" y="16" width="2" height="1" fill="#EDE9FE" />
      <rect x="19" y="16" width="2" height="1" fill="#EDE9FE" />
      <rect x="22" y="16" width="2" height="1" fill="#EDE9FE" />

      {/* Keyboard keycaps - row 2 & crisp white spacebar */}
      <rect x="4" y="17" width="2" height="1" fill="#DDD6FE" />
      <rect x="7" y="17" width="2" height="1" fill="#DDD6FE" />
      <rect x="10" y="17" width="8" height="1" fill="#FFFFFF" />
      <rect x="19" y="17" width="2" height="1" fill="#DDD6FE" />
      <rect x="22" y="17" width="2" height="1" fill="#DDD6FE" />

      {/* Front chassis lip + trackpad notch + yellow & emerald status LEDs */}
      <rect x="2" y="18" width="24" height="1" fill="#5B21B6" />
      <rect x="12" y="18" width="4" height="1" fill="#A855F7" />
      <rect x="21" y="18" width="1" height="1" fill="#34D399" />
      <rect x="23" y="18" width="1" height="1" fill="#FACC15" />

      {/* Bottom obsidian frame & tiny rubber feet */}
      <rect x="2" y="19" width="24" height="1" fill="#140F24" />
      <rect x="4" y="20" width="2" height="1" fill="#140F24" />
      <rect x="22" y="20" width="2" height="1" fill="#140F24" />
    </svg>
  );
}

/**
 * 8-bit Academic Mortarboard Graduation Cap
 * Integer 18x14 pixel grid in RMUTP Royal Purple with bright golden-yellow tassel.
 */
export function PixelGradCap({ className }: PixelIconProps): ReactElement {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 18 14"
      fill="none"
      shapeRendering="crispEdges"
      aria-hidden="true"
      focusable="false"
      className={className ? `shrink-0 ${className}` : "h-5 w-6 shrink-0"}
    >
      {/* Skullcap dome underneath */}
      <rect x="4" y="7" width="1" height="4" fill="#140F24" />
      <rect x="13" y="7" width="1" height="4" fill="#140F24" />
      <rect x="5" y="7" width="8" height="4" fill="#5B21B6" />
      <rect x="5" y="8" width="2" height="2" fill="#7C3AED" />
      <rect x="6" y="10" width="6" height="1" fill="#4C1D95" />
      <rect x="5" y="10" width="1" height="1" fill="#140F24" />
      <rect x="12" y="10" width="1" height="1" fill="#140F24" />
      <rect x="6" y="11" width="6" height="1" fill="#140F24" />

      {/* Mortarboard top diamond outline */}
      <rect x="7" y="1" width="4" height="1" fill="#140F24" />
      <rect x="5" y="2" width="2" height="1" fill="#140F24" />
      <rect x="11" y="2" width="2" height="1" fill="#140F24" />
      <rect x="3" y="3" width="2" height="1" fill="#140F24" />
      <rect x="13" y="3" width="2" height="1" fill="#140F24" />
      <rect x="1" y="4" width="2" height="2" fill="#140F24" />
      <rect x="15" y="4" width="2" height="2" fill="#140F24" />
      <rect x="3" y="6" width="2" height="1" fill="#140F24" />
      <rect x="13" y="6" width="2" height="1" fill="#140F24" />
      <rect x="5" y="7" width="2" height="1" fill="#140F24" />
      <rect x="11" y="7" width="2" height="1" fill="#140F24" />
      <rect x="7" y="8" width="4" height="1" fill="#140F24" />

      {/* Mortarboard purple fill & top highlight */}
      <rect x="7" y="2" width="4" height="1" fill="#A855F7" />
      <rect x="5" y="3" width="4" height="1" fill="#A855F7" />
      <rect x="9" y="3" width="4" height="1" fill="#7C3AED" />
      <rect x="3" y="4" width="12" height="1" fill="#7C3AED" />
      <rect x="3" y="5" width="12" height="1" fill="#5B21B6" />
      <rect x="5" y="6" width="8" height="1" fill="#5B21B6" />
      <rect x="7" y="7" width="4" height="1" fill="#4C1D95" />

      {/* Golden-yellow top button & draping cord */}
      <rect x="8" y="4" width="2" height="1" fill="#FEF08A" />
      <rect x="10" y="4" width="3" height="1" fill="#FACC15" />
      <rect x="13" y="5" width="3" height="1" fill="#FACC15" />

      {/* Hanging golden-yellow tassel */}
      <rect x="15" y="6" width="1" height="2" fill="#FACC15" />
      <rect x="15" y="8" width="1" height="1" fill="#EAB308" />
      <rect x="14" y="9" width="3" height="1" fill="#FACC15" />
      <rect x="15" y="9" width="1" height="1" fill="#FEF08A" />
      <rect x="14" y="10" width="3" height="1" fill="#F5C531" />
      <rect x="14" y="11" width="1" height="1" fill="#EAB308" />
      <rect x="15" y="11" width="1" height="1" fill="#FACC15" />
      <rect x="16" y="11" width="1" height="1" fill="#EAB308" />
    </svg>
  );
}

/**
 * 8-bit Study-Session Coffee Mug
 * Integer 16x16 pixel grid: white ceramic mug, RMUTP purple band with gold dot,
 * dark coffee top, hollow pixel handle, and two rising steam wisps.
 */
export function PixelCoffeeCup({ className }: PixelIconProps): ReactElement {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 16 16"
      fill="none"
      shapeRendering="crispEdges"
      aria-hidden="true"
      focusable="false"
      className={className ? `shrink-0 ${className}` : "h-5 w-5 shrink-0"}
    >
      {/* Two rising steam pixel wisps */}
      <rect x="6" y="1" width="1" height="1" fill="#C4B5FD" />
      <rect x="5" y="2" width="1" height="1" fill="#A855F7" />
      <rect x="6" y="3" width="1" height="1" fill="#A855F7" />

      <rect x="10" y="1" width="1" height="1" fill="#C4B5FD" />
      <rect x="9" y="2" width="1" height="1" fill="#A855F7" />
      <rect x="10" y="3" width="1" height="1" fill="#A855F7" />

      {/* Subtle grounding shadow */}
      <rect x="3" y="14" width="8" height="1" fill="#5B21B6" fillOpacity="0.22" />

      {/* Mug outer obsidian outline */}
      <rect x="3" y="5" width="8" height="1" fill="#140F24" />
      <rect x="2" y="6" width="1" height="7" fill="#140F24" />
      <rect x="11" y="6" width="1" height="7" fill="#140F24" />
      <rect x="3" y="13" width="8" height="1" fill="#140F24" />

      {/* Dark espresso top surface + warm crema glint */}
      <rect x="3" y="6" width="8" height="1" fill="#2A1810" />
      <rect x="4" y="6" width="2" height="1" fill="#92400E" />

      {/* White ceramic body */}
      <rect x="3" y="7" width="7" height="2" fill="#FFFFFF" />
      <rect x="10" y="7" width="1" height="2" fill="#E5DDFB" />
      <rect x="3" y="12" width="7" height="1" fill="#FFFFFF" />
      <rect x="10" y="12" width="1" height="1" fill="#E5DDFB" />

      {/* RMUTP purple cup sleeve band + golden badge pixel */}
      <rect x="3" y="9" width="6" height="3" fill="#7C3AED" />
      <rect x="9" y="9" width="2" height="3" fill="#5B21B6" />
      <rect x="6" y="10" width="2" height="1" fill="#FACC15" />

      {/* Ceramic mug handle with crisp hollow center */}
      <rect x="12" y="7" width="2" height="1" fill="#140F24" />
      <rect x="14" y="8" width="1" height="3" fill="#140F24" />
      <rect x="12" y="11" width="2" height="1" fill="#140F24" />
      <rect x="12" y="8" width="2" height="1" fill="#FFFFFF" />
      <rect x="13" y="9" width="1" height="1" fill="#E5DDFB" />
      <rect x="12" y="10" width="2" height="1" fill="#E5DDFB" />
    </svg>
  );
}

/**
 * 8-bit 4-Point Golden-Yellow Pixel Sparkle
 * Integer 12x12 pixel grid with crisp specular white core and golden tips.
 */
export function PixelSparkle({ className }: PixelIconProps): ReactElement {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 12 12"
      fill="none"
      shapeRendering="crispEdges"
      aria-hidden="true"
      focusable="false"
      className={className ? `shrink-0 ${className}` : "h-4 w-4 shrink-0"}
    >
      {/* Crisp 4-point golden-yellow outer tips */}
      <rect x="5" y="1" width="1" height="1" fill="#EAB308" />
      <rect x="5" y="9" width="1" height="1" fill="#EAB308" />
      <rect x="1" y="5" width="1" height="1" fill="#EAB308" />
      <rect x="9" y="5" width="1" height="1" fill="#EAB308" />

      {/* Mid rays */}
      <rect x="5" y="2" width="1" height="2" fill="#FACC15" />
      <rect x="5" y="7" width="1" height="2" fill="#F5C531" />
      <rect x="2" y="5" width="2" height="1" fill="#FACC15" />
      <rect x="7" y="5" width="2" height="1" fill="#F5C531" />

      {/* Star diagonal shoulders */}
      <rect x="4" y="4" width="1" height="1" fill="#FACC15" />
      <rect x="6" y="4" width="1" height="1" fill="#F5C531" />
      <rect x="4" y="6" width="1" height="1" fill="#F5C531" />
      <rect x="6" y="6" width="1" height="1" fill="#EAB308" />

      {/* Luminous inner core */}
      <rect x="5" y="4" width="1" height="1" fill="#FEF08A" />
      <rect x="4" y="5" width="1" height="1" fill="#FEF08A" />
      <rect x="6" y="5" width="1" height="1" fill="#FEF08A" />
      <rect x="5" y="6" width="1" height="1" fill="#FEF08A" />
      <rect x="5" y="5" width="1" height="1" fill="#FFFFFF" />

      {/* Companion mini pixel twinkle */}
      <rect x="10" y="2" width="1" height="1" fill="#FACC15" />
    </svg>
  );
}

/**
 * 8-bit Verified Golden Pixel Medal / Star Badge
 * Integer 16x16 pixel grid with gleaming gold medallion, embossed pixel star,
 * and swallowtail RMUTP purple ribbons.
 */
export function PixelTrophyStar({ className }: PixelIconProps): ReactElement {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 16 16"
      fill="none"
      shapeRendering="crispEdges"
      aria-hidden="true"
      focusable="false"
      className={className ? `shrink-0 ${className}` : "h-5 w-5 shrink-0"}
    >
      {/* Left purple ribbon tail */}
      <rect x="3" y="11" width="1" height="4" fill="#140F24" />
      <rect x="4" y="15" width="2" height="1" fill="#140F24" />
      <rect x="6" y="14" width="1" height="1" fill="#140F24" />
      <rect x="7" y="12" width="1" height="2" fill="#140F24" />
      <rect x="4" y="11" width="3" height="1" fill="#5B21B6" />
      <rect x="4" y="12" width="3" height="2" fill="#7C3AED" />
      <rect x="5" y="12" width="1" height="2" fill="#A855F7" />
      <rect x="4" y="14" width="2" height="1" fill="#5B21B6" />

      {/* Right purple ribbon tail */}
      <rect x="12" y="11" width="1" height="4" fill="#140F24" />
      <rect x="10" y="15" width="2" height="1" fill="#140F24" />
      <rect x="9" y="14" width="1" height="1" fill="#140F24" />
      <rect x="8" y="12" width="1" height="2" fill="#140F24" />
      <rect x="9" y="11" width="3" height="1" fill="#5B21B6" />
      <rect x="9" y="12" width="3" height="2" fill="#7C3AED" />
      <rect x="10" y="12" width="1" height="2" fill="#A855F7" />
      <rect x="10" y="14" width="2" height="1" fill="#5B21B6" />

      {/* Golden medallion obsidian outline */}
      <rect x="5" y="1" width="6" height="1" fill="#140F24" />
      <rect x="4" y="2" width="1" height="1" fill="#140F24" />
      <rect x="11" y="2" width="1" height="1" fill="#140F24" />
      <rect x="3" y="3" width="1" height="1" fill="#140F24" />
      <rect x="12" y="3" width="1" height="1" fill="#140F24" />
      <rect x="2" y="4" width="1" height="5" fill="#140F24" />
      <rect x="13" y="4" width="1" height="5" fill="#140F24" />
      <rect x="3" y="9" width="1" height="1" fill="#140F24" />
      <rect x="12" y="9" width="1" height="1" fill="#140F24" />
      <rect x="4" y="10" width="1" height="1" fill="#140F24" />
      <rect x="11" y="10" width="1" height="1" fill="#140F24" />
      <rect x="5" y="11" width="6" height="1" fill="#140F24" />

      {/* Golden medallion body & bevel */}
      <rect x="5" y="2" width="6" height="1" fill="#FEF08A" />
      <rect x="4" y="3" width="8" height="1" fill="#FACC15" />
      <rect x="5" y="3" width="1" height="1" fill="#FFFFFF" />
      <rect x="3" y="4" width="10" height="5" fill="#FACC15" />
      <rect x="4" y="4" width="8" height="5" fill="#EAB308" />
      <rect x="4" y="9" width="8" height="1" fill="#F5C531" />
      <rect x="5" y="10" width="6" height="1" fill="#CA8A04" />

      {/* Embossed bright pixel star inside the medallion */}
      <rect x="7" y="4" width="2" height="1" fill="#FEF08A" />
      <rect x="6" y="5" width="4" height="1" fill="#FEF08A" />
      <rect x="7" y="5" width="2" height="1" fill="#FFFFFF" />
      <rect x="5" y="6" width="6" height="1" fill="#FEF08A" />
      <rect x="7" y="6" width="2" height="1" fill="#FFFFFF" />
      <rect x="6" y="7" width="4" height="1" fill="#FEF08A" />
      <rect x="6" y="8" width="1" height="1" fill="#FEF08A" />
      <rect x="9" y="8" width="1" height="1" fill="#FEF08A" />
      <rect x="7" y="8" width="2" height="1" fill="#CA8A04" />
    </svg>
  );
}

export interface DieCutStickerProps {
  children: ReactNode;
  className?: string;
  tilt?: "left" | "right" | "none";
  tone?: "yellow" | "purple" | "white" | "dark" | "mint";
  isDark?: boolean;
}

const TILT_CLASSES: Record<NonNullable<DieCutStickerProps["tilt"]>, string> = {
  left: "-rotate-2",
  right: "rotate-2",
  none: "rotate-0",
};

const LIGHT_TONE_CLASSES: Record<
  NonNullable<DieCutStickerProps["tone"]>,
  string
> = {
  yellow: "bg-[#FACC15] text-[#140F24] border-[#EAB308]/75",
  purple: "bg-[#5B21B6] text-[#FFFFFF] border-[#4C1D95]/70",
  white: "bg-[#FFFFFF] text-[#140F24] border-[#E5DDFB]",
  dark: "bg-[#140F24] text-[#F8F7FF] border-[#3B2F5C]",
  mint: "bg-[#ECFDF5] text-[#064E3B] border-[#34D399]/70",
};

const DARK_TONE_CLASSES: Record<
  NonNullable<DieCutStickerProps["tone"]>,
  string
> = {
  yellow: "bg-[#FACC15] text-[#140F24] border-[#FEF08A]/55",
  purple: "bg-[#6D28D9] text-[#FFFFFF] border-[#A855F7]/55",
  white: "bg-[#1E1A30] text-[#F8F7FF] border-[#C4B5FD]/35",
  dark: "bg-[#1B1630] text-[#F8F7FF] border-[#A855F7]/45",
  mint: "bg-[#0D2C28] text-[#6EE7B7] border-[#34D399]/45",
};

/**
 * University Die-Cut Vinyl Sticker wrapper
 * Crisp white die-cut border ring, elevated vinyl drop-shadow, subtle playful
 * angle, and smooth tactile hover lift across Light and Dark modes.
 */
export function DieCutSticker({
  children,
  className = "",
  tilt = "none",
  tone = "white",
  isDark = false,
}: DieCutStickerProps): ReactElement {
  const toneClasses = isDark
    ? DARK_TONE_CLASSES[tone]
    : LIGHT_TONE_CLASSES[tone];

  const dieCutSurface = isDark
    ? "ring-1 ring-white/25 shadow-[0_10px_24px_-6px_rgba(3,2,10,0.72),0_0_0_1px_rgba(168,85,247,0.18)] hover:shadow-[0_14px_30px_-6px_rgba(3,2,10,0.82),0_0_18px_-4px_rgba(168,85,247,0.36)]"
    : "ring-2 ring-white shadow-[0_8px_20px_-6px_rgba(20,15,36,0.18),0_2px_6px_-1px_rgba(91,33,182,0.12)] hover:shadow-[0_14px_26px_-6px_rgba(20,15,36,0.22),0_4px_10px_-2px_rgba(91,33,182,0.18)]";

  return (
    <span
      className={[
        "inline-flex items-center gap-2 rounded-2xl border px-3.5 py-1.5 text-xs font-bold tracking-tight select-none will-change-transform",
        "transition-transform duration-300 ease-out hover:rotate-0 hover:-translate-y-0.5 hover:scale-105",
        TILT_CLASSES[tilt],
        toneClasses,
        dieCutSurface,
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {children}
    </span>
  );
}
