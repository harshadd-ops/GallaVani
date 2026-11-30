"use client";

import Link from "next/link";
import { useApp } from "@/components/app/context";
import { GallaVaniLockup } from "@/components/ui/GallaVaniLogo";
import { Waveform } from "@/components/ui/Waveform";

const S = {
  ramesh: "Ramesh Sharma ke khaate mein do kilo Aashirvaad atta, ek litre Fortune tel — nahi, do litre tel — aur pachaas rupaye nagad jama",
  fix: "Sunita Devi ke khaate mein teen kilo chawal, nahi, do kilo chawal",
  ask: "Ramesh ko do Maggi aur ek Surf",
  pay: "Sunita Devi ne sau rupaye diye",
};

const TRIES: Array<{ k: string; text: string; note: string }> = [
  { k: "Payment", text: "Sunita Devi ne sau rupaye diye", note: "Cash received against udhaar" },
  { k: "Balance", text: "Ramesh gali paanch ka baaki kitna hai", note: "Answers aloud, or silently in Chupke mode" },
  { k: "Cash sale", text: "do Parle-G aur ek Colgate nagad", note: "No customer named, so it is a cash bill" },
  { k: "New item", text: "Arif ko ek packet Haldiram bhujia", note: "Not in the price list: it asks the price once, then learns it" },
  { k: "Devanagari", text: "रमेश शर्मा गली पांच के खाते में दो मैगी और आधा किलो चीनी", note: "Hindi script from Chrome's hi-IN recogniser" },
  { k: "New customer", text: "Pooja Verma ke khaate mein do kilo chini", note: "Opens a new khata from speech" },
  { k: "Day total", text: "aaj ka hisaab batao", note: "Today's bills, credit and cash" },
  { k: "Undo", text: "pichli entry cancel karo", note: "Adds a reversal; nothing is ever deleted" },
  { k: "Privacy", text: "chupke mode chalu karo", note: "Balances stop being spoken out loud" },
];

export function Landing() {
  return (
    <div className="relative">
      <Nav />
      <Hero />
      <Problem />
      <How />
      <Try />
      <Trust />
      <Measured />
      <Engines />
      <Judges />
      <Footer />
    </div>
  );
}

function TryBtn({ text, label = "Try it on the phone" }: { text: string; label?: string }) {
  const { ui, api } = useApp();
  return (
    <button disabled={api.touring} onClick={() => ui.trySentence(text)} className="btn btn--sm group">
      <span className="text-[var(--warning-fg)]"><Waveform height={12} barWidth={1.5} gap={1.5} /></span>
      {label} <span aria-hidden className="transition-transform group-hover:translate-x-0.5">→</span>
    </button>
  );
}

function TourBtn({ className = "" }: { className?: string }) {
  const { api, ui } = useApp();
  return (
    <button onClick={() => { ui.setTab("bolo"); ui.focusPhone(); void api.actions.runTour(); }} className={`btn btn--primary ${className}`}>
      {api.touring ? "■ Stop the tour" : "▶ Play the 45-second tour"}
    </button>
  );
}

function Nav() {
  return (
    <header className="sticky top-3 z-30 px-[max(1.5rem,4vw)]">
      <nav aria-label="Main" className="flex items-center gap-5 rounded-[var(--r-nav)] border-2 border-lumen-dark bg-lumen py-2 pr-2 pl-4">
        <a href="#top" className="group inline-flex items-center rounded-[var(--r-btn)] py-0.5 focus-visible:outline-offset-4" aria-label="GallaVani home">
          <GallaVaniLockup markSize={32} />
        </a>
        <div className="ml-auto flex items-center gap-5 text-[.9375rem] font-medium max-xl:hidden">
          <a className="ulink" href="#how">How it works</a>
          <a className="ulink" href="#try">Try it</a>
          <a className="ulink" href="#trust">Why trust it</a>
          <a className="ulink" href="#judges">For judges</a>
        </div>
        <a className="btn btn--sm btn--ghost max-xl:ml-auto" href="https://github.com/harshadd-ops/GallaVani" target="_blank" rel="noreferrer">GitHub</a>
        <TourBtn className="btn--sm" />
      </nav>
    </header>
  );
}

