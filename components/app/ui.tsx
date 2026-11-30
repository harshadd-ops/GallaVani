"use client";

import { createContext, useContext, useEffect, useRef } from "react";
import type { LedgerEvent } from "@/lib/ledger/ledger";
import { formatRupees } from "@/lib/ledger/money";
import { XIcon } from "./icons";

/** Phone-local UI state (sheets, drill-downs) shared by the screens. */
export interface PhoneUi {
  openReceipt: (e: LedgerEvent) => void;
  openCustomer: (id: string | null) => void;
  openProfile: () => void;
  customerId: string | null;
  sub: "items" | "about" | null;
  setSub: (s: "items" | "about" | null) => void;
  showWelcome: () => void;
}
export const PhoneCtx = createContext<PhoneUi | null>(null);
export function usePhone() {
  const v = useContext(PhoneCtx);
  if (!v) throw new Error("usePhone outside PhoneCtx");
  return v;
}

export const rs = (p: number) => formatRupees(p);

/** Bottom sheet that lives inside the phone screen (absolute, not viewport-fixed). */
export function Sheet({ open, onClose, title, children, label }: { open: boolean; onClose: () => void; title?: React.ReactNode; children: React.ReactNode; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (open) ref.current?.querySelector<HTMLElement>("input, button, a")?.focus({ preventScroll: true });
  }, [open]);
  return (
    <div className={`absolute inset-0 z-40 ${open ? "" : "pointer-events-none"}`} inert={!open}>
      <div className={`absolute inset-0 bg-[var(--dark-50)] transition-opacity duration-300 ${open ? "opacity-100" : "opacity-0"}`} onClick={onClose} aria-hidden />
      <div ref={ref} role="dialog" aria-modal="true" aria-label={label}
        onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } }}
        className={`absolute inset-x-0 bottom-0 max-h-[88%] overflow-y-auto rounded-t-[1.75rem] bg-lumen px-5 pt-3 pb-6 shadow-[0_-8px_30px_rgba(0,0,0,.18)] transition-transform duration-[400ms] ease-[cubic-bezier(.215,.61,.355,1)] ${open ? "translate-y-0" : "translate-y-full"}`}>
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-lumen-dark" aria-hidden />
        <div className="mb-3 flex items-start justify-between gap-3">
          <h3 className="font-serif text-[1.75rem] leading-[1.05] tracking-[-0.02em]">{title}</h3>
          <button onClick={onClose} aria-label="Band karein" className="grid size-10 shrink-0 place-items-center rounded-full bg-panel"><XIcon size={18} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Toggle({ on, onChange, label, hint, icon }: { on: boolean; onChange: (v: boolean) => void; label: React.ReactNode; hint?: React.ReactNode; icon?: React.ReactNode }) {
  return (
    <button role="switch" aria-checked={on} onClick={() => onChange(!on)} className="flex w-full items-center gap-3 rounded-[1rem] bg-panel px-4 py-3.5 text-left">
      {icon && <span className="grid size-10 shrink-0 place-items-center rounded-full bg-lumen">{icon}</span>}
      <span className="min-w-0 flex-1">
        <span className="block text-[1.0625rem] font-semibold leading-tight">{label}</span>
        {hint && <span className="mt-0.5 block text-[.8125rem] leading-snug text-muted">{hint}</span>}
      </span>
      <span className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${on ? "bg-fathom" : "bg-[var(--dark-15)]"}`} aria-hidden>
        <span className={`absolute top-1 size-5 rounded-full bg-white shadow transition-transform ${on ? "translate-x-6" : "translate-x-1"}`} />
      </span>
    </button>
  );
}

export function Segmented<T extends string | number>({ value, options, onChange, label }: { value: T; options: Array<{ v: T; t: React.ReactNode }>; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded-full bg-lumen-dark p-1">
      {options.map((o) => (
        <button key={String(o.v)} role="radio" aria-checked={value === o.v} onClick={() => onChange(o.v)}
          className={`flex-1 rounded-full px-2 py-2 text-[.9375rem] font-semibold transition-colors ${value === o.v ? "bg-white shadow-[0_1px_0_var(--dark-10)]" : "text-muted"}`}>
          {o.t}
        </button>
      ))}
    </div>
  );
}

export function Avatar({ name, tone = "panel" }: { name: string; tone?: "panel" | "dark" }) {
  const initials = name.trim().split(/\s+/).filter(Boolean).map((w) => [...w][0] ?? "").slice(0, 2).join("").toUpperCase() || "GV";
  return (
    <span aria-hidden className={`grid size-11 shrink-0 place-items-center rounded-full font-serif text-[1.25rem] ${tone === "dark" ? "bg-vast text-lumen" : "bg-panel"}`}>{initials}</span>
  );
}

export function ScreenTitle({ eyebrow, title, right }: { eyebrow?: React.ReactNode; title: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className="flex items-end justify-between gap-3 px-5 pt-4 pb-2">
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h2 className="font-serif text-[2.125rem] leading-none tracking-[-0.03em]">{title}</h2>
      </div>
      {right}
    </div>
  );
}

export const field = "w-full rounded-[.875rem] border-2 border-lumen-dark bg-white px-3.5 py-3 text-[1.0625rem] text-vast outline-none focus:border-vast";
