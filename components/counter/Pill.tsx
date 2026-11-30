"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { Waveform, reducedMotion } from "@/components/ui/Waveform";
import { burstTracker, QUIET_MS } from "@/lib/voice/burst";
import type { CounterApi } from "./useCounter";

type PillState = "idle" | "listening" | "thinking" | "applied" | "clarify" | "error";

const HALO: Record<PillState, string> = {
  idle: "var(--glow)",
  listening: "var(--glow)",
  thinking: "var(--glow)",
  applied: "var(--fathom)",
  clarify: "var(--warning-bg)",
  error: "var(--flare)",
};

export function pillStateOf(api: CounterApi): PillState {
  const m = api.machine.mode;
  if (api.mic === "listening") return "listening";
  if (api.speaking && (m === "DISAMBIGUATING" || m === "ASK_PRICE" || m === "KEYPAD")) return "clarify";
  if (m === "COMMITTED") return "applied";
  if (m === "ERROR") return "error";
  if (m === "DISAMBIGUATING" || m === "ASK_PRICE" || m === "KEYPAD") return "clarify";
  return "idle";
}

/** design-system §8.4 CommandPill: double-border dark pill with mic orb + dictation textarea. */
export function CommandPill({ api }: { api: CounterApi }) {
  const [text, setText] = useState("");
  const ta = useRef<HTMLTextAreaElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const halo = useRef<HTMLDivElement>(null);
  const burst = useRef(burstTracker());
  const quiet = useRef<number | null>(null);
  const state = pillStateOf(api);
  const listening = state === "listening";

  // load flourish
  useEffect(() => {
    if (!wrap.current || reducedMotion()) return;
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ delay: 0.5 });
      tl.from(wrap.current, { rotate: -9, y: 16, x: -8, duration: 0.9, ease: "back.out(1.6)" });
      tl.fromTo(halo.current, { boxShadow: "0 0 0 0 rgba(255,169,70,.45)" }, { boxShadow: "0 0 0 14px rgba(255,169,70,0)", duration: 0.9, ease: "power2.out", clearProps: "boxShadow" }, "-=0.3");
    });
    return () => ctx.revert();
  }, []);

  // clear dictation timer on unmount
  useEffect(() => {
    return () => {
      if (quiet.current) window.clearTimeout(quiet.current);
    };
  }, []);

  // error shake
  useEffect(() => {
    if (state === "error" && wrap.current && !reducedMotion()) gsap.fromTo(wrap.current, { x: 0 }, { x: 6, duration: 0.05, repeat: 5, yoyo: true, ease: "none", clearProps: "x" });
  }, [state]);

  const submit = (source: "typed" | "dictation") => {
    const t = text.trim();
    if (!t) return;
    setText("");
    burst.current.reset();
    if (ta.current) ta.current.style.height = "auto";
    void api.actions.submitText(t, source);
  };

  const onInput = (v: string) => {
    setText(v);
    if (ta.current) {
      ta.current.style.height = "auto";
      ta.current.style.height = Math.min(ta.current.scrollHeight, 120) + "px";
    }
    const isBurst = burst.current.onInput(v.length, performance.now());
    if (quiet.current) window.clearTimeout(quiet.current);
    if (isBurst) {
      if (halo.current && !reducedMotion()) gsap.fromTo(halo.current, { backgroundColor: "var(--signal)" }, { backgroundColor: HALO[state], duration: 0.15, delay: 0.15 });
      quiet.current = window.setTimeout(() => {
        const t = ta.current?.value.trim();
        if (t) {
          setText("");
          burst.current.reset();
          if (ta.current) ta.current.style.height = "auto";
          void api.actions.submitText(t, "dictation");
        }
      }, QUIET_MS);
    }
  };

  // global keys: hold Space (outside text fields) to talk, Ctrl+Z undo, Esc cancel
  useEffect(() => {
    let spaceDown = false;
    const isEditable = (el: Element | null) => !!el && (el.tagName === "TEXTAREA" || el.tagName === "INPUT" || (el as HTMLElement).isContentEditable);
    const down = (e: KeyboardEvent) => {
      if (e.key === "Tab") document.documentElement.dataset.input = "keyboard";
      if (e.code === "Space" && !isEditable(document.activeElement) && !e.repeat) {
        e.preventDefault();
        spaceDown = true;
        api.actions.startListening();
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !(isEditable(document.activeElement) && ta.current?.value)) {
        e.preventDefault();
        void api.actions.dispatch({ type: "UNDO_REQUEST", source: "typed" }, "typed");
      }
      if (e.key === "Escape") {
        setText("");
        if (api.machine.draft) void api.actions.dispatch({ type: "TAP_CANCEL" });
      }
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === "Space" && spaceDown) {
        spaceDown = false;
        api.actions.stopListening();
      }
    };
    const ptr = () => (document.documentElement.dataset.input = "pointer");
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("pointerdown", ptr, true);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("pointerdown", ptr, true);
    };
  }, [api.actions, api.machine.draft]);

  const placeholder =
    api.machine.mode === "CONFIRMING" ? "“haan” / “nahi” / “ek Maggi aur jodo”…" :
    api.machine.mode === "DISAMBIGUATING" || api.machine.mode === "KEYPAD" ? "Jawab boliye ya likhiye…" :
    api.machine.mode === "ASK_PRICE" ? "Daam boliye, jaise “pachpan rupaye”…" :
    "Boliye, ya Wispr Flow / Gboard se dictate kijiye…";

  return (
    <div className="no-print max-md:fixed max-md:inset-x-3 max-md:bottom-3 max-md:z-40 relative w-full">
      <div ref={wrap}>
        <div
          ref={halo}
          data-pill
          className={`rounded-full border-[3px] border-lumen transition-colors duration-300 ${listening ? "breathe" : ""}`}
          style={{ padding: "6px 9px", background: HALO[state] }}
        >
          <div className={`flex items-center gap-3 rounded-[52px] border-[2.29px] border-[#EEEBE3] bg-vast py-2 pl-2 pr-2.5 ${state === "thinking" ? "shimmer" : ""}`}>
            <button
              type="button"
              onClick={api.actions.toggleMic}
              aria-label={listening ? "Sunna band karein" : "Bolna shuru karein (Space dabaye rakhein)"}
              aria-pressed={listening}
              className="grid size-14 shrink-0 place-items-center rounded-full transition-colors duration-300 md:size-16"
              style={{ background: listening ? "var(--glow)" : api.speaking ? "var(--fathom)" : "#9D9C98", color: listening ? "var(--vast)" : "#FCFCFB" }}
            >
              <Waveform live={listening || api.speaking} height={22} barWidth={3} gap={3} />
            </button>
            <div className="min-w-0 flex-1">
              <textarea
                id="command"
                ref={ta}
                rows={1}
                value={text}
                placeholder={placeholder}
                onChange={(e) => onInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    submit("typed");
                  }
                }}
                aria-label="Command: boliye ya likhiye"
                className="block w-full resize-none bg-transparent text-[1.0625rem] leading-[1.4] text-lumen !outline-none placeholder:text-[var(--light-50)] md:text-[1.25rem]"
              />
              <div className="mono mt-0.5 h-[1.1rem] truncate !text-[.75rem] text-[var(--light-50)]" aria-live="polite">
                {listening ? (api.interim ? `… ${api.interim}` : "Sun rahi hoon…") : api.speaking ? "GallaVani bol rahi hai…" : ""}
              </div>
            </div>
            <button type="button" onClick={() => submit("typed")} className="btn btn--sm shrink-0 !rounded-full !border-lumen" disabled={!text.trim()}>
              ⏎ <span className="max-sm:hidden">Apply</span>
            </button>
          </div>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-2 text-[.8125rem] text-muted max-md:hidden">
        <span><span className="kbd">Space</span> dabaye rakhein: bolo</span>
        <span><span className="kbd">⏎</span> likha bhejo</span>
        <span><span className="kbd">Esc</span> cancel</span>
        <span><span className="kbd">Ctrl</span> <span className="kbd">Z</span> pichli entry wapas</span>
      </div>
    </div>
  );
}

