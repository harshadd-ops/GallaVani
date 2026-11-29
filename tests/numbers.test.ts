import { describe, expect, it } from "vitest";
import { parseNumberAt } from "@/lib/nlu/numbers";
import { intToHindi, qtyToHindi, rupeesToHindi } from "@/lib/nlu/hindi-words";

const n = (s: string) => parseNumberAt(s.split(" "), 0)?.milli ?? null;

describe("Hindi/Hinglish number grammar", () => {
  const cases: Array<[string, number]> = [
    ["ek", 1000], ["do", 2000], ["teen", 3000], ["chaar", 4000], ["paanch", 5000], ["das", 10000], ["dus", 10000],
    ["gyarah", 11000], ["bees", 20000], ["pachchis", 25000], ["unnis", 19000], ["pachaas", 50000], ["pachpan", 55000],
    ["saath", 60000], ["assi", 80000], ["nabbe", 90000], ["ninyanve", 99000],
    ["sau", 100000], ["ek sau", 100000], ["do sau", 200000], ["paanch sau", 500000], ["do sau pachaas", 250000],
    ["ek sau bees", 120000], ["ek hazaar", 1000000], ["ek hazaar do sau", 1200000], ["dhai sau", 250000], ["dedh hazaar", 1500000],
    ["pau", 250], ["paav", 250], ["aadha", 500], ["pauna", 750], ["dedh", 1500], ["dhai", 2500],
    ["sawa do", 2250], ["saadhe teen", 3500], ["paune do", 1750], ["sawa sau", 125000], ["saadhe teen sau", 350000],
    ["2", 2000], ["2.5", 2500], ["250", 250000], ["1/2", 500], ["half", 500], ["two", 2000], ["fifty", 50000],
  ];
  for (const [s, v] of cases) it(`${s} → ${v / 1000}`, () => expect(n(s)).toBe(v));

  it("does not concatenate two bare numbers", () => {
    expect(parseNumberAt(["do", "teen"], 0)).toEqual({ milli: 2000, consumed: 1, hadFraction: false });
  });
  it("standalone sawa means 1.25", () => expect(n("sawa kilo")).toBe(1250));
  it("returns null on non-numbers", () => expect(n("atta")).toBeNull());
});

describe("numbers → spoken Hindi", () => {
  it("integers", () => {
    expect(intToHindi(350)).toBe("teen sau pachaas");
    expect(intToHindi(110)).toBe("ek sau das");
    expect(intToHindi(1250)).toBe("ek hazaar do sau pachaas");
    expect(intToHindi(42)).toBe("bayaalees");
    expect(intToHindi(150000)).toBe("ek laakh pachaas hazaar");
  });
  it("rupees", () => {
    expect(rupeesToHindi(35000)).toBe("teen sau pachaas rupaye");
    expect(rupeesToHindi(1050)).toBe("das rupaye pachaas paise");
    expect(rupeesToHindi(0)).toBe("shunya rupaye");
  });
  it("fractional quantities", () => {
    expect(qtyToHindi(2500, "kg")).toBe("dhai kilo");
    expect(qtyToHindi(1500, "kg")).toBe("dedh kilo");
    expect(qtyToHindi(500, "L")).toBe("aadha litre");
    expect(qtyToHindi(250, "kg")).toBe("pau kilo");
    expect(qtyToHindi(3500, "kg")).toBe("saadhe teen kilo");
    expect(qtyToHindi(2250, "kg")).toBe("sawa do kilo");
    expect(qtyToHindi(3000, "pack")).toBe("teen packet");
  });
});
