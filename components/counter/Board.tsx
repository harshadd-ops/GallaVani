"use client";

import { useMemo } from "react";
import type { CounterApi } from "./useCounter";
import { draftNetDelta, draftTotal, type Draft, type DraftLine } from "@/lib/machine/counter";
import { balanceOf } from "@/lib/ledger/ledger";
import { formatQty, formatRupees } from "@/lib/ledger/money";
import { CountUp } from "@/components/ui/CountUp";
import { Waveform } from "@/components/ui/Waveform";

const fmt = (n: number) => formatRupees(n);

export function Board({ api }: { api: CounterApi }) {
  const { machine } = api;
  const d = machine.draft;
  const mode = machine.mode;
  const label =
    mode === "LISTENING" ? "Sun rahi hoon" :
    mode === "CONFIRMING" ? "Bill · pakka karein" :
    mode === "DISAMBIGUATING" || mode === "ASK_PRICE" ? "Ek sawaal" :
    mode === "KEYPAD" ? "Button se chuniye" :
    mode === "COMMITTED" ? "Save ho gaya" : "Counter";

  return (
    <article data-board className="print-plain rounded-[2rem] bg-panel p-5 md:px-7 md:py-6" aria-label="Live bill">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="eyebrow flex items-center gap-2">
            {mode === "LISTENING" && <span className="size-2 animate-pulse rounded-full bg-flare" />}
            {label}
          </p>
          <h2 className="h4 mt-1">{d ? <DraftTitle api={api} d={d} /> : <span>Aaj ka <em>counter</em></span>}</h2>
        </div>
        {d && d.kind !== "UNDO" && <KindPill d={d} />}
      </header>

      {machine.said.length > 0 && (
        <p className="mt-3 rounded-[1rem] bg-lumen px-4 py-3 font-serif text-[1.25rem] italic leading-snug" aria-live="polite">
          <span className="mr-2 not-italic text-[var(--fathom)]"><Waveform live={api.speaking} height={14} /></span>
          “{machine.said.map((p) => (p.sensitive && api.settings.privacy ? "Baaki screen pe hai." : p.text)).join(" ")}”
        </p>
      )}

      {d ? <DraftBody api={api} d={d} /> : <IdleBody api={api} />}
    </article>
  );
}

function DraftTitle({ api, d }: { api: CounterApi; d: Draft }) {
  if (d.kind === "UNDO") return <>Pichli entry <em>wapas?</em></>;
  const c = d.customerId ? api.customers.find((x) => x.id === d.customerId) : null;
  if (c) return <>{c.name}{c.locality && <span className="ml-2 align-middle text-[1rem] font-sans text-muted">· {c.locality}</span>}</>;
  if (d.newCustomerName) return <>{d.newCustomerName} <span className="align-middle text-[1rem] font-sans text-muted">· naya khata</span></>;
  if (d.kind === "CASH_SALE") return <>Nagad <em>bikri</em></>;
  if (d.candidates.length > 1) return <>Kaun sa <em>{api.customers.find((x) => x.id === d.candidates[0])?.name}?</em></>;
  return <>Kiske <em>khaate mein?</em></>;
}

function KindPill({ d }: { d: Draft }) {
  const t = d.kind === "PAYMENT" ? "Jama" : d.kind === "CASH_SALE" ? "Nagad" : "Udhaar";
  return <span className="rounded-full border-2 border-[var(--dark-15)] px-3 py-1 text-[.8125rem] font-semibold">{t}</span>;
}

