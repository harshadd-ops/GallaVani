import type { CatalogItem, Correction, Customer, ParseResult, Unit } from "@/lib/types";
import { lineAmountPaise, formatQty, formatRupees } from "@/lib/ledger/money";
import { balanceOf, dayStats, lastReversible, netDeltaFor, type InputSource, type LedgerEvent, type NewEvent } from "@/lib/ledger/ledger";
import { intToHindi, qtyToHindi, rupeesToHindi } from "@/lib/nlu/hindi-words";

/**
 * Counter state machine — a PURE reducer: (state, event, ctx) → { state, effects }.
 * IDLE → LISTENING → (parse) → DISAMBIGUATING / ASK_PRICE / KEYPAD → CONFIRMING → COMMITTED → IDLE
 * Nothing touches the ledger except a `commit`/`reverse` effect emitted from CONFIRMING.
 */

export type Mode = "IDLE" | "LISTENING" | "DISAMBIGUATING" | "ASK_PRICE" | "KEYPAD" | "CONFIRMING" | "COMMITTED" | "ERROR";

export interface DraftLine {
  key: string;
  itemId: string | null;
  name: string;
  nameHi?: string;
  speak: string;
  unit: Unit;
  qtyMilli: number;
  unitPricePaise: number | null;
  amountPaise: number | null;
  confidence: number;
  reason?: string;
  altQtyMilli?: number[];
  /** for the strike→fix animation */
  prevQtyMilli?: number;
  prevName?: string;
  byAmountPaise?: number;
  resolved: boolean;
}

export type DraftKind = "CREDIT_SALE" | "CASH_SALE" | "PAYMENT" | "UNDO";

export interface Draft {
  id: string;
  kind: DraftKind;
  customerId: string | null;
  candidates: string[];
  newCustomerName: string | null;
  lines: DraftLine[];
  cashPaise: number | null;
  cashResolved: boolean;
  altCashPaise?: number[];
  undoTargetId?: string;
  transcripts: string[];
  corrections: Correction[];
  edits: number;
  readbacks: number;
  startedAt: number;
  source: InputSource;
  parser: "rules" | "rules+ai";
  stt: "webspeech" | "sarvam" | "none";
  minConfidence: number;
}

export type Question =
  | { kind: "customer"; candidates: string[] }
  | { kind: "customer_missing" }
  | { kind: "qty"; lineKey: string; options: number[] }
  | { kind: "cash"; options: number[] }
  | { kind: "price"; lineKey: string };

export interface SpeechPart {
  text: string;
  /** sensitive parts (outstanding balances) are withheld in Chupke (privacy) mode */
  sensitive?: boolean;
}

export type AnswerCard =
  | { kind: "balance"; customerId: string; balancePaise: number }
  | { kind: "day" }
  | { kind: "help" };

export interface MachineState {
  mode: Mode;
  draft: Draft | null;
  question: Question | null;
  strikes: number;
  said: SpeechPart[]; // last thing GallaVani said (also shown as caption)
  answer: AnswerCard | null;
  lastCommittedId: string | null;
  error: string | null;
}

export type MachineEvent =
  | { type: "UTTERANCE"; parse: ParseResult; transcript: string; source: InputSource; stt?: "webspeech" | "sarvam" | "none"; parser?: "rules" | "rules+ai" }
  | { type: "LISTEN_START" }
  | { type: "LISTEN_END" }
  | { type: "TAP_CONFIRM" }
  | { type: "TAP_CANCEL" }
  | { type: "TAP_CHOICE"; value: string | number }
  | { type: "UNDO_REQUEST"; source: InputSource }
  | { type: "ACK" }
  | { type: "RESET" };

export type Effect =
  | { type: "say"; parts: SpeechPart[] }
  | { type: "commit"; draftId: string; event: NewEvent; newCustomer?: { name: string; localityNo?: number }; newItems: CatalogItem[] }
  | { type: "listen" }
  | { type: "privacy"; on: boolean }
  | { type: "beat"; chips: Chip[] };

export interface Chip {
  icon: string;
  text: string;
  tone?: "ok" | "warn" | "money";
}

export interface Ctx {
  catalog: CatalogItem[];
  customers: Customer[];
  events: LedgerEvent[];
  now: number;
  /** items learned in this draft but not yet persisted */
}

