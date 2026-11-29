import { describe, expect, it } from "vitest";
import { CORPUS } from "@/eval/corpus";
import { runEval } from "@/eval/score";

describe("golden Hinglish corpus (CI gate)", () => {
  const r = runEval(CORPUS, [0, 0.2]);
  it("has a meaningful corpus", () => expect(r.total).toBeGreaterThanOrEqual(150));
  it("bill-exact ≥ 95% on the clean corpus", () => expect(r.billExact).toBeGreaterThanOrEqual(95));
  it("no silent money errors on the clean corpus", () => expect(r.silentErrors).toBe(0));
  it("parser p95 latency under 25 ms", () => expect(r.p95).toBeLessThan(25));
});