function LineCard({ l, uncertain, flashKey }: { l: DraftLine; uncertain: boolean; flashKey: number }) {
  return (
    <li data-flip-id={l.key} className="rise">
      <div key={flashKey} className={`relative h-full rounded-[1rem] border-2 px-4 py-3 ${uncertain ? "border-[var(--warning-fg)] bg-[var(--warning-bg)]" : "border-transparent bg-lumen"} ${l.prevQtyMilli !== undefined ? "flash" : ""}`}>
        {uncertain && <span className="absolute -top-2 -right-2 grid size-6 place-items-center rounded-full border-2 border-vast bg-glow text-[.8rem] font-bold">?</span>}
        <div className="flex items-baseline justify-between gap-3">
          <div className="min-w-0">
            <div className="truncate text-[1.125rem] font-semibold">
              {l.prevName && <span className="strike-old mr-2 font-normal">{l.prevName}</span>}
              {l.name} {l.nameHi && <span className="font-normal text-muted">· {l.nameHi}</span>}
            </div>
            <div className="mt-1 flex flex-wrap items-baseline gap-2 text-[1.5rem] font-semibold leading-none money">
              {l.prevQtyMilli !== undefined && l.prevQtyMilli !== l.qtyMilli && <span className="strike-old text-[1.125rem]">{formatQty(l.prevQtyMilli, l.unit)}</span>}
              <span>{formatQty(l.qtyMilli, l.unit)}</span>
              {l.altQtyMilli?.length ? <span className="text-[.9rem] font-medium text-[var(--warning-fg)]">ya {l.altQtyMilli.map((q) => formatQty(q, l.unit)).join(" / ")}?</span> : null}
            </div>
            <div className="mono mt-1 text-muted">
              {l.unitPricePaise !== null ? `${formatRupees(l.unitPricePaise)} / ${l.unit === "pack" ? "pkt" : l.unit}` : "daam? naya item"}
              {l.byAmountPaise ? ` · ${formatRupees(l.byAmountPaise)} ka` : ""}
            </div>
          </div>
          <div className="text-right text-[1.5rem] money">{l.amountPaise !== null ? formatRupees(l.amountPaise) : "—"}</div>
        </div>
      </div>
    </li>
  );
}

function DraftBody({ api, d }: { api: CounterApi; d: Draft }) {
  const { machine } = api;
  const q = machine.question;
  const priorBal = d.customerId ? balanceOf(api.events, d.customerId) : 0;
  const total = draftTotal(d);
  const net = draftNetDelta(d);
  const shakyKey = q?.kind === "qty" || q?.kind === "price" ? q.lineKey : null;
  const undoEv = d.kind === "UNDO" ? api.events.find((e) => e.id === d.undoTargetId) : null;
  const priv = api.settings.privacy;

  return (
    <div className="mt-4">
      {d.kind === "UNDO" && undoEv && (
        <div className="rounded-[1rem] bg-lumen px-4 py-3">
          <q className="font-serif text-[1.125rem] italic">{undoEv.transcript || "—"}</q>
          <div className="mt-2 text-[1.25rem] money">{formatRupees(Math.abs(undoEv.netDeltaPaise || undoEv.itemsTotalPaise))} · {undoEv.kind.replace("_", " ").toLowerCase()}</div>
        </div>
      )}
      {d.lines.length > 0 && (
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {d.lines.map((l) => <LineCard key={l.key} l={l} uncertain={!l.resolved || l.key === shakyKey} flashKey={api.beat.id} />)}
        </ul>
      )}

      {q && <QuestionCards api={api} />}

      {d.kind !== "UNDO" && (
        <dl className="mt-4 rounded-[1rem] bg-lumen px-4 py-3">
          {d.kind !== "PAYMENT" && <Row k="Saamaan" v={<CountUp value={total} format={fmt} />} />}
          {(d.cashPaise ?? 0) > 0 && d.kind !== "CASH_SALE" && (
            <Row k={<>Jama (nagad){!d.cashResolved && <span className="ml-2 text-[var(--warning-fg)]">?</span>}</>} v={<span className="money">−{formatRupees(d.cashPaise ?? 0)}</span>} />
          )}
          {d.kind !== "CASH_SALE" && (
            <Row k={net >= 0 ? "Udhaar judega" : "Baaki ghatega"} v={<CountUp value={Math.abs(net)} format={fmt} className="font-serif text-[2rem] leading-none tracking-[-0.02em]" />} />
          )}
          {d.kind === "CASH_SALE" && <Row k="Kul nagad" v={<CountUp value={total} format={fmt} className="font-serif text-[2rem] leading-none" />} />}
          {(d.customerId || d.newCustomerName) && (
            <Row k="Naya baaki" v={<span className={`money text-[1.25rem] ${priv ? "privacy-blur" : ""}`} tabIndex={0}>{formatRupees(priorBal + net)}</span>} last />
          )}
        </dl>
      )}

      {machine.mode === "CONFIRMING" && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-[1rem] bg-fathom px-5 py-4 text-lumen">
          <p className="text-[1.125rem]">
            <span className="mr-2 inline-block size-2 animate-pulse rounded-full bg-glow align-middle" />
            Boliye <b>“haan”</b> ya <b>“nahi”</b> — ya badlaav boliye
          </p>
          <div className="flex gap-2">
            <button className="btn btn--sm btn--ghost !border-[var(--light-30)] !text-lumen" onClick={() => api.actions.dispatch({ type: "TAP_CANCEL" })}>✕ Cancel</button>
            <button className="btn btn--sm btn--glow" onClick={() => api.actions.dispatch({ type: "TAP_CONFIRM" })}>✓ Save</button>
          </div>
        </div>
      )}
    </div>
  );
}

