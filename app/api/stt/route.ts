import { serverEnv, fetchWithTimeout } from "@/lib/server/env";

export const dynamic = "force-dynamic";

/** Optional Sarvam speech-to-text proxy. Body: audio blob (webm/ogg/wav). 503 "not set" without a key. */
export async function POST(req: Request) {
  const s = serverEnv.sarvam;
  if (!s.key) return Response.json({ status: "not set" }, { status: 503 });
  const audio = await req.blob();
  if (!audio.size || audio.size > 5_000_000) return Response.json({ error: "bad audio" }, { status: 400 });
  const lang = new URL(req.url).searchParams.get("lang") || "hi-IN";
  const form = new FormData();
  const type = audio.type || "audio/webm";
  form.append("file", new File([audio], `turn.${type.includes("wav") ? "wav" : type.includes("ogg") ? "ogg" : "webm"}`, { type }));
  form.append("model", s.sttModel);
  form.append("language_code", lang === "en-IN" ? "en-IN" : "hi-IN");
  if (s.sttModel.startsWith("saaras")) form.append("mode", "codemix");
  const t0 = Date.now();
  try {
    const res = await fetchWithTimeout("https://api.sarvam.ai/speech-to-text", { method: "POST", headers: { "api-subscription-key": s.key }, body: form }, 8000);
    const j = await res.json().catch(() => ({}));
    if (!res.ok) return Response.json({ status: "error", error: j?.error?.message ?? `sarvam ${res.status}` }, { status: 502 });
    return Response.json({ status: "ok", transcript: String(j.transcript ?? ""), ms: Date.now() - t0 });
  } catch (e) {
    return Response.json({ status: "error", error: String((e as Error).message ?? e) }, { status: 502 });
  }
}