const SAMPLES: Array<{ label: string; text: string; when: string[] }> = [
  { label: "Ramesh: atta + tel (sudhaar ke saath)", text: "Ramesh Sharma ke khaate mein do kilo Aashirvaad atta, ek litre Fortune tel — nahi, do litre tel — aur pachaas rupaye nagad jama", when: ["IDLE", "ERROR", "COMMITTED", "LISTENING"] },
  { label: "Sunita ne ₹100 diye", text: "Sunita Devi ne sau rupaye diye", when: ["IDLE", "ERROR", "COMMITTED", "LISTENING"] },
  { label: "Arif: naya item", text: "Arif ko ek packet Haldiram bhujia aur dhai kilo chini", when: ["IDLE", "ERROR", "COMMITTED", "LISTENING"] },
  { label: "Ramesh Gali 5 ka baaki?", text: "Ramesh gali paanch ka baaki kitna hai", when: ["IDLE", "ERROR", "COMMITTED", "LISTENING"] },
  { label: "रमेश को दो मैगी (हिंदी)", text: "रमेश शर्मा गली पांच के खाते में दो मैगी और आधा किलो चीनी", when: ["IDLE", "ERROR", "COMMITTED", "LISTENING"] },
  { label: "Aaj ka hisaab", text: "aaj ka hisaab batao", when: ["IDLE", "ERROR", "COMMITTED", "LISTENING"] },
  { label: "Pichli entry wapas", text: "pichli entry cancel karo", when: ["IDLE", "COMMITTED"] },
  { label: "“Gali do wale”", text: "Gali do wale", when: ["DISAMBIGUATING", "KEYPAD"] },
  { label: "“Pehla wala”", text: "pehla wala", when: ["DISAMBIGUATING", "KEYPAD"] },
  { label: "“Pachpan rupaye packet”", text: "pachpan rupaye packet", when: ["ASK_PRICE"] },
  { label: "“Haan, bhej do”", text: "Haan, bhej do", when: ["CONFIRMING"] },
  { label: "“Ek Maggi aur jodo”", text: "ek Maggi aur jodo", when: ["CONFIRMING"] },
  { label: "“Tel teen litre karo”", text: "tel teen litre karo", when: ["CONFIRMING"] },
  { label: "“Nahi, cancel”", text: "nahi cancel karo", when: ["CONFIRMING", "DISAMBIGUATING", "ASK_PRICE"] },
];