function Hero() {
  const { ui } = useApp();
  return (
    <section id="top" className="px-[max(1.5rem,4vw)] pt-14 pb-16">
      <p className="eyebrow">Track 04 · Small Business · voice khata for India&apos;s kirana counters</p>
      <h1 className="h1-sm mt-4 max-w-[12ch] text-[clamp(3.5rem,6.2vw,6rem)]">Bolke likho. <em>Khata pakka.</em></h1>
      <p className="mt-6 max-w-[38rem] text-[1.1875rem] leading-[1.5]">
        The phone on the right is the <b>real app</b> a shopkeeper keeps propped on the counter. Speak a whole bill once, in Hindi or Hinglish.
        GallaVani fixes your mid-sentence corrections, asks only about the unclear part, reads the bill back, and saves a checked udhaar entry with a WhatsApp parchi.
      </p>
      <div className="mt-8 grid max-w-[46rem] gap-3 sm:grid-cols-3">
        {[
          ["Who it's for", "The kirana owner with atta on their hands and four customers waiting."],
          ["What it does", "One spoken sentence becomes an itemised, priced, confirmed khata entry."],
          ["How to try", "Tap the big mic on the phone, or press ▶ Tour. No mic or API keys needed."],
        ].map(([k, v]) => (
          <div key={k} className="rounded-[var(--r-card)] bg-panel p-4">
            <p className="eyebrow">{k}</p>
            <p className="mt-1.5 text-[.9375rem] leading-snug">{v}</p>
          </div>
        ))}
      </div>
      <div className="mt-8 flex flex-wrap items-center gap-3">
        <TourBtn />
        <button className="btn btn--glow" onClick={() => ui.trySentence(S.ramesh)}>Say Ramesh&apos;s bill for me</button>
        <span className="flex items-center gap-2 text-[.9375rem] text-muted"><span aria-hidden className="text-[1.5rem]">→</span> the phone is live, keep scrolling, it stays with you</span>
      </div>
    </section>
  );
}

function Problem() {
  return (
    <section className="px-[max(1.5rem,4vw)] py-16">
      <p className="eyebrow">The counter problem</p>
      <h2 className="h2 mt-3 max-w-[16ch] text-[clamp(2.5rem,4.4vw,4rem)]">The busiest hands in India <em>can&apos;t type.</em></h2>
      <div className="mt-8 grid gap-4 xl:grid-cols-3">
        <Card t="The notebook" d="Fast to write, but no totals, no reminders, and an argument every time a customer says “itna nahi tha”." />
        <Card t="Ledger apps" d="Built for typing. With both hands busy and a queue at the counter, entries get skipped and the notebook comes back." />
        <Card t="GallaVani" d="Talk the way you already talk to the customer. The app writes, checks, reads it back and keeps the khata straight." dark />
      </div>
    </section>
  );
}

function Card({ t, d, dark }: { t: string; d: string; dark?: boolean }) {
  return (
    <div className={`rounded-[var(--r-card)] p-6 ${dark ? "bg-fathom text-lumen" : "bg-panel"}`}>
      <h3 className="h4 !text-[1.75rem]">{t}</h3>
      <p className={`mt-2 leading-snug ${dark ? "text-[var(--light-90)]" : ""}`}>{d}</p>
    </div>
  );
}

function How() {
  const steps = [
    { n: "1", t: <>Speak the <em>whole bill</em></>, q: S.ramesh, d: "Customer, items, quantities and cash paid, in one breath. Brands, Hindi numbers like dhai and sawa, and grams all work.", text: S.ramesh },
    { n: "2", t: <>Correct it <em>mid-sentence</em></>, q: S.fix, d: "“nahi”, “matlab”, “galat” or “balki” replace what came before, and the bill shows the old value struck through.", text: S.fix },
    { n: "3", t: <>It asks only the <em>shaky part</em></>, q: S.ask, d: "Two Ramesh Sharmas on the books? It asks “Gali do wale ya paanch wale?” and leaves the rest of the bill alone.", text: S.ask },
    { n: "4", t: <>Hear it back, say <em>“haan”</em></>, q: "Haan, bhej do", d: "It reads the bill and new balance aloud. One word saves it; the WhatsApp parchi is ready and undo is one tap away.", text: S.pay, label: "Try a payment" },
  ];
  return (
    <section id="how" className="scroll-mt-24 px-[max(1.5rem,4vw)] py-16">
      <p className="eyebrow">How it works at the counter</p>
      <h2 className="h2 mt-3 max-w-[18ch] text-[clamp(2.5rem,4.4vw,4rem)]">Four beats. <em>No typing.</em></h2>
      <ol className="mt-10 space-y-4">
        {steps.map((s) => (
          <li key={s.n} className="grid gap-4 rounded-[var(--r-panel)] bg-panel p-6 xl:grid-cols-[3rem_1fr_auto] xl:items-center">
            <span className="mono grid size-11 place-items-center rounded-full bg-vast !text-[1.125rem] text-lumen">{s.n}</span>
            <div>
              <h3 className="h4">{s.t}</h3>
              <p className="mt-2 rounded-[var(--r-card)] bg-lumen px-4 py-3 font-serif text-[1.1875rem] leading-snug italic">“{s.q}”</p>
              <p className="mt-2 max-w-[44rem] leading-snug text-muted">{s.d}</p>
            </div>
            <TryBtn text={s.text} label={s.label} />
          </li>
        ))}
      </ol>
    </section>
  );
}

