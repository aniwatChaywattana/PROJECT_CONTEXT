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
        ? "radial-gradient(ellipse 78% 68% at 82% 20%, rgba(250,204,21,0.26) 0%, transparent 56%), radial-gradient(ellipse 74% 64% at 15% 82%, rgba(109,40,217,0.15) 0%, transparent 58%), linear-gradient(135deg, #ffffff 0%, #fcfbff 52%, #f7f3ff 100%)"
        : "radial-gradient(ellipse 78% 68% at 82% 20%, rgba(250,204,21,0.18) 0%, transparent 56%), radial-gradient(ellipse 74% 64% at 15% 82%, rgba(124,58,237,0.32) 0%, transparent 58%), linear-gradient(135deg, #08080c 0%, #140f24 52%, #0b0914 100%)"
      : isWhitePurple
      ? "radial-gradient(ellipse 80% 62% at 50% 8%, rgba(109,40,217,0.14) 0%, transparent 56%), radial-gradient(ellipse 68% 54% at 88% 18%, rgba(250,204,21,0.22) 0%, transparent 58%), linear-gradient(135deg, #ffffff 0%, #fcfbff 52%, #f8f5ff 100%)"
      : "radial-gradient(ellipse 82% 62% at 50% 8%, rgba(124,58,237,0.30) 0%, rgba(20,15,36,0.74) 54%, rgba(8,8,12,0.99) 100%), radial-gradient(ellipse 64% 50% at 86% 20%, rgba(250,204,21,0.15) 0%, transparent 60%), linear-gradient(135deg, #08080c 0%, #140f24 50%, #0b0914 100%)";

  const gridTint = isWhitePurple
    ? "rgba(91, 33, 182, 0.055)"
    : "rgba(250, 204, 21, 0.06)";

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
      <div
        className={`absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent to-transparent ${
          isWhitePurple ? "via-[#eab308]/55" : "via-[#facc15]/45"
        }`}
      />
    </div>
  );
}