export const initialState: MachineState = {
  mode: "IDLE",
  draft: null,
  question: null,
  strikes: 0,
  said: [],
  answer: null,
  lastCommittedId: null,
  error: null,
};

// ───────────────────────────── helpers ──────────────────────────────────────

let keySeq = 0;
let draftSeq = 0;
const nextKey = () => `l${++keySeq}`;
const nextDraftId = (prefix: string, now: number) => `${prefix}_${now.toString(36)}_${++draftSeq}`;

function custName(ctx: Ctx, id: string | null, withLocality = false): string {
  if (!id) return "";
  const c = ctx.customers.find((x) => x.id === id);
  if (!c) return "";
  const dupes = ctx.customers.filter((x) => x.name === c.name && !x.deletedAt).length > 1;
  return withLocality || dupes ? `${c.name}${c.localityNo ? `, Gali ${intToHindi(c.localityNo)}` : ""}` : c.name;
}

function localityLabel(ctx: Ctx, id: string): string {
  const c = ctx.customers.find((x) => x.id === id);
  return c?.localityNo ? `Gali ${intToHindi(c.localityNo)}` : c?.name ?? "";
}

function priceLine(l: DraftLine): DraftLine {
  if (l.unitPricePaise === null) return { ...l, amountPaise: null };
  return { ...l, amountPaise: lineAmountPaise(l.qtyMilli, l.unitPricePaise) };
}

function toDraftLine(ctx: Ctx, pl: ParseResult["lines"][number], learned: CatalogItem[]): DraftLine {
  const item = pl.itemId ? ctx.catalog.find((c) => c.id === pl.itemId) ?? learned.find((c) => c.id === pl.itemId) : undefined;
  const base: DraftLine = {
    key: nextKey(),
    itemId: item?.id ?? null,
    name: item ? item.name : titleCase(pl.text),
    nameHi: item?.nameHi,
    speak: item ? item.speak : pl.text,
    unit: item?.unit ?? "pack",
    qtyMilli: pl.qtyMilli,
    unitPricePaise: item?.pricePaise ?? null,
    amountPaise: null,
    confidence: pl.confidence,
    reason: pl.reason,
    altQtyMilli: pl.altQtyMilli,
    byAmountPaise: pl.byAmountPaise,
    resolved: pl.confidence >= 0.75 && !!item,
  };
  return priceLine(base);
}

function titleCase(s: string) {
  return s.replace(/\b[a-z]/g, (c) => c.toUpperCase());
}

export function draftTotal(d: Draft): number {
  return d.lines.reduce((s, l) => s + (l.amountPaise ?? 0), 0);
}

export function draftNetDelta(d: Draft): number {
  if (d.kind === "PAYMENT") return -(d.cashPaise ?? 0);
  if (d.kind === "CASH_SALE") return 0;
  return draftTotal(d) - (d.cashPaise ?? 0);
}

function nextQuestion(d: Draft): Question | null {
  if ((d.kind === "CREDIT_SALE" || d.kind === "PAYMENT") && !d.customerId && !d.newCustomerName) {
    if (d.candidates.length > 1) return { kind: "customer", candidates: d.candidates };
    return { kind: "customer_missing" };
  }
  const unknown = d.lines.find((l) => l.unitPricePaise === null);
  if (unknown) return { kind: "price", lineKey: unknown.key };
  const shaky = d.lines.find((l) => !l.resolved);
  if (shaky) {
    const opts = [shaky.qtyMilli, ...(shaky.altQtyMilli ?? [])].filter((v, i, a) => a.indexOf(v) === i && v > 0);
    return { kind: "qty", lineKey: shaky.key, options: opts };
  }
  if (!d.cashResolved && d.cashPaise !== null) return { kind: "cash", options: [d.cashPaise, ...(d.altCashPaise ?? [])] };
  return null;
}

