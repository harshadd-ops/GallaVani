import type { Unit } from "@/lib/types";
import { phoneticKey } from "./phonetic";

/**
 * Closed-class Hinglish vocabulary for the kirana counter. Words are matched by phonetic key, so
 * spelling variants from ASR ("nahin/nahi/nahee", "rupaye/rupay/rupees") collapse automatically.
 */

export type WordClass =
  | "RUPEE"
  | "REPAIR"
  | "CONN"
  | "PAY"
  | "CREDIT"
  | "POSTP"
  | "CONFIRM"
  | "CANCEL"
  | "UNDO_OBJ"
  | "UNDO_ACT"
  | "LOOKUP"
  | "DAY"
  | "DAY_WHAT"
  | "ADD"
  | "REMOVE"
  | "SET"
  | "NEW"
  | "CUSTOMER_WORD"
  | "LOCALITY"
  | "ORDINAL"
  | "PRIVACY"
  | "LOUD"
  | "HELP"
  | "STOP";

const RAW: Record<WordClass, string[]> = {
  RUPEE: ["rupaye", "rupay", "rupee", "rupees", "rupaiya", "rupiya", "rupya", "rupaya", "rs", "inr", "₹", "rupe", "rupayon", "rupye", "rupaiye", "rupaye", "rupiye"],
  REPAIR: ["nahi", "nahin", "nahee", "nai", "matlab", "sorry", "galat", "balki", "balke", "nope", "ulta"],
  CONN: ["aur", "or", "and", "phir", "fir", "plus", "tatha", ","],
  PAY: ["jama", "nagad", "naqad", "nakad", "cash", "diye", "diya", "die", "diyaa", "chukaye", "chukaya", "chuka", "paid", "pay", "mile", "mila", "lautaye", "lautaya", "advance", "online", "upi", "gpay", "phonepe", "paytm"],
  CREDIT: ["khaate", "khata", "khate", "khaata", "khaatey", "udhaar", "udhar", "udhari", "likho", "likh", "likhdo", "likhna", "likhiye", "account", "credit", "naam", "hisaab"],
  POSTP: ["ke", "ka", "ki", "ko", "ne", "kaa", "kee", "se"],
  CONFIRM: ["haan", "ha", "han", "haanji", "hanji", "haa", "yes", "yeah", "ok", "okay", "theek", "thik", "sahi", "save", "bhej", "bhejo", "bhejdo", "pakka", "confirm", "done", "bilkul", "chalega", "kardo", "karo", "dijiye", "ji"],
  CANCEL: ["cancel", "rehnedo", "ruko", "ruk", "chhodo", "chodo", "matkaro", "band", "no", "nako", "mat", "radd", "nahi", "nahin"],
  UNDO_OBJ: ["pichla", "pichli", "pichhla", "pichhli", "pichle", "last", "aakhri", "akhri", "previous", "abhi", "wala", "wali", "entry", "bill"],
  UNDO_ACT: ["undo", "wapas", "vapas", "mitao", "mita", "delete", "hatao", "cancel", "radd"],
  LOOKUP: ["kitna", "kitne", "kitni", "kitana", "batao", "bataiye", "batayiye", "bata", "dikhao", "dikha", "balance", "baaki", "baki", "bakaya", "baqi", "hisaab", "hisab", "how", "much", "kya", "bacha", "bache"],
  DAY: ["aaj", "aj", "today", "aajka", "aajki"],
  DAY_WHAT: ["bikri", "bikree", "sale", "sales", "udhaar", "udhar", "jama", "hisaab", "hisab", "total", "kul", "collection", "kamai", "galla", "dhanda"],
  ADD: ["jodo", "jod", "add", "daalo", "dalo", "daaldo", "badhao", "bhi", "extra", "ekaur"],
  REMOVE: ["hatao", "hata", "hatado", "nikalo", "nikal", "nikaldo", "remove", "kaato", "kaat", "minus", "hataiye", "matdo", "nahichahiye"],
  SET: ["karo", "kar", "kardo", "change", "badlo", "badal", "karna", "kariye", "set"],
  NEW: ["naya", "nayi", "naye", "new"],
  CUSTOMER_WORD: ["customer", "grahak", "graahak", "party"],
  LOCALITY: ["gali", "gully", "gulli", "street", "mohalla", "lane", "galli"],
  ORDINAL: ["pehla", "pehle", "pahla", "pahle", "pehli", "first", "doosra", "dusra", "doosre", "dusre", "doosri", "dusri", "second", "teesra", "tisra", "teesre", "third"],
  PRIVACY: ["chupke", "chupchap", "private", "privacy", "quiet", "dheere", "chup"],
  LOUD: ["zor", "jor", "loud", "awaaz", "awaz", "bolke"],
  HELP: ["madad", "help", "kaise", "samjhao"],
  STOP: [
    "umm", "um", "uh", "hmm", "accha", "acha", "achha", "toh", "to", "ab", "bhai", "bhaiya", "bhaiyya", "sir", "madam", "didi", "please",
    "wala", "wale", "wali", "waale", "par", "pe", "liye", "chahiye", "dena", "de", "do", "diye", "hai", "hain", "tha", "the", "thi", "ho", "gaya", "gaye", "gayi",
    "mein", "me", "men", "main", "bhi", "sab", "saara", "saare", "hua", "hue", "raha", "rahe", "rahi", "number", "nambar", "no", "jo", "ye", "yeh", "woh", "vo",
    "ek", "minute", "zara", "jara", "bas", "aap", "aapka", "mera", "meri", "humara", "unka", "unki", "uska", "uski", "is", "us", "isko", "usko", "the",
    "sahab", "seth", "ji", "lo", "le", "lena", "lijiye", "dijiye", "diijiye", "aaya", "aayi", "gya", "hogaya", "bolo", "boliye", "ki", "kya",
  ],
};

