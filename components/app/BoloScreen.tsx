"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { useApp, SAMPLES } from "./context";
import { usePhone, rs } from "./ui";
import { CountUp } from "@/components/ui/CountUp";
import { Waveform, reducedMotion } from "@/components/ui/Waveform";
import { draftNetDelta, draftTotal, type Draft, type DraftLine } from "@/lib/machine/counter";
import { balanceOf, isReversed } from "@/lib/ledger/ledger";
import { formatQty, formatRupees } from "@/lib/ledger/money";
import { CheckIcon, MicIcon, ReceiptIcon, UndoIcon } from "./icons";

export function BoloScreen() {
  const { api } = useApp();
  const d = api.machine.draft;
  return (
    <div className="flex flex-col gap-3 px-4 pt-2 pb-6">
      <TodayStrip />
      <MicRecovery />
      <SaidBubble />
      <BeatChips />
      {d ? <BillCard d={d} /> : <IdleCards />}
      <Samples />
    </div>
  );
}

function TodayStrip() {
  const { api, ui } = useApp();
  const s = api.stats;
  const priv = api.settings.privacy;
  return (
    <button onClick={() => ui.setTab("aaj")} className="grid grid-cols-2 gap-2 text-left" aria-label="Aaj ka hisaab kholein">
      <div className="rounded-[1.25rem] bg-fathom px-4 py-3 text-lumen">
        <div className="text-[.75rem] font-medium tracking-[.06em] text-[var(--light-70)] uppercase">Aaj udhaar · उधार</div>
        <div className={`mt-1 font-serif text-[1.875rem] leading-none tracking-[-0.02em] ${priv ? "privacy-blur" : ""}`}><CountUp value={s.udhaarAddedPaise} format={rs} flash={false} /></div>
      </div>
      <div className="rounded-[1.25rem] bg-panel px-4 py-3">
        <div className="text-[.75rem] font-medium tracking-[.06em] text-muted uppercase">Aaj nagad · नकद</div>
        <div className={`mt-1 font-serif text-[1.875rem] leading-none tracking-[-0.02em] ${priv ? "privacy-blur" : ""}`}><CountUp value={s.jamaPaise} format={rs} flash={false} /></div>
      </div>
    </button>
  );
}

function MicRecovery() {
  const { api } = useApp();
  if (api.mic !== "denied" && api.mic !== "unsupported" && api.mic !== "error") return null;
  const msg =
    api.mic === "denied" ? "Mic ki anumati nahi mili." :
    api.mic === "unsupported" ? (api.config?.stt.sarvam === "ready" ? "Is browser mein Sarvam mic chalega." : "Is browser mein free mic nahi hai (Chrome ya Edge mein kholiye).") :
    "Mic mein dikkat aayi.";
  return (
    <div className="rounded-[1rem] border-2 border-vast bg-dawn px-4 py-3 text-[.9375rem] leading-snug">
      <b>{msg}</b> Koi baat nahi: neeche ke sample dabaiye, <b>Likho</b> se type ya dictate kijiye, ya <b>Tour</b> chalaiye.
      {api.mic !== "unsupported" && <button className="btn btn--xs btn--primary mt-2" onClick={() => api.actions.startListening()}>Dobara koshish</button>}
    </div>
  );
}

function SaidBubble() {
  const { api } = useApp();
  const said = api.machine.said;
  if (!said.length) return null;
  const text = said.map((p) => (p.sensitive && api.settings.privacy ? "Baaki screen pe hai." : p.text)).join(" ");
  return (
    <div className="rise flex items-start gap-2.5" aria-live="polite">
      <span className="mt-1 grid size-9 shrink-0 place-items-center rounded-full bg-fathom text-lumen"><Waveform live={api.speaking} height={14} /></span>
      <p className="rounded-[1.25rem] rounded-tl-[.35rem] bg-white px-4 py-2.5 font-serif text-[1.1875rem] leading-snug italic shadow-[0_1px_0_var(--dark-10)]">“{text}”</p>
    </div>
  );
}

