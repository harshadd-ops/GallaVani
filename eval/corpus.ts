import type { Intent, ParseContext } from "@/lib/types";
import { SEED_CATALOG } from "@/lib/data/seed";

/**
 * GallaVani golden Hinglish corpus. Each case states the exact money-relevant outcome expected.
 * Hand-written cases cover the real counter phenomena; a seeded template generator adds breadth.
 * Customer ids: c-ramesh-2, c-ramesh-5 (two "Ramesh Sharma"s), c-sunita, c-arif.
 */

export interface Expect {
  intent: Intent;
  customers?: string[]; // exact candidate set (order-insensitive)
  newCustomer?: string;
  lines?: Array<[string | null, number]>; // [itemId, qtyMilli], order-insensitive
  cash?: number | null; // paise
  amount?: number | null; // paise (payments / price answers)
  locality?: number;
  ordinal?: number;
  number?: number; // milli
  clarify?: boolean; // the engine MUST flag this for a question (confidence < 0.75)
}

export interface Case {
  id: string;
  cat: string;
  text: string;
  state?: ParseContext;
  expect: Expect;
}

const R = ["c-ramesh-2", "c-ramesh-5"];
const S = ["c-sunita"];
const A = ["c-arif"];
const R2 = ["c-ramesh-2"];
const R5 = ["c-ramesh-5"];