function Try() {
  const { ui, api } = useApp();
  return (
    <section id="try" className="scroll-mt-24 px-[max(1.5rem,4vw)] py-16">
      <p className="eyebrow">No mic? No problem</p>
      <h2 className="h2 mt-3 max-w-[18ch] text-[clamp(2.5rem,4.4vw,4rem)]">Click a sentence, <em>watch the phone.</em></h2>
      <p className="mt-4 max-w-[40rem] text-[1.0625rem] leading-snug">Each card sends that exact sentence to the live app as if it was spoken: the same parser, state machine and on-device ledger. You can also type, or dictate with Wispr Flow or Gboard, in the phone&apos;s <b>Likho</b> box.</p>
      <div className="mt-8 grid gap-3 xl:grid-cols-3 sm:grid-cols-2">
        {TRIES.map((t) => (
          <button key={t.k} disabled={api.touring} onClick={() => ui.trySentence(t.text)} className="lift group flex flex-col items-start rounded-[var(--r-card)] border-2 border-transparent bg-panel p-5 text-left hover:border-vast disabled:opacity-50">
            <span className="eyebrow">{t.k}</span>
            <span className="mt-2 font-serif text-[1.25rem] leading-snug italic">“{t.text}”</span>
            <span className="mt-2 text-[.875rem] text-muted">{t.note}</span>
            <span className="mt-3 text-[.875rem] font-semibold">Send to phone <span aria-hidden className="inline-block transition-transform group-hover:translate-x-1">→</span></span>
          </button>
        ))}
      </div>
    </section>
  );
}

