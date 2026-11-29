import type { ParseResult } from "@/lib/types";
import { parse, type ParseOptions } from "./parse";

/**
 * N-best consensus: a free, zero-key noise defence.
 *
 * Web Speech returns up to 3 alternatives per utterance. We parse every alternative; when they agree,
 * confidence rises; when they disagree on a money-critical slot (a quantity or the cash amount — e.g.
 * "do litre" vs "dus litre", "pachaas" vs "paanch sau"), the slot is flagged and the clarifying question
 * offers both readings. Disagreements are caught BEFORE money moves.
 */
export function parseNBest(alternatives: { transcript: string; confidence?: number }[], opts: ParseOptions): ParseResult {
  const alts = alternatives.filter((a) => a.transcript.trim());
  if (!alts.length) return parse("", opts);
  const parsed = alts.map((a) => parse(a.transcript, { ...opts, asrConfidence: normalizeConf(a.confidence) }));
  // primary = first alternative unless it failed and another succeeded
  let primaryIdx = 0;
  if (parsed[0].intent === "UNKNOWN") {
    const ok = parsed.findIndex((p) => p.intent !== "UNKNOWN");
    if (ok >= 0) primaryIdx = ok;
  }
  const primary = structuredClone(parsed[primaryIdx]);
  const others = parsed.filter((_, i) => i !== primaryIdx && parsed[i].intent === primary.intent);
  if (!others.length) return primary;

  for (const line of primary.lines) {
    const alt = new Set<number>();
    for (const o of others) {
      const m = o.lines.find((l) => l.itemId === line.itemId && l.text === line.text) ?? o.lines.find((l) => l.itemId && l.itemId === line.itemId);
      if (m && m.qtyMilli !== line.qtyMilli) alt.add(m.qtyMilli);
    }
    if (alt.size) {
      line.altQtyMilli = [...alt];
      line.confidence = Math.min(line.confidence, 0.55);
      line.reason = "nbest";
    } else if (others.every((o) => o.lines.some((l) => l.itemId === line.itemId && l.qtyMilli === line.qtyMilli))) {
      line.confidence = Math.min(1, line.confidence + 0.05);
    }
  }
  if (primary.cashPaise !== null) {
    const altCash = new Set<number>();
    for (const o of others) if (o.cashPaise !== null && o.cashPaise !== primary.cashPaise) altCash.add(o.cashPaise);
    if (altCash.size) {
      primary.altCashPaise = [...new Set([...(primary.altCashPaise ?? []), ...altCash])];
      primary.cashConfidence = Math.min(primary.cashConfidence, 0.55);
      primary.flags.push("nbest_cash");
    }
  }
  if (primary.intent === "PAYMENT" && primary.amountPaise !== null) {
    const altAmt = new Set<number>();
    for (const o of others) if (o.amountPaise !== null && o.amountPaise !== primary.amountPaise) altAmt.add(o.amountPaise);
    if (altAmt.size) {
      primary.altCashPaise = [...altAmt];
      primary.cashConfidence = 0.55;
      primary.flags.push("nbest_amount");
    }
  }
  if (primary.lines.some((l) => l.reason === "nbest")) primary.flags.push("nbest_qty");
  primary.confidence = Math.min(primary.confidence, ...primary.lines.map((l) => l.confidence), primary.cashConfidence);
  return primary;
}

function normalizeConf(c?: number): number {
  // Chrome often reports 0 for non-top alternatives; treat missing/zero as neutral
  if (c === undefined || c <= 0) return 0.9;
  return Math.max(0.5, Math.min(1, c + 0.15));
}
