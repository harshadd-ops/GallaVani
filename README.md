# GallaVani: *bolke likho, khata pakka*

**A voice-first udhaar & cash ledger for Indian kirana counters.**
The shopkeeper says the bill out loud, once, in Hindi or Hinglish, the way they already do. GallaVani turns that into a checked, itemised entry. It handles corrections made mid-sentence (*"ek litre tel, nahi, do litre"*), asks only about the part it's unsure of (*"Gali do wale ya Gali paanch wale?"*), reads the bill back (quietly when it should), and keeps one-step undo for every entry.

> Scaler × Wispr Flow **"India Runs on Voice"** Hackathon 2026 · **Track 04: Small Business**

---

## ▶ Run it (one command, zero keys)

```bash
git clone https://github.com/harshadd-ops/GallaVani.git
cd GallaVani
docker compose up --build
```

Open **http://localhost:3000**. No `.env` file and no API keys are needed; the full voice flow works out of the box.

On a laptop you get a short landing page with the **real phone app pinned on the right**: it stays in view while you scroll, and every "Try it" card on the page sends that sentence to the live app. Open the same URL on a phone and the app goes full screen. The app has four tabs: **Bolo** (speak a bill), **Khata** (customers and balances), **Aaj** (today's entries, undo, receipts) and **Aur** (settings, items and prices, noise test, engines).

**Testing without a microphone?** Press **▶ Tour** on the phone (or **Play the 45-second tour** on the page), tap any sample under the bill, or click a sentence card on the landing page. Both run the real parser, real read-back speech and real ledger writes.

**With a mic:** use Chrome or Edge, tap the big mic on the phone (or hold **Space**) and say:

> *Ramesh Sharma ke khaate mein do kilo Aashirvaad atta, ek litre Fortune tel, nahi, do litre tel, aur pachaas rupaye nagad jama.*

GallaVani asks which Ramesh you mean, you say *"Gali do wale"*, it reads the bill back, and you say *"Haan, bhej do"*. The mic re-arms on its own after each question, so the whole flow is hands-free.

Other things to try: *"Sunita Devi ne sau rupaye diye"* · *"Ramesh gali paanch ka baaki kitna hai"* · *"Arif ko ek packet Haldiram bhujia"* (it learns a new item and its price) · *"pichli entry cancel karo"* · *"aaj ka hisaab batao"* · use **Aur → Shor test** to play real bazaar noise through your speakers while you talk · turn on **Chupke** (top right of the phone) so balances are never spoken aloud.

**Using Wispr Flow, Gboard voice typing or OS dictation?** Tap **Likho** on the phone and dictate into the box. A burst detector notices dictated text and submits it automatically after a 600 ms pause.

Local dev without Docker: `npm ci && npm run dev`. Tests: `npm test`. Eval: `npm run eval`.

---

## Why this design

| Counter reality | What GallaVani does |
|---|---|
| Hands covered in atta or oil, 4 customers waiting; typing an entry takes ~45 s / 14 taps | One spoken sentence holds the customer, every item, fractions (*pau, aadha, sawa, dedh, dhai, saadhe*), cash paid and corrections |
| People correct themselves mid-sentence | Repair markers (*nahi, matlab, sorry, galat, balki, I mean*) overwrite the right item or quantity in place. The card shows a red strike, then the new value |
| Two customers called "Ramesh Sharma" | Asks about **that slot only**. You answer by voice ("gali do wale", "pehla") or by tapping a big card |
| Noisy ASR mishears digits (do ↔ dus) | N-best consensus over 3 ASR alternatives, catalog-only pricing, quantity and cash sanity limits, a read-back before every save, undo after it |
| Saying a customer's debt out loud in front of neighbours | **Chupke mode** never speaks balances; they appear on screen only |
| Tier-3 internet, ₹1–2 margins | The parser and ledger run **on the device** (IndexedDB). Base tier costs ₹0 per shop per month |

**Money is owned by code, never by AI.** All amounts are integer paise and all quantities integer milli-units. Prices come from the catalog. The optional LLM only rewrites messy text, which then goes back through the deterministic parser.

## Architecture

```
Browser (the whole product)                                              Next.js server (optional keys only)
┌──────────────────────────────────────────────────────────────────┐    ┌──────────────────────────────────┐
│ Web Speech STT (hi-IN / en-IN, N-best×3) ─┐                      │    │ GET  /api/health                 │
│ OS dictation / Wispr Flow (burst detect) ─┼─▶ Hinglish NLU engine │    │ GET  /api/config  ("key not set")│
│ Sample chips / typing / tour             ─┘   normalize → translit │    │ POST /api/assist  Gemini/Claude  │
│                                              → numbers/fractions  │◀──▶│ POST /api/stt     Sarvam saarika │
│                                              → self-repair        │    │ POST /api/tts     Sarvam bulbul  │
│                                              → fuzzy catalog/cust │    └──────────────────────────────────┘
│                                              → intent + slot conf │
│ Counter state machine (pure reducer): IDLE→LISTEN→DISAMBIG/ASK_PRICE→CONFIRM→COMMIT                         │
│ Append-only event ledger (Dexie/IndexedDB), balances derived, undo = reversal event                          │
│ TTS: speechSynthesis (hi-IN) | Sarvam bulbul · Chupke filter · WebAudio bazaar-noise generator               │
└──────────────────────────────────────────────────────────────────┘
```

Key modules: [`lib/nlu/parse.ts`](lib/nlu/parse.ts) (rules engine) · [`lib/nlu/numbers.ts`](lib/nlu/numbers.ts) (Hindi number and fraction grammar) · [`lib/nlu/translit.ts`](lib/nlu/translit.ts) (Devanagari → Latin with schwa deletion) · [`lib/nlu/consensus.ts`](lib/nlu/consensus.ts) (N-best) · [`lib/machine/counter.ts`](lib/machine/counter.ts) (state machine) · [`lib/ledger/`](lib/ledger) (paise math, event ledger, receipts) · [`lib/voice/`](lib/voice) (STT, TTS, noise, burst detector).

## Measured, not claimed

`npm run eval` writes [`eval/REPORT.md`](eval/REPORT.md). The same harness runs live in the app at **`/eval`**.

- **202-utterance golden corpus** (132 hand-written + 70 templated): Devanagari, ASR misspellings, fractions, self-corrections, part payments, lookups, confirmation and disambiguation states, and safety cases that must trigger a question.
- **30-utterance held-out set**, written after tuning and scored once: **96.7% bill-exact (29/30)**. The one failure is left visible on purpose.
- **Simulated ASR damage sweep** (respellings, dropped words, fillers, value-changing number confusions) reports bill-exact and **safe-failure**: when the engine is wrong, does it ask instead of saving silently?
- CI (`.github/workflows/ci.yml`) runs typecheck → 91 unit and corpus tests → eval gate → Docker build → zero-key boot smoke test.

## Optional keys (all optional; see `.env.example`)

| Variable | Enables | Without it |
|---|---|---|
| `GEMINI_API_KEY` (`GEMINI_MODEL`, default `gemini-flash-lite-latest`) | AI assist: rewrites very messy utterances, but only when the rules engine fails | UI shows **"AI assist: key not set"**; the rules engine handles everything |
| `ANTHROPIC_API_KEY` (`ANTHROPIC_MODEL`) | The same assist via Claude, used if Gemini isn't set | same |
| `SARVAM_API_KEY` | Sarvam STT (any browser, better in noise) and natural Hindi TTS | Browser STT/TTS; Sarvam options show "key not set" |

Copy `.env.example` to `.env` and `docker compose up` picks the keys up. **Never commit real keys.** The Sarvam integration follows Sarvam's public REST API but hasn't been exercised with a live key in this build.

## Privacy & safety (DPDP-ready)

- Ledger data stays in the browser's IndexedDB. Raw audio is never stored. In Chrome, Web Speech recognition is processed by Google's speech service; this is disclosed here and in the engine panel.
- WhatsApp receipts need a per-customer opt-in and go out through free `wa.me` links (no Business API messages, no spam).
- **mitayein** (erase) on a customer hard-deletes their data after a confirmation. **⬇ Backup JSON** exports the whole khata.
- Nothing is saved without a read-back and an explicit "haan" or tap. Every saved entry can be reversed; reversals are themselves ledger entries, so the audit trail stays intact.

## Honest limitations

- Browser STT quality varies (best in Chrome/Edge). Firefox has no free Web Speech API; there, use the samples, typing or dictation, or set a Sarvam key.
- A digit confusion that produces another valid number (*do* → *dus*) can't be detected from one transcript. The live app relies on N-best disagreement, sanity limits, read-back and undo for this.
- Known held-out miss: *"ek Amul makkhan"* resolves to Amul milk (alias gap).
- The demo catalog and customers are seeded; **Aur → Demo reset** restores them.

## Repo map

```
app/            Next.js app (counter at /, eval at /eval, API routes)
components/     Counter UI (design-system tokens from docs/design-system.md)
lib/            nlu · machine · ledger · voice · server
eval/           corpus, held-out set, ASR-damage perturbation, scorer, report
tests/          vitest unit + corpus gate
deck/           pitch deck source + selectable-text PDF
demo/           ≤3:00 demo video script & shot list
PRD-BIBLE.md    product & engineering bible
```

License: MIT · Built during the hackathon (Nov 2026).