function Trust() {
  const items = [
    ["Works offline, zero keys", "docker compose up and the whole voice flow runs. Cloud keys only add better voices; nothing breaks without them."],
    ["AI never sets a price", "Every rupee comes from the shop's own price list, in integer paise. An optional AI only rewrites messy text, which is then re-checked by the rules."],
    ["Nothing is ever deleted", "Undo adds a reversal entry, so the khata keeps a complete trail if a customer ever disputes a bill."],
    ["Chupke mode", "Balances are never spoken aloud and stay blurred on screen, so nobody in the queue hears what a neighbour owes."],
    ["Data stays on the phone", "The ledger lives in the browser's IndexedDB. A customer can ask to be erased, and the shop can export a backup."],
    ["Tested in bazaar noise", "A built-in noise test plays crowd sound through the speaker; unclear words trigger a question instead of a wrong bill."],
  ];
  return (
    <section id="trust" className="scroll-mt-24 px-[max(1.5rem,4vw)] py-16">
      <p className="eyebrow">Why a shopkeeper can trust it</p>
      <h2 className="h2 mt-3 max-w-[18ch] text-[clamp(2.5rem,4.4vw,4rem)]">Money first. <em>Magic second.</em></h2>
      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        {items.map(([t, d]) => (
          <div key={t} className="rounded-[var(--r-card)] border-2 border-lumen-dark p-5">
            <h3 className="text-[1.125rem] font-semibold">{t}</h3>
            <p className="mt-1.5 leading-snug text-muted">{d}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

function Measured() {
  const stats = [
    ["96.7%", "bills exactly right on 30 held-out sentences the parser never saw"],
    ["100%", "on the 202-sentence tuned corpus (intent and bill)"],
    ["88.6%", "bills still exact with 20% of words corrupted, like a bad mic"],
    ["1.67 ms", "p95 parse time, on-device, no network"],
  ];
  return (
    <section className="px-[max(1.5rem,4vw)] py-16">
      <div className="rounded-[var(--r-panel)] bg-fathom p-8 text-lumen xl:p-12">
        <p className="eyebrow !text-[var(--light-70)]">Measured, not claimed</p>
        <h2 className="h2 mt-3 max-w-[18ch] text-[clamp(2.5rem,4.4vw,4rem)]">Run the numbers <em>yourself.</em></h2>
        <div className="mt-8 grid gap-6 sm:grid-cols-2 xl:grid-cols-4">
          {stats.map(([v, d]) => (
            <div key={v}>
              <div className="font-serif text-[3rem] leading-none tracking-[-0.03em] money">{v}</div>
              <p className="mt-2 text-[.9375rem] leading-snug text-[var(--light-90)]">{d}</p>
            </div>
          ))}
        </div>
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <Link href="/eval" className="btn btn--glow">Open the live eval harness →</Link>
          <span className="text-[.875rem] text-[var(--light-70)]">Same corpus runs in CI on every push (npm run eval).</span>
        </div>
      </div>
    </section>
  );
}

function Engines() {
  const { api } = useApp();
  const c = api.config;
  const rows: Array<[string, string, boolean]> = [
    ["Parser", "Rules engine, on-device", true],
    ["Mic", api.settings.sttEngine === "sarvam" && c?.stt.sarvam === "ready" ? `Sarvam ${c.stt.model ?? "saaras:v4"}` : "Browser Web Speech (free)", true],
    ["Voice", api.settings.ttsEngine === "sarvam" && c?.tts.sarvam === "ready" ? `Sarvam ${c.tts.model ?? "bulbul:v4-flash"}` : "Phone's own voice (free)", true],
    ["AI assist", c ? (c.assist.status === "ready" ? `${c.assist.provider} (optional)` : "Off: no key set") : "…", c?.assist.status === "ready"],
    ["Ledger", "IndexedDB on this device", true],
  ];
  return (
    <section className="px-[max(1.5rem,4vw)] py-16">
      <p className="eyebrow">Running right now</p>
      <h2 className="h2 mt-3 max-w-[18ch] text-[clamp(2.5rem,4.4vw,4rem)]">Free by default, <em>better with keys.</em></h2>
      <dl className="mt-8 divide-y divide-[var(--dark-10)] rounded-[var(--r-card)] bg-panel px-6">
        {rows.map(([k, v, ok]) => (
          <div key={k} className="flex items-center justify-between gap-4 py-3.5">
            <dt className="font-semibold">{k}</dt>
            <dd className="flex items-center gap-2 text-right"><span className={`size-2 rounded-full ${ok ? "bg-[var(--success-fg)]" : "bg-[var(--dark-30)]"}`} />{v}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-[.9375rem] text-muted">Change engines in the phone under <b>Aur → Engine</b>. Remove every key and the app still works end to end.</p>
    </section>
  );
}

function Judges() {
  const rows = [
    ["Run it", <><span className="mono rounded bg-panel px-1.5 py-0.5">docker compose up</span> then open localhost:3000. No .env, no keys.</>],
    ["No mic", <>Press <b>▶ Tour</b>, click any sentence above, or type in the phone&apos;s <b>Likho</b> box.</>],
    ["Keyboard", <><span className="kbd">Space</span> hold to talk · <span className="kbd">Esc</span> cancel · <span className="kbd">Ctrl</span> <span className="kbd">Z</span> undo last entry</>],
    ["On a phone", <>Open the same URL on Android Chrome: the app goes full screen, like an installed app.</>],
    ["Reset", <>Phone → <b>Aur → Demo reset</b> restores the demo shop with its 4 customers.</>],
  ];
  return (
    <section id="judges" className="scroll-mt-24 px-[max(1.5rem,4vw)] py-16">
      <p className="eyebrow">For judges</p>
      <h2 className="h2 mt-3 max-w-[18ch] text-[clamp(2.5rem,4.4vw,4rem)]">Five minutes, <em>end to end.</em></h2>
      <dl className="mt-8 space-y-3">
        {rows.map(([k, v]) => (
          <div key={k as string} className="grid gap-2 rounded-[var(--r-card)] bg-panel px-5 py-4 sm:grid-cols-[8rem_1fr]">
            <dt className="font-semibold">{k}</dt>
            <dd className="leading-snug">{v}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function Footer() {
  return (
    <footer className="px-[max(1.5rem,4vw)] pt-10 pb-10 text-[.875rem] text-muted">
      <div className="flex flex-wrap justify-between gap-4 border-t border-[var(--dark-10)] pt-6">
        <span>GallaVani by Team Chanakya · Scaler × Wispr Flow “India Runs on Voice” 2026 · Track 04</span>
        <span className="flex gap-4">
          <Link className="ulink" href="/eval">Eval harness</Link>
          <a className="ulink" href="https://github.com/harshadd-ops/GallaVani" target="_blank" rel="noreferrer">GitHub</a>
        </span>
      </div>
      <div aria-hidden className="mt-10 font-serif text-[11vw] leading-[0.8] tracking-[-0.05em] whitespace-nowrap text-[var(--dark-10)]">
        Galla<em>Vani</em>
      </div>
    </footer>
  );
}
