import type { Correction, Unit } from "@/lib/types";

/**
 * Append-only, event-sourced ledger. Balances are DERIVED (Σ netDelta), never stored or mutated.
 * Undo = a REVERSAL event that exactly negates its target. Events are never edited or deleted
 * (except a DPDP customer erasure, which removes that customer's events entirely on request).
 */

export type EventKind = "OPENING" | "CREDIT_SALE" | "CASH_SALE" | "PAYMENT" | "REVERSAL";
export type InputSource = "voice" | "dictation" | "typed" | "chip" | "tour" | "tap" | "seed";

export interface LedgerLine {
  itemId: string | null;
  name: string;
  qtyMilli: number;
  unit: Unit;
  unitPricePaise: number;
  amountPaise: number;
}

export interface LedgerEvent {
  id: string;
  customerId: string | null;
  kind: EventKind;
  lines: LedgerLine[];
  itemsTotalPaise: number;
  cashPaise: number;
  /** + increases udhaar (customer owes more), − decreases it */
  netDeltaPaise: number;
  reversesId?: string;
  transcript: string;
  source: InputSource;
  parser: "rules" | "rules+ai" | "none";
  stt: "webspeech" | "sarvam" | "none";
  confidence: number;
  corrections: Correction[];
  editsBeforeConfirm: number;
  firstTryConfirm: boolean;
  speakToCommitMs: number;
  createdAt: number;
}

export type NewEvent = Omit<LedgerEvent, "id" | "createdAt">;

let counter = 0;
export function newId(prefix = "ev"): string {
  counter = (counter + 1) % 1e6;
  return `${prefix}_${Date.now().toString(36)}${counter.toString(36).padStart(3, "0")}${Math.random().toString(36).slice(2, 6)}`;
}

export function netDeltaFor(kind: EventKind, itemsTotalPaise: number, cashPaise: number): number {
  switch (kind) {
    case "CREDIT_SALE":
      return itemsTotalPaise - cashPaise;
    case "CASH_SALE":
      return 0;
    case "PAYMENT":
      return -cashPaise;
    case "OPENING":
      return itemsTotalPaise;
    default:
      return 0;
  }
}

export function balanceOf(events: LedgerEvent[], customerId: string): number {
  let b = 0;
  for (const e of events) if (e.customerId === customerId) b += e.netDeltaPaise;
  return b;
}

export function balances(events: LedgerEvent[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const e of events) if (e.customerId) m.set(e.customerId, (m.get(e.customerId) ?? 0) + e.netDeltaPaise);
  return m;
}

export function isReversed(events: LedgerEvent[], id: string): boolean {
  return events.some((e) => e.kind === "REVERSAL" && e.reversesId === id);
}

/** Most recent event that can still be undone (not opening, not a reversal, not already reversed). */
export function lastReversible(events: LedgerEvent[]): LedgerEvent | null {
  for (let i = events.length - 1; i >= 0; i--) {
    const e = events[i];
    if (e.kind === "OPENING" || e.kind === "REVERSAL") continue;
    if (isReversed(events, e.id)) continue;
    return e;
  }
  return null;
}

export class LedgerError extends Error {}

export function buildReversal(events: LedgerEvent[], targetId: string, source: InputSource): NewEvent {
  const target = events.find((e) => e.id === targetId);
  if (!target) throw new LedgerError("target not found");
  if (target.kind === "REVERSAL") throw new LedgerError("cannot reverse a reversal");
  if (target.kind === "OPENING") throw new LedgerError("cannot reverse an opening balance");
  if (isReversed(events, targetId)) throw new LedgerError("already reversed");
  return {
    customerId: target.customerId,
    kind: "REVERSAL",
    lines: target.lines.map((l) => ({ ...l, qtyMilli: -l.qtyMilli, amountPaise: -l.amountPaise })),
    itemsTotalPaise: -target.itemsTotalPaise,
    cashPaise: -target.cashPaise,
    netDeltaPaise: -target.netDeltaPaise,
    reversesId: targetId,
    transcript: "",
    source,
    parser: "none",
    stt: "none",
    confidence: 1,
    corrections: [],
    editsBeforeConfirm: 0,
    firstTryConfirm: true,
    speakToCommitMs: 0,
  };
}

export function startOfDay(ts = Date.now()): number {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export interface DayStats {
  bills: number;
  udhaarAddedPaise: number; // new credit given today (net of reversals)
  jamaPaise: number; // cash received today (payments + cash in sales)
  cashSalesPaise: number;
  voiceBills: number;
  zeroEditRate: number | null; // % of voice/dictation bills confirmed on first read-back
  medianSpeakToCommitMs: number | null;
}

export function dayStats(events: LedgerEvent[], since = startOfDay()): DayStats {
  const today = events.filter((e) => e.createdAt >= since && e.kind !== "OPENING");
  let udhaar = 0;
  let jama = 0;
  let cashSales = 0;
  let bills = 0;
  const byId = new Map(events.map((e) => [e.id, e]));
  for (const e of today) {
    const kind = e.kind === "REVERSAL" ? byId.get(e.reversesId ?? "")?.kind : e.kind;
    const sign = e.kind === "REVERSAL" ? -1 : 1;
    // reversal events already carry negated totals, so add them as-is
    if (kind === "CREDIT_SALE") {
      udhaar += e.itemsTotalPaise;
      jama += e.cashPaise;
      bills += sign;
    } else if (kind === "PAYMENT") {
      jama += e.cashPaise;
    } else if (kind === "CASH_SALE") {
      cashSales += e.itemsTotalPaise;
      jama += e.cashPaise;
      bills += sign;
    }
  }
  const spoken = today.filter((e) => (e.source === "voice" || e.source === "dictation" || e.source === "chip" || e.source === "tour") && e.kind !== "REVERSAL" && !isReversed(events, e.id));
  const firstTry = spoken.filter((e) => e.firstTryConfirm).length;
  const times = spoken.map((e) => e.speakToCommitMs).filter((x) => x > 0).sort((a, b) => a - b);
  return {
    bills: Math.max(0, bills),
    udhaarAddedPaise: udhaar,
    jamaPaise: jama,
    cashSalesPaise: cashSales,
    voiceBills: spoken.length,
    zeroEditRate: spoken.length ? Math.round((firstTry / spoken.length) * 100) : null,
    medianSpeakToCommitMs: times.length ? times[Math.floor(times.length / 2)] : null,
  };
}
