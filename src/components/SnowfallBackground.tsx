"use client";

import type { CSSProperties } from "react";
import { usePreferences } from "@/components/PreferencesProvider";

interface SnowflakeSpec {
  id: number;
  leftPercent: number;
  sizePx: number;
  durationSec: number;
  delaySec: number;
  driftPx: number;
  spinDeg: number;
  opacity: number;
  kind: "dot" | "crystal";
  tintIndex: 0 | 1 | 2;
}

type SnowStyle = CSSProperties & {
  "--snow-drift": string;
  "--snow-spin": string;
  "--snow-opacity": string;
};

const FLAKE_COUNT = 42;

// Deterministic SSR-safe snowflake field (no Math.random during render)
const SNOWFLAKES: SnowflakeSpec[] = Array.from({ length: FLAKE_COUNT }, (_, i) => {
  const isCrystal = i % 3 === 0;
  // Golden-angle-like spread across 1%..99% viewport width
  const leftPercent = Number((((i * 37.618 + (i % 7) * 5.23) % 97) + 1.5).toFixed(2));
  // Layered sizes: 3px-7.5px for soft dots, 7px-11px for crisp SVG crystals
  const sizePx = isCrystal
    ? Number((7.2 + ((i * 1.7) % 3.8)).toFixed(1))
    : Number((3.0 + ((i * 1.35) % 4.6)).toFixed(1));
  // Varied fall speeds (8s-20s): larger flakes generally fall slightly faster
  const sizeRatio = (sizePx - 3) / 8;
  const durationSec = Number(
    (18.5 - sizeRatio * 7.2 + ((i * 2.13) % 3.6) - 1.5).toFixed(2)
  );
  const clampedDuration = Math.max(8, Math.min(20, durationSec));
  // Negative animation delay so snow is already distributed across the viewport on load
  const delaySec = Number((-((i * 1.73 + 0.35) % clampedDuration)).toFixed(2));
  // Gentle alternating wind drift (-34px..+34px)
  const driftDirection = i % 2 === 0 ? 1 : -1;
  const driftPx = Math.round(driftDirection * (12 + ((i * 7) % 24)));
  const spinDeg = driftDirection * (120 + ((i * 29) % 180));
  const opacity = Number((0.68 + ((i * 0.07) % 0.3)).toFixed(2));
  const tintIndex = (i % 3) as 0 | 1 | 2;

  return {
    id: i,
    leftPercent,
    sizePx,
    durationSec: clampedDuration,
    delaySec,
    driftPx,
    spinDeg,
    opacity,
    kind: isCrystal ? "crystal" : "dot",
    tintIndex,
  };
});

const DARK_COLORS: readonly [string, string, string] = [
  "rgba(255, 255, 255, 0.85)",
  "rgba(216, 180, 254, 0.75)",
  "rgba(233, 213, 255, 0.82)",
];

const LIGHT_COLORS: readonly [string, string, string] = [
  "rgba(124, 58, 237, 0.34)",
  "rgba(139, 92, 246, 0.28)",
  "rgba(99, 102, 241, 0.30)",
];

function CrystalSvg({
  size,
  color,
  isDark,
}: {
  size: number;
  color: string;
  isDark: boolean;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      style={{
        display: "block",
        filter: isDark
          ? "drop-shadow(0 0 4px rgba(216, 180, 254, 0.55))"
          : "drop-shadow(0 0 1.5px rgba(109, 40, 217, 0.28))",
      }}
    >
      <g
        stroke={color}
        strokeWidth={isDark ? "1.7" : "2.1"}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {/* Vertical axis */}
        <line x1="12" y1="2.2" x2="12" y2="21.8" />
        <polyline points="9.6,5 12,7.2 14.4,5" />
        <polyline points="9.6,19 12,16.8 14.4,19" />
        {/* 60-degree diagonal */}
        <line x1="3.5" y1="7.1" x2="20.5" y2="16.9" />
        <polyline points="5.2,10.2 7.8,9.6 6.8,6.8" />
        <polyline points="17.2,17.2 16.2,14.4 18.8,13.8" />
        {/* 120-degree diagonal */}
        <line x1="20.5" y1="7.1" x2="3.5" y2="16.9" />
        <polyline points="17.2,6.8 16.2,9.6 18.8,10.2" />
        <polyline points="5.2,13.8 7.8,14.4 6.8,17.2" />
      </g>
      <circle
        cx="12"
        cy="12"
        r="1.4"
        fill={isDark ? "rgba(255, 255, 255, 0.92)" : "rgba(255, 255, 255, 0.85)"}
        stroke={color}
        strokeWidth="0.9"
      />
    </svg>
  );
}

export default function SnowfallBackground() {
  const { snowEnabled, theme } = usePreferences();

  if (!snowEnabled) {
    return null;
  }

  const isDark = theme === "purple-dark";
  const palette = isDark ? DARK_COLORS : LIGHT_COLORS;

  return (
    <div
      aria-hidden="true"
      className="rmutp-snowfall-layer pointer-events-none fixed inset-0 z-[5] overflow-hidden select-none"
    >
      {SNOWFLAKES.map((flake) => {
        const color = palette[flake.tintIndex];
        const style: SnowStyle = {
          left: `${flake.leftPercent}%`,
          width: `${flake.sizePx}px`,
          height: `${flake.sizePx}px`,
          animationDuration: `${flake.durationSec}s`,
          animationDelay: `${flake.delaySec}s`,
          "--snow-drift": `${flake.driftPx}px`,
          "--snow-spin": `${flake.spinDeg}deg`,
          "--snow-opacity": `${flake.opacity}`,
        };

        if (flake.kind === "crystal") {
          return (
            <span key={flake.id} className="rmutp-snowflake" style={style}>
              <CrystalSvg size={flake.sizePx} color={color} isDark={isDark} />
            </span>
          );
        }

        return (
          <span
            key={flake.id}
            className="rmutp-snowflake rounded-full"
            style={{
              ...style,
              backgroundColor: color,
              border: isDark ? "none" : "0.75px solid rgba(109, 40, 217, 0.28)",
              boxShadow: isDark
                ? "0 0 6px rgba(255, 255, 255, 0.5), 0 0 12px rgba(216, 180, 254, 0.32)"
                : "0 0 5px rgba(124, 58, 237, 0.22), inset 0 0 2px rgba(255, 255, 255, 0.9)",
            }}
          />
        );
      })}
    </div>
  );
}