function questionSpeech(ctx: Ctx, d: Draft, q: Question): SpeechPart[] {
  switch (q.kind) {
    case "customer": {
      const c = ctx.customers.find((x) => x.id === q.candidates[0]);
      const opts = q.candidates.map((id) => localityLabel(ctx, id) + " wale");
      return [{ text: `${q.candidates.length === 2 ? "Do" : intToHindi(q.candidates.length)} ${c?.name ?? "customer"} hain — ${opts.join(" ya ")}?` }];
    }
    case "customer_missing":
      return [{ text: "Kiske khaate mein likhun? Naam boliye, ya 'nagad' boliye." }];
    case "price": {
      const l = d.lines.find((x) => x.key === q.lineKey)!;
      return [{ text: `${l.speak} naya item hai — daam kitna, ek ${l.unit === "kg" ? "kilo" : l.unit === "L" ? "litre" : "packet"} ka?` }];
    }
    case "qty": {
      const l = d.lines.find((x) => x.key === q.lineKey)!;
      const settled = d.lines.filter((x) => x.resolved && x.key !== l.key);
      const prefix = settled.length ? `${settled[0].speak} ${qtyToHindi(settled[0].qtyMilli, settled[0].unit)} note ho gaya. ` : "";
      if (q.options.length > 1) return [{ text: `${prefix}${l.speak} — ${q.options.map((o) => qtyToHindi(o, l.unit)).join(" ya ")}?` }];
      const unitWord = l.unit === "kg" ? "kilo" : l.unit === "L" ? "litre" : l.unit === "dozen" ? "darjan" : "packet";
      return [{ text: `${prefix}${l.speak} kitna ${unitWord} bola?` }];
    }
    case "cash":
      return [{ text: `Jama kitna — ${q.options.map((o) => rupeesToHindi(o)).join(" ya ")}?` }];
  }
}

function readback(ctx: Ctx, d: Draft): SpeechPart[] {
  const parts: SpeechPart[] = [];
  if (d.kind === "UNDO") {
    const ev = ctx.events.find((e) => e.id === d.undoTargetId);
    const who = ev?.customerId ? custName(ctx, ev.customerId) + " ki " : "";
    const amt = ev ? Math.abs(ev.kind === "PAYMENT" ? ev.cashPaise : ev.itemsTotalPaise) : 0;
    parts.push({ text: `${who}${rupeesToHindi(amt)} wali entry wapas lein?` });
    return parts;
  }
  const name = d.customerId ? custName(ctx, d.customerId) : d.newCustomerName ? `Naya khata ${d.newCustomerName}` : "Nagad bikri";
  if (d.kind === "PAYMENT") {
    parts.push({ text: `${name}, ${rupeesToHindi(d.cashPaise ?? 0)} jama.` });
  } else {
    const items = d.lines.map((l) => `${qtyToHindi(l.qtyMilli, l.unit)} ${l.speak} ${rupeesToHindi(l.amountPaise ?? 0)}`).join(", ");
    parts.push({ text: `${name}: ${items}.` });
    if (d.cashPaise) parts.push({ text: `${rupeesToHindi(d.cashPaise)} jama.` });
    if (d.kind === "CASH_SALE") parts.push({ text: `Kul ${rupeesToHindi(draftTotal(d))}.` });
  }
  if (d.customerId || d.newCustomerName) {
    const prev = d.customerId ? balanceOf(ctx.events, d.customerId) : 0;
    const next = prev + draftNetDelta(d);
    parts.push({ text: `Naya baaki ${rupeesToHindi(next)}.`, sensitive: true });
  }
  parts.push({ text: "Save karein?" });
  return parts;
}

function advance(state: MachineState, d: Draft, ctx: Ctx, effects: Effect[]): MachineState {
  const q = nextQuestion(d);
  if (q) {
    const mode = q.kind === "price" ? "ASK_PRICE" : "DISAMBIGUATING";
    const said = questionSpeech(ctx, d, q);
    effects.push({ type: "say", parts: said }, { type: "listen" });
    return { ...state, mode, draft: d, question: q, strikes: 0, said, answer: null, error: null };
  }
  const said = readback(ctx, d);
  effects.push({ type: "say", parts: said }, { type: "listen" });
  return { ...state, mode: "CONFIRMING", draft: { ...d, readbacks: d.readbacks + 1 }, question: null, strikes: 0, said, answer: null, error: null };
}

