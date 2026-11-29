import { serverEnv, fetchWithTimeout } from "@/lib/server/env";

export const dynamic = "force-dynamic";

/** Optional Sarvam text-to-speech proxy. Returns { audio: base64 wav }. 503 "not set" without a key. */
export async function POST(req: Request) {
  const s = serverEnv.sarvam;
  if (!s.key) return Response.json({ status: "not set" }, { status: 503 });
  const { text } = (await req.json().catch(() => ({}))) as { text?: string };
  if (!text || text.length > 500) return Response.json({ error: "bad input" }, { status: 400 });
  try {
    const res = await fetchWithTimeout(
      "https://api.sarvam.ai/text-to-speech",
      {
        method: "POST",
        headers: { "api-subscription-key": s.key, "content-type": "application/json" },
        body: JSON.stringify({ text, target_language_code: "hi-IN", speaker: s.speaker, model: s.ttsModel, pace: 1.05 }),
      },
      8000,
    );
    const j = await res.json().catch(() => ({}));
    if (!res.ok || !j?.audios?.[0]) return Response.json({ status: "error", error: j?.error?.message ?? `sarvam ${res.status}` }, { status: 502 });
    return Response.json({ status: "ok", audio: j.audios[0] });
  } catch (e) {
    return Response.json({ status: "error", error: String((e as Error).message ?? e) }, { status: 502 });
  }
}