/** design-system §8.5 SampleChips: tap-to-say utterances for judges without a mic. */
export function SampleChips({ api }: { api: CounterApi }) {
  const mode = api.machine.mode;
  const list = SAMPLES.filter((s) => s.when.includes(mode));
  const fly = (e: React.MouseEvent<HTMLButtonElement>, text: string) => {
    const btn = e.currentTarget;
    const target = document.getElementById("command");
    if (target && !reducedMotion()) {
      const r = btn.getBoundingClientRect();
      const t = target.getBoundingClientRect();
      const ghost = btn.cloneNode(true) as HTMLElement;
      Object.assign(ghost.style, { position: "fixed", left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, margin: "0", zIndex: "60", pointerEvents: "none" });
      document.body.appendChild(ghost);
      gsap.to(ghost, { x: t.left - r.left, y: t.top - r.top, scale: 0.85, opacity: 0, duration: 0.45, ease: "power3.inOut", onComplete: () => ghost.remove() });
    }
    void api.actions.submitText(text, "chip");
  };
  return (
    <div className="flex flex-wrap justify-center gap-2" aria-label="Sample commands">
      {list.map((s) => (
        <button key={s.label} type="button" onClick={(e) => fly(e, s.text)} disabled={api.touring}
          className="lift flex items-center gap-2 rounded-full border-2 border-transparent bg-panel px-3.5 py-2 text-[.875rem] font-medium hover:border-vast">
          <span className="text-[var(--warning-fg)]"><Waveform height={12} barWidth={1.5} gap={1.5} /></span>
          {s.label}
        </button>
      ))}
    </div>
  );
}

/** design-system §8.5 DiffChips: what just changed — auto-dismiss after 6 s (hover pauses). */
export function DiffChips({ api }: { api: CounterApi }) {
  const [visible, setVisible] = useState(false);
  const hover = useRef(false);
  const ref = useRef<HTMLDivElement>(null);
  const { beat, lastTurn } = api;
  useEffect(() => {
    if (!beat.id) return;
    setVisible(true);
    if (ref.current && !reducedMotion()) gsap.from(ref.current.querySelectorAll("[data-chip]"), { y: 10, opacity: 0, scale: 0.92, duration: 0.35, stagger: 0.06, ease: "back.out(1.6)" });
    let t: number;
    const arm = () => {
      t = window.setTimeout(() => (hover.current ? arm() : setVisible(false)), 6000);
    };
    arm();
    return () => window.clearTimeout(t);
  }, [beat.id]);
  const question = api.machine.question ? api.machine.said.map((p) => p.text).join(" ") : null;
  if (!visible && !question) return null;
  return (
    <div ref={ref} role="status" aria-live="polite" className="flex flex-wrap items-center justify-center gap-2"
      onMouseEnter={() => (hover.current = true)} onMouseLeave={() => (hover.current = false)}>
      {question && (
        <span data-chip className="rounded-full border-2 border-[var(--warning-fg)] bg-[var(--warning-bg)] px-4 py-2 text-[.9375rem] font-medium text-[var(--warning-fg)]">
          ? {question}
        </span>
      )}
      {visible && beat.chips.map((c, i) => (
        <span key={`${beat.id}-${i}`} data-chip
          className={c.tone === "money" ? "rounded-full bg-vast px-4 py-1.5 text-[.875rem] font-medium text-lumen" : "flex items-center gap-2 rounded-full border-2 border-vast bg-dawn px-3.5 py-1.5 text-[.875rem] font-medium"}>
          {c.tone !== "money" && <span className="mono grid size-5 place-items-center rounded-full bg-vast !text-[.6875rem] text-lumen">{c.icon}</span>}
          {c.text}
        </span>
      ))}
      {visible && lastTurn && (
        <span data-chip className="mono rounded-full border border-[var(--dark-30)] px-2.5 py-1 text-muted">
          {lastTurn.parser} · {lastTurn.latencyMs} ms · {lastTurn.source}
        </span>
      )}
    </div>
  );
}
