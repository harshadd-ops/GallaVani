"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import Link from "next/link";
import { useCounter, type CounterApi } from "./useCounter";
import { CommandPill, DiffChips, SampleChips } from "./Pill";
import { Board } from "./Board";
import { HistoryPanel, KhataPanel, ReceiptDrawer } from "./Side";
import { CountUp } from "@/components/ui/CountUp";
import { reducedMotion } from "@/components/ui/Waveform";
import { formatRupees } from "@/lib/ledger/money";
import { isReversed, type LedgerEvent } from "@/lib/ledger/ledger";
import type { NoiseLevel } from "@/lib/voice/noise";

const fmt = (n: number) => formatRupees(n);

export default function CounterApp() {
  const api = useCounter();
  const [historyOpen, setHistoryOpen] = useState(false);
  const [receipt, setReceipt] = useState<LedgerEvent | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const historyCount = api.events.filter((e) => e.kind !== "OPENING").length;

  useEffect(() => {
    if (!api.ready || !gridRef.current || reducedMotion()) return;
    const el = gridRef.current;
    const ctx = gsap.context(() => {
      gsap.from(el.children, { y: 24, duration: 0.6, stagger: 0.08, delay: 0.3, ease: "power3.out", clearProps: "all" });
    });
    return () => ctx.revert();
  }, [api.ready]);

  // close receipt drawer if its event was reversed or erased
  useEffect(() => {
    if (!receipt) return;
    if (!api.events.some((e) => e.id === receipt.id) || isReversed(api.events, receipt.id)) {
      setReceipt(null);
    }
  }, [api.events, receipt]);

  return (
    <div className="min-h-dvh pb-24 max-md:pb-48">
      <AppBar api={api} historyCount={historyCount} onOpenHistory={() => setHistoryOpen(true)} />
      <Hero />
      <div id="desk" className="relative">
        <TodayBand api={api} />
        <div className="mx-auto mt-6 max-w-[56rem] px-4">
          <CommandPill api={api} />
        </div>
        <MicRecovery api={api} />
        <div className="group relative z-10 mx-auto mt-4 grid min-h-[2.75rem] max-w-[64rem] items-center px-4">
          <div className="[grid-area:1/1]"><DiffChips api={api} /></div>
        </div>
        <div className="mx-auto mt-2 max-w-[64rem] px-4"><SampleChips api={api} /></div>
        <div ref={gridRef} className="mx-auto mt-6 grid max-w-[80rem] items-start gap-6 px-[max(1rem,5%)] xl:grid-cols-12 xl:px-8">
          <div className="xl:col-span-8">{api.ready ? <Board api={api} /> : <div className="h-64 animate-pulse rounded-[2rem] bg-panel" />}</div>
          <div className="xl:col-span-4"><KhataPanel api={api} onReceipt={setReceipt} /></div>
        </div>
      </div>
      <Footer />
      <HistoryPanel api={api} open={historyOpen} setOpen={setHistoryOpen} onReceipt={setReceipt} />
      <ReceiptDrawer api={api} ev={receipt} onClose={() => setReceipt(null)} />
    </div>
  );
}

function Wordmark() {
  return (
    <span className="font-serif text-[1.6rem] leading-none tracking-[-0.03em]">
      Galla<em>Vani</em>
    </span>
  );
}

