import { describe, expect, it } from "vitest";
import { initialState, reduce, type Ctx, type MachineState, type Effect } from "@/lib/machine/counter";
import { parse } from "@/lib/nlu/parse";
import { SEED_CATALOG, SEED_CUSTOMERS, SEED_OPENING } from "@/lib/data/seed";
import { netDeltaFor, type LedgerEvent } from "@/lib/ledger/ledger";

const opening: LedgerEvent[] = Object.entries(SEED_OPENING).map(([cid, p], i) => ({
  id: `o${i}`, createdAt: 0, customerId: cid, kind: "OPENING", lines: [], itemsTotalPaise: p, cashPaise: 0, netDeltaPaise: netDeltaFor("OPENING", p, 0),
  transcript: "", source: "seed", parser: "none", stt: "none", confidence: 1, corrections: [], editsBeforeConfirm: 0, firstTryConfirm: true, speakToCommitMs: 0,
}));
const ctx: Ctx = { catalog: SEED_CATALOG, customers: SEED_CUSTOMERS, events: opening, now: 1_000_000 };

function say(state: MachineState, text: string): { state: MachineState; effects: Effect[] } {
  const stateCtx = state.mode === "CONFIRMING" ? "CONFIRMING" : state.mode === "ASK_PRICE" ? "ASK_PRICE" : state.mode === "DISAMBIGUATING" || state.mode === "KEYPAD" ? "DISAMBIGUATING" : "IDLE";
  const p = parse(text, { catalog: SEED_CATALOG, customers: SEED_CUSTOMERS, state: stateCtx, draftItemIds: state.draft?.lines.map((l) => l.itemId!).filter(Boolean) });
  return reduce(state, { type: "UTTERANCE", parse: p, transcript: text, source: "voice", stt: "webspeech" }, ctx);
}
const spoken = (effects: Effect[]) => effects.filter((e) => e.type === "say").map((e) => (e.type === "say" ? e.parts.map((p) => p.text).join(" ") : "")).join(" | ");

describe("hero flow: correction + duplicate customer + confirm", () => {
  it("asks which Ramesh, then reads back the corrected bill, then commits", () => {
    let r = say(initialState, "Ramesh Sharma ke khaate mein do kilo Aashirvaad atta, ek litre Fortune tel — nahi, do litre tel — aur pachaas rupaye nagad jama");
    expect(r.state.mode).toBe("DISAMBIGUATING");
    expect(r.state.question?.kind).toBe("customer");
    expect(spoken(r.effects)).toContain("Gali do wale ya Gali paanch wale");
    expect(r.state.draft?.lines.map((l) => [l.itemId, l.qtyMilli, l.amountPaise])).toEqual([["atta", 2000, 11000], ["oil", 2000, 29000]]);

    r = say(r.state, "Gali do wale");
    expect(r.state.mode).toBe("CONFIRMING");
    expect(r.state.draft?.customerId).toBe("c-ramesh-2");
    const rb = spoken(r.effects);
    expect(rb).toContain("ek sau das rupaye");
    expect(rb).toContain("do sau nabbe rupaye");
    expect(rb).toContain("pachaas rupaye jama");
    expect(rb).toContain("Naya baaki teen sau pachaas rupaye");

    r = say(r.state, "Haan, bhej do");
    expect(r.state.mode).toBe("COMMITTED");
    const commit = r.effects.find((e) => e.type === "commit");
    expect(commit && commit.type === "commit" ? commit.event.netDeltaPaise : null).toBe(35000);
    expect(commit && commit.type === "commit" ? commit.event.firstTryConfirm : null).toBe(true);
  });
});

