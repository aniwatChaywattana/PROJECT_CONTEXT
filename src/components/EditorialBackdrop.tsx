"use client";

import { usePreferences } from "@/components/PreferencesProvider";

interface EditorialBackdropProps {
  variant?: "hero" | "twilight";
}

/**
 * Clean dual-theme architectural backdrop used on inner-page editorial banners
 * and auth panels without placeholder photography (keeps only /university-logo.png).
 */
export function EditorialBackdrop({ variant = "hero" }: EditorialBackdropProps) {
  const { theme } = usePreferences();
  const isWhitePurple = theme === "white-purple";

  const background =
    variant === "twilight"
      ? isWhitePurple
        ? "radial-gradient(ellipse 80% 70% at 80% 20%, rgba(216,186,142,0.28) 0%, transparent 58%), radial-gradient(ellipse 75% 65% at 15% 82%, rgba(124,58,237,0.18) 0%, transparent 60%), linear-gradient(135deg, #faf8ff 0%, #efe7ff 52%, #f9f6ff 100%)"
        : "radial-gradient(ellipse 80% 70% at 80% 20%, rgba(216,186,142,0.20) 0%, transparent 58%), radial-gradient(ellipse 75% 65% at 15% 82%, rgba(124,58,237,0.34) 0%, transparent 60%), linear-gradient(135deg, #0b0618 0%, #1a0f38 52%, #0c0719 100%)"
      : isWhitePurple
      ? "radial-gradient(ellipse 85% 65% at 50% 8%, rgba(124,58,237,0.16) 0%, rgba(237,233,254,0.68) 54%, rgba(250,248,255,0.98) 100%), linear-gradient(135deg, #fbfaff 0%, #f1eaff 50%, #f9f6ff 100%)"
      : "radial-gradient(ellipse 85% 65% at 50% 8%, rgba(124,58,237,0.34) 0%, rgba(28,15,58,0.72) 52%, rgba(9,6,18,0.98) 100%), linear-gradient(135deg, #0b0618 0%, #1d103b 50%, #100822 100%)";

  const gridTint = isWhitePurple
    ? "rgba(109, 40, 217, 0.055)"
    : "rgba(234, 214, 183, 0.055)";

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      <div className="absolute inset-0" style={{ background }} />
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: `linear-gradient(to right, ${gridTint} 1px, transparent 1px), linear-gradient(to bottom, ${gridTint} 1px, transparent 1px)`,
          backgroundSize: "56px 56px",
          maskImage:
            "radial-gradient(ellipse 80% 75% at 50% 45%, black 18%, transparent 100%)",
          WebkitMaskImage:
            "radial-gradient(ellipse 80% 75% at 50% 45%, black 18%, transparent 100%)",
        }}
      />
      <div className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-[#d8ba8e]/45 to-transparent" />
    </div>
  );
}
