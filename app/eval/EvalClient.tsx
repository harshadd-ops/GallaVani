"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CORPUS } from "@/eval/corpus";
import { HELDOUT } from "@/eval/heldout";
import { runEval, scoreCase, type Report, type CaseResult } from "@/eval/score";
import { parse } from "@/lib/nlu/parse";
import { SEED_CATALOG, SEED_CUSTOMERS } from "@/lib/data/seed";

/** /eval — the same harness as `npm run eval`, executed live in the browser on the shipped parser. */
export default function EvalClient() {
  const [report, setReport] = useState<Report | null>(null);
  const [held, setHeld] = useState<CaseResult[]>([]);
  const [ms, setMs] = useState(0);
  const [probe, setProbe] = useState("Sunita ko dhai kilo chini, ek litre tel — nahi, do litre — aur pachaas rupaye jama");

  const run = () => {
    const t0 = performance.now();
    setReport(runEval(CORPUS));
    setHeld(HELDOUT.map((c) => scoreCase(c)));
    setMs(Math.round(performance.now() - t0));
  };
  useEffect(() => {
    const id = setTimeout(run, 50);
    return () => clearTimeout(id);
  }, []);

  const probeResult = parse(probe, { catalog: SEED_CATALOG, customers: SEED_CUSTOMERS });
  const hoOk = held.filter((h) => h.ok).length;

  return (
    <main className="mx-auto max-w-[72rem] px-[max(1rem,5%)] pt-10 pb-24">
      <Link href="/" className="ulink text-muted">← Counter</Link>
      <p className="eyebrow mt-6">Measured, not claimed</p>
      <h1 className="h2 mt-2">Hinglish eval <em>harness.</em></h1>
      <p className="mt-4 max-w-[44rem] text-[1.0625rem]">
        Every utterance below runs through the exact parser the counter uses — on this device, no API keys.
        <b> Bill-exact</b> means intent, customer, every item and quantity, and cash are all right to the paisa.
        <b> Safe-failure</b> means: when the engine is wrong, it asks a question instead of passing the bill silently.
      </p>

      {!report ? (
        <div className="mt-10 h-40 animate-pulse rounded-[2rem] bg-panel" />
      ) : (
        <>
          <section className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-5">
            <Tile k="Corpus" v={String(report.total)} s="utterances" />
            <Tile k="Bill-exact" v={`${report.billExact}%`} s="tuned corpus" />
            <Tile k="Held-out" v={held.length ? `${Math.round((hoOk / held.length) * 1000) / 10}%` : "—"} s={`${hoOk}/${held.length}, never tuned on`} />
            <Tile k="Safe-failure" v={`${report.safeFailure}%`} s={`${report.silentErrors} silent errors`} />
            <Tile k="Parser p95" v={`${report.p95} ms`} s={`whole run ${ms} ms`} />
          </section>

          <section className="mt-6 rounded-[2rem] bg-panel p-6">
            <div className="flex items-center justify-between">
              <h2 className="h4">Noise <em>robustness</em></h2>
              <button className="btn btn--sm" onClick={run}>↻ Run again</button>
            </div>
            <p className="mt-2 text-muted">Seeded simulated ASR damage: respellings, dropped words, fillers, and value-changing number confusions (do↔dus).</p>
            <div className="mt-5 space-y-3">
              {report.noise.map((n) => (
                <div key={n.level} className="grid grid-cols-[6rem_1fr] items-center gap-3">
                  <span className="mono">{Math.round(n.level * 100)}% damage</span>
                  <div className="space-y-1">
                    <Bar label="bill-exact" v={n.billExact} color="var(--vast)" />
                    <Bar label="safe-failure" v={n.safeFailure} color="var(--fathom)" />
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="mt-6 grid gap-6 md:grid-cols-2">
            <div className="rounded-[2rem] bg-panel p-6">
              <h2 className="h4">By <em>category</em></h2>
              <ul className="mt-4 divide-y divide-[var(--dark-10)]">
                {report.byCat.map((c) => (
                  <li key={c.cat} className="flex justify-between py-2"><span>{c.cat.replace(/_/g, " ")}</span><span className="money">{c.ok}/{c.n}</span></li>
                ))}
              </ul>
            </div>
            <div className="rounded-[2rem] bg-panel p-6">
              <h2 className="h4">Try the <em>parser</em></h2>
              <textarea value={probe} onChange={(e) => setProbe(e.target.value)} rows={3}
                className="mt-4 w-full rounded-[.75rem] border-2 border-lumen-dark bg-white px-3 py-2.5 outline-none focus:border-vast" />
              <pre className="mono mt-3 max-h-72 overflow-auto rounded-[1rem] bg-lumen p-3 !text-[.75rem] leading-relaxed">
                {JSON.stringify({ intent: probeResult.intent, customers: probeResult.customers, lines: probeResult.lines, cashPaise: probeResult.cashPaise, corrections: probeResult.corrections, confidence: probeResult.confidence, flags: probeResult.flags, latencyMs: probeResult.latencyMs }, null, 1)}
              </pre>
            </div>
          </section>

          <section className="mt-6 rounded-[2rem] bg-panel p-6">
            <h2 className="h4">Held-out <em>set</em></h2>
            <p className="mt-1 text-muted">Written after tuning and scored once. Failures are left visible on purpose.</p>
            <ul className="mt-4 space-y-1.5">
              {held.map((h) => (
                <li key={h.id} className="grid grid-cols-[1.5rem_1fr] gap-2">
                  <span className={h.ok ? "text-[var(--fathom)]" : "text-pulse"}>{h.ok ? "✓" : "✗"}</span>
                  <span>{h.text}{!h.ok && <span className="mono block text-pulse">{h.got}</span>}</span>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </main>
  );
}

function Tile({ k, v, s }: { k: string; v: string; s: string }) {
  return (
    <div className="rounded-[1.5rem] bg-fathom px-5 py-4 text-lumen">
      <div className="eyebrow !text-[var(--light-70)]">{k}</div>
      <div className="mt-1 font-serif text-[2.25rem] leading-none money">{v}</div>
      <div className="mt-1 text-[.8125rem] text-[var(--light-70)]">{s}</div>
    </div>
  );
}

function Bar({ label, v, color }: { label: string; v: number; color: string }) {
  return (
    <div className="flex items-center gap-2">
      <div className="h-3 flex-1 rounded-full bg-[var(--dark-10)]">
        <div className="h-3 rounded-full" style={{ width: `${v}%`, background: color }} />
      </div>
      <span className="mono w-28 text-right">{v}% {label}</span>
    </div>
  );
}