const HAND: Array<[string, string, Expect, ParseContext?]> = [
  // basic credit
  ["basic_credit", "Sunita ke khaate mein do kilo atta", { intent: "CREDIT_SALE", customers: S, lines: [["atta", 2000]] }],
  ["basic_credit", "Arif ko teen Maggi aur ek Parle G", { intent: "CREDIT_SALE", customers: A, lines: [["maggi", 3000], ["parleg", 1000]] }],
  ["basic_credit", "Sunita Devi ke naam ek litre tel likho", { intent: "CREDIT_SALE", customers: S, lines: [["oil", 1000]] }],
  ["basic_credit", "Arif bhai ke khaate mein paanch kilo chawal", { intent: "CREDIT_SALE", customers: A, lines: [["rice", 5000]] }],
  ["basic_credit", "Sunita ko do packet doodh aur ek Surf", { intent: "CREDIT_SALE", customers: S, lines: [["milk", 2000], ["surf", 1000]] }],
  ["basic_credit", "Mohd Arif ke khate me ek darjan ande", { intent: "CREDIT_SALE", customers: A, lines: [["eggs", 1000]] }],
  ["basic_credit", "Sunita didi ko ek Colgate aur do Lux sabun", { intent: "CREDIT_SALE", customers: S, lines: [["paste", 1000], ["soap", 2000]] }],
  ["basic_credit", "Arif ke khaate mein ek kilo besan aur do kilo poha", { intent: "CREDIT_SALE", customers: A, lines: [["besan", 1000], ["poha", 2000]] }],
  ["basic_credit", "Ramesh gali paanch ke khaate mein do kilo chini", { intent: "CREDIT_SALE", customers: R5, lines: [["sugar", 2000]] }],
  ["basic_credit", "Ramesh Sharma gali do ko ek Amul butter", { intent: "CREDIT_SALE", customers: R2, lines: [["butter", 1000]] }],
  ["basic_credit", "Sunita ke khaate mein ek namak aur ek haldi", { intent: "CREDIT_SALE", customers: S, lines: [["salt", 1000], ["haldi", 1000]] }],
  ["basic_credit", "Arif ko chaar Parle G", { intent: "CREDIT_SALE", customers: A, lines: [["parleg", 4000]] }],
  ["basic_credit", "Sunita ko das Maggi", { intent: "CREDIT_SALE", customers: S, lines: [["maggi", 10000]] }],
  ["basic_credit", "Arif ke khaate mein ek kilo toor dal", { intent: "CREDIT_SALE", customers: A, lines: [["dal", 1000]] }],
  ["basic_credit", "Sunita ko dus packet Parle G aur paanch Maggi", { intent: "CREDIT_SALE", customers: S, lines: [["parleg", 10000], ["maggi", 5000]] }],
  ["basic_credit", "atta do kilo aur tel ek litre, Sunita ke khaate mein", { intent: "CREDIT_SALE", customers: S, lines: [["atta", 2000], ["oil", 1000]] }],
  // fractions & units
  ["fractions", "Sunita ko dhai kilo chini", { intent: "CREDIT_SALE", customers: S, lines: [["sugar", 2500]] }],
  ["fractions", "Arif ko dedh kilo atta", { intent: "CREDIT_SALE", customers: A, lines: [["atta", 1500]] }],
  ["fractions", "Sunita ko pau kilo chai patti", { intent: "CREDIT_SALE", customers: S, lines: [["tea", 250]] }],
  ["fractions", "Arif ko aadha kilo dal", { intent: "CREDIT_SALE", customers: A, lines: [["dal", 500]] }],
  ["fractions", "Sunita ko sawa kilo poha", { intent: "CREDIT_SALE", customers: S, lines: [["poha", 1250]] }],
  ["fractions", "Arif ko saadhe teen kilo chawal", { intent: "CREDIT_SALE", customers: A, lines: [["rice", 3500]] }],
  ["fractions", "Sunita ko paune do kilo besan", { intent: "CREDIT_SALE", customers: S, lines: [["besan", 1750]] }],
  ["fractions", "Arif ko aadha litre tel", { intent: "CREDIT_SALE", customers: A, lines: [["oil", 500]] }],
  ["fractions", "Sunita ko paanch sau gram dal", { intent: "CREDIT_SALE", customers: S, lines: [["dal", 500]] }],
  ["fractions", "Arif ko do sau pachaas gram chai patti", { intent: "CREDIT_SALE", customers: A, lines: [["tea", 250]] }],
  ["fractions", "Sunita ko sawa do kilo atta", { intent: "CREDIT_SALE", customers: S, lines: [["atta", 2250]] }],
  ["fractions", "Arif ko 2.5 kg chini", { intent: "CREDIT_SALE", customers: A, lines: [["sugar", 2500]] }],
  ["fractions", "Sunita ko 500 ml tel", { intent: "CREDIT_SALE", customers: S, lines: [["oil", 500]] }],
  ["fractions", "Arif ko chhe ande", { intent: "CREDIT_SALE", customers: A, lines: [["eggs", 500]] }],
  ["fractions", "Sunita ko baara ande", { intent: "CREDIT_SALE", customers: S, lines: [["eggs", 1000]] }],
  ["fractions", "Arif ko dhai sau gram besan", { intent: "CREDIT_SALE", customers: A, lines: [["besan", 250]] }],
  // self-corrections
  ["self_correction", "Ramesh Sharma ke khaate mein do kilo Aashirvaad atta, ek litre Fortune tel — nahi, do litre tel — aur pachaas rupaye nagad jama", { intent: "CREDIT_SALE", customers: R, lines: [["atta", 2000], ["oil", 2000]], cash: 5000 }],
  ["self_correction", "Sunita ko do Maggi nahi teen Maggi", { intent: "CREDIT_SALE", customers: S, lines: [["maggi", 3000]] }],
  ["self_correction", "Arif ko ek kilo chini nahi besan", { intent: "CREDIT_SALE", customers: A, lines: [["besan", 1000]] }],
  ["self_correction", "Sunita ko ek nahi do kilo atta", { intent: "CREDIT_SALE", customers: S, lines: [["atta", 2000]] }],
  ["self_correction", "Arif ko teen litre tel, sorry, do litre tel", { intent: "CREDIT_SALE", customers: A, lines: [["oil", 2000]] }],
  ["self_correction", "Sunita ko do kilo chawal matlab teen kilo chawal", { intent: "CREDIT_SALE", customers: S, lines: [["rice", 3000]] }],
  ["self_correction", "Arif ko ek packet doodh galat do packet doodh", { intent: "CREDIT_SALE", customers: A, lines: [["milk", 2000]] }],
  ["self_correction", "Sunita ko paanch Maggi nahi chaar", { intent: "CREDIT_SALE", customers: S, lines: [["maggi", 4000]] }],
  ["self_correction", "Arif ko do kilo atta aur ek kilo chini, nahi, ek kilo besan", { intent: "CREDIT_SALE", customers: A, lines: [["atta", 2000], ["besan", 1000]] }],
  ["self_correction", "Sunita ko ek Surf, I mean do Surf", { intent: "CREDIT_SALE", customers: S, lines: [["surf", 2000]] }],
  ["self_correction", "pachaas nahi sau rupaye jama, Sunita", { intent: "PAYMENT", customers: S, amount: 10000 }],
  ["self_correction", "Arif ko ek kilo dal balki do kilo dal", { intent: "CREDIT_SALE", customers: A, lines: [["dal", 2000]] }],
  ["self_correction", "Sunita ko do Maggi aur ek Maggi", { intent: "CREDIT_SALE", customers: S, lines: [["maggi", 3000]] }],
  ["self_correction", "Arif ko teen kilo, nahi nahi, do kilo poha", { intent: "CREDIT_SALE", customers: A, lines: [["poha", 2000]] }],
  // payments
  ["payment", "Sunita Devi ne sau rupaye diye", { intent: "PAYMENT", customers: S, amount: 10000 }],
  ["payment", "Arif ne paanch sau rupaye jama kiye", { intent: "PAYMENT", customers: A, amount: 50000 }],
  ["payment", "Ramesh gali paanch ne do sau rupaye diye", { intent: "PAYMENT", customers: R5, amount: 20000 }],
  ["payment", "Sunita ke khaate mein pachaas rupaye jama", { intent: "PAYMENT", customers: S, amount: 5000 }],
  ["payment", "Arif bhai ne ek hazaar rupaye de diye", { intent: "PAYMENT", customers: A, amount: 100000 }],
  ["payment", "Sunita ne dedh sau rupaye cash diye", { intent: "PAYMENT", customers: S, amount: 15000 }],
  ["payment", "Arif ne saadhe teen sau rupaye jama kiye", { intent: "PAYMENT", customers: A, amount: 35000 }],
  ["payment", "₹250 jama Sunita", { intent: "PAYMENT", customers: S, amount: 25000 }],
  ["payment", "Ramesh ne 300 rupaye diye", { intent: "PAYMENT", customers: R, amount: 30000, clarify: true }],
  ["payment", "Arif ne UPI se do sau bees rupaye bheje", { intent: "PAYMENT", customers: A, amount: 22000 }],
  // mixed sale + part payment
  ["mixed_pay", "Sunita ko do kilo atta aur pachaas rupaye nagad jama", { intent: "CREDIT_SALE", customers: S, lines: [["atta", 2000]], cash: 5000 }],
  ["mixed_pay", "Arif ko ek litre tel, sau rupaye jama", { intent: "CREDIT_SALE", customers: A, lines: [["oil", 1000]], cash: 10000 }],
  ["mixed_pay", "Ramesh gali do ke khaate mein teen Maggi aur bees rupaye jama", { intent: "CREDIT_SALE", customers: R2, lines: [["maggi", 3000]], cash: 2000 }],
  ["mixed_pay", "Sunita ko ek kilo dal aur dhai sau gram chai patti, sau rupaye nagad diye", { intent: "CREDIT_SALE", customers: S, lines: [["dal", 1000], ["tea", 250]], cash: 10000 }],
  ["mixed_pay", "Arif ko do kilo chini, nagad pachaas", { intent: "CREDIT_SALE", customers: A, lines: [["sugar", 2000]], cash: 5000 }],
  // amount-based purchase
  ["amount_based", "Sunita ko bees rupaye ki chini", { intent: "CREDIT_SALE", customers: S, lines: [["sugar", 455]] }],
  ["amount_based", "Arif ko pachaas rupaye ka tel", { intent: "CREDIT_SALE", customers: A, lines: [["oil", 345]] }],
  // lookups
  ["lookup", "Sunita ka baaki kitna hai", { intent: "LOOKUP_BALANCE", customers: S }],
  ["lookup", "Ramesh gali paanch ka hisaab batao", { intent: "LOOKUP_BALANCE", customers: R5 }],
  ["lookup", "Arif ka kitna udhaar hai", { intent: "LOOKUP_BALANCE", customers: A }],
  ["lookup", "Ramesh ka baaki kitna", { intent: "LOOKUP_BALANCE", customers: R, clarify: true }],
  ["lookup", "aaj ka kul udhaar kitna hua", { intent: "LOOKUP_DAY" }],
  ["lookup", "aaj ki bikri batao", { intent: "LOOKUP_DAY" }],
  ["lookup", "aaj ka hisaab", { intent: "LOOKUP_DAY" }],
  // undo
  ["undo", "pichli entry cancel karo", { intent: "UNDO" }],
  ["undo", "last wala bill hatao", { intent: "UNDO" }],
  ["undo", "undo", { intent: "UNDO" }],
  // cash sale
  ["cash_sale", "do Parle G aur ek Maggi nagad", { intent: "CASH_SALE", lines: [["parleg", 2000], ["maggi", 1000]] }],
  ["cash_sale", "ek packet doodh", { intent: "CASH_SALE", lines: [["milk", 1000]] }],
  ["cash_sale", "teen Lux sabun cash mein", { intent: "CASH_SALE", lines: [["soap", 3000]] }],
  // new customer
  ["new_customer", "Raju ke khaate mein do kilo atta", { intent: "CREDIT_SALE", newCustomer: "Raju", lines: [["atta", 2000]] }],
  ["new_customer", "Pinky ke khaate mein ek Maggi", { intent: "CREDIT_SALE", newCustomer: "Pinky", lines: [["maggi", 1000]] }],
  // Devanagari (Chrome hi-IN output)
  ["devanagari", "सुनीता के खाते में दो किलो आटा", { intent: "CREDIT_SALE", customers: S, lines: [["atta", 2000]] }],
  ["devanagari", "आरिफ को तीन मैगी और एक पारले जी", { intent: "CREDIT_SALE", customers: A, lines: [["maggi", 3000], ["parleg", 1000]] }],
  ["devanagari", "सुनीता देवी ने सौ रुपये दिए", { intent: "PAYMENT", customers: S, amount: 10000 }],
  ["devanagari", "रमेश गली पांच का बाकी कितना है", { intent: "LOOKUP_BALANCE", customers: R5 }],
  ["devanagari", "आज का हिसाब बताओ", { intent: "LOOKUP_DAY" }],
  ["devanagari", "अरिफ को ढाई किलो चीनी और आधा किलो दाल", { intent: "CREDIT_SALE", customers: A, lines: [["sugar", 2500], ["dal", 500]] }],
  ["devanagari", "सुनीता को दो किलो आटा, नहीं, तीन किलो आटा", { intent: "CREDIT_SALE", customers: S, lines: [["atta", 3000]] }],
  ["devanagari", "रमेश शर्मा के खाते में दो किलो आटा और एक लीटर तेल नहीं दो लीटर तेल और पचास रुपये नकद जमा", { intent: "CREDIT_SALE", customers: R, lines: [["atta", 2000], ["oil", 2000]], cash: 5000 }],
  ["devanagari", "आरिफ को डेढ़ किलो बेसन", { intent: "CREDIT_SALE", customers: A, lines: [["besan", 1500]] }],
  ["devanagari", "सुनीता को पाव किलो चाय पत्ती", { intent: "CREDIT_SALE", customers: S, lines: [["tea", 250]] }],
  // ASR misspellings
  ["asr_misspellings", "Sunita ko do kilo ata aur ek litar forchun tel", { intent: "CREDIT_SALE", customers: S, lines: [["atta", 2000], ["oil", 1000]] }],
  ["asr_misspellings", "Arif ko teen magi aur ek parle ji", { intent: "CREDIT_SALE", customers: A, lines: [["maggi", 3000], ["parleg", 1000]] }],
  ["asr_misspellings", "Suneeta ke khate me do kilo cheeni", { intent: "CREDIT_SALE", customers: S, lines: [["sugar", 2000]] }],
  ["asr_misspellings", "Aarif ko ek kilo toor daal", { intent: "CREDIT_SALE", customers: A, lines: [["dal", 1000]] }],
  ["asr_misspellings", "Sunita ko do kilo ashirwad aata", { intent: "CREDIT_SALE", customers: S, lines: [["atta", 2000]] }],
  ["asr_misspellings", "Arif ko ek packet amul dudh", { intent: "CREDIT_SALE", customers: A, lines: [["milk", 1000]] }],
  ["asr_misspellings", "Sunita ko ek kilo basmati chaawal", { intent: "CREDIT_SALE", customers: S, lines: [["rice", 1000]] }],
  ["asr_misspellings", "Arif ko do sarf excel", { intent: "CREDIT_SALE", customers: A, lines: [["surf", 2000]] }],
  ["asr_misspellings", "Sunita ko ek kilo shakkar", { intent: "CREDIT_SALE", customers: S, lines: [["sugar", 1000]] }],
  ["asr_misspellings", "Arif ko do kolgate", { intent: "CREDIT_SALE", customers: A, lines: [["paste", 2000]] }],
  ["asr_misspellings", "Sunita ke khaatey mein do kilo aashirvad atta", { intent: "CREDIT_SALE", customers: S, lines: [["atta", 2000]] }],
  // filler-heavy
  ["filler_heavy", "umm bhaiya Sunita ke khaate mein accha do kilo atta likh do", { intent: "CREDIT_SALE", customers: S, lines: [["atta", 2000]] }],
  ["filler_heavy", "haan toh Arif ko, teen Maggi dena", { intent: "CREDIT_SALE", customers: A, lines: [["maggi", 3000]] }],
  ["filler_heavy", "accha ji Sunita didi ko do packet doodh dena please", { intent: "CREDIT_SALE", customers: S, lines: [["milk", 2000]] }],
  ["filler_heavy", "bhai sahab woh Arif ke khaate mein na, ek kilo chini daal do", { intent: "CREDIT_SALE", customers: A, lines: [["sugar", 1000]] }],
  // must ask (safety)
  ["must_clarify", "Sunita ko ek packet atta", { intent: "CREDIT_SALE", customers: S, lines: [["atta", 1000]], clarify: true }],
  ["must_clarify", "Arif ko pachaas kilo tel", { intent: "CREDIT_SALE", customers: A, lines: [["oil", 50000]], clarify: true }],
  ["must_clarify", "Ramesh ko do Maggi", { intent: "CREDIT_SALE", customers: R, lines: [["maggi", 2000]], clarify: true }],
  ["must_clarify", "Sunita ko ek packet Haldiram bhujia", { intent: "CREDIT_SALE", customers: S, lines: [[null, 1000]], clarify: true }],
  ["must_clarify", "Arif ko do Maggi aur paanch hazaar rupaye jama", { intent: "CREDIT_SALE", customers: A, lines: [["maggi", 2000]], cash: 500000, clarify: true }],
  ["must_clarify", "Arif ko sau kilo chini", { intent: "CREDIT_SALE", customers: A, lines: [["sugar", 100000]], clarify: true }],
  ["negative", "kuch nahi bas aise hi", { intent: "UNKNOWN" }],
  ["negative", "aaj mausam accha hai", { intent: "UNKNOWN" }],
  // confirmation state
  ["confirm_state", "haan bhej do", { intent: "CONFIRM" }, "CONFIRMING"],
  ["confirm_state", "theek hai save karo", { intent: "CONFIRM" }, "CONFIRMING"],
  ["confirm_state", "haan ji", { intent: "CONFIRM" }, "CONFIRMING"],
  ["confirm_state", "ok", { intent: "CONFIRM" }, "CONFIRMING"],
  ["confirm_state", "nahi cancel karo", { intent: "CANCEL" }, "CONFIRMING"],
  ["confirm_state", "rehne do", { intent: "CANCEL" }, "CONFIRMING"],
  ["confirm_state", "ek Maggi aur jodo", { intent: "EDIT_ADD", lines: [["maggi", 1000]] }, "CONFIRMING"],
  ["confirm_state", "atta hatao", { intent: "EDIT_REMOVE" }, "CONFIRMING"],
  ["confirm_state", "tel teen litre karo", { intent: "EDIT_QTY", lines: [["oil", 3000]] }, "CONFIRMING"],
  ["confirm_state", "do Parle G bhi daal do", { intent: "EDIT_ADD", lines: [["parleg", 2000]] }, "CONFIRMING"],
  // disambiguation answers
  ["disambig_state", "gali do wale", { intent: "DISAMBIG_ANSWER", locality: 2 }, "DISAMBIGUATING"],
  ["disambig_state", "gali paanch", { intent: "DISAMBIG_ANSWER", locality: 5 }, "DISAMBIGUATING"],
  ["disambig_state", "pehla wala", { intent: "DISAMBIG_ANSWER", ordinal: 1 }, "DISAMBIGUATING"],
  ["disambig_state", "doosre wale", { intent: "DISAMBIG_ANSWER", ordinal: 2 }, "DISAMBIGUATING"],
  ["disambig_state", "do litre", { intent: "DISAMBIG_ANSWER", number: 2000 }, "DISAMBIGUATING"],
  ["disambig_state", "dus", { intent: "DISAMBIG_ANSWER", number: 10000 }, "DISAMBIGUATING"],
  ["disambig_state", "haan", { intent: "DISAMBIG_ANSWER" }, "DISAMBIGUATING"],
  // price answers
  ["price_state", "pachpan rupaye", { intent: "NEW_ITEM_PRICE", amount: 5500 }, "ASK_PRICE"],
  ["price_state", "saath rupaye kilo", { intent: "NEW_ITEM_PRICE", amount: 6000 }, "ASK_PRICE"],
  ["price_state", "bees rupaye packet", { intent: "NEW_ITEM_PRICE", amount: 2000 }, "ASK_PRICE"],
  ["price_state", "dedh sau", { intent: "NEW_ITEM_PRICE", amount: 15000 }, "ASK_PRICE"],
];

