import { serverEnv, fetchWithTimeout } from "@/lib/server/env";

export const dynamic = "force-dynamic";

/**
 * Optional AI assist (Gemini preferred, Anthropic fallback). Called by the client ONLY when the
 * deterministic rules engine is unsure. The model returns *slot text only* (item words, quantity words,
 * customer words). It never sees or returns prices. The client re-runs the rules engine on the
 * cleaned text, so all money still comes from the catalog in code.
 */

const SYSTEM = `You clean up noisy Hinglish speech-to-text from an Indian kirana (grocery) shop counter.
Return JSON only. Rewrite the utterance as ONE short, clean romanized Hinglish command that a simple parser can read,
using this vocabulary: customer name, "ke khaate mein", quantity words or digits, units (kilo, gram, litre, packet, piece, darjan),
item names, "rupaye", "jama", "nagad", "nahi" for corrections, "haan"/"cancel".
Never invent items, quantities, names or amounts that were not spoken. Never compute prices or totals.
If the utterance is not a shop command, set "clean" to "".`;

interface AssistOut {
  clean: string;
  note?: string;
}

export async function POST(req: Request) {
  const { text, catalogHint, customerHint } = (await req.json().catch(() => ({}))) as { text?: string; catalogHint?: string[]; customerHint?: string[] };
  if (!text || typeof text !== "string" || text.length > 600) return Response.json({ error: "bad input" }, { status: 400 });
  const g = serverEnv.gemini;
  const a = serverEnv.anthropic;
  if (!g.key && !a.key) return Response.json({ status: "not set" }, { status: 503 });

  const user = `Known items: ${(catalogHint ?? []).slice(0, 60).join(", ")}\nKnown customers: ${(customerHint ?? []).slice(0, 60).join(", ")}\nUtterance: ${text}`;
  const t0 = Date.now();
  try {
    let out: AssistOut | null = null;
    if (g.key) {
      const payload = JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM }] },
        contents: [{ role: "user", parts: [{ text: user }] }],
        generationConfig: {
          temperature: 0,
          maxOutputTokens: 200,
          responseMimeType: "application/json",
          responseSchema: { type: "OBJECT", properties: { clean: { type: "STRING" }, note: { type: "STRING" } }, required: ["clean"] },
        },
      });
      // Standard Gemini API (works for AIza... keys AND AQ... keys enabled on generativelanguage.googleapis.com)
      let res = await fetchWithTimeout(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(g.model)}:generateContent`,
        {
          method: "POST",
          headers: { "content-type": "application/json", "x-goog-api-key": g.key },
          body: payload,
        },
        5000,
      );
      // Vertex AI Express Mode fallback for AQ. keys scoped to aiplatform.googleapis.com
      if (!res.ok && g.key.startsWith("AQ.") && (res.status === 401 || res.status === 403 || res.status === 404)) {
        const vertexModel = g.model.endsWith("-latest") ? "gemini-2.5-flash-lite" : g.model;
        res = await fetchWithTimeout(
          `https://aiplatform.googleapis.com/v1/publishers/google/models/${encodeURIComponent(vertexModel)}:generateContent?key=${encodeURIComponent(g.key)}`,
          {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: payload,
          },
          5000,
        );
      }
      if (!res.ok) throw new Error(`gemini ${res.status}`);
      const j = await res.json();
      const parts: Array<{ text?: string; thought?: boolean }> = j?.candidates?.[0]?.content?.parts ?? [];
      const txt = parts.filter((p) => !p.thought && p.text).map((p) => p.text ?? "").join("");
      const jsonStr = txt.includes("{") ? txt.slice(txt.indexOf("{"), txt.lastIndexOf("}") + 1) : txt;
      out = JSON.parse(jsonStr) as AssistOut;
    } else {
      const res = await fetchWithTimeout(
        "https://api.anthropic.com/v1/messages",
        {
          method: "POST",
          headers: { "content-type": "application/json", "x-api-key": a.key, "anthropic-version": "2023-06-01" },
          body: JSON.stringify({
            model: a.model,
            max_tokens: 200,
            system: SYSTEM + ' Respond with a JSON object: {"clean": string}.',
            messages: [{ role: "user", content: user }],
          }),
        },
        4000,
      );
      if (!res.ok) throw new Error(`anthropic ${res.status}`);
      const j = await res.json();
      const txt: string = j?.content?.map((c: { text?: string }) => c.text ?? "").join("") ?? "";
      out = JSON.parse(txt.slice(txt.indexOf("{"), txt.lastIndexOf("}") + 1)) as AssistOut;
    }
    const clean = typeof out?.clean === "string" ? out.clean.slice(0, 300) : "";
    return Response.json({ status: "ok", provider: g.key ? "gemini" : "anthropic", clean, ms: Date.now() - t0 });
  } catch (e) {
    return Response.json({ status: "error", error: String((e as Error).message ?? e), ms: Date.now() - t0 }, { status: 502 });
  }
}
