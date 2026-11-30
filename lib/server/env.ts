/**
 * Server-only access to optional keys. Every key is optional; absence => feature reports "not set".
 * Keys never leave the server: /api/config returns only booleans.
 */
const clean = (v: string | undefined) => {
  const s = (v ?? "").trim();
  if (!s || /^your-.*-here$/.test(s) || s === "changeme") return "";
  return s;
};

export const serverEnv = {
  get gemini() {
    return { key: clean(process.env.GEMINI_API_KEY), model: clean(process.env.GEMINI_MODEL) || "gemini-flash-lite-latest" };
  },
  get anthropic() {
    return { key: clean(process.env.ANTHROPIC_API_KEY), model: clean(process.env.ANTHROPIC_MODEL) || "claude-haiku-5-5" };
  },
  get sarvam() {
    return {
      key: clean(process.env.SARVAM_API_KEY),
      sttModel: clean(process.env.SARVAM_STT_MODEL) || "saaras:v4",
      ttsModel: clean(process.env.SARVAM_TTS_MODEL) || "bulbul:v4-flash",
      speaker: clean(process.env.SARVAM_TTS_SPEAKER) || "simran_enhi_customer",
      ttsLang: clean(process.env.SARVAM_TTS_LANG) || "hi-IN",
    };
  },
};

export type Status = "ready" | "not set";

export function configStatus() {
  const g = serverEnv.gemini;
  const a = serverEnv.anthropic;
  const s = serverEnv.sarvam;
  return {
    assist: {
      status: (g.key || a.key ? "ready" : "not set") as Status,
      provider: g.key ? "gemini" : a.key ? "anthropic" : null,
      model: g.key ? g.model : a.key ? a.model : null,
    },
    stt: { sarvam: (s.key ? "ready" : "not set") as Status, model: s.key ? s.sttModel : null },
    tts: { sarvam: (s.key ? "ready" : "not set") as Status, model: s.key ? s.ttsModel : null, speaker: s.key ? s.speaker : null, lang: s.key ? s.ttsLang : null },
  };
}

export async function fetchWithTimeout(url: string, init: RequestInit, ms: number): Promise<Response> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal });
  } finally {
    clearTimeout(t);
  }
}