// ── seeded template generator for breadth ─────────────────────────────────────
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

const CUSTS: Array<[string, string[]]> = [
  ["Sunita", S], ["Sunita Devi", S], ["Arif", A], ["Arif bhai", A], ["Ramesh gali do", R2], ["Ramesh gali paanch", R5], ["Mohd Arif", A],
];
const QTY_WHOLE: Array<[string, number]> = [["ek", 1000], ["do", 2000], ["teen", 3000], ["chaar", 4000], ["paanch", 5000], ["chhe", 6000]];
const QTY_FRAC: Array<[string, number]> = [["dedh", 1500], ["dhai", 2500], ["aadha", 500], ["sawa", 1250], ["saadhe teen", 3500], ["pau", 250]];
const UNIT_WORD: Record<string, string> = { kg: "kilo", L: "litre", pack: "packet", pc: "", dozen: "darjan" };

function generated(n: number): Case[] {
  const r = rng(20261130);
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
  const items = SEED_CATALOG.filter((i) => i.id !== "eggs");
  const out: Case[] = [];
  for (let k = 0; k < n; k++) {
    const [cName, cIds] = pick(CUSTS);
    const nItems = r() < 0.55 ? 1 : 2;
    const chosen = [pick(items)];
    if (nItems === 2) {
      let b = pick(items);
      while (b.id === chosen[0].id) b = pick(items);
      chosen.push(b);
    }
    const parts: string[] = [];
    const lines: Array<[string, number]> = [];
    for (const it of chosen) {
      const loose = it.unit === "kg" || it.unit === "L";
      const [qw, qm] = loose && r() < 0.45 ? pick(QTY_FRAC) : pick(QTY_WHOLE);
      if (qm > it.maxQtyMilli) continue;
      const alias = pick(it.aliases.filter((a) => !/[ऀ-ॿ]/.test(a)));
      parts.push(`${qw} ${UNIT_WORD[it.unit]} ${alias}`.replace(/\s+/g, " "));
      lines.push([it.id, qm]);
    }
    if (!lines.length) continue;
    const template = pick([
      (c: string, p: string) => `${c} ke khaate mein ${p}`,
      (c: string, p: string) => `${c} ko ${p}`,
      (c: string, p: string) => `${c} ke naam ${p} likh do`,
      (c: string, p: string) => `${p}, ${c} ke khaate mein`,
    ]);
    const withCash = r() < 0.25;
    const cashRs = withCash ? pick([20, 50, 100, 200]) : 0;
    const cashWords: Record<number, string> = { 20: "bees", 50: "pachaas", 100: "sau", 200: "do sau" };
    let text = template(cName, parts.join(" aur "));
    if (withCash) text += ` aur ${cashWords[cashRs]} rupaye jama`;
    out.push({ id: `gen-${k}`, cat: "generated", text, expect: { intent: "CREDIT_SALE", customers: cIds, lines, cash: withCash ? cashRs * 100 : undefined } });
  }
  return out;
}

export const CORPUS: Case[] = [
  ...HAND.map(([cat, text, expect, state], i) => ({ id: `h-${String(i + 1).padStart(3, "0")}`, cat, text, state, expect })),
  ...generated(70),
];