function Row({ k, v, last }: { k: React.ReactNode; v: React.ReactNode; last?: boolean }) {
  return (
    <div className={`flex items-baseline justify-between gap-4 py-2 ${last ? "" : "border-b border-[var(--dark-10)]"}`}>
      <dt className="text-muted">{k}</dt>
      <dd>{v}</dd>
    </div>
  );
}

function QuestionCards({ api }: { api: CounterApi }) {
  const { machine } = api;
  const q = machine.question;
  const d = machine.draft;
  if (!q || !d) return null;
  const keypad = machine.mode === "KEYPAD";
  const choose = (v: string | number) => api.actions.dispatch({ type: "TAP_CHOICE", value: v });

  if (q.kind === "customer") {
    return (
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2" role="group" aria-label="Customer chuniye">
        {q.candidates.map((id, i) => {
          const c = api.customers.find((x) => x.id === id);
          if (!c) return null;
          const bal = balanceOf(api.events, id);
          return (
            <button key={id} onClick={() => choose(id)} className="lift rise rounded-[1rem] border-2 border-vast bg-lumen p-4 text-left">
              <span className="mono grid size-8 place-items-center rounded-full bg-vast text-lumen">{i + 1}</span>
              <div className="mt-2 font-serif text-[1.75rem] leading-none">{c.locality ?? c.name}</div>
              <div className="mt-1 text-muted">{c.name} · baaki <span className={`money ${api.settings.privacy ? "privacy-blur" : ""}`}>{formatRupees(bal)}</span></div>
              <div className="mt-2 font-serif text-[.95rem] italic text-muted">bolo “{c.locality ? `${c.locality.toLowerCase()} wale` : i === 0 ? "pehla" : "doosra"}”</div>
            </button>
          );
        })}
      </div>
    );
  }
  if (q.kind === "customer_missing") {
    return (
      <div className="mt-4 flex flex-wrap gap-2">
        {api.customers.slice(0, 6).map((c) => (
          <button key={c.id} className="btn btn--sm btn--ghost" onClick={() => choose(c.id)}>{c.name}{c.locality ? ` · ${c.locality}` : ""}</button>
        ))}
      </div>
    );
  }
  if (q.kind === "qty") {
    const l = d.lines.find((x) => x.key === q.lineKey);
    if (!l) return null;
    const base = [...new Set([...q.options, 500, 1000, 2000, 5000].map((x) => (l.unit === "pack" || l.unit === "pc" || l.unit === "dozen" ? Math.max(1000, Math.round(x / 1000) * 1000) : x)))].slice(0, keypad ? 8 : 4);
    return (
      <div className="mt-4">
        <div className="flex flex-wrap gap-2">
          {base.map((v) => (
            <button key={v} className={`btn ${q.options.includes(v) ? "btn--glow" : "btn--ghost"} ${keypad ? "" : "btn--sm"}`} onClick={() => choose(v)}>
              {formatQty(v, l.unit)}
            </button>
          ))}
          <button className="btn btn--sm btn--ghost" onClick={() => api.actions.startListening()}>🎙 Dobara boliye</button>
        </div>
      </div>
    );
  }
  if (q.kind === "cash") {
    return (
      <div className="mt-4 flex flex-wrap gap-2">
        {q.options.map((v) => <button key={v} className="btn btn--glow" onClick={() => choose(v)}>{formatRupees(v)}</button>)}
        <button className="btn btn--ghost btn--sm" onClick={() => choose(0)}>Kuch jama nahi</button>
      </div>
    );
  }
  // price
  return (
    <div className="mt-4 flex flex-wrap gap-2">
      {[1000, 2000, 5000, 10000, 20000].map((v) => <button key={v} className={`btn ${keypad ? "" : "btn--sm"} btn--ghost`} onClick={() => choose(v)}>{formatRupees(v)}</button>)}
      <button className="btn btn--sm btn--ghost" onClick={() => api.actions.startListening()}>🎙 Daam boliye</button>
    </div>
  );
}

