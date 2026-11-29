/**
 * Hindi / Hinglish / English number grammar → integer milli-units (value × 1000).
 *
 * Handles: digits ("2", "2.5", "250"), Hindi 1–100 words incl. irregulars (unnees, pachpan, nabbe),
 * multipliers (sau, hazaar, lakh), fraction prefixes (sawa +¼, saadhe +½, paune −¼), standalone
 * fractions (pau ¼, aadha ½, pauna ¾, dedh 1½, dhai 2½), English words, and compounds such as
 * "do sau pachaas" (250), "dhai sau" (250), "sawa sau" (125), "saadhe teen" (3.5).
 */

const H: Array<[number, string[]]> = [
  [0, ["shunya", "zero", "sifar"]],
  [1, ["ek", "one", "ik"]],
  [2, ["do", "two", "doo"]],
  [3, ["teen", "tin", "three"]],
  [4, ["char", "chaar", "four"]],
  [5, ["paanch", "panch", "paach", "five", "pach"]],
  [6, ["chhe", "che", "chah", "chheh", "chhah", "six", "chhai", "chai6"]],
  [7, ["saat", "sat", "seven"]],
  [8, ["aath", "ath", "eight"]],
  [9, ["nau", "nine"]],
  [10, ["das", "dus", "dass", "ten"]],
  [11, ["gyarah", "gyara", "gyaarah", "eleven"]],
  [12, ["barah", "bara", "baarah", "baara", "twelve"]],
  [13, ["terah", "tera", "thirteen"]],
  [14, ["chaudah", "chauda", "chodah", "fourteen"]],
  [15, ["pandrah", "pandra", "pandhrah", "fifteen"]],
  [16, ["solah", "sola", "sixteen"]],
  [17, ["satrah", "satra", "seventeen"]],
  [18, ["atharah", "athara", "attharah", "eighteen"]],
  [19, ["unnis", "unnees", "unees", "nineteen"]],
  [20, ["bees", "bis", "twenty"]],
  [21, ["ikkis", "ikkees"]], [22, ["bais", "baais"]], [23, ["teis", "teyis", "tees3"]], [24, ["chaubis", "chaubees"]],
  [25, ["pachis", "pachchis", "pachees", "pachhis", "twentyfive"]], [26, ["chhabbis", "chabbis"]], [27, ["sattais", "sattaees"]],
  [28, ["atthais", "athais", "atthaees"]], [29, ["untis", "untees"]],
  [30, ["tees", "tis", "thirty"]],
  [31, ["iktees", "ikattis", "iktis"]], [32, ["battis", "battees"]], [33, ["taintis", "tetis", "taintees"]], [34, ["chauntis", "chautis"]],
  [35, ["paintis", "paitis", "paintees"]], [36, ["chhattis", "chattis", "chhattees"]], [37, ["saintis", "setis"]], [38, ["artis", "adtis", "artees"]],
  [39, ["untalis", "untalees"]],
  [40, ["chalis", "chalees", "chaalis", "forty"]],
  [41, ["iktalis"]], [42, ["bayalis", "byalis"]], [43, ["taintalis", "tetalis"]], [44, ["chavalis", "chawalis", "chauvalis"]],
  [45, ["paintalis", "pentalis"]], [46, ["chhiyalis", "chiyalis"]], [47, ["saintalis", "sentalis"]], [48, ["artalis", "adtalis"]],
  [49, ["unchas", "unchaas"]],
  [50, ["pachas", "pachaas", "pachaass", "fifty"]],
  [51, ["ikyavan", "ikyawan"]], [52, ["bavan", "baavan"]], [53, ["tirpan", "trepan"]], [54, ["chauvan", "chauwan"]],
  [55, ["pachpan"]], [56, ["chhappan", "chappan"]], [57, ["sattavan", "sattawan"]], [58, ["atthavan", "athawan"]], [59, ["unsath", "unsaath"]],
  [60, ["saath", "sath", "sixty"]],
  [61, ["iksath"]], [62, ["basath", "baasath"]], [63, ["tirsath", "tresath"]], [64, ["chausath", "chaunsath"]], [65, ["painsath", "pensath"]],
  [66, ["chhiyasath", "chiyasath"]], [67, ["sadsath", "sarsath"]], [68, ["adsath", "arsath"]], [69, ["unhattar"]],
  [70, ["sattar", "seventy"]],
  [71, ["ikhattar"]], [72, ["bahattar"]], [73, ["tihattar"]], [74, ["chauhattar"]], [75, ["pachhattar", "pachattar"]],
  [76, ["chhihattar"]], [77, ["sathattar"]], [78, ["athattar"]], [79, ["unasi", "unaasi"]],
  [80, ["assi", "asi", "eighty"]],
  [81, ["ikyasi"]], [82, ["bayasi"]], [83, ["tirasi"]], [84, ["chaurasi"]], [85, ["pachasi"]], [86, ["chhiyasi"]],
  [87, ["sattasi"]], [88, ["atthasi"]], [89, ["navasi", "nawasi"]],
  [90, ["nabbe", "nabe", "ninety"]],
  [91, ["ikyanve"]], [92, ["baanve", "banve"]], [93, ["tiranve"]], [94, ["chauranve"]], [95, ["pachanve"]], [96, ["chhiyanve"]],
  [97, ["sattanve"]], [98, ["atthanve"]], [99, ["ninyanve", "ninyanbe"]],
];

