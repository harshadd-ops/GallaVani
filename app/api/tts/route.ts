import { serverEnv, fetchWithTimeout } from "@/lib/server/env";

export const dynamic = "force-dynamic";

/** Optional Sarvam text-to-speech proxy (bulbul:v4-flash, Indian hi-IN/en-IN accent). Returns { audio: base64 wav }. 503 "not set" without a key. */
export async function POST(req: Request) {
  const s = serverEnv.sarvam;
  if (!s.key) return Response.json({ status: "not set" }, { status: 503 });
  const { text, lang } = (await req.json().catch(() => ({}))) as { text?: string; lang?: string };
  if (!text || text.length > 500) return Response.json({ error: "bad input" }, { status: 400 });
  const languageCode = lang === "en-IN" ? "en-IN" : s.ttsLang;
  try {
    const res = await fetchWithTimeout(
      "https://api.sarvam.ai/text-to-speech",
      {
        method: "POST",
        headers: { "api-subscription-key": s.key, "content-type": "application/json" },
        body: JSON.stringify({ text, language_code: languageCode, speaker: s.speaker, model: s.ttsModel, pace: 1.05 }),
      },
      8000,
    );
    const j = await res.json().catch(() => ({}));
    if (!res.ok || !j?.audios?.[0]) return Response.json({ status: "error", error: j?.error?.message ?? `sarvam ${res.status}` }, { status: 502 });
    return Response.json({ status: "ok", audio: j.audios[0], model: s.ttsModel, speaker: s.speaker });
  } catch (e) {
    return Response.json({ status: "error", error: String((e as Error).message ?? e) }, { status: 502 });
  }
}