describe("other flows", () => {
  it("payment with balance read-back marked sensitive", () => {
    const r = say(initialState, "Sunita Devi ne sau rupaye diye");
    expect(r.state.mode).toBe("CONFIRMING");
    const parts = r.effects.flatMap((e) => (e.type === "say" ? e.parts : []));
    expect(parts.find((p) => p.text.includes("Naya baaki"))?.sensitive).toBe(true);
    expect(parts.map((p) => p.text).join(" ")).toContain("assi rupaye");
  });
  it("unknown item asks for a price, learns it, then confirms", () => {
    let r = say(initialState, "Sunita ko ek packet Haldiram bhujia");
    expect(r.state.mode).toBe("ASK_PRICE");
    r = say(r.state, "pachpan rupaye");
    expect(r.state.mode).toBe("CONFIRMING");
    expect(r.state.draft?.lines[0].amountPaise).toBe(5500);
    r = say(r.state, "haan");
    const commit = r.effects.find((e) => e.type === "commit");
    expect(commit && commit.type === "commit" ? commit.newItems.length : 0).toBe(1);
  });
  it("edit during confirmation re-reads and counts as an edit", () => {
    let r = say(initialState, "Arif ke khaate mein do kilo atta");
    expect(r.state.mode).toBe("CONFIRMING");
    r = say(r.state, "ek Maggi aur jodo");
    expect(r.state.mode).toBe("CONFIRMING");
    expect(r.state.draft?.lines.length).toBe(2);
    r = say(r.state, "atta hatao");
    expect(r.state.draft?.lines.map((l) => l.itemId)).toEqual(["maggi"]);
    r = say(r.state, "haan");
    const commit = r.effects.find((e) => e.type === "commit");
    expect(commit && commit.type === "commit" ? commit.event.firstTryConfirm : null).toBe(false);
  });
  it("cancel aborts without committing", () => {
    let r = say(initialState, "Arif ko teen Maggi");
    r = say(r.state, "nahi, cancel karo");
    expect(r.state.mode).toBe("IDLE");
    expect(r.effects.some((e) => e.type === "commit")).toBe(false);
  });
  it("two failed answers fall back to the keypad", () => {
    let r = say(initialState, "Ramesh ko do Maggi");
    expect(r.state.question?.kind).toBe("customer");
    r = say(r.state, "kuch bhi");
    expect(r.state.mode).toBe("DISAMBIGUATING");
    r = say(r.state, "kya bola");
    expect(r.state.mode).toBe("KEYPAD");
    r = reduce(r.state, { type: "TAP_CHOICE", value: "c-ramesh-5" }, ctx);
    expect(r.state.mode).toBe("CONFIRMING");
  });
  it("lookup balance answers with a card", () => {
    const r = say(initialState, "Ramesh gali paanch ka baaki kitna hai");
    expect(r.state.answer).toEqual({ kind: "balance", customerId: "c-ramesh-5", balancePaise: 42000 });
  });
  it("cash sale without customer", () => {
    let r = say(initialState, "do Parle G aur ek Maggi nagad");
    expect(r.state.mode).toBe("CONFIRMING");
    expect(r.state.draft?.kind).toBe("CASH_SALE");
    r = say(r.state, "theek hai");
    const commit = r.effects.find((e) => e.type === "commit");
    expect(commit && commit.type === "commit" ? commit.event.netDeltaPaise : null).toBe(0);
  });
  it("new customer is created on commit", () => {
    let r = say(initialState, "Raju ke khaate mein do kilo atta");
    expect(r.state.mode).toBe("CONFIRMING");
    r = say(r.state, "haan");
    const commit = r.effects.find((e) => e.type === "commit");
    expect(commit && commit.type === "commit" ? commit.newCustomer?.name : null).toBe("Raju");
  });
  it("N-best style qty question offers both readings and accepts an answer", () => {
    const p = parse("Sunita ko do litre tel", { catalog: SEED_CATALOG, customers: SEED_CUSTOMERS });
    p.lines[0].altQtyMilli = [10000];
    p.lines[0].confidence = 0.55;
    let r = reduce(initialState, { type: "UTTERANCE", parse: p, transcript: "x", source: "voice" }, ctx);
    expect(r.state.question?.kind).toBe("qty");
    expect(spoken(r.effects)).toContain("do litre ya das litre");
    r = say(r.state, "do");
    expect(r.state.mode).toBe("CONFIRMING");
    expect(r.state.draft?.lines[0].qtyMilli).toBe(2000);
  });
});
