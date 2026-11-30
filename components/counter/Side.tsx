"use client";

import { useEffect, useMemo, useState } from "react";
import type { CounterApi } from "./useCounter";
import { balances, balanceOf, isReversed, type LedgerEvent } from "@/lib/ledger/ledger";
import { formatQty, formatRupees } from "@/lib/ledger/money";
import { receiptText, waLink } from "@/lib/ledger/receipt";
import { ttsVoiceLabel } from "@/lib/voice/tts";

export function KhataPanel({ api, onReceipt }: { api: CounterApi; onReceipt: (e: LedgerEvent) => void }) {
  const bal = useMemo(() => balances(api.events), [api.events]);
  const latestByCustomer = useMemo(() => {
    const m = new Map<string, LedgerEvent>();
    for (let i = api.events.length - 1; i >= 0; i--) {
      const e = api.events[i];
      if (!e.customerId || e.kind === "OPENING" || e.kind === "REVERSAL") continue;
      if (m.has(e.customerId) || isReversed(api.events, e.id)) continue;
      m.set(e.customerId, e);
    }
    return m;
  }, [api.events]);
  const priv = api.settings.privacy;
  const sorted = [...api.customers].sort((a, b) => (bal.get(b.id) ?? 0) - (bal.get(a.id) ?? 0));
  const total = [...bal.values()].reduce((s, v) => s + Math.max(0, v), 0);
  const [confirmErase, setConfirmErase] = useState<string | null>(null);

  return (
    <aside data-summary className="print-plain rounded-[2rem] bg-panel p-5 md:p-7 xl:sticky xl:top-24">
      <p className="eyebrow">Khata · kul baaki</p>
      <div className={`mt-1 font-serif text-[2.5rem] leading-none tracking-[-0.02em] money ${priv ? "privacy-blur" : ""}`} tabIndex={0}>{formatRupees(total)}</div>
      {priv && <p className="mt-1 text-[.8125rem] text-muted">Chupke mode: raqam dekhne ke liye upar rakhiye.</p>}

      <ul className="mt-4 divide-y divide-[var(--dark-10)]">
        {sorted.map((c) => {
          const b = bal.get(c.id) ?? 0;
          const active = api.machine.draft?.customerId === c.id || api.machine.draft?.candidates.includes(c.id);
          const latestEv = latestByCustomer.get(c.id);
          return (
            <li key={c.id} className={`flex items-center justify-between gap-2 py-2.5 ${active ? "rounded-[.75rem] bg-lumen px-2" : ""}`}>
              <div className="min-w-0">
                <div className="truncate font-semibold">{c.name}</div>
                <div className="flex flex-wrap items-center gap-2 text-[.8125rem] text-muted">
                  {c.locality ?? "—"}
                  <button className={`rounded-full border px-2 py-[1px] text-[.6875rem] ${c.waOptIn ? "border-[var(--success-fg)] bg-[var(--success-bg)] text-[var(--success-fg)]" : "border-[var(--dark-30)]"}`}
                    onClick={() => api.actions.toggleWa(c)} aria-pressed={c.waOptIn} title="WhatsApp parchi ki anumati (opt-in)">
                    WA {c.waOptIn ? "✓" : "off"}
                  </button>
                  {latestEv && (
                    <button className="rounded-full border border-[var(--dark-30)] px-2 py-[1px] text-[.6875rem] text-vast hover:bg-lumen"
                      onClick={() => onReceipt(latestEv)} title={`${c.name} ki aakhiri parchi dekhein`}>
                      🧾 Parchi
                    </button>
                  )}
                  {confirmErase === c.id ? (
                    <>
                      <button className="text-[.6875rem] font-semibold text-pulse underline" onClick={() => { void api.actions.eraseCustomer(c.id); setConfirmErase(null); }}>Pakka mitayein</button>
                      <button className="text-[.6875rem] underline" onClick={() => setConfirmErase(null)}>Rehne do</button>
                    </>
                  ) : (
                    <button className="text-[.6875rem] text-muted underline-offset-2 hover:underline" onClick={() => setConfirmErase(c.id)} title="DPDP: is customer ka sara data mitayein">mitayein</button>
                  )}
                </div>
              </div>
              <span className={`money text-[1.125rem] ${b < 0 ? "text-[var(--fathom)]" : ""} ${priv ? "privacy-blur" : ""}`} tabIndex={0}>{formatRupees(b)}</span>
            </li>
          );
        })}
      </ul>

      {api.lastSaved && (
        <button className="btn btn--glow mt-4 w-full" onClick={() => onReceipt(api.lastSaved!)}>
          🧾 Parchi dekhein / WhatsApp
        </button>
      )}

      <TrustMeter api={api} />
      <Engines api={api} />
    </aside>
  );
}

