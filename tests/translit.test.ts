import { describe, expect, it } from "vitest";
import { transliterate } from "@/lib/nlu/translit";
import { phoneticKey, phraseSimilarity } from "@/lib/nlu/phonetic";
import { normalize } from "@/lib/nlu/normalize";

describe("Devanagari → Latin", () => {
  const cases: Array<[string, string]> = [
    ["रमेश", "ramesh"], ["शर्मा", "sharmaa"], ["खाते", "khaate"], ["तेल", "tel"], ["किलो", "kilo"],
    ["पचास", "pachaas"], ["कितना", "kitnaa"], ["नमक", "namak"], ["दो", "do"], ["जमा", "jamaa"], ["आटा", "aataa"],
  ];
  for (const [d, l] of cases) it(`${d} → ${l}`, () => expect(transliterate(d)).toBe(l));
  it("handles nasalization", () => expect(phoneticKey(transliterate("नहीं"))).toBe("nahi"));
  it("Devanagari digits", () => expect(transliterate("२ किलो")).toBe("2 kilo"));
  it("passes Latin through", () => expect(transliterate("do kilo atta")).toBe("do kilo atta"));
});

describe("phonetic matching", () => {
  it("folds common ASR spelling variants", () => {
    expect(phoneticKey("Aashirvaad")).toBe(phoneticKey("ashirvad"));
    expect(phoneticKey("cheeni")).toBe(phoneticKey("chini"));
    expect(phoneticKey("nahin")).toBe(phoneticKey("nahi"));
    expect(phoneticKey("rupaye")).toBe(phoneticKey("rupay"));
  });
  it("similar brands score high, different items low", () => {
    expect(phraseSimilarity("ashirwad atta", "aashirvaad atta")).toBeGreaterThan(0.9);
    expect(phraseSimilarity("haldiram", "haldi")).toBeLessThan(0.87);
    expect(phraseSimilarity("tel", "dal")).toBe(0);
  });
});

describe("normalize", () => {
  it("rupee symbol and units", () => {
    expect(normalize("₹50 jama")).toBe("50 rupaye jama");
    expect(normalize("2kg atta")).toBe("2 kg atta");
  });
  it("dashes become clause marks", () => expect(normalize("ek litre tel — nahi, do litre")).toBe("ek litre tel , nahi , do litre"));
  it("canonicalizes verb phrases", () => expect(normalize("Haan, bhej do")).toBe("haan , bhejdo"));
});