function BeatChips() {
  const { api } = useApp();
  const [visible, setVisible] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const { beat, lastTurn } = api;
  useEffect(() => {
    if (!beat.id) return;
    setVisible(true);
    if (ref.current && !reducedMotion()) gsap.from(ref.current.children, { y: 8, opacity: 0, duration: 0.3, stagger: 0.05, ease: "back.out(1.6)" });
    const t = window.setTimeout(() => setVisible(false), 7000);
    return () => window.clearTimeout(t);
  }, [beat.id]);
  if (!visible || !beat.chips.length) return null;
  return (
    <div ref={ref} role="status" aria-live="polite" className="flex flex-wrap gap-1.5">
      {beat.chips.map((c, i) => (
        <span key={`${beat.id}-${i}`} className={c.tone === "money" ? "rounded-full bg-vast px-3 py-1 text-[.8125rem] font-medium text-lumen" : c.tone === "warn" ? "rounded-full border-2 border-[var(--warning-fg)] bg-[var(--warning-bg)] px-3 py-1 text-[.8125rem] font-medium text-[var(--warning-fg)]" : "rounded-full border-2 border-vast bg-dawn px-3 py-1 text-[.8125rem] font-medium"}>
          {c.tone !== "money" && <span className="mr-1">{c.icon}</span>}{c.text}
        </span>
      ))}
      {lastTurn && <span className="mono self-center rounded-full border border-[var(--dark-30)] px-2 py-0.5 !text-[.6875rem] text-muted">{lastTurn.parser} · {lastTurn.latencyMs} ms</span>}
    </div>
  );
}

// ── live bill ──────────────────────────────────────────────────────────────────
function BillCard({ d }: { d: Draft }) {
  const { api } = useApp();
  const { machine } = api;
  const mode = machine.mode;
  const q = machine.question;
  const priv = api.settings.privacy;
  const priorBal = d.customerId ? balanceOf(api.events, d.customerId) : 0;
  const total = draftTotal(d);
  const net = draftNetDelta(d);
  const shakyKey = q?.kind === "qty" || q?.kind === "price" ? q.lineKey : null;
  const undoEv = d.kind === "UNDO" ? api.events.find((e) => e.id === d.undoTargetId) : null;
  const c = d.customerId ? api.customers.find((x) => x.id === d.customerId) : null;
  const status =
    mode === "LISTENING" ? "Sun rahi hoon…" :
    mode === "CONFIRMING" ? "Pakka karein" :
    mode === "DISAMBIGUATING" || mode === "ASK_PRICE" ? "Ek sawaal" :
    mode === "KEYPAD" ? "Button se chuniye" : "Bill";

  return (
    <article className="rise rounded-[1.5rem] bg-panel p-4" aria-label="Live bill">
      <header className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="eyebrow flex items-center gap-1.5">{mode === "LISTENING" && <span className="size-2 animate-pulse rounded-full bg-flare" />}{status}</p>
          <h3 className="mt-1 truncate font-serif text-[1.75rem] leading-[1.05] tracking-[-0.02em]">
            {d.kind === "UNDO" ? <>Pichli entry <em>wapas?</em></> :
              c ? <>{c.name}</> :
              d.newCustomerName ? <>{d.newCustomerName}</> :
              d.kind === "CASH_SALE" ? <>Nagad <em>bikri</em></> :
              <>Kiske <em>khaate mein?</em></>}
          </h3>
          {(c?.locality || d.newCustomerName) && <p className="text-[.875rem] text-muted">{c?.locality ?? "naya khata"}</p>}
        </div>
        {d.kind !== "UNDO" && (
          <span className={`shrink-0 rounded-full px-3 py-1 text-[.8125rem] font-semibold ${d.kind === "PAYMENT" ? "bg-[var(--success-bg)] text-[var(--success-fg)]" : d.kind === "CASH_SALE" ? "bg-white" : "bg-vast text-lumen"}`}>
            {d.kind === "PAYMENT" ? "Jama" : d.kind === "CASH_SALE" ? "Nagad" : "Udhaar"}
          </span>
        )}
      </header>

      {d.kind === "UNDO" && undoEv && (
        <div className="mt-3 rounded-[1rem] bg-lumen px-4 py-3">
          <q className="font-serif text-[1.0625rem] italic">{undoEv.transcript || "—"}</q>
          <div className="mt-1 text-[1.25rem] money">{formatRupees(Math.abs(undoEv.netDeltaPaise || undoEv.itemsTotalPaise))}</div>
        </div>
      )}

      {d.lines.length > 0 && (
        <ul className="mt-3 space-y-2">
          {d.lines.map((l) => <LineRow key={l.key} l={l} uncertain={!l.resolved || l.key === shakyKey} flashKey={api.beat.id} />)}
        </ul>
      )}

      {q && <Question />}

      {d.kind !== "UNDO" && (
        <dl className="mt-3 rounded-[1rem] bg-lumen px-4 py-2">
          {d.kind !== "PAYMENT" && d.lines.length > 0 && <Row k="Saamaan" v={<CountUp value={total} format={rs} />} />}
          {(d.cashPaise ?? 0) > 0 && d.kind !== "CASH_SALE" && (
            <Row k={<>Jama nagad{!d.cashResolved && <span className="ml-1 text-[var(--warning-fg)]">?</span>}</>} v={<span className="money">−{formatRupees(d.cashPaise ?? 0)}</span>} />
          )}
          {d.kind !== "CASH_SALE" ? (
            <Row k={net >= 0 ? "Udhaar judega" : "Baaki ghatega"} v={<CountUp value={Math.abs(net)} format={rs} className="font-serif text-[1.875rem] leading-none tracking-[-0.02em]" />} />
          ) : (
            <Row k="Kul nagad" v={<CountUp value={total} format={rs} className="font-serif text-[1.875rem] leading-none" />} />
          )}
          {(d.customerId || d.newCustomerName) && (
            <Row last k="Naya baaki" v={<span className={`money text-[1.25rem] ${priv ? "privacy-blur" : ""}`} tabIndex={0}>{formatRupees(priorBal + net)}</span>} />
          )}
        </dl>
      )}

      {mode === "CONFIRMING" && (
        <p className="mt-3 text-center text-[.9375rem] text-muted">Boliye <b className="text-vast">“haan”</b> ya <b className="text-vast">“nahi”</b>, ya badlaav boliye</p>
      )}
    </article>
  );
}