function startDraft(ctx: Ctx, p: ParseResult, ev: Extract<MachineEvent, { type: "UTTERANCE" }>): Draft {
  const kind: DraftKind = p.intent === "PAYMENT" ? "PAYMENT" : p.intent === "CASH_SALE" ? "CASH_SALE" : "CREDIT_SALE";
  const learned: CatalogItem[] = [];
  const lines = p.lines.map((l) => toDraftLine(ctx, l, learned));
  // surface in-sentence self-corrections on the cards (strike → fix)
  for (const c of p.corrections) {
    if (c.kind === "qty") {
      const l = lines.find((x) => x.itemId === c.itemId);
      if (l && c.fromQtyMilli !== l.qtyMilli && c.fromQtyMilli < l.qtyMilli * 50) l.prevQtyMilli = c.fromQtyMilli;
    } else if (c.kind === "item") {
      const l = lines.find((x) => x.itemId === c.toItemId && (x.itemId || x.speak === c.toText));
      if (l) l.prevName = c.fromText;
    }
  }
  const cash = kind === "PAYMENT" ? p.amountPaise : p.cashPaise;
  const candidates = p.customers.map((c) => c.id);
  return {
    id: nextDraftId("d", ctx.now),
    kind,
    customerId: candidates.length === 1 ? candidates[0] : null,
    candidates,
    newCustomerName: candidates.length ? null : p.newCustomerName,
    lines,
    cashPaise: cash ?? null,
    cashResolved: p.cashConfidence >= 0.75,
    altCashPaise: p.altCashPaise,
    transcripts: [ev.transcript],
    corrections: p.corrections,
    edits: 0,
    readbacks: 0,
    startedAt: ctx.now,
    source: ev.source,
    parser: ev.parser ?? "rules",
    stt: ev.stt ?? "none",
    minConfidence: p.confidence,
  };
}

function chipsFor(ctx: Ctx, d: Draft, p?: ParseResult): Chip[] {
  const chips: Chip[] = [];
  if (d.customerId) chips.push({ icon: "✓", text: custName(ctx, d.customerId, true), tone: "ok" });
  else if (d.newCustomerName) chips.push({ icon: "+", text: `Naya: ${d.newCustomerName}`, tone: "ok" });
  for (const c of p?.corrections ?? []) {
    if (c.kind === "qty") {
      const l = d.lines.find((x) => x.itemId === c.itemId);
      if (l) chips.push({ icon: "↺", text: `${formatQty(c.fromQtyMilli, l.unit)} → ${formatQty(c.toQtyMilli, l.unit)} ${l.speak}` });
    } else if (c.kind === "item") chips.push({ icon: "↺", text: `${c.fromText} → ${c.toText}` });
    else if (c.kind === "cash") chips.push({ icon: "↺", text: `${formatRupees(c.fromPaise)} → ${formatRupees(c.toPaise)} jama` });
    else if (c.kind === "merge") chips.push({ icon: "+", text: `${c.text} jod diya` });
  }
  const net = draftNetDelta(d);
  if (d.kind !== "CASH_SALE" && d.kind !== "UNDO") chips.push({ icon: "₹", text: `${formatRupees(net, { sign: true })} ${net >= 0 ? "udhaar" : "jama"}`, tone: "money" });
  if (d.kind === "CASH_SALE") chips.push({ icon: "₹", text: `${formatRupees(draftTotal(d))} nagad`, tone: "money" });
  return chips;
}

function commitEffects(ctx: Ctx, d: Draft): Effect[] {
  const effects: Effect[] = [];
  if (d.kind === "UNDO") return effects; // handled by caller
  const newItems: CatalogItem[] = [];
  const lines = d.lines.map((l) => {
    let itemId = l.itemId;
    if (!itemId) {
      itemId = `learned_${l.name.toLowerCase().replace(/[^a-z0-9]+/g, "_")}`;
      newItems.push({
        id: itemId, name: l.name, nameHi: l.name, speak: l.speak, aliases: [l.speak.toLowerCase()], unit: l.unit,
        pricePaise: l.unitPricePaise ?? 0, maxQtyMilli: 20000, learned: true,
      });
    }
    return { itemId, name: l.name, qtyMilli: l.qtyMilli, unit: l.unit, unitPricePaise: l.unitPricePaise ?? 0, amountPaise: l.amountPaise ?? 0 };
  });
  const itemsTotal = lines.reduce((s, l) => s + l.amountPaise, 0);
  const cash = d.kind === "CASH_SALE" ? itemsTotal : d.cashPaise ?? 0;
  const event: NewEvent = {
    customerId: d.customerId,
    kind: d.kind,
    lines,
    itemsTotalPaise: d.kind === "PAYMENT" ? 0 : itemsTotal,
    cashPaise: cash,
    netDeltaPaise: netDeltaFor(d.kind, itemsTotal, cash),
    transcript: d.transcripts.join(" ⏎ "),
    source: d.source,
    parser: d.parser,
    stt: d.stt,
    confidence: d.minConfidence,
    corrections: d.corrections,
    editsBeforeConfirm: d.edits,
    firstTryConfirm: d.edits === 0 && d.readbacks <= 1,
    speakToCommitMs: Math.max(0, ctx.now - d.startedAt),
  };
  effects.push({
    type: "commit",
    draftId: d.id,
    event,
    newCustomer: !d.customerId && d.newCustomerName ? { name: d.newCustomerName } : undefined,
    newItems,
  });
  return effects;
}

