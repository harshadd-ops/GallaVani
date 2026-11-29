"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";

const BASE = [0.35, 0.6, 0.9, 1, 0.8, 0.55, 0.3];
const SPEECH = [0.3, 0.7, 0.45, 1, 0.25, 0.6, 0.9, 0.2, 0.2, 0.5, 0.85, 0.35, 0.95, 0.3, 0.2, 0.2, 0.65, 0.4, 1, 0.55, 0.3, 0.8, 0.2, 0.45, 0.9, 0.6, 0.25, 0.7];

export const reducedMotion = () => typeof window !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** design-system §7.3 Waveform: DOM bars, GSAP jitter while live. */
export function Waveform({ count = 7, live = false, height = 16, barWidth = 2, gap = 2, className = "" }: { count?: number; live?: boolean; height?: number; barWidth?: number; gap?: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!live || !ref.current || reducedMotion()) return;
    const tw = gsap.to(ref.current.children, { scaleY: "random(0.25, 1)", duration: 0.18, ease: "none", repeat: -1, repeatRefresh: true, stagger: { each: 0.02, from: "random" } });
    const el = ref.current;
    return () => {
      tw.kill();
      gsap.set(el.children, { scaleY: 1 });
    };
  }, [live]);
  const bars = Array.from({ length: count }, (_, i) => (count === 7 ? BASE[i] : SPEECH[i % SPEECH.length]));
  return (
    <span ref={ref} aria-hidden className={`inline-flex items-center ${className}`} style={{ height, gap }}>
      {bars.map((h, i) => (
        <span key={i} className="rounded-full bg-current" style={{ width: barWidth, height: `${h * 100}%`, transformOrigin: "center" }} />
      ))}
    </span>
  );
}