function LineRow({ l, uncertain, flashKey }: { l: DraftLine; uncertain: boolean; flashKey: number }) {
  return (
    <li key={flashKey} className={`relative rounded-[1rem] border-2 px-3.5 py-2.5 ${uncertain ? "border-[var(--warning-fg)] bg-[var(--warning-bg)]" : "border-transparent bg-lumen"} ${l.prevQtyMilli !== undefined ? "flash" : ""}`}>
      {uncertain && <span className="absolute -top-2 -right-1.5 grid size-6 place-items-center rounded-full border-2 border-vast bg-glow text-[.8rem] font-bold">?</span>}
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="truncate text-[1.0625rem] font-semibold">
            {l.prevName && <span className="strike-old mr-1.5 font-normal">{l.prevName}</span>}
            {l.name}{l.nameHi && <span className="font-normal text-muted"> · {l.nameHi}</span>}
          </div>
          <div className="mt-0.5 flex flex-wrap items-baseline gap-1.5 text-[1.375rem] font-semibold leading-none money">
            {l.prevQtyMilli !== undefined && l.prevQtyMilli !== l.qtyMilli && <span className="strike-old text-[1rem]">{formatQty(l.prevQtyMilli, l.unit)}</span>}
            <span>{formatQty(l.qtyMilli, l.unit)}</span>
            {l.altQtyMilli?.length ? <span className="text-[.875rem] font-medium text-[var(--warning-fg)]">ya {l.altQtyMilli.map((q) => formatQty(q, l.unit)).join(" / ")}?</span> : null}
          </div>
          <div className="mono mt-1 !text-[.75rem] text-muted">{l.unitPricePaise !== null ? `${formatRupees(l.unitPricePaise)} / ${l.unit === "pack" ? "pkt" : l.unit}` : "daam? naya item"}</div>
        </div>
        <div className="shrink-0 text-right text-[1.375rem] money">{l.amountPaise !== null ? formatRupees(l.amountPaise) : "—"}</div>
      </div>
    </li>
  );
}

function Row({ k, v, last }: { k: React.ReactNode; v: React.ReactNode; last?: boolean }) {
  return (
    <div className={`flex items-baseline justify-between gap-3 py-2 ${last ? "" : "border-b border-[var(--dark-10)]"}`}>
      <dt className="text-[.9375rem] text-muted">{k}</dt>
      <dd>{v}</dd>
    </div>
  );
}