// ───────────────────────────── reducer ──────────────────────────────────────

export function reduce(state: MachineState, ev: MachineEvent, ctx: Ctx): { state: MachineState; effects: Effect[] } {
  const effects: Effect[] = [];
  const say = (parts: SpeechPart[]) => effects.push({ type: "say", parts });

  switch (ev.type) {
    case "RESET":
      return { state: { ...initialState, lastCommittedId: state.lastCommittedId }, effects };
    case "ACK":
      if (state.mode === "COMMITTED" || state.mode === "ERROR") return { state: { ...state, mode: "IDLE", error: null }, effects };
      return { state, effects };
    case "LISTEN_START":
      if (state.mode === "IDLE" || state.mode === "COMMITTED" || state.mode === "ERROR") return { state: { ...state, mode: "LISTENING", answer: null, error: null }, effects };
      return { state, effects };
    case "LISTEN_END":
      if (state.mode === "LISTENING") return { state: { ...state, mode: "IDLE" }, effects };
      return { state, effects };
    case "UNDO_REQUEST": {
      if (state.draft && state.mode !== "COMMITTED") return { state, effects };
      const target = lastReversible(ctx.events);
      if (!target) {
        const said = [{ text: "Wapas lene ke liye koi entry nahi hai." }];
        say(said);
        return { state: { ...state, mode: "IDLE", said }, effects };
      }
      const d: Draft = {
        id: nextDraftId("u", ctx.now), kind: "UNDO", customerId: target.customerId, candidates: [], newCustomerName: null,
        lines: [], cashPaise: null, cashResolved: true, undoTargetId: target.id, transcripts: [], corrections: [], edits: 0,
        readbacks: 0, startedAt: ctx.now, source: ev.source, parser: "rules", stt: "none", minConfidence: 1,
      };
      return { state: advance(state, d, ctx, effects), effects };
    }
    case "TAP_CANCEL":
      return cancel(state, effects);
    case "TAP_CONFIRM":
      if (state.mode === "CONFIRMING" && state.draft) return confirm(state, ctx, effects);
      if ((state.mode === "DISAMBIGUATING" || state.mode === "KEYPAD") && state.draft && state.question?.kind === "qty") {
        // accept current reading
        return answerQuestion(state, ctx, effects, { kind: "accept" });
      }
      return { state, effects };
    case "TAP_CHOICE":
      if (!state.draft || !state.question) return { state, effects };
      return answerQuestion(state, ctx, effects, { kind: "value", value: ev.value });
    case "UTTERANCE":
      return utterance(state, ev, ctx, effects);
  }
}

function cancel(state: MachineState, effects: Effect[]): { state: MachineState; effects: Effect[] } {
  if (!state.draft) return { state: { ...state, mode: "IDLE" }, effects };
  const said = [{ text: "Theek hai, cancel kar diya." }];
  effects.push({ type: "say", parts: said });
  return { state: { ...initialState, said, lastCommittedId: state.lastCommittedId }, effects };
}

function confirm(state: MachineState, ctx: Ctx, effects: Effect[]): { state: MachineState; effects: Effect[] } {
  const d = state.draft!;
  if (d.kind === "UNDO") {
    effects.push({ type: "commit", draftId: d.id, event: reversalPlaceholder(d), newItems: [] });
    const said = [{ text: "Entry wapas le li." }];
    effects.push({ type: "say", parts: said }, { type: "beat", chips: [{ icon: "↶", text: "Entry wapas", tone: "warn" }] });
    return { state: { ...initialState, mode: "COMMITTED", said, lastCommittedId: state.lastCommittedId }, effects };
  }
  effects.push(...commitEffects(ctx, d));
  const cust = d.customerId ? ctx.customers.find((c) => c.id === d.customerId) : undefined;
  const said = [{ text: `Save ho gaya.${cust?.waOptIn ? " WhatsApp parchi taiyaar." : ""}` }];
  effects.push({ type: "say", parts: said }, { type: "beat", chips: [{ icon: "✓", text: "Khata save", tone: "ok" }, ...chipsFor(ctx, d).filter((c) => c.tone === "money")] });
  return { state: { ...initialState, mode: "COMMITTED", said, lastCommittedId: d.id }, effects };
}

