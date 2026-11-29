import { transliterate } from "./translit";
import { PHRASES } from "./lexicon";

/** Fillers that never carry meaning at the counter. */
const FILLER_RE = /\b(umm+|um+|uh+|hmm+|erm|aaa+|matlab ki|you know|haan toh|to bhaiya)\b/g;
/** Fillers that get dropped anywhere in the sentence ("paune accha do kilo" → "paune do kilo"). */
const MID_FILLER_RE = /\b(accha|acha|achha|achchha|bhaiya|bhaiyya|bhaiyaa|arey|arre)\b/g;
/** A non-leading "haan" mid-sentence is a filler ("Amul haan butter"); a leading one is a confirmation. */
const MID_HAAN_RE = /(\S)\s+(haan|han|haa)\b(?!\s*$)/g;

/**
 * Normalize raw ASR / dictation text into lowercase romanized tokens:
 *  - Devanagari → Latin (translit), Devanagari digits → ASCII
 *  - ₹50 / Rs.50 / 50rs → "50 rupaye"; 2kg → "2 kg"; 2.5L → "2.5 l"
 *  - dashes/commas/full-stops → "," clause marks (self-corrections are often spoken after a pause)
 *  - multi-word phrase canonicalization ("bhej do" → "bhejdo", "i mean" → "matlab")
 */
export function normalize(raw: string): string {
  let s = transliterate(raw.normalize("NFC")).toLowerCase();
  s = s
    .replace(/[‘’'`"]/g, "")
    .replace(/₹\s*(\d+(?:[.,]\d+)?)/g, " $1 rupaye ")
    .replace(/\brs\.?\s*(\d+(?:[.,]\d+)?)/g, " $1 rupaye ")
    .replace(/(\d+(?:\.\d+)?)\s*(rs|rupaye|rupees|rupee|rupay)\b/g, " $1 rupaye ")
    .replace(/(\d+(?:\.\d+)?)(kg|kgs|g|gm|gms|gram|grams|l|ltr|litre|liter|ml|pkt|kilo)\b/g, " $1 $2 ")
    .replace(/(\d),(\d{3})\b/g, "$1$2") // 1,200 → 1200
    .replace(/(\d)\.(?!\d)/g, "$1 ") // trailing sentence dot after a digit
    .replace(/[—–]|\s-\s|\.{2,}|…/g, " , ")
    .replace(/(?<!\d)\.|\.(?!\d)/g, " , ") // full stops, but never the dot inside "2.5"
    .replace(/[?!;:|]/g, " , ")
    .replace(/,/g, " , ")
    .replace(/[()[\]{}<>*_#@+=~^\\]/g, " ")
    .replace(/(?<=[a-z])-(?=[a-z])/g, " ");
  s = ` ${s} `.replace(FILLER_RE, " ").replace(MID_FILLER_RE, " ").replace(MID_HAAN_RE, "$1 ");
  for (const [re, rep] of PHRASES) s = s.replace(re, rep);
  return s.replace(/\s+/g, " ").replace(/^(\s*,\s*)+|(\s*,\s*)+$/g, "").replace(/(,\s*)+/g, ", ").trim();
}

export function tokenize(normalized: string): string[] {
  return normalized
    .replace(/,/g, " , ")
    .split(/\s+/)
    .filter(Boolean);
}
