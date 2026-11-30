import type { SpeechPart } from "@/lib/machine/counter";

/**
 * Text-to-speech with Chupke (privacy) filtering.
 * Tier 0: browser speechSynthesis (prefers a hi-IN voice). Tier 1: Sarvam bulbul via /api/tts.
 * Sensitive parts (outstanding balances) are never spoken in privacy mode — the screen shows them.
 */

export function speechText(parts: SpeechPart[], privacy: boolean): string {
  const kept = parts.filter((p) => !(privacy && p.sensitive)).map((p) => p.text);
  if (privacy && parts.some((p) => p.sensitive)) kept.splice(Math.max(0, kept.length - (kept[kept.length - 1]?.endsWith("?") ? 1 : 0)), 0, "Baaki screen pe hai.");
  return kept.join(" ").replace(/\s+/g, " ").trim();
}

let cachedVoice: SpeechSynthesisVoice | null | undefined;
function pickVoice(): SpeechSynthesisVoice | null {
  if (cachedVoice !== undefined && cachedVoice !== null) return cachedVoice;
  if (typeof speechSynthesis === "undefined") return null;
  const vs = speechSynthesis.getVoices();
  if (!vs.length) return null;
  cachedVoice =
    vs.find((v) => v.lang === "hi-IN" && /google/i.test(v.name)) ??
    vs.find((v) => v.lang === "hi-IN") ??
    vs.find((v) => v.lang.startsWith("hi")) ??
    vs.find((v) => v.lang === "en-IN") ??
    null;
  return cachedVoice;
}

if (typeof speechSynthesis !== "undefined") {
  speechSynthesis.addEventListener("voiceschanged", () => {
    cachedVoice = undefined;
    pickVoice();
  });
}

export function ttsVoiceLabel(): string {
  const v = pickVoice();
  return v ? `${v.name} (${v.lang})` : "default";
}

let current: HTMLAudioElement | null = null;
const audioCache = new Map<string, string>();
const MAX_CACHE = 64;

export function stopSpeaking() {
  if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
  if (current) {
    current.pause();
    current = null;
  }
}

/** Speak; resolves when finished (or after a safety timeout). */
export async function speak(text: string, opts: { engine: "device" | "sarvam"; lang?: "hi-IN" | "en-IN"; muted?: boolean; rate?: number }): Promise<void> {
  if (!text || opts.muted) return;
  stopSpeaking();
  if (opts.engine === "sarvam") {
    try {
      const lang = opts.lang ?? "hi-IN";
      const key = `${lang}:${text}`;
      let b64 = audioCache.get(key);
      if (!b64) {
        const res = await fetch("/api/tts", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ text, lang }),
        });
        const j = await res.json();
        if (res.ok && j.audio) {
          b64 = String(j.audio);
          if (audioCache.size >= MAX_CACHE) {
            const first = audioCache.keys().next().value;
            if (first) audioCache.delete(first);
          }
          audioCache.set(key, b64);
        }
      }
      if (b64) {
        await new Promise<void>((resolve) => {
          const a = new Audio(`data:audio/wav;base64,${b64}`);
          current = a;
          a.onended = () => resolve();
          a.onerror = () => resolve();
          a.play().catch(() => resolve());
          setTimeout(resolve, 15000);
        });
        return;
      }
    } catch {
      /* fall back to device voice */
    }
  }
  if (typeof speechSynthesis === "undefined") return;
  await new Promise<void>((resolve) => {
    const u = new SpeechSynthesisUtterance(text);
    const v = pickVoice();
    if (v) {
      u.voice = v;
      u.lang = v.lang;
    } else u.lang = "hi-IN";
    u.rate = opts.rate ?? 1.05;
    let done = false;
    const finish = () => {
      if (!done) {
        done = true;
        resolve();
      }
    };
    u.onend = finish;
    u.onerror = finish;
    speechSynthesis.speak(u);
    // Chrome sometimes never fires onend; estimate duration as a safety net
    setTimeout(finish, Math.min(20000, 1200 + text.length * 75));
  });
}
