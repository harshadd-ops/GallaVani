import { parse } from "@/lib/nlu/parse";
import { SEED_CATALOG, SEED_CUSTOMERS } from "@/lib/data/seed";
import type { ParseResult } from "@/lib/types";
import type { Case } from "./corpus";
import { perturb } from "./perturb";

/**
 * Scoring. "billExact" = everything that moves money is right (intent, customer, every item+qty, cash/amount).
 * "flagged" = the engine would ask a question before saving (confidence < 0.75, ambiguity, unknown intent).
 * "safe" = right, or wrong-but-flagged. A "silent error" is wrong AND unflagged — it would reach read-back
 * without a question (the read-back + undo remain as last defences, but we count it as a failure).
 */

export interface CaseResult {
  id: string;
  cat: string;
  text: string;
  ok: boolean;
  intentOk: boolean;
  flagged: boolean;
  silentError: boolean;
  got: string;
  latencyMs: number;
}

const sameSet = (a: string[], b: string[]) => a.length === b.length && [...a].sort().join("|") === [...b].sort().join("|");

export function isFlagged(p: ParseResult): boolean {
  return p.intent === "UNKNOWN" || p.confidence < 0.75 || p.customers.length > 1 || p.lines.some((l) => !l.itemId || l.confidence < 0.75) || p.cashConfidence < 0.75;
}

export function scoreCase(c: Case, textOverride?: string): CaseResult {
  const p = parse(textOverride ?? c.text, { catalog: SEED_CATALOG, customers: SEED_CUSTOMERS, state: c.state ?? "IDLE" });
  const e = c.expect;
  const intentOk = p.intent === e.intent;
  let ok = intentOk;
  if (e.customers) ok &&= sameSet(p.customers.map((x) => x.id), e.customers);
  if (e.newCustomer) ok &&= p.newCustomerName === e.newCustomer;
  if (e.lines) {
    const got = p.lines.map((l) => `${l.itemId}:${l.qtyMilli}`);
    const want = e.lines.map(([id, q]) => `${id}:${q}`);
    ok &&= sameSet(got, want);
  }
  if (e.cash !== undefined) ok &&= p.cashPaise === e.cash;
  if (e.amount !== undefined) ok &&= p.amountPaise === e.amount;
  if (e.locality !== undefined) ok &&= p.localityNo === e.locality;
  if (e.ordinal !== undefined) ok &&= p.ordinal === e.ordinal;
  if (e.number !== undefined) ok &&= p.numberAnswer === e.number;
  const flagged = isFlagged(p);
  if (e.clarify) ok &&= flagged;
  const moneyIntent = ["CREDIT_SALE", "CASH_SALE", "PAYMENT"].includes(p.intent);
  return {
    id: c.id,
    cat: c.cat,
    text: textOverride ?? c.text,
    ok,
    intentOk,
    flagged,
    silentError: !ok && moneyIntent && !flagged,
    got: `${p.intent} ${p.customers.map((x) => x.id).join("/")} ${p.lines.map((l) => `${l.itemId}:${l.qtyMilli}`).join(",")} cash=${p.cashPaise} amt=${p.amountPaise}`,
    latencyMs: p.latencyMs,
  };
}

export interface Report {
  total: number;
  billExact: number;
  intentAcc: number;
  safeFailure: number; // of the wrong ones, % that were flagged (or harmless non-money)
  silentErrors: number;
  p50: number;
  p95: number;
  byCat: Array<{ cat: string; n: number; ok: number }>;
  failures: CaseResult[];
  noise: Array<{ level: number; billExact: number; safeFailure: number; n: number }>;
}

function pct(a: number, b: number) {
  return b ? Math.round((a / b) * 1000) / 10 : 100;
}

export function runEval(corpus: Case[], levels = [0, 0.1, 0.2, 0.3]): Report {
  // warm-up (JIT + alias caches) so latency reflects steady state
  for (let i = 0; i < 3; i++) scoreCase(corpus[0]);
  const results = corpus.map((c) => scoreCase(c));
  const lat = results.map((r) => r.latencyMs).sort((a, b) => a - b);
  const wrong = results.filter((r) => !r.ok);
  const byCatMap = new Map<string, { n: number; ok: number }>();
  for (const r of results) {
    const m = byCatMap.get(r.cat) ?? { n: 0, ok: 0 };
    m.n++;
    if (r.ok) m.ok++;
    byCatMap.set(r.cat, m);
  }
  const noise = levels.map((level) => {
    const moneyCases = corpus.filter((c) => ["CREDIT_SALE", "CASH_SALE", "PAYMENT"].includes(c.expect.intent) && !c.state);
    let exact = 0;
    let wrongN = 0;
    let safeN = 0;
    moneyCases.forEach((c, i) => {
      const pt = perturb(c.text, level, 1000 + i * 7 + Math.round(level * 100));
      const r = scoreCase(c, pt.text);
      // if a number was genuinely changed, the only correct behaviour is to flag it
      const right = pt.numberChanged ? false : r.ok;
      if (right) exact++;
      else {
        wrongN++;
        if (r.flagged || !["CREDIT_SALE", "CASH_SALE", "PAYMENT"].includes(r.got.split(" ")[0])) safeN++;
      }
    });
    return { level, n: moneyCases.length, billExact: pct(exact, moneyCases.length), safeFailure: pct(safeN, wrongN) };
  });
  return {
    total: results.length,
    billExact: pct(results.filter((r) => r.ok).length, results.length),
    intentAcc: pct(results.filter((r) => r.intentOk).length, results.length),
    safeFailure: pct(wrong.filter((r) => !r.silentError).length, wrong.length),
    silentErrors: results.filter((r) => r.silentError).length,
    p50: lat[Math.floor(lat.length * 0.5)] ?? 0,
    p95: lat[Math.floor(lat.length * 0.95)] ?? 0,
    byCat: [...byCatMap.entries()].map(([cat, v]) => ({ cat, ...v })),
    failures: wrong,
    noise,
  };
}