function IdleBody({ api }: { api: CounterApi }) {
  const a = api.machine.answer;
  const s = api.stats;
  const recent = useMemo(() => [...api.events].reverse().filter((e) => e.kind !== "OPENING").slice(0, 4), [api.events]);
  return (
    <div className="mt-4">
      {a?.kind === "balance" && (() => {
        const c = api.customers.find((x) => x.id === a.customerId);
        return (
          <div className="rise rounded-[1rem] border-2 border-vast bg-lumen p-5 shadow-[var(--shadow-hard)]">
            <p className="eyebrow">{c?.name}{c?.locality ? ` · ${c.locality}` : ""} · kul baaki</p>
            <div className="mt-2 font-serif text-[4rem] leading-none tracking-[-0.03em] money">{formatRupees(balanceOf(api.events, a.customerId))}</div>
            {api.settings.privacy && <p className="mt-2 text-muted">Chupke mode: yeh raqam bol ke nahi batayi gayi.</p>}
          </div>
        );
      })()}
      {a?.kind === "day" && (
        <div className="rise grid grid-cols-3 gap-2 rounded-[1rem] bg-lumen p-4">
          <Stat k="Bill" v={String(s.bills)} />
          <Stat k="Udhaar diya" v={formatRupees(s.udhaarAddedPaise)} />
          <Stat k="Nagad aaya" v={formatRupees(s.jamaPaise)} />
        </div>
      )}
      {!a && (
        <div className="rounded-[1rem] bg-lumen px-5 py-4">
          <p className="eyebrow">Aise boliye</p>
          <p className="mt-2 font-serif text-[1.375rem] italic leading-snug">
            “Ramesh Sharma ke khaate mein do kilo atta, ek litre tel — <span className="strike-old not-italic">nahi</span>, do litre tel — aur pachaas rupaye jama.”
          </p>
          <p className="mt-2 text-muted">Ek saans mein poora bill. Galti ho jaye to beech mein “nahi” bol ke sudhaar dijiye.</p>
        </div>
      )}
      {recent.length > 0 && (
        <ul className="mt-4 space-y-2">
          {recent.map((e) => {
            const c = api.customers.find((x) => x.id === e.customerId);
            return (
              <li key={e.id} className="flex items-baseline justify-between gap-3 rounded-[.75rem] px-1 py-1">
                <span className="truncate"><span className="font-semibold">{c?.name ?? "Nagad"}</span> <span className="text-muted">· {e.kind === "REVERSAL" ? "wapas" : e.lines.map((l) => l.name).join(", ") || "jama"}</span></span>
                <span className={`money ${e.netDeltaPaise < 0 ? "text-[var(--fathom)]" : ""}`}>{formatRupees(e.kind === "CASH_SALE" ? e.itemsTotalPaise : e.netDeltaPaise, { sign: e.kind !== "CASH_SALE" })}</span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function Stat({ k, v }: { k: string; v: string }) {
  return (
    <div>
      <div className="eyebrow !text-[.6875rem]">{k}</div>
      <div className="font-serif text-[1.75rem] leading-none money">{v}</div>
    </div>
  );
}
