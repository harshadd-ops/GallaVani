import { describe, expect, it } from "vitest";
import { formatQty, formatRupees, lineAmountPaise } from "@/lib/ledger/money";
import { balanceOf, buildReversal, dayStats, lastReversible, LedgerError, netDeltaFor, type LedgerEvent, type NewEvent } from "@/lib/ledger/ledger";
import { receiptText, todayHisaabText } from "@/lib/ledger/receipt";

describe("integer money", () => {
  it("prices fractional quantities in integer paise with half-up rounding", () => {
    expect(lineAmountPaise(2000, 5500)).toBe(11000); // 2 kg × ₹55
    expect(lineAmountPaise(2500, 4400)).toBe(11000); // 2.5 kg × ₹44
    expect(lineAmountPaise(250, 48000)).toBe(12000); // 250 g × ₹480/kg
    expect(lineAmountPaise(333, 1001)).toBe(333); // 333.333 → 333
    expect(lineAmountPaise(1, 500)).toBe(1); // 0.5 → 1 (half up)
  });
  it("formats Indian rupees", () => {
    expect(formatRupees(35000)).toBe("₹350");
    expect(formatRupees(12345678)).toBe("₹1,23,456.78");
    expect(formatRupees(-5000)).toBe("−₹50");
    expect(formatRupees(5000, { sign: true })).toBe("+₹50");
  });
  it("formats quantities", () => {
    expect(formatQty(2500, "kg")).toBe("2.5 kg");
    expect(formatQty(250, "kg")).toBe("250 g");
    expect(formatQty(3000, "pack")).toBe("3 pkt");
  });
});

let seq = 0;
function ev(e: Partial<NewEvent> & Pick<NewEvent, "kind">, at = Date.now()): LedgerEvent {
  const items = e.itemsTotalPaise ?? 0;
  const cash = e.cashPaise ?? 0;
  return {
    id: `e${++seq}`, createdAt: at, customerId: "c1", lines: [], itemsTotalPaise: items, cashPaise: cash,
    netDeltaPaise: e.netDeltaPaise ?? netDeltaFor(e.kind, items, cash), transcript: "", source: "voice", parser: "rules", stt: "webspeech",
    confidence: 1, corrections: [], editsBeforeConfirm: 0, firstTryConfirm: true, speakToCommitMs: 4000, ...e,
  } as LedgerEvent;
}

describe("event-sourced ledger", () => {
  it("derives balances from events", () => {
    const events = [ev({ kind: "OPENING", itemsTotalPaise: 42000 }), ev({ kind: "CREDIT_SALE", itemsTotalPaise: 40000, cashPaise: 5000 }), ev({ kind: "PAYMENT", cashPaise: 10000 })];
    expect(balanceOf(events, "c1")).toBe(42000 + 35000 - 10000);
  });
  it("reversal exactly negates its target and cannot repeat", () => {
    const sale = ev({ kind: "CREDIT_SALE", itemsTotalPaise: 40000, cashPaise: 5000 });
    const events: LedgerEvent[] = [ev({ kind: "OPENING", itemsTotalPaise: 0 }), sale];
    const rev = buildReversal(events, sale.id, "voice");
    expect(rev.netDeltaPaise).toBe(-35000);
    const after = [...events, { ...rev, id: "r1", createdAt: Date.now() } as LedgerEvent];
    expect(balanceOf(after, "c1")).toBe(0);
    expect(() => buildReversal(after, sale.id, "voice")).toThrow(LedgerError);
    expect(() => buildReversal(after, "r1", "voice")).toThrow(LedgerError);
    expect(lastReversible(after)?.id ?? null).toBe(null);
  });
  it("never reverses an opening balance", () => {
    const o = ev({ kind: "OPENING", itemsTotalPaise: 100 });
    expect(() => buildReversal([o], o.id, "voice")).toThrow(LedgerError);
  });
  it("computes day stats and zero-edit rate", () => {
    const events = [
      ev({ kind: "CREDIT_SALE", itemsTotalPaise: 40000, cashPaise: 5000 }),
      ev({ kind: "CREDIT_SALE", itemsTotalPaise: 10000, firstTryConfirm: false }),
      ev({ kind: "PAYMENT", cashPaise: 2000 }),
    ];
    const s = dayStats(events, 0);
    expect(s.bills).toBe(2);
    expect(s.udhaarAddedPaise).toBe(45000);
    expect(s.jamaPaise).toBe(7000);
    expect(s.zeroEditRate).toBe(67);
  });
  it("reversals cleanly negate mixed credit sale udhaar and cash in day stats", () => {
    const sale = ev({ kind: "CREDIT_SALE", itemsTotalPaise: 40000, cashPaise: 5000 });
    const rev = { ...buildReversal([sale], sale.id, "tap"), id: "rev1", createdAt: Date.now() } as LedgerEvent;
    const s = dayStats([sale, rev], 0);
    expect(s.bills).toBe(0);
    expect(s.udhaarAddedPaise).toBe(0);
    expect(s.jamaPaise).toBe(0);
  });
  it("formats today's hisaab text with shop profile and active entries only", () => {
    const now = Date.now();
    const opening = ev({ kind: "OPENING", itemsTotalPaise: 42000 }, now);
    const sale = ev({ kind: "CREDIT_SALE", itemsTotalPaise: 40000, cashPaise: 5000 }, now);
    const revTarget = ev({ kind: "PAYMENT", cashPaise: 10000 }, now);
    const rev = { ...buildReversal([revTarget], revTarget.id, "tap"), id: "rev_h", createdAt: now } as LedgerEvent;
    const events = [opening, sale, revTarget, rev];
    const txt = todayHisaabText(
      events,
      [{ id: "c1", name: "Ramesh Sharma", locality: "Gali 2", aliases: ["ramesh"], waOptIn: true }],
      dayStats(events, 0),
      { shopName: "Sharma Kirana", ownerName: "Rajesh Sharma", phone: "+91 98201 44120", address: "Gali 2" },
      0,
    );
    expect(txt).toContain("Sharma Kirana — Aaj ka Hisaab");
    expect(txt).toContain("Maalik: Rajesh Sharma");
    expect(txt).toContain("Udhaar diya : ₹350");
    expect(txt).toContain("Ramesh Sharma (Gali 2)");
    expect(txt).toContain("AAJ KI ENTRIES (1):");
  });
  it("formats payment receipt without duplicate jama lines and includes shop profile + UPI", () => {
    const pay = ev({ kind: "PAYMENT", cashPaise: 10000 });
    const txt = receiptText(
      pay,
      { id: "c1", name: "Sunita Devi", locality: "Gali 1", aliases: ["sunita"], waOptIn: true },
      8000,
      { shopName: "Sharma Kirana", upiId: "sharma@upi" },
    );
    expect(txt).toContain("*Sharma Kirana*");
    expect(txt).toContain("Jama mila: ₹100");
    expect(txt).not.toContain("Jama (nagad):");
    expect(txt).toContain("UPI: sharma@upi");
  });
});
