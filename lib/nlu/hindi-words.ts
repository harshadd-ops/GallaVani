/**
 * Numbers → spoken Hinglish words, so TTS says "teen sau pachaas" instead of reading "350" in English.
 */

const ONES = [
  "shunya", "ek", "do", "teen", "chaar", "paanch", "chhe", "saat", "aath", "nau", "das",
  "gyaarah", "baarah", "terah", "chaudah", "pandrah", "solah", "satrah", "athaarah", "unnees", "bees",
  "ikkees", "baais", "teis", "chaubees", "pachchees", "chhabbees", "sattaais", "atthaais", "untees", "tees",
  "iktees", "battees", "taintees", "chauntees", "paintees", "chhattees", "saintees", "artees", "untaalees", "chaalees",
  "iktaalees", "bayaalees", "taintaalees", "chavaalees", "paintaalees", "chhiyaalees", "saintaalees", "artaalees", "unchaas", "pachaas",
  "ikyaavan", "baavan", "tirpan", "chauvan", "pachpan", "chhappan", "sattaavan", "atthaavan", "unsath", "saath",
  "iksath", "baasath", "tirsath", "chausath", "painsath", "chhiyaasath", "sadsath", "adsath", "unhattar", "sattar",
  "ikhattar", "bahattar", "tihattar", "chauhattar", "pachhattar", "chhihattar", "sathattar", "athattar", "unaasi", "assi",
  "ikyaasi", "bayaasi", "tiraasi", "chauraasi", "pachaasi", "chhiyaasi", "sattaasi", "atthaasi", "navaasi", "nabbe",
  "ikyaanve", "baanve", "tiraanve", "chauraanve", "pachaanve", "chhiyaanve", "sattaanve", "atthaanve", "ninyaanve",
];

export function intToHindi(n: number): string {
  n = Math.round(n);
  if (n < 0) return "minus " + intToHindi(-n);
  if (n < 100) return ONES[n];
  const parts: string[] = [];
  const crore = Math.floor(n / 10000000);
  n %= 10000000;
  const lakh = Math.floor(n / 100000);
  n %= 100000;
  const hazaar = Math.floor(n / 1000);
  n %= 1000;
  const sau = Math.floor(n / 100);
  n %= 100;
  if (crore) parts.push(intToHindi(crore) + " crore");
  if (lakh) parts.push(ONES[lakh] + " laakh");
  if (hazaar) parts.push(ONES[hazaar] + " hazaar");
  if (sau) parts.push((sau === 1 ? "ek" : ONES[sau]) + " sau");
  if (n) parts.push(ONES[n]);
  return parts.join(" ");
}

/** ₹ amount from paise → "teen sau pachaas rupaye" (paise rounded; ₹0.50 → "pachaas paise"). */
export function rupeesToHindi(paise: number): string {
  const r = Math.floor(Math.abs(paise) / 100);
  const p = Math.abs(paise) % 100;
  const sign = paise < 0 ? "minus " : "";
  if (r === 0 && p) return `${sign}${intToHindi(p)} paise`;
  return `${sign}${intToHindi(r)} rupaye${p ? ` ${intToHindi(p)} paise` : ""}`;
}

const UNIT_WORD: Record<string, string> = { kg: "kilo", L: "litre", pack: "packet", pc: "piece", dozen: "darjan" };

/** Quantity in milli-units → "dhai kilo", "aadha litre", "pau kilo", "sawa do kilo", "teen packet". */
export function qtyToHindi(qtyMilli: number, unit: string): string {
  const u = UNIT_WORD[unit] ?? unit;
  const whole = Math.floor(qtyMilli / 1000);
  const frac = qtyMilli % 1000;
  if (frac === 0) return `${intToHindi(whole)} ${u}`;
  if (whole === 0) {
    if (frac === 250) return `pau ${u}`;
    if (frac === 500) return `aadha ${u}`;
    if (frac === 750) return `paune ek ${u}`;
    if (unit === "kg" || unit === "L") return `${intToHindi(frac)} ${unit === "kg" ? "gram" : "ml"}`;
  }
  if (frac === 500 && whole === 1) return `dedh ${u}`;
  if (frac === 500 && whole === 2) return `dhai ${u}`;
  if (frac === 500) return `saadhe ${intToHindi(whole)} ${u}`;
  if (frac === 250) return `sawa ${intToHindi(whole)} ${u}`;
  if (frac === 750) return `paune ${intToHindi(whole + 1)} ${u}`;
  return `${(qtyMilli / 1000).toFixed(2).replace(/\.?0+$/, "")} ${u}`;
}