/** Fold vowel length only (aa→a, ee→i, oo→u). NOT a full phonetic key: "saath"(60) must stay ≠ "saat"(7). */
export const vnorm = (w: string) => w.replace(/aa/g, "a").replace(/ee|ii/g, "i").replace(/oo|uu/g, "u");

const WORD_TO_NUM = new Map<string, number>();
for (const [n, words] of H) for (const w of words) {
  WORD_TO_NUM.set(w, n);
  if (!WORD_TO_NUM.has(vnorm(w))) WORD_TO_NUM.set(vnorm(w), n);
}

const MULTIPLIERS = new Map<string, number>([
  ["sau", 100], ["so", 100], ["hundred", 100],
  ["hazaar", 1000], ["hazar", 1000], ["hajar", 1000], ["thousand", 1000],
  ["lakh", 100000], ["lac", 100000],
]);

/** Standalone fraction words (value in milli). */
const FRACTIONS = new Map<string, number>([
  ["pau", 250], ["paav", 250], ["pav", 250], ["paw", 250], ["quarter", 250],
  ["aadha", 500], ["adha", 500], ["aadhi", 500], ["aadhe", 500], ["adhe", 500], ["half", 500],
  ["pauna", 750], ["pona", 750], ["paune", 750],
  ["dedh", 1500], ["derh", 1500], ["dhedh", 1500], ["dedha", 1500],
  ["dhai", 2500], ["dhaai", 2500], ["dhaee", 2500], ["arhai", 2500], ["adhai", 2500],
]);

/** Prefixes that modify the following number: sawa N = N+¼, saadhe N = N+½, paune N = N−¼. */
const PREFIX = new Map<string, "plusQuarter" | "plusHalf" | "minusQuarter">([
  ["sawa", "plusQuarter"], ["sava", "plusQuarter"], ["savaa", "plusQuarter"], ["sawaa", "plusQuarter"],
  ["saadhe", "plusHalf"], ["sadhe", "plusHalf"], ["saade", "plusHalf"], ["sade", "plusHalf"], ["saarhe", "plusHalf"],
  ["paune", "minusQuarter"], ["pone", "minusQuarter"],
]);

/** Number words that are ALSO common non-number words; only treated as numbers in quantity context. */
for (const m of [MULTIPLIERS, FRACTIONS, PREFIX] as Map<string, unknown>[]) for (const [k, v] of [...m.entries()]) if (!m.has(vnorm(k))) m.set(vnorm(k), v);

