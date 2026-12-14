"use client";

import { useSyncExternalStore } from "react";
import { GradientWaves } from "@/components/gradient-waves/gradient-waves";
import { documentTheme, type Theme } from "@/lib/theme";

/*
 * The canvas is transparent, so the waves sit on each theme's --page color.
 * Dark: cyan waves lit against a deep-teal horizon haze.
 * Light: the shader's "ink" mode, soft cyan washes on the pale page.
 * Highlights stay a step below --brand-accent so the headline remains the
 * brightest thing in the hero.
 */
const palettes: Record<
  Theme,
  {
    horizonColor: string;
    waveColor: string;
    crestColor: string;
    brightness: number;
    sheen: number;
  }
> = {
  dark: {
    horizonColor: "#0b4a5e",
    waveColor: "#1fa9d0",
    crestColor: "#c9f5ff",
    brightness: 0.75,
    sheen: 0.4,
  },
  /*
   * Ink mode draws by opacity, so on the pale page it needs deeper hues and a
   * density boost (brightness) to read. Sheen is off: it thins the ink on crests.
   */
  light: {
    horizonColor: "#4fc3e3",
    waveColor: "#0b9fcb",
    crestColor: "#8fe4fa",
    brightness: 1.6,
    sheen: 0,
  },
};

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });
  return () => observer.disconnect();
}

/** Renders nothing on the server, so the canvas never paints the wrong theme. */
const serverTheme = () => null;

/** Animated gradient waves behind the hero, following the site's light/dark theme. */
export function HeroBackdrop() {
  const theme = useSyncExternalStore(subscribe, documentTheme, serverTheme);
  if (!theme) return null;
  return (
    <GradientWaves
      className="hero-backdrop"
      {...palettes[theme]}
      lightMode={theme === "light"}
      speed={0.35}
      amplitude={2.5}
      lightAngle={120}
      grain={0.15}
      parallaxStrength={0.4}
      mouseStrength={0.5}
      dpr={1.25}
    />
  );
}
