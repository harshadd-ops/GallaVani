"use client";

import { useLayoutEffect, useRef } from "react";
import gsap from "gsap";
import { reducedMotion } from "./Waveform";

/** design-system §8.7 CountUp: tabular count tween + optional --signal flash on change. */
export function CountUp({ value, format, flash = true, className = "" }: { value: number; format: (n: number) => string; flash?: boolean; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const prev = useRef(value);
  const first = useRef(true);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (first.current) {
      first.current = false;
      el.textContent = format(value);
      return;
    }
    const from = prev.current;
    prev.current = value;
    if (from === value) {
      el.textContent = format(value);
      return;
    }
    if (reducedMotion()) {
      el.textContent = format(value);
      return;
    }
    const o = { v: from };
    const tw = gsap.to(o, { v: value, duration: 0.8, delay: 0.15, ease: "power3.out", onUpdate: () => (el.textContent = format(Math.round(o.v))) });
    const fl = flash ? gsap.fromTo(el, { backgroundColor: "var(--signal)" }, { backgroundColor: "rgba(255,188,242,0)", duration: 0.9, delay: 0.15, ease: "power2.out", clearProps: "backgroundColor" }) : null;
    return () => {
      tw.kill();
      fl?.kill();
      el.textContent = format(value);
    };
  }, [value, format, flash]);
  return (
    <span ref={ref} className={`money rounded-[.25rem] ${className}`}>
      {format(value)}
    </span>
  );
}
