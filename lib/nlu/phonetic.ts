/**
 * Phonetic keys + similarity for messy Hinglish ASR output.
 *
 * Indian ASR (and Indian spellers) vary wildly: "Aashirvaad / Ashirwad / Aashirvad", "Fortune / Forchun",
 * "chini / cheeni", "kitna / kitnaa". We fold aspiration, vowel length, v/w, z/j, ph/f, doubled letters
 * and final nasals into a compact key, then score with Jaro-Winkler on the keys.
 */

export function phoneticKey(raw: string): string {
  let s = raw.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (!s) return s;
  s = s
    .replace(/chh/g, "Ç")
    .replace(/ch/g, "Ç")
    .replace(/sh/g, "s")
    .replace(/ph/g, "f")
    .replace(/kh/g, "k")
    .replace(/gh/g, "g")
    .replace(/jh/g, "j")
    .replace(/th/g, "t")
    .replace(/dh/g, "d")
    .replace(/bh/g, "b")
    .replace(/ck/g, "k")
    .replace(/c/g, "k")
    .replace(/q/g, "k")
    .replace(/x/g, "ks")
    .replace(/z/g, "j")
    .replace(/w/g, "v")
    .replace(/Ç/g, "c")
    .replace(/ee|ii|ie/g, "i")
    .replace(/oo|uu/g, "u")
    .replace(/aa/g, "a")
    .replace(/ei|ai|ay|ey/g, "e")
    .replace(/au|ou|ow/g, "o")
    .replace(/y$/g, "i")
    .replace(/(.)\1+/g, "$1");
  // drop trailing 'h' (barah→bara) and nasal 'n' after a vowel (nahin→nahi, mein→me) for longer words
  if (s.length > 3) s = s.replace(/h$/, "");
  if (s.length > 3) s = s.replace(/([aeiou])n$/, "$1");
  return s;
}

/** Jaro-Winkler similarity in [0,1]. */
export function jaroWinkler(a: string, b: string): number {
  if (a === b) return 1;
  if (!a.length || !b.length) return 0;
  const range = Math.max(0, Math.floor(Math.max(a.length, b.length) / 2) - 1);
  const aM = new Array<boolean>(a.length).fill(false);
  const bM = new Array<boolean>(b.length).fill(false);
  let matches = 0;
  for (let i = 0; i < a.length; i++) {
    const lo = Math.max(0, i - range);
    const hi = Math.min(i + range + 1, b.length);
    for (let j = lo; j < hi; j++) {
      if (bM[j] || a[i] !== b[j]) continue;
      aM[i] = bM[j] = true;
      matches++;
      break;
    }
  }
  if (!matches) return 0;
  let t = 0;
  let k = 0;
  for (let i = 0; i < a.length; i++) {
    if (!aM[i]) continue;
    while (!bM[k]) k++;
    if (a[i] !== b[k]) t++;
    k++;
  }
  const jaro = (matches / a.length + matches / b.length + (matches - t / 2) / matches) / 3;
  let prefix = 0;
  for (let i = 0; i < Math.min(4, a.length, b.length); i++) {
    if (a[i] === b[i]) prefix++;
    else break;
  }
  return jaro + prefix * 0.1 * (1 - jaro);
}

/** Similarity between two phrases using phonetic keys (spaces removed). Short keys need exact match. */
export function phraseSimilarity(a: string, b: string): number {
  const ka = a.split(/\s+/).map(phoneticKey).join("");
  const kb = b.split(/\s+/).map(phoneticKey).join("");
  if (!ka || !kb) return 0;
  if (ka === kb) return 1;
  if (Math.min(ka.length, kb.length) <= 3) return 0;
  const lenRatio = Math.min(ka.length, kb.length) / Math.max(ka.length, kb.length);
  if (lenRatio < 0.75) return 0;
  return jaroWinkler(ka, kb);
}
