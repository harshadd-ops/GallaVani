/**
 * Seeded ASR-damage simulator. Mimics what noisy Indic STT does to Hinglish counter speech:
 *  - phonetic respellings of brands/words (atta→ata, fortune→forchun, rupaye→rupay)
 *  - vowel drift (doubling/undoubling vowels)
 *  - dropped short function words (ke, mein, aur)
 *  - inserted fillers (umm, accha)
 *  - NUMBER CONFUSIONS (do↔dus, pachaas↔paanch sau, chaar↔char) — the dangerous ones
 * Level = probability each token is touched. Number confusions change the true value, so the engine
 * can only be "right" by flagging for clarification — which is exactly what the safe-failure metric measures.
 */

const RESPELL: Record<string, string[]> = {
  atta: ["ata", "aata", "attah"], aashirvaad: ["ashirwad", "ashirvad", "aashirwad"], fortune: ["forchun", "fortun", "fourtune"],
  tel: ["tail", "tell"], chini: ["cheeni", "chinni"], maggi: ["magi", "maggie"], rupaye: ["rupay", "rupee", "rupaiye"],
  khaate: ["khate", "khaatey"], kilo: ["kilow", "killo"], litre: ["liter", "litar"], sunita: ["suneeta", "sunitha"], arif: ["aarif", "areef"],
  ramesh: ["ramesh", "rameshh", "ramash"], doodh: ["dudh", "dood"], chawal: ["chaawal", "chaval"], dal: ["daal"], jama: ["jamma", "jamaa"],
  packet: ["paket", "pakit"], nahi: ["nahin", "nai"], sharma: ["sharmaa", "sarma"], besan: ["besun", "baisan"], poha: ["pohe", "pauha"],
};
const NUMBER_CONFUSION: Record<string, string[]> = {
  do: ["dus", "doh"], dus: ["do"], das: ["do"], teen: ["tin", "tee"], chaar: ["char", "chaal"], pachaas: ["paanch sau", "pachchis"],
  paanch: ["panch", "paach"], sau: ["so", "saw"], ek: ["ik", "aik"], dhai: ["dhaai", "dai"], dedh: ["der", "dedh"],
};
const DROPPABLE = new Set(["ke", "mein", "aur", "ka", "ko", "ne"]);
const FILLERS = ["umm", "accha", "haan", "bhaiya"];

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

export interface Perturbed {
  text: string;
  numberChanged: boolean; // a quantity/amount word was confused → correct answer is now "ask", not the original bill
}

export function perturb(text: string, level: number, seed: number): Perturbed {
  if (level <= 0) return { text, numberChanged: false };
  const r = rng(seed);
  const out: string[] = [];
  let numberChanged = false;
  for (const raw of text.split(/\s+/)) {
    const tok = raw.toLowerCase().replace(/[,.]/g, "");
    const punct = raw.endsWith(",") ? "," : "";
    if (r() >= level) {
      out.push(raw);
      continue;
    }
    const roll = r();
    if (NUMBER_CONFUSION[tok] && roll < 0.35) {
      const alts = NUMBER_CONFUSION[tok];
      const alt = alts[Math.floor(r() * alts.length)];
      // spelling-only variants (tin/char/panch/dhaai/ik) keep the value; value-changing ones flip the flag
      if (!["tin", "char", "panch", "paach", "dhaai", "ik", "aik", "doh", "dedh"].includes(alt)) numberChanged = true;
      out.push(alt + punct);
    } else if (RESPELL[tok] && roll < 0.8) {
      const alts = RESPELL[tok];
      out.push(alts[Math.floor(r() * alts.length)] + punct);
    } else if (DROPPABLE.has(tok) && roll < 0.9) {
      // dropped
    } else if (roll < 0.95) {
      out.push(FILLERS[Math.floor(r() * FILLERS.length)], raw);
    } else {
      out.push(tok.replace(/aa/g, "a").replace(/ee/g, "i") + punct);
    }
  }
  return { text: out.join(" "), numberChanged };
}