function TrustMeter({ api }: { api: CounterApi }) {
  const z = api.stats.zeroEditRate;
  const ratio = z === null ? null : z / 90;
  const tone = ratio === null ? "none" : z! >= 90 ? "ok" : z! >= 70 ? "warn" : "over";
  const color = tone === "ok" ? "var(--fathom)" : tone === "warn" ? "var(--glow)" : tone === "over" ? "var(--flare)" : "var(--dark-15)";
  const width = z === null ? 0 : Math.min(100, (z / 100) * 100);
  return (
    <div className="mt-5 rounded-[1rem] bg-lumen px-4 py-3.5">
      <div className="flex items-baseline justify-between">
        <p className="eyebrow">Zero-edit rate</p>
        <span className="money">{z === null ? "—" : `${z}%`}</span>
      </div>
      <div role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={z ?? 0} aria-valuetext={z === null ? "abhi koi voice bill nahi" : `${z} pratishat bill pehli baar mein pakke`}
        className="relative mt-2 h-3 rounded-full bg-[var(--dark-10)]">
        <div className="h-3 rounded-full" style={{ width: `${width}%`, background: color, transition: "width .8s cubic-bezier(.215,.61,.355,1) .2s, background-color .8s ease .2s" }} />
        <div className="absolute top-[-3px] h-[18px] w-0.5 bg-vast" style={{ left: "90%" }} aria-hidden />
      </div>
      <p className="mono mt-1.5 text-muted">
        lakshya 90% · {api.stats.voiceBills} voice bill{api.stats.voiceBills === 1 ? "" : "s"}
        {api.stats.medianSpeakToCommitMs ? ` · median bol→save ${(api.stats.medianSpeakToCommitMs / 1000).toFixed(1)}s` : ""}
      </p>
    </div>
  );
}

function Engines({ api }: { api: CounterApi }) {
  const c = api.config;
  const [voiceLabel, setVoiceLabel] = useState("device");
  useEffect(() => {
    const update = () => setVoiceLabel(ttsVoiceLabel().slice(0, 26));
    update();
    if (typeof speechSynthesis !== "undefined") {
      speechSynthesis.addEventListener("voiceschanged", update);
      return () => speechSynthesis.removeEventListener("voiceschanged", update);
    }
  }, []);
  const row = (k: string, v: string, ok: boolean) => (
    <div className="flex justify-between gap-2"><span className="text-muted">{k}</span><span className={ok ? "" : "text-muted"}>{v}</span></div>
  );
  return (
    <div className="mono mt-4 space-y-1 rounded-[1rem] border-2 border-[var(--dark-10)] px-4 py-3 !text-[.75rem]">
      {row("Mic (STT)", api.mic === "unsupported" ? (c?.stt.sarvam === "ready" ? `Sarvam · ${c.stt.model ?? "saaras:v4"}` : "browser unsupported") : api.settings.sttEngine === "sarvam" && c?.stt.sarvam === "ready" ? `Sarvam · ${c.stt.model ?? "saaras:v4"}` : `Browser · ${api.settings.lang}`, api.mic !== "unsupported")}
      {row("Parser", "rules · on-device", true)}
      {row("AI assist", c ? (c.assist.status === "ready" ? `${c.assist.provider} ready` : "key not set") : "…", c?.assist.status === "ready")}
      {row("Sarvam voice", c ? (c.stt.sarvam === "ready" ? "ready" : "key not set") : "…", c?.stt.sarvam === "ready")}
      {row("Awaaz (TTS)", api.settings.ttsEngine === "sarvam" && c?.tts.sarvam === "ready" ? `Sarvam · ${c.tts.model ?? "bulbul:v4-flash"}` : voiceLabel, true)}
      {row("Data", "is device par (IndexedDB)", true)}
    </div>
  );
}