function Question() {
  const { api } = useApp();
  const { machine } = api;
  const q = machine.question;
  const d = machine.draft;
  if (!q || !d) return null;
  const keypad = machine.mode === "KEYPAD";
  const choose = (v: string | number) => api.actions.dispatch({ type: "TAP_CHOICE", value: v });
  const again = (label: string) => (
    <button className="btn btn--sm btn--ghost" onClick={() => api.actions.startListening()}><MicIcon size={16} /> {label}</button>
  );

  if (q.kind === "customer") {
    return (
      <div className="mt-3 grid gap-2" role="group" aria-label="Customer chuniye">
        {q.candidates.map((id, i) => {
          const c = api.customers.find((x) => x.id === id);
          if (!c) return null;
          return (
            <button key={id} onClick={() => choose(id)} className="lift flex items-center gap-3 rounded-[1rem] border-2 border-vast bg-lumen p-3 text-left">
              <span className="mono grid size-9 shrink-0 place-items-center rounded-full bg-vast !text-[1rem] text-lumen">{i + 1}</span>
              <span className="min-w-0 flex-1">
                <span className="block font-serif text-[1.5rem] leading-none">{c.locality ?? c.name}</span>
                <span className="mt-0.5 block text-[.875rem] text-muted">{c.name} · baaki <span className={`money ${api.settings.privacy ? "privacy-blur" : ""}`}>{formatRupees(balanceOf(api.events, id))}</span></span>
              </span>
              <span className="font-serif text-[.875rem] italic text-muted">“{c.locality ? `${c.locality.toLowerCase()} wale` : i === 0 ? "pehla" : "doosra"}”</span>
            </button>
          );
        })}
      </div>
    );
  }
  if (q.kind === "customer_missing") {
    return (
      <div className="mt-3 flex flex-wrap gap-2">
        {api.customers.slice(0, 6).map((c) => (
          <button key={c.id} className="btn btn--sm btn--ghost bg-lumen" onClick={() => choose(c.id)}>{c.name}{c.locality ? ` · ${c.locality}` : ""}</button>
        ))}
      </div>
    );
  }
  if (q.kind === "qty") {
    const l = d.lines.find((x) => x.key === q.lineKey);
    if (!l) return null;
    const base = [...new Set([...q.options, 500, 1000, 2000, 5000].map((x) => (l.unit === "pack" || l.unit === "pc" || l.unit === "dozen" ? Math.max(1000, Math.round(x / 1000) * 1000) : x)))].slice(0, keypad ? 8 : 4);
    return (
      <div className="mt-3 flex flex-wrap gap-2">
        {base.map((v) => (
          <button key={v} className={`btn ${q.options.includes(v) ? "btn--glow" : "btn--ghost bg-lumen"} ${keypad ? "" : "btn--sm"}`} onClick={() => choose(v)}>{formatQty(v, l.unit)}</button>
        ))}
        {again("Dobara boliye")}
      </div>
    );
  }
  if (q.kind === "cash") {
    return (
      <div className="mt-3 flex flex-wrap gap-2">
        {q.options.map((v) => <button key={v} className="btn btn--glow" onClick={() => choose(v)}>{formatRupees(v)}</button>)}
        <button className="btn btn--ghost btn--sm bg-lumen" onClick={() => choose(0)}>Kuch jama nahi</button>
      </div>
    );
  }
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      {[1000, 2000, 5000, 10000, 20000].map((v) => <button key={v} className={`btn ${keypad ? "" : "btn--sm"} btn--ghost bg-lumen`} onClick={() => choose(v)}>{formatRupees(v)}</button>)}
      {again("Daam boliye")}
    </div>
  );
}