function AppBar({ api, historyCount, onOpenHistory }: { api: CounterApi; historyCount: number; onOpenHistory: () => void }) {
  const [menu, setMenu] = useState(false);
  const s = api.settings;
  const noiseLabel = ["Off", "Halka", "Bazaar", "Tez"][api.noise];
  return (
    <header className="no-print sticky top-3 z-50 px-3">
      <nav aria-label="Main" className="mx-auto flex max-w-[80rem] flex-wrap items-center gap-2 rounded-[0.6rem] border-2 border-lumen-dark bg-lumen py-2 pr-2 pl-4">
        <Wordmark />
        <span className="hidden rounded-full bg-panel px-2.5 py-1 text-[.75rem] font-medium text-muted lg:inline">Kirana counter ka voice khata</span>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <div className="flex rounded-full bg-lumen-dark p-[3px]" role="group" aria-label="Bhasha">
            {(["hi-IN", "en-IN"] as const).map((l) => (
              <button key={l} aria-pressed={s.lang === l} onClick={() => api.actions.updateSettings({ lang: l })}
                className={`rounded-full px-2.5 py-1 text-[.8125rem] font-medium md:px-3 ${s.lang === l ? "border border-[var(--dark-10)] bg-white" : "text-muted"}`}>
                {l === "hi-IN" ? "हिंदी" : "Hinglish"}
              </button>
            ))}
          </div>
          {historyCount > 0 && (
            <button onClick={onOpenHistory} className="btn btn--sm btn--ghost md:hidden" aria-controls="history" title="Pichli entries aur undo dekhein">
              ◷ Itihaas ({historyCount})
            </button>
          )}
          <button role="switch" aria-checked={s.privacy} onClick={() => api.actions.updateSettings({ privacy: !s.privacy })}
            className={`btn btn--sm ${s.privacy ? "btn--fathom" : "btn--ghost"}`} title="Chupke mode: baaki kabhi zor se nahi bola jaata">
            {s.privacy ? "🤫 Chupke: on" : "🔊 Chupke: off"}
          </button>
          <button onClick={() => api.actions.setNoise(((api.noise + 1) % 4) as NoiseLevel)} aria-pressed={api.noise > 0}
            className={`btn btn--sm ${api.noise ? "btn--glow" : "btn--ghost"}`} title="Speaker se asli bazaar ka shor bajaata hai, mic test ke liye">
            📢 Shor: {noiseLabel}
          </button>
          <button onClick={() => api.actions.runTour()} className="btn btn--sm btn--primary" title="Bina mic ke poora flow dekhiye">
            {api.touring ? "■ Tour rokein" : "▶ 45-sec tour"}
          </button>
          <div className="relative">
            <button className="btn btn--sm btn--ghost" aria-expanded={menu} onClick={() => setMenu(!menu)} aria-label="Settings">⚙</button>
            {menu && (
              <div className="absolute right-0 mt-2 w-72 space-y-3 rounded-[1rem] border-2 border-vast bg-lumen p-4 text-[.875rem] shadow-[var(--shadow-soft)]">
                <label className="flex items-center justify-between gap-2">Hands-free (mic khud chalu)
                  <input type="checkbox" checked={s.handsFree} onChange={(e) => api.actions.updateSettings({ handsFree: e.target.checked })} />
                </label>
                <label className="flex items-center justify-between gap-2">Awaaz band (mute)
                  <input type="checkbox" checked={s.muted} onChange={(e) => api.actions.updateSettings({ muted: e.target.checked })} />
                </label>
                <label className="flex items-center justify-between gap-2">Mic engine
                  <select className="rounded-[.5rem] border-2 border-lumen-dark bg-white px-2 py-1" value={s.sttEngine} onChange={(e) => api.actions.updateSettings({ sttEngine: e.target.value as "webspeech" | "sarvam" })}>
                    <option value="webspeech">Browser (free)</option>
                    <option value="sarvam" disabled={api.config?.stt.sarvam !== "ready"}>Sarvam {api.config?.stt.sarvam !== "ready" ? "(key not set)" : ""}</option>
                  </select>
                </label>
                <label className="flex items-center justify-between gap-2">Awaaz engine
                  <select className="rounded-[.5rem] border-2 border-lumen-dark bg-white px-2 py-1" value={s.ttsEngine === "sarvam" && api.config?.tts.sarvam === "ready" ? "sarvam" : "device"} onChange={(e) => api.actions.updateSettings({ ttsEngine: e.target.value as "device" | "sarvam", ttsExplicit: true })}>
                    <option value="device">Device (free)</option>
                    <option value="sarvam" disabled={api.config?.tts.sarvam !== "ready"}>Sarvam Indian voice {api.config?.tts.sarvam !== "ready" ? "(key not set)" : ""}</option>
                  </select>
                </label>
                <div className="flex flex-wrap gap-2 border-t border-[var(--dark-10)] pt-3">
                  <button className="btn btn--xs" onClick={() => { void api.actions.resetDemo(); setMenu(false); }}>↺ Reset demo shop</button>
                  <button className="btn btn--xs btn--ghost" onClick={async () => {
                    const j = await api.actions.exportJSON();
                    const a = document.createElement("a");
                    a.href = URL.createObjectURL(new Blob([j], { type: "application/json" }));
                    a.download = `gallavani-khata-${new Date().toISOString().slice(0, 10)}.json`;
                    a.click();
                  }}>⬇ Backup JSON</button>
                  <Link className="btn btn--xs btn--ghost" href="/eval">📊 Eval</Link>
                </div>
              </div>
            )}
          </div>
        </div>
      </nav>
    </header>
  );
}

