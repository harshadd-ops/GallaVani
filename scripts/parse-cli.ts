import { parse } from "../lib/nlu/parse";
import { SEED_CATALOG, SEED_CUSTOMERS } from "../lib/data/seed";
const ctx = { catalog: SEED_CATALOG, customers: SEED_CUSTOMERS };
const s = process.argv.slice(2);
const state = (process.env.STATE as any) || "IDLE";
for (const u of s) {
  const r = parse(u, { ...ctx, state });
  console.log("\n>>", u, "\n  norm:", r.normalized);
  console.log("  intent:", r.intent, "cust:", JSON.stringify(r.customers), "loc:", r.localityNo, "new:", r.newCustomerName);
  console.log("  lines:", JSON.stringify(r.lines.map(l => [l.itemId, l.text, l.qtyMilli, +l.confidence.toFixed(2), l.reason])));
  console.log("  cash:", r.cashPaise, "amt:", r.amountPaise, "corr:", JSON.stringify(r.corrections), "flags:", r.flags, "ord:", r.ordinal, "num:", r.numberAnswer, "conf:", r.confidence.toFixed(2), r.latencyMs+"ms");
}