/** UNDO commits a reversal; the host resolves it with buildReversal(events, reversesId). */
function reversalPlaceholder(d: Draft): NewEvent {
  return {
    customerId: d.customerId, kind: "REVERSAL", lines: [], itemsTotalPaise: 0, cashPaise: 0, netDeltaPaise: 0, reversesId: d.undoTargetId,
    transcript: "", source: d.source, parser: "none", stt: "none", confidence: 1, corrections: [], editsBeforeConfirm: 0, firstTryConfirm: true, speakToCommitMs: 0,
  };
}

type Answer = { kind: "value"; value: string | number } | { kind: "parse"; p: ParseResult } | { kind: "accept" };

function answerQuestion(state: MachineState, ctx: Ctx, effects: Effect[], a: Answer): { state: MachineState; effects: Effect[] } {
  const q = state.question!;
  let d: Draft = { ...state.draft!, lines: state.draft!.lines.map((l) => ({ ...l })) };
  let ok = false;

  if (q.kind === "customer" || q.kind === "customer_missing") {
    let pick: string | null = null;
    const cands = q.kind === "customer" ? q.candidates : [];
    if (a.kind === "value") pick = String(a.value);
    else if (a.kind === "parse") {
      const p = a.p;
      if (p.localityNo !== null) pick = cands.find((id) => ctx.customers.find((c) => c.id === id)?.localityNo === p.localityNo) ?? null;
      if (!pick && p.ordinal) pick = cands[p.ordinal - 1] ?? null;
      if (!pick && p.numberAnswer !== null && cands.length) {
        const n = Math.round(p.numberAnswer / 1000);
        pick = cands.find((id) => ctx.customers.find((c) => c.id === id)?.localityNo === n) ?? cands[n - 1] ?? null;
      }
      if (!pick && p.customers.length === 1) pick = p.customers[0].id;
      if (!pick && p.customers.length > 1 && cands.length) pick = p.customers.find((c) => cands.includes(c.id))?.id ?? null;
      if (!pick && q.kind === "customer_missing") {
        if (/\b(nagad|cash)\b/.test(p.normalized) && d.kind === "CREDIT_SALE") {
          d.kind = "CASH_SALE";
          ok = true;
        } else if (p.newCustomerName || (p.normalized && p.intent !== "CANCEL" && p.normalized.split(" ").length <= 3 && !/\d/.test(p.normalized))) {
          d.newCustomerName = p.newCustomerName ?? titleCase(p.normalized);
          ok = true;
        }
      }
    }
    if (pick) {
      d.customerId = pick;
      d.candidates = [pick];
      ok = true;
    }
  } else if (q.kind === "price") {
    const idx = d.lines.findIndex((l) => l.key === q.lineKey);
    let price: number | null = null;
    let unit: Unit | null = null;
    if (a.kind === "value") price = Number(a.value);
    else if (a.kind === "parse") {
      price = a.p.amountPaise ?? (a.p.numberAnswer !== null ? Math.round(a.p.numberAnswer / 10) : null);
      unit = a.p.priceUnit;
    }
    if (idx >= 0 && price !== null && price > 0) {
      const l = d.lines[idx];
      d.lines[idx] = priceLine({ ...l, unit: unit ?? l.unit, unitPricePaise: price, resolved: true, confidence: 1 });
      ok = true;
    }
  } else if (q.kind === "qty") {
    const idx = d.lines.findIndex((l) => l.key === q.lineKey);
    let qty: number | null = null;
    if (a.kind === "accept") qty = d.lines[idx]?.qtyMilli ?? null;
    else if (a.kind === "value") qty = Number(a.value);
    else if (a.kind === "parse") {
      if (a.p.flags.includes("yes")) qty = d.lines[idx]?.qtyMilli ?? null;
      else if (a.p.lines.length && a.p.lines[0].qtyExplicit) qty = a.p.lines[0].qtyMilli;
      else if (a.p.numberAnswer !== null) {
        qty = a.p.numberAnswer;
        if (a.p.priceUnit === "kg" || a.p.priceUnit === "L") {
          // "paanch sau gram" etc. → already in base milli via lines; bare number with unit word
          const l = d.lines[idx];
          if (l && /gram|ml/.test(a.p.normalized)) qty = Math.round(a.p.numberAnswer / 1000);
        }
      } else if (a.p.ordinal && q.options[a.p.ordinal - 1] !== undefined) qty = q.options[a.p.ordinal - 1];
    }
    if (idx >= 0 && qty !== null && qty > 0) {
      const l = d.lines[idx];
      d.lines[idx] = priceLine({ ...l, prevQtyMilli: l.qtyMilli !== qty ? l.qtyMilli : l.prevQtyMilli, qtyMilli: qty, resolved: true, confidence: 1, altQtyMilli: undefined });
      if (l.qtyMilli !== qty) d.edits += 0; // clarification, not a user edit
      ok = true;
    }
  } else if (q.kind === "cash") {
    let cash: number | null = null;
    if (a.kind === "value") cash = Number(a.value);
    else if (a.kind === "accept") cash = d.cashPaise;
    else if (a.kind === "parse") {
      if (a.p.flags.includes("yes")) cash = d.cashPaise;
      else cash = a.p.amountPaise ?? (a.p.numberAnswer !== null ? Math.round(a.p.numberAnswer / 10) : null);
    }
    if (cash !== null && cash >= 0) {
      d.cashPaise = cash;
      d.cashResolved = true;
      ok = true;
    }
  }

  if (!ok) {
    const strikes = state.strikes + 1;
    if (strikes >= 2) {
      const said = [{ text: "Screen pe button daba dijiye, ya dobara boliye." }];
      effects.push({ type: "say", parts: said }, { type: "listen" });
      return { state: { ...state, mode: "KEYPAD", strikes, said }, effects };
    }
    const said = [{ text: "Samajh nahi aaya. " }, ...questionSpeech(ctx, d, q)];
    effects.push({ type: "say", parts: said }, { type: "listen" });
    return { state: { ...state, strikes, said }, effects };
  }
  effects.push({ type: "beat", chips: chipsFor(ctx, d) });
  return { state: advance(state, d, ctx, effects), effects };
}

