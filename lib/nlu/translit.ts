/**
 * Devanagari → romanized Hinglish transliteration.
 *
 * Chrome's hi-IN recognizer returns Devanagari ("रमेश शर्मा के खाते में दो किलो आटा"), while OS dictation
 * (Wispr Flow / Gboard Hinglish) returns Latin script. We convert everything to one romanized form so
 * a single lexicon + phonetic matcher handles both scripts. Includes a schwa-deletion heuristic so
 * "कितना" becomes "kitna" (not "kitana") and "पचास" becomes "pachaas".
 */

const VOWELS: Record<string, string> = {
  "अ": "a", "आ": "aa", "इ": "i", "ई": "ee", "उ": "u", "ऊ": "oo", "ऋ": "ri",
  "ए": "e", "ऐ": "ai", "ओ": "o", "औ": "au", "ऑ": "o", "ॲ": "e",
};

const MATRAS: Record<string, string> = {
  "ा": "aa", "ि": "i", "ी": "ee", "ु": "u", "ू": "oo", "ृ": "ri",
  "े": "e", "ै": "ai", "ो": "o", "ौ": "au", "ॉ": "o", "ॅ": "e",
};

const CONSONANTS: Record<string, string> = {
  "क": "k", "ख": "kh", "ग": "g", "घ": "gh", "ङ": "n",
  "च": "ch", "छ": "chh", "ज": "j", "झ": "jh", "ञ": "n",
  "ट": "t", "ठ": "th", "ड": "d", "ढ": "dh", "ण": "n",
  "त": "t", "थ": "th", "द": "d", "ध": "dh", "न": "n",
  "प": "p", "फ": "ph", "ब": "b", "भ": "bh", "म": "m",
  "य": "y", "र": "r", "ल": "l", "व": "v", "श": "sh", "ष": "sh", "स": "s", "ह": "h",
  "ळ": "l", "क़": "q", "ख़": "kh", "ग़": "g", "ज़": "z", "ड़": "r", "ढ़": "rh", "फ़": "f", "य़": "y",
};

const NUKTA_BASE: Record<string, string> = { "क": "क़", "ख": "ख़", "ग": "ग़", "ज": "ज़", "ड": "ड़", "ढ": "ढ़", "फ": "फ़", "य": "य़" };

const HALANT = "्";
const NUKTA = "़";
const ANUSVARA = "ं";
const CHANDRABINDU = "ँ";
const VISARGA = "ः";
const DEVA_DIGITS = "०१२३४५६७८९";

interface Syl {
  c: string; // consonant romanization ("" for independent vowel)
  v: string | null; // vowel; null = inherent schwa candidate; "" = halant (no vowel)
  nasal: boolean;
}

function translitWord(word: string): string {
  const chars = Array.from(word.normalize("NFC"));
  const syls: Syl[] = [];
  for (let i = 0; i < chars.length; i++) {
    let ch = chars[i];
    if (chars[i + 1] === NUKTA && NUKTA_BASE[ch]) {
      ch = NUKTA_BASE[ch];
      i++;
    }
    if (CONSONANTS[ch] !== undefined) {
      syls.push({ c: CONSONANTS[ch], v: null, nasal: false });
    } else if (VOWELS[ch] !== undefined) {
      syls.push({ c: "", v: VOWELS[ch], nasal: false });
    } else if (MATRAS[ch] !== undefined) {
      const last = syls[syls.length - 1];
      if (last && last.v === null) last.v = MATRAS[ch];
      else syls.push({ c: "", v: MATRAS[ch], nasal: false });
    } else if (ch === HALANT) {
      const last = syls[syls.length - 1];
      if (last) last.v = "";
    } else if (ch === ANUSVARA || ch === CHANDRABINDU) {
      const last = syls[syls.length - 1];
      if (last) {
        if (last.v === null) last.v = "a";
        last.nasal = true;
      }
    } else if (ch === VISARGA) {
      const last = syls[syls.length - 1];
      if (last && last.v === null) last.v = "a";
      syls.push({ c: "h", v: "", nasal: false });
    } else {
      const d = DEVA_DIGITS.indexOf(ch);
      syls.push({ c: d >= 0 ? String(d) : ch, v: "", nasal: false });
    }
  }

  // Schwa deletion: word-final inherent 'a' is dropped (when word has >1 syllable);
  // medial inherent 'a' is dropped in the pattern V C[a] C V (scan right→left).
  const hasVowel = (s: Syl | undefined) => !!s && (s.v === null || s.v.length > 0);
  const n = syls.length;
  const resolved: (string | null)[] = syls.map((s) => s.v);
  if (n > 1 && syls[n - 1].c && resolved[n - 1] === null) resolved[n - 1] = "";
  for (let i = n - 2; i >= 1; i--) {
    if (resolved[i] !== null || !syls[i].c) continue;
    const prevHasVowel = hasVowel(syls[i - 1]) && resolved[i - 1] !== "";
    const next = syls[i + 1];
    const nextHasVowel = !!next && next.c !== "" && resolved[i + 1] !== "" && (resolved[i + 1] !== null || hasVowel(next));
    if (prevHasVowel && nextHasVowel) resolved[i] = "";
  }

  let out = "";
  syls.forEach((s, i) => {
    const v = resolved[i] === null ? "a" : (resolved[i] as string);
    out += s.c + v + (s.nasal ? "n" : "");
  });
  return out;
}

const DEVA_RE = /[ऀ-ॿ]/;

/** Transliterate any Devanagari words in `text`; Latin text passes through untouched. */
export function transliterate(text: string): string {
  if (!DEVA_RE.test(text)) return text;
  return text
    .split(/(\s+)/)
    .map((tok) => (DEVA_RE.test(tok) ? tok.replace(/[ऀ-ॿ]+/g, (m) => translitWord(m)) : tok))
    .join("")
    .replace(/।/g, ".");
}

export const _internal = { translitWord };