export const AMBIGUOUS_NUMBER_WORDS = new Set(["do", "doo", "saath", "sath", "sat", "nau", "tis", "bis", "so", "pach", "ik", "asi", "che", "chai6", "tees3", "bara", "tera", "sola", "pav"]);

export function isNumberWord(tok: string): boolean {
  tok = vnorm(tok);
  return (
    WORD_TO_NUM.has(tok) || MULTIPLIERS.has(tok) || FRACTIONS.has(tok) || PREFIX.has(tok) || /^\d+([.,]\d+)?$/.test(tok) || /^\d+\/\d+$/.test(tok)
  );
}

export interface NumberMatch {
  milli: number; // value × 1000
  consumed: number; // tokens consumed
  hadFraction: boolean;
}

function baseValue(tok: string): number | null {
  tok = vnorm(tok);
  if (/^\d+([.,]\d+)?$/.test(tok)) return Math.round(parseFloat(tok.replace(",", ".")) * 1000);
  const m = /^(\d+)\/(\d+)$/.exec(tok);
  if (m && Number(m[2]) !== 0) return Math.round((Number(m[1]) / Number(m[2])) * 1000);
  const w = WORD_TO_NUM.get(tok);
  return w === undefined ? null : w * 1000;
}

/**
 * Parse a number starting at tokens[i]. Returns null if no number starts here.
 * Greedy: "do sau pachaas" → 250, "dhai sau" → 250, "sawa do" → 2.25, "ek hazaar do sau" → 1200.
 */
export function parseNumberAt(rawTokens: string[], i: number): NumberMatch | null {
  const tokens = rawTokens.map(vnorm);
  let j = i;
  let prefix: "plusQuarter" | "plusHalf" | "minusQuarter" | null = null;
  const pre = PREFIX.get(tokens[j]);
  if (pre) {
    const nxt = tokens[j + 1];
    if (nxt !== undefined && (baseValue(nxt) !== null || MULTIPLIERS.has(nxt))) {
      prefix = pre;
      j++;
    } else if (pre === "plusQuarter") {
      // standalone "sawa kilo" = 1.25
      return { milli: 1250, consumed: 1, hadFraction: true };
    } else if (pre === "minusQuarter") {
      return { milli: 750, consumed: 1, hadFraction: true };
    } else {
      return null;
    }
  }

  let total = 0; // milli, sum of completed multiplier segments
  let current = 0; // milli, segment below the last multiplier
  let any = false;
  let lastWasBase = false;
  const hadFraction = prefix !== null;

  const frac = FRACTIONS.get(tokens[j]);
  if (frac !== undefined && !prefix) {
    // dhai sau = 250, dedh hazaar = 1500, pau kilo = 0.25
    const mult = MULTIPLIERS.get(tokens[j + 1] ?? "");
    if (mult) return { milli: frac * mult, consumed: j - i + 2, hadFraction: true };
    return { milli: frac, consumed: j - i + 1, hadFraction: true };
  }

  while (j < tokens.length) {
    const tok = tokens[j];
    const b = baseValue(tok);
    const mult = MULTIPLIERS.get(tok);
    if (b !== null) {
      if (lastWasBase) break; // "do teen" -> two separate numbers, never concatenate
      current += b;
      lastWasBase = true;
      any = true;
      j++;
    } else if (mult) {
      let seg = current === 0 ? 1000 : current; // "sau" alone = 100
      if (prefix) {
        seg = applyPrefix(seg, prefix); // sawa sau = 125, saadhe teen sau = 350
        prefix = null;
      }
      total += seg * mult;
      current = 0;
      lastWasBase = false;
      any = true;
      j++;
    } else {
      break;
    }
  }
  if (!any) return null;
  let value = total + current;
  if (prefix) value = applyPrefix(value, prefix);
  return { milli: value, consumed: j - i, hadFraction };
}

function applyPrefix(valueMilli: number, prefix: "plusQuarter" | "plusHalf" | "minusQuarter"): number {
  if (prefix === "plusQuarter") return valueMilli + 250;
  if (prefix === "plusHalf") return valueMilli + 500;
  return valueMilli - 250;
}
