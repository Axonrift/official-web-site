"use client";

import { useEffect, useRef } from "react";
import { documentTheme, type Theme } from "@/lib/theme";
import "./snowfall.css";

/** White disappears on the pale page, so light mode uses an icy blue. */
const flakeColors: Record<Theme, string> = {
  dark: "#ffffff",
  light: "#6fa9c6",
};

/** One flake per this many square pixels, so phones get fewer than desktops. */
const AREA_PER_FLAKE = 13000;
const MAX_FLAKES = 130;

interface Flake {
  x: number;
  y: number;
  /** 0 is far away (small, slow, faint), 1 is close. */
  depth: number;
  phase: number;
}

function createFlake(width: number, height: number): Flake {
  return {
    x: Math.random() * width,
    y: Math.random() * height,
    // Squared so most flakes stay in the distance.
    depth: Math.random() ** 2,
    phase: Math.random() * Math.PI * 2,
  };
}

function flakeRadius(flake: Flake) {
  return 1 + flake.depth * 2.4;
}

/** Decorative snow over the whole page. Off for visitors who prefer reduced motion. */
export function Snowfall() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const flakes: Flake[] = [];
    let width = 0;
    let height = 0;
    let frame = 0;
    let lastTime = 0;

    function resize() {
      if (!canvas || !context) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      context.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Keep existing flakes, so a mobile address bar resize doesn't reshuffle them.
      const count = Math.min(
        MAX_FLAKES,
        Math.round((width * height) / AREA_PER_FLAKE),
      );
      flakes.length = Math.min(flakes.length, count);
      while (flakes.length < count) flakes.push(createFlake(width, height));
      // Resizing clears the canvas after this frame's render, so repaint now.
      draw();
    }

    function draw() {
      if (!context) return;
      context.clearRect(0, 0, width, height);
      context.fillStyle = flakeColors[documentTheme()];
      for (const flake of flakes) {
        context.globalAlpha = 0.3 + flake.depth * 0.45;
        context.beginPath();
        context.arc(flake.x, flake.y, flakeRadius(flake), 0, Math.PI * 2);
        context.fill();
      }
    }

    function render(now: number) {
      // Capped so flakes don't jump after the tab has been in the background.
      const seconds = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      for (const flake of flakes) {
        const radius = flakeRadius(flake);
        const sway = Math.sin(now / 1600 + flake.phase) * (6 + flake.depth * 12);
        flake.y += (22 + flake.depth * 48) * seconds;
        flake.x += sway * seconds;

        if (flake.y > height + radius) {
          flake.y = -radius;
          flake.x = Math.random() * width;
        }
        if (flake.x > width + radius) flake.x = -radius;
        else if (flake.x < -radius) flake.x = width + radius;
      }

      draw();
      frame = requestAnimationFrame(render);
    }

    function syncMotion() {
      cancelAnimationFrame(frame);
      if (reducedMotion.matches) return;
      lastTime = performance.now();
      frame = requestAnimationFrame(render);
    }

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    reducedMotion.addEventListener("change", syncMotion);
    resize();
    syncMotion();

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      reducedMotion.removeEventListener("change", syncMotion);
    };
  }, []);

  return <canvas ref={canvasRef} className="snowfall" aria-hidden="true" />;
}