// ── idle ───────────────────────────────────────────────────────────────────────
function IdleCards() {
  const { api } = useApp();
  const phone = usePhone();
  const a = api.machine.answer;
  const s = api.stats;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 5000);
    return () => window.clearInterval(t);
  }, []);
  const last = api.lastSaved;
  const fresh = last && now - last.createdAt < 120_000 && !isReversed(api.events, last.id) ? last : null;
  const freshCust = fresh?.customerId ? api.customers.find((c) => c.id === fresh.customerId) : null;
  const recent = useMemo(() => [...api.events].reverse().filter((e) => e.kind !== "OPENING").slice(0, 3), [api.events]);

  return (
    <>
      {fresh && (
        <div className="rise rounded-[1.5rem] bg-fathom p-4 text-lumen">
          <p className="flex items-center gap-2 text-[1.125rem] font-semibold"><span className="grid size-7 place-items-center rounded-full bg-glow text-vast"><CheckIcon size={16} strokeWidth={3} /></span>Save ho gaya</p>
          <p className="mt-1 text-[.9375rem] text-[var(--light-70)]">
            {freshCust ? freshCust.name : "Nagad bikri"} · <span className="money text-lumen">{formatRupees(fresh.kind === "CASH_SALE" ? fresh.itemsTotalPaise : fresh.netDeltaPaise, { sign: fresh.kind !== "CASH_SALE" })}</span>
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button className="btn btn--sm btn--glow" onClick={() => phone.openReceipt(fresh)}><ReceiptIcon size={16} /> Parchi bhejo</button>
            <button className="btn btn--sm btn--ghost !border-[var(--light-30)] !text-lumen" onClick={() => api.actions.reverse(fresh.id)}><UndoIcon size={16} /> Wapas lo</button>
          </div>
        </div>
      )}
      {a?.kind === "balance" && (() => {
        const c = api.customers.find((x) => x.id === a.customerId);
        return (
          <div className="rise rounded-[1.5rem] border-2 border-vast bg-white p-4 shadow-[var(--shadow-hard)]">
            <p className="eyebrow">{c?.name}{c?.locality ? ` · ${c.locality}` : ""} · kul baaki</p>
            <div className={`mt-1 font-serif text-[3.25rem] leading-none tracking-[-0.03em] money ${api.settings.privacy ? "privacy-blur" : ""}`} tabIndex={0}>{formatRupees(balanceOf(api.events, a.customerId))}</div>
            {api.settings.privacy && <p className="mt-1 text-[.8125rem] text-muted">Chupke mode: raqam bol ke nahi batayi.</p>}
            {c && <button className="btn btn--xs btn--ghost mt-3" onClick={() => phone.openCustomer(c.id)}>Poora khata dekhein</button>}
          </div>
        );
      })()}
      {a?.kind === "day" && (
        <div className="rise grid grid-cols-3 gap-2 rounded-[1.5rem] bg-white p-4 shadow-[0_1px_0_var(--dark-10)]">
          <Stat k="Bill" v={String(s.bills)} />
          <Stat k="Udhaar" v={formatRupees(s.udhaarAddedPaise)} />
          <Stat k="Nagad" v={formatRupees(s.jamaPaise)} />
        </div>
      )}
      {!a && !fresh && (
        <div className="rounded-[1.5rem] bg-panel px-4 py-4">
          <p className="eyebrow">Mic dabaiye aur aise boliye</p>
          <p className="mt-2 font-serif text-[1.3125rem] leading-snug italic">
            “Ramesh Sharma ke khaate mein do kilo atta, ek litre tel — <span className="strike-old not-italic">nahi</span>, do litre tel — aur pachaas rupaye jama.”
          </p>
          <p className="mt-2 text-[.9375rem] leading-snug text-muted">Ek saans mein poora bill. Galti ho to beech mein “nahi” bolke sudhaariye. Main padh ke sunaungi, aap “haan” boliye.</p>
        </div>
      )}
      {recent.length > 0 && !fresh && (
        <div className="px-1">
          <p className="eyebrow mb-1">Abhi-abhi</p>
          <ul className="divide-y divide-[var(--dark-10)]">
            {recent.map((e) => {
              const c = api.customers.find((x) => x.id === e.customerId);
              return (
                <li key={e.id} className="flex items-baseline justify-between gap-3 py-2">
                  <span className="min-w-0 truncate"><span className="font-semibold">{c?.name ?? "Nagad"}</span> <span className="text-muted">· {e.kind === "REVERSAL" ? "wapas" : e.lines.map((l) => l.name).join(", ") || "jama"}</span></span>
                  <span className={`money shrink-0 ${e.netDeltaPaise < 0 ? "text-[var(--fathom)]" : ""}`}>{formatRupees(e.kind === "CASH_SALE" ? e.itemsTotalPaise : e.netDeltaPaise, { sign: e.kind !== "CASH_SALE" })}</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </>
  );
}

function Stat({ k, v }: { k: string; v: string }) {
  return (
    <div>
      <div className="eyebrow !text-[.6875rem]">{k}</div>
      <div className="mt-0.5 font-serif text-[1.375rem] leading-none money">{v}</div>
    </div>
  );
}

function Samples() {
  const { api } = useApp();
  const list = SAMPLES.filter((s) => s.when.includes(api.machine.mode));
  if (!list.length) return null;
  return (
    <section aria-label="Bina mic ke try karein" className="mt-1">
      <p className="eyebrow mb-2 px-1">Bina mic ke · dabake try karein</p>
      <div className="flex flex-wrap gap-2">
        {list.map((s) => (
          <button key={s.label} type="button" disabled={api.touring} onClick={() => void api.actions.submitText(s.text, "chip")}
            className="lift flex items-center gap-1.5 rounded-full border-2 border-transparent bg-panel px-3 py-2 text-[.875rem] font-medium hover:border-vast disabled:opacity-50">
            <span className="text-[var(--warning-fg)]"><Waveform height={11} barWidth={1.5} gap={1.5} /></span>
            {s.label}
          </button>
        ))}
      </div>
    </section>
  );
}