const CLASS_BY_KEY = new Map<string, Set<WordClass>>();
for (const [cls, words] of Object.entries(RAW) as [WordClass, string[]][]) {
  for (const w of words) {
    const k = w === "," || w === "₹" ? w : phoneticKey(w);
    if (!CLASS_BY_KEY.has(k)) CLASS_BY_KEY.set(k, new Set());
    CLASS_BY_KEY.get(k)!.add(cls);
  }
}

export function classesOf(token: string): Set<WordClass> {
  const k = token === "," || token === "₹" ? token : phoneticKey(token);
  return CLASS_BY_KEY.get(k) ?? new Set();
}

export function isClass(token: string, cls: WordClass): boolean {
  return classesOf(token).has(cls);
}

/** Units: spoken word → canonical unit, plus how one spoken unit converts to the canonical base. */
export interface SpokenUnit {
  dim: "mass" | "volume" | "count";
  unit: Unit;
  /** milli of canonical unit per 1 spoken unit (kilo=1000, gram=1, litre=1000, ml=1, packet=1000, dozen=1000) */
  perOne: number;
}

const UNIT_RAW: Array<[string[], SpokenUnit]> = [
  [["kilo", "kg", "kilogram", "kgs", "kile", "kila"], { dim: "mass", unit: "kg", perOne: 1000 }],
  [["gram", "gm", "grams", "gms", "g", "graam"], { dim: "mass", unit: "kg", perOne: 1 }],
  [["litre", "liter", "ltr", "l", "litar", "leetar", "lit", "litres", "liters"], { dim: "volume", unit: "L", perOne: 1000 }],
  [["ml", "millilitre", "mililitar"], { dim: "volume", unit: "L", perOne: 1 }],
  [["packet", "pack", "paket", "paketa", "packets", "pkt", "pouch", "dabba", "dibba", "box", "bottle", "botal", "bag", "thaili"], { dim: "count", unit: "pack", perOne: 1000 }],
  [["piece", "pieces", "pc", "pcs", "peece", "nag", "adad", "tikki", "tube"], { dim: "count", unit: "pc", perOne: 1000 }],
  [["dozen", "darjan", "darzan", "dazan", "dozan"], { dim: "count", unit: "dozen", perOne: 1000 }],
];
const UNIT_BY_KEY = new Map<string, SpokenUnit>();
for (const [words, u] of UNIT_RAW) for (const w of words) UNIT_BY_KEY.set(phoneticKey(w), u);

export function unitOf(token: string): SpokenUnit | null {
  return UNIT_BY_KEY.get(phoneticKey(token)) ?? null;
}

export function dimOf(unit: Unit): "mass" | "volume" | "count" {
  return unit === "kg" ? "mass" : unit === "L" ? "volume" : "count";
}

export const ORDINAL_VALUE: Record<string, number> = {};
for (const w of ["pehla", "pehle", "pahla", "pahle", "pehli", "first"]) ORDINAL_VALUE[phoneticKey(w)] = 1;
for (const w of ["doosra", "dusra", "doosre", "dusre", "doosri", "dusri", "second"]) ORDINAL_VALUE[phoneticKey(w)] = 2;
for (const w of ["teesra", "tisra", "teesre", "third"]) ORDINAL_VALUE[phoneticKey(w)] = 3;

/** Multi-word phrases canonicalized before tokenization (order matters: longest first). */
export const PHRASES: Array<[RegExp, string]> = [
  [/\bi mean\b/g, " matlab "],
  [/\bnahi nahi\b|\bnahin nahin\b/g, " nahi "],
  [/\b(de|kar|bhej|jod|hata|nikal|likh|rehne|mat|daal|dal)\s+(do|dena|dijiye|diya|dijie)\b/g, " $1do "],
  [/\bde diye\b|\bde diya\b|\bde gaye\b|\bde gayi\b/g, " diye "],
  [/\bjama kiye\b|\bjama kiya\b|\bjama kar\b|\bjama karo\b/g, " jama "],
  [/\btheek hai\b|\bthik hai\b|\bthik he\b|\btheek he\b/g, " theek "],
  [/\bho gaya\b|\bho gya\b/g, " "],
  [/\bnahi chahiye\b|\bnahin chahiye\b|\bmat do\b/g, " hatao "],
  [/\bek aur\b/g, " ek ekaur "],
  [/\bparle[\s-]*(g|ji|gee)\b/g, " parleg "],
  [/\bgali\s+(number|no|nambar|num)\b/g, " gali "],
  [/\bchange kar(o|do)?\b/g, " change "],
  [/\bsave kar(o|do|dijiye)?\b/g, " save "],
  [/\bcancel kar(o|do|dijiye)?\b/g, " cancel "],
];