function Hero() {
  return (
    <section className="relative z-10 px-4 pt-10 text-center md:pt-14">
      <p className="eyebrow">Voice-first udhaar khata · Hindi · Hinglish · offline</p>
      <h1 className="h1-sm mx-auto mt-3 max-w-[18ch] md:max-w-none">
        Bolke likho. <em>Khata pakka.</em>
      </h1>
      <p className="mx-auto mt-4 max-w-[38rem] text-[1.0625rem] leading-[1.45] md:text-[1.1875rem]">
        Haath mein aata, counter pe chaar grahak? Ek saans mein bill boliye: GallaVani galti sudhaarti hai, sirf shaky hissa poochhti hai,
        padh ke sunaati hai, aur <span className="relative whitespace-nowrap">parchi<svg aria-hidden viewBox="0 0 60 20" className="pointer-events-none absolute left-0 top-[calc(52%-10px)] h-5 w-full overflow-visible"><path d="M1 12 C 8 8.5, 16 13.5, 25 10.5 S 40 8, 48 11 S 56 12.5, 59 9" fill="none" stroke="var(--vast)" strokeWidth="3" strokeLinecap="round" /></svg></span> ki jagah WhatsApp parchi.
      </p>
    </section>
  );
}

function TodayBand({ api }: { api: CounterApi }) {
  const s = api.stats;
  return (
    <div className="no-print mx-auto mt-8 max-w-[80rem] px-[max(1rem,5%)] xl:px-8">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4 rounded-[2rem] bg-fathom px-7 py-6 text-lumen md:px-10">
        <Kpi k="Aaj ka udhaar" v={<CountUp value={s.udhaarAddedPaise} format={fmt} flash={false} />} />
        <Kpi k="Aaj nagad aaya" v={<CountUp value={s.jamaPaise} format={fmt} flash={false} />} />
        <Kpi k="Bill" v={<CountUp value={s.bills} format={(n) => String(n)} flash={false} />} />
        <Kpi k="Zero-edit rate" v={s.zeroEditRate === null ? "—" : `${s.zeroEditRate}%`} />
        <span className="flex items-center gap-2 rounded-full bg-[var(--light-10)] px-4 py-2 text-[.875rem] font-medium" aria-live="polite">
          <span className={`size-2 rounded-full ${api.mic === "listening" ? "animate-pulse bg-glow" : "bg-[var(--light-50)]"}`} />
          {api.mic === "listening" ? "Mic chalu" : api.speaking ? "Bol rahi hai" : "Taiyaar"} · offline-ready
        </span>
      </div>
    </div>
  );
}

function Kpi({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div>
      <div className="eyebrow !text-[var(--light-70)]">{k}</div>
      <div className="mt-1 font-serif text-[2.25rem] leading-none tracking-[-0.02em] money">{v}</div>
    </div>
  );
}

function MicRecovery({ api }: { api: CounterApi }) {
  if (api.mic !== "denied" && api.mic !== "unsupported" && api.mic !== "error") return null;
  const msg =
    api.mic === "denied" ? "Mic ki anumati nahi mili." :
    api.mic === "unsupported" ? (api.config?.stt.sarvam === "ready" ? "Is browser mein free mic nahi hai — Sarvam engine use ho raha hai." : "Is browser mein free voice recognition nahi hai (Chrome ya Edge mein khol ke dekhiye).") :
    "Mic mein dikkat aayi.";
  return (
    <div className="no-print mx-auto mt-4 max-w-[56rem] px-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[1rem] border-2 border-vast bg-dawn px-4 py-3">
        <p><b>{msg}</b> Koi baat nahi — neeche ke chips dabaiye, likh dijiye, Wispr Flow / Gboard se dictate kijiye, ya <b>▶ tour</b> chalaiye.</p>
        {api.mic !== "unsupported" && <button className="btn btn--sm btn--primary" onClick={() => api.actions.startListening()}>Dobara koshish</button>}
      </div>
    </div>
  );
}

function Footer() {
  return (
    <footer className="no-print mx-auto mt-20 max-w-[80rem] px-[max(1rem,5%)] pb-10 text-[.875rem] text-muted">
      <div className="flex flex-wrap justify-between gap-4 border-t border-[var(--dark-10)] pt-6">
        <span>GallaVani · Scaler × Wispr Flow “India Runs on Voice” 2026 · Track 04 Small Business</span>
        <span className="flex gap-4">
          <Link className="ulink" href="/eval">Eval harness</Link>
          <a className="ulink" href="https://github.com/harshadd-ops/GallaVani" target="_blank" rel="noreferrer">GitHub</a>
        </span>
      </div>
      <div aria-hidden className="mt-12 font-serif text-[15vw] leading-[0.8] tracking-[-0.05em] whitespace-nowrap text-[var(--dark-10)] xl:text-[12rem]">
        Galla<em>Vani</em>
      </div>
    </footer>
  );
}