export function HistoryPanel({ api, open, setOpen, onReceipt }: { api: CounterApi; open: boolean; setOpen: (b: boolean) => void; onReceipt: (e: LedgerEvent) => void }) {
  const list = [...api.events].reverse().filter((e) => e.kind !== "OPENING");
  if (!list.length && !open) return null;
  return (
    <>
      <button className="no-print fixed top-1/2 right-0 z-40 -translate-y-1/2 rotate-180 rounded-r-[.6rem] bg-vast px-2.5 py-4 text-[.875rem] font-semibold whitespace-nowrap text-lumen [writing-mode:vertical-rl] max-md:hidden"
        aria-expanded={open} aria-controls="history" onClick={() => setOpen(!open)}>
        ◷ Itihaas ({list.length})
      </button>
      <div id="history" inert={!open} className={`no-print fixed top-0 right-0 z-50 flex h-dvh w-[24rem] max-w-full flex-col bg-vast text-lumen shadow-[var(--shadow-soft)] transition-transform duration-[450ms] ease-[cubic-bezier(.215,.61,.355,1)] ${open ? "translate-x-0" : "translate-x-full"}`}>
        <div className="flex items-center justify-between px-5 py-4">
          <h3 className="h4">Itihaas</h3>
          <button className="btn btn--xs btn--ghost !text-lumen" onClick={() => setOpen(false)}>✕</button>
        </div>
        <ol className="flex-1 space-y-4 overflow-y-auto px-5 pb-8">
          {list.map((e) => {
            const c = api.customers.find((x) => x.id === e.customerId);
            const reversed = isReversed(api.events, e.id);
            return (
              <li key={e.id} className={`border-b border-[var(--light-15)] pb-4 ${reversed ? "opacity-50" : ""}`}>
                {e.transcript && <q className="font-serif text-[1.125rem] leading-snug italic">{e.transcript}</q>}
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <span className="rounded-full bg-[var(--light-10)] px-2 py-0.5 text-[.75rem]">{c?.name ?? "Nagad"}</span>
                  {e.lines.map((l, i) => <span key={i} className="rounded-full bg-[var(--light-10)] px-2 py-0.5 text-[.75rem]">{formatQty(Math.abs(l.qtyMilli), l.unit)} {l.name}</span>)}
                  <span className="rounded-full bg-[var(--light-10)] px-2 py-0.5 text-[.75rem] font-semibold">{formatRupees(e.kind === "CASH_SALE" ? e.itemsTotalPaise : e.netDeltaPaise, { sign: true })}</span>
                </div>
                <div className="mono mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[var(--light-50)]">
                  <span>{e.kind === "REVERSAL" ? "reversal" : e.source} · {e.parser} · {e.firstTryConfirm ? "zero-edit" : `${e.editsBeforeConfirm} edit`} · {new Date(e.createdAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}</span>
                  {e.kind !== "REVERSAL" && !reversed && (
                    <span className="flex items-center gap-1.5">
                      <button className="btn btn--xs btn--ghost !border-[var(--light-30)] !text-lumen" onClick={() => { onReceipt(e); setOpen(false); }} title="WhatsApp parchi dekhein">🧾</button>
                      <button className="btn btn--xs btn--ghost !border-[var(--light-30)] !text-lumen" onClick={() => api.actions.reverse(e.id)}>↶ Wapas</button>
                    </span>
                  )}
                  {reversed && <span>wapas liya</span>}
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </>
  );
}

export function ReceiptDrawer({ api, ev, onClose }: { api: CounterApi; ev: LedgerEvent | null; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  const c = ev ? api.customers.find((x) => x.id === ev.customerId) : undefined;
  const text = ev ? receiptText(ev, c, c ? balanceOf(api.events, c.id) : 0) : "";
  return (
    <div role="dialog" aria-modal="false" aria-label="Parchi" inert={!ev}
      className={`no-print fixed inset-x-0 bottom-0 z-[60] px-3 pb-3 transition-transform duration-[450ms] ease-[cubic-bezier(.215,.61,.355,1)] ${ev ? "translate-y-0" : "translate-y-[110%]"}`}
      onKeyDown={(e) => e.key === "Escape" && onClose()}>
      <div className="mx-auto grid max-w-[56rem] gap-6 rounded-[2rem] border-2 border-vast bg-lumen p-6 shadow-[var(--shadow-soft)] md:grid-cols-[1fr_20rem] md:p-8">
        <div>
          <p className="eyebrow">WhatsApp parchi</p>
          <h3 className="h4 mt-1">{c ? c.name : "Nagad bikri"} <em>ki parchi</em></h3>
          <p className="mt-2 text-muted">
            Free <span className="mono">wa.me</span> link se jaata hai — koi per-message charge nahi.{" "}
            {c && !c.waOptIn && <b className="text-pulse">Is customer ne WhatsApp ki anumati nahi di hai.</b>}
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <a className={`btn btn--glow ${c && !c.waOptIn ? "pointer-events-none opacity-50" : ""}`} href={waLink(c?.phone, text)} target="_blank" rel="noreferrer">WhatsApp pe bhejo →</a>
            <button className="btn btn--sm btn--ghost" onClick={() => { void navigator.clipboard?.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000); }}>{copied ? "Copied ✓" : "Copy"}</button>
            <button className="btn btn--sm btn--ghost" onClick={onClose}>Band karein</button>
          </div>
        </div>
        <pre className="max-h-[50vh] overflow-auto whitespace-pre-wrap rounded-[1rem] border-2 border-lumen-dark bg-white p-4 font-sans text-[.875rem] leading-relaxed">{text}</pre>
      </div>
    </div>
  );
}