function utterance(state: MachineState, ev: Extract<MachineEvent, { type: "UTTERANCE" }>, ctx: Ctx, effects: Effect[]): { state: MachineState; effects: Effect[] } {
  const p = ev.parse;
  const say = (parts: SpeechPart[]) => effects.push({ type: "say", parts });

  // Answers to an open question
  if ((state.mode === "DISAMBIGUATING" || state.mode === "ASK_PRICE" || state.mode === "KEYPAD") && state.draft && state.question) {
    if (p.intent === "CANCEL") return cancel(state, effects);
    const d = { ...state.draft, transcripts: [...state.draft.transcripts, ev.transcript] };
    return answerQuestion({ ...state, draft: d }, ctx, effects, { kind: "parse", p });
  }

  // Confirmation loop
  if (state.mode === "CONFIRMING" && state.draft) {
    const d0 = state.draft;
    switch (p.intent) {
      case "CONFIRM":
        return confirm(state, ctx, effects);
      case "CANCEL":
        return cancel(state, effects);
      case "EDIT_ADD":
      case "EDIT_QTY":
      case "EDIT_REMOVE": {
        if (d0.kind === "UNDO" || d0.kind === "PAYMENT") {
          if (d0.kind === "PAYMENT" && p.amountPaise !== null) {
            const d = { ...d0, cashPaise: p.amountPaise, edits: d0.edits + 1, transcripts: [...d0.transcripts, ev.transcript] };
            effects.push({ type: "beat", chips: chipsFor(ctx, d) });
            return { state: advance(state, d, ctx, effects), effects };
          }
          break;
        }
        let lines = d0.lines.map((l) => ({ ...l }));
        if (p.intent === "EDIT_REMOVE") lines = lines.filter((l) => !l.itemId || !p.removeItemIds.includes(l.itemId));
        for (const pl of p.intent === "EDIT_REMOVE" ? [] : p.lines) {
          const ex = lines.find((l) => l.itemId && l.itemId === pl.itemId);
          if (ex && p.intent === "EDIT_QTY") Object.assign(ex, priceLine({ ...ex, prevQtyMilli: ex.qtyMilli, qtyMilli: pl.qtyMilli, resolved: pl.confidence >= 0.75, confidence: pl.confidence }));
          else if (ex && p.intent === "EDIT_ADD") Object.assign(ex, priceLine({ ...ex, prevQtyMilli: ex.qtyMilli, qtyMilli: ex.qtyMilli + pl.qtyMilli }));
          else lines.push(toDraftLine(ctx, pl, []));
        }
        const d: Draft = {
          ...d0,
          lines,
          cashPaise: p.cashPaise !== null ? p.cashPaise : d0.cashPaise,
          edits: d0.edits + 1,
          transcripts: [...d0.transcripts, ev.transcript],
          corrections: [...d0.corrections, ...p.corrections],
        };
        if (!d.lines.length && d.kind !== "PAYMENT") return cancel(state, effects);
        effects.push({ type: "beat", chips: chipsFor(ctx, d, p) });
        return { state: advance(state, d, ctx, effects), effects };
      }
      default:
        break;
    }
    const said = [{ text: "Haan ya nahi boliye — ya badlaav boliye, jaise 'ek Maggi aur jodo'." }];
    say(said);
    effects.push({ type: "listen" });
    return { state: { ...state, said }, effects };
  }

  // IDLE / LISTENING / COMMITTED: new command
  const base: MachineState = { ...state, mode: "IDLE", answer: null, error: null };
  switch (p.intent) {
    case "CREDIT_SALE":
    case "CASH_SALE":
    case "PAYMENT": {
      const d = startDraft(ctx, p, ev);
      if (p.intent === "PAYMENT" && (d.cashPaise === null || d.cashPaise <= 0)) break;
      effects.push({ type: "beat", chips: chipsFor(ctx, d, p) });
      return { state: advance(base, d, ctx, effects), effects };
    }
    case "LOOKUP_BALANCE": {
      if (p.customers.length > 1) {
        const names = p.customers.map((c) => localityLabel(ctx, c.id) + " wale").join(" ya ");
        const said = [{ text: `Kaun se — ${names}? Gali bata ke dobara poochhiye.` }];
        say(said);
        return { state: { ...base, said }, effects };
      }
      const id = p.customers[0].id;
      const bal = balanceOf(ctx.events, id);
      const said: SpeechPart[] = [
        { text: `${custName(ctx, id)} ka baaki ${rupeesToHindi(bal)} hai.`, sensitive: true },
      ];
      say(said);
      return { state: { ...base, said, answer: { kind: "balance", customerId: id, balancePaise: bal } }, effects };
    }
    case "LOOKUP_DAY": {
      const s = dayStats(ctx.events, startOfDayTs(ctx.now));
      const said = [{ text: `Aaj ${intToHindi(s.bills)} bill. Udhaar ${rupeesToHindi(s.udhaarAddedPaise)}, nagad aaya ${rupeesToHindi(s.jamaPaise)}.` }];
      say(said);
      return { state: { ...base, said, answer: { kind: "day" } }, effects };
    }
    case "UNDO":
      return reduce(state, { type: "UNDO_REQUEST", source: ev.source }, ctx);
    case "PRIVACY_ON":
    case "PRIVACY_OFF": {
      const on = p.intent === "PRIVACY_ON";
      effects.push({ type: "privacy", on });
      const said = [{ text: on ? "Chupke mode chalu. Baaki ab sirf screen pe dikhega." : "Chupke mode band. Ab baaki bol ke bataungi." }];
      say(said);
      return { state: { ...base, said }, effects };
    }
    case "HELP": {
      const said = [{ text: "Aise boliye: 'Sunita ke khaate mein do kilo atta aur ek litre tel'. Ya: 'Ramesh ka baaki kitna hai'." }];
      say(said);
      return { state: { ...base, said, answer: { kind: "help" } }, effects };
    }
    default:
      break;
  }
  const said = [{ text: "Samajh nahi aaya — dobara boliye." }];
  say(said);
  return { state: { ...base, mode: "ERROR", said, error: p.normalized || "empty" }, effects };
}

function startOfDayTs(ts: number) {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}
