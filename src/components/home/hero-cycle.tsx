"use client";

import { useRef, useState, type CSSProperties } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import type { HeroTone } from "@/content/home";

gsap.registerPlugin(useGSAP, ScrollTrigger);

// Keeps the line box (and the selection frame) full height while the word is empty.
const EMPTY = "​";

const CORNERS = ["tl", "tr", "bl", "br"] as const;

type HeroCycleProps = {
  words: readonly string[];
  tone?: HeroTone;
  cursor: string;
  /** Headline-wide word index, staggering the CSS entrance in globals.css. */
  index: number;
};

/**
 * The last headline word, re-typed in a loop by a collaborator cursor: it selects
 * the word in a design-tool frame, deletes it, and types the next one.
 */
export function HeroCycle({ words, tone, cursor, index }: HeroCycleProps) {
  const root = useRef<HTMLSpanElement>(null);
  const [text, setText] = useState(words[0]);

  useGSAP(
    () => {
      const edit = root.current;
      if (!edit || words.length < 2) return;
      const frame = edit.querySelector(".hero-select");
      const fill = edit.querySelector(".hero-select-fill");
      const caret = edit.querySelector(".hero-caret");
      const pointer = edit.querySelector("[data-hero-cursor]");
      const media = gsap.matchMedia();

      media.add("(prefers-reduced-motion: no-preference)", () => {
        // repeatRefresh re-measures the word width on every pass.
        const loop = gsap.timeline({ repeat: -1, repeatRefresh: true, delay: 1.2 });

        words.forEach((_, index) => {
          const next = words[(index + 1) % words.length];
          loop
            .to(frame, { opacity: 1, duration: 0.2 }, "+=2.2")
            .to(pointer, {
              x: () => -edit.offsetWidth,
              duration: 0.55,
              ease: "power2.inOut",
            })
            .fromTo(
              fill,
              { scaleX: 0 },
              { scaleX: 1, duration: 0.45, ease: "power1.inOut" },
            )
            .to(pointer, { x: 0, duration: 0.45, ease: "power1.inOut" }, "<")
            .call(() => setText(EMPTY), undefined, "+=0.35")
            .set(fill, { scaleX: 0 })
            .set(caret, { opacity: 1 });
          Array.from(next).forEach((_, letter) => {
            loop.call(() => setText(next.slice(0, letter + 1)), undefined, "+=0.08");
          });
          loop.to([frame, caret], { opacity: 0, duration: 0.25 }, "+=0.6");
        });

        ScrollTrigger.create({
          trigger: edit,
          start: "top bottom",
          end: "bottom top",
          onToggle: (self) => (self.isActive ? loop.resume() : loop.pause()),
        });

        return () => setText(words[0]);
      });

      return () => media.revert();
    },
    { scope: root, dependencies: [words] },
  );

  return (
    <span className="hero-edit" ref={root}>
      <span
        className="hero-word"
        data-tone={tone}
        data-hero-word
        style={{ "--w": index } as CSSProperties}
      >
        {text}
      </span>
      <span className="hero-select" aria-hidden="true">
        <span className="hero-select-fill" />
        {CORNERS.map((corner) => (
          <span className="hero-handle" data-corner={corner} key={corner} />
        ))}
      </span>
      <span className="hero-caret" aria-hidden="true" />
      <span className="hero-cursor" aria-hidden="true" data-hero-cursor>
        <svg viewBox="0 0 16 20" focusable="false">
          <path d="M1.5 1.5v15.2l4.1-3.9 2.6 5.9 2.7-1.2-2.6-5.8h5.6z" />
        </svg>
        {/* The name is drawn by CSS so it stays out of the h1 text. */}
        <span className="hero-cursor-tag" data-label={cursor} />
      </span>
    </span>
  );
}
