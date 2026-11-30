<div align="center">

<img src="public/gallavani-logo.png" alt="GallaVani" width="140"/>

# GallaVani

**Bolke likho. Khata pakka.**

A voice-first udhaar & cash ledger for Indian kirana counters. The shopkeeper says the bill
out loud, once, in Hindi or Hinglish, and gets a checked, itemised khata entry: corrections
mid-sentence, a question only about the part it's unsure of, a read-back, and one-step undo.

<br/>

[![Live demo](https://img.shields.io/badge/Live_demo-gallavani.duckdns.org-0e5b49?style=for-the-badge)](https://gallavani.duckdns.org)
[![India Runs on Voice 2026](https://img.shields.io/badge/Scaler_×_Wispr_Flow-India_Runs_on_Voice_2026-ffa946?style=for-the-badge)](#)
[![Track 04](https://img.shields.io/badge/Track_04-Small_Business-1a1a1a?style=for-the-badge)](#)
[![License: MIT](https://img.shields.io/badge/License-MIT-22c55e?style=for-the-badge)](LICENSE)

[![Next.js 16](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![React 19](https://img.shields.io/badge/React-19-61dafb?logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178c6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-4-06b6d4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Dexie](https://img.shields.io/badge/IndexedDB-Dexie_4-4b5563)](https://dexie.org/)
[![Vitest](https://img.shields.io/badge/Vitest-94_tests-6e9f18?logo=vitest&logoColor=white)](tests)
[![Docker](https://img.shields.io/badge/Docker-zero--key_boot-2496ed?logo=docker&logoColor=white)](docker-compose.yml)

<br/>

<a href="https://gallavani.duckdns.org"><img src="docs/assets/hero.png" alt="GallaVani: landing page with the live phone app pinned on the right, mid-bill" width="100%"/></a>

</div>

---

> **Money is owned by code, never by AI.** Every amount is integer paise, every quantity integer
> milli-units, every price comes from the shop's catalog. The optional LLM only rewrites messy text,
> which then goes back through the same deterministic parser. Nothing is saved without a read-back
> and an explicit *"haan"*, and every saved entry can be reversed.

> **Note on numbers.** Every accuracy and latency figure below is produced by `npm run eval` and
> written to [`eval/REPORT.md`](eval/REPORT.md). The same harness runs live in the app at
> [`/eval`](https://gallavani.duckdns.org/eval). Nothing is hand-typed.

> **Note on screenshots.** Every image in this README is a real capture of the live app at
> [gallavani.duckdns.org](https://gallavani.duckdns.org), driven through its own sample sentences.
> Nothing is mocked.

---

## Table of contents

- [Overview](#overview) · [Why this is different](#why-this-is-different) · [The hero flow](#the-hero-flow)
- [Product walkthrough](#product-walkthrough) · [Visual gallery](#visual-gallery) · [Try it without a mic](#try-it-without-a-mic)
- [System architecture](#system-architecture) · [Repository structure](#repository-structure) · [The voice pipeline](#the-voice-pipeline)
- [Algorithms](#algorithms) · [Measured, not claimed](#measured-not-claimed)
- [Technology stack](#technology-stack) · [Quick start](#quick-start) · [Commands](#commands) · [Optional keys](#optional-keys)
- [API routes](#api-routes) · [Deployment](#deployment) · [Privacy & safety](#privacy--safety)
- [Honest limitations](#honest-limitations) · [Roadmap](#roadmap) · [License](#license)

---

## Overview

Rush hour at a kirana counter: hands covered in atta or oil, three to five customers waiting,
70–80 dB of bazaar noise. Typing one three-item udhaar entry into a ledger app takes about
**45 seconds and 14 taps**, so entries get skipped, scribbled on a parchi, or reconstructed at
night, and the shop loses money it never recorded.

Shopkeepers already *say* the bill out loud. GallaVani listens to that one sentence and turns it
into a structured entry:

> *"Ramesh Sharma ke khaate mein do kilo Aashirvaad atta, ek litre Fortune tel, nahi, do litre tel,
> aur pachaas rupaye nagad jama."*

It resolves the customer, every item and quantity (including *pau, aadha, sawa, dedh, dhai, saadhe*),
applies the mid-sentence correction, splits cash from udhaar, prices everything from the catalog,
and reads the bill back before saving. The parser and ledger run **on the device**, so the base tier
costs **₹0 per shop per month** and works offline with **zero API keys**.

---

## Why this is different

| Counter reality | Typical ledger app | **GallaVani** |
|---|---|---|
| Hands busy, queue waiting | ~45 s / 14 taps per entry | **one spoken sentence** holds customer, items, fractions, cash and corrections |
| People correct themselves mid-sentence | re-type the line | repair markers (*nahi, matlab, sorry, galat, balki, I mean*) overwrite the right slot in place; the card shows a strike, then the new value |
| Two customers called "Ramesh Sharma" | pick from a list, start over | asks about **that slot only**: *"Gali do wale ya Gali paanch wale?"*, answered by voice or tap |
| Noisy speech recognition (*do* ↔ *dus*) | silent wrong entry | N-best consensus, catalog-only pricing, sanity limits, read-back before save, undo after |
| Saying a debt aloud in front of neighbours | n/a | **Chupke mode** never speaks balances; they appear on screen only |
| Tier-3 internet, ₹1–2 margins | cloud-dependent | parser + ledger on-device (IndexedDB), **₹0/shop/month** base tier |

---

## The hero flow

One sentence, one question, one *"haan"*. Left to right: the idle counter, the duplicate-customer
question (note the **1 L → 2 L** correction struck through on the bill), the read-back with
cash and udhaar split, and the saved entry with WhatsApp parchi and undo.

![Hero flow: speak, disambiguate, confirm, saved](docs/assets/hero-flow.png)

```mermaid
sequenceDiagram
    participant S as Shopkeeper
    participant P as GallaVani (phone)
    S->>P: "Ramesh Sharma ... do kilo atta, ek litre tel, nahi, do litre tel, pachaas nagad"
    P-->>P: parse → repair 1 L → 2 L → price from catalog
    P->>S: "Do Ramesh Sharma hain. Gali do wale ya Gali paanch wale?"
    S->>P: "Gali do wale"
    P->>S: reads the bill back (quietly in Chupke mode)
    S->>P: "Haan, bhej do"
    P-->>P: append CREDIT_SALE event · balance derived · undo armed
    P->>S: Save ho gaya · Parchi bhejo (WhatsApp) · Wapas lo
```

The mic re-arms after every question, so the whole flow is hands-free.

---

## Product walkthrough

On a laptop, the site is a short landing page with the **real phone app pinned on the right**: it
stays in view while you scroll, and every "Try it" card on the page drives the live app. On a phone
the same URL opens the app full screen. The app has four tabs.

![The four tabs: Khata, customer page, Aaj, Aur](docs/assets/tabs.png)

### 1. Bolo · speak a bill

<img src="docs/assets/bolo.png" alt="Bolo tab asking which Ramesh Sharma" width="250" align="right"/>

The big mic, the live transcript, and the bill card. Corrections render as a red strike and the new
value; uncertain slots are highlighted and asked about one at a time; the read-back is followed by
*Haan / Nahi*. After saving, a card offers **Parchi bhejo** (WhatsApp) and **Wapas lo** (undo).

- **Implementation:** [`BoloScreen.tsx`](components/app/BoloScreen.tsx),
  [`PhoneApp.tsx`](components/app/PhoneApp.tsx) (dock, mic, Likho box, keyboard shortcuts:
  hold `Space` to talk, `Esc` to cancel, `Ctrl+Z` to undo).

<br clear="right"/>

### 2. Khata · customers and balances

<img src="docs/assets/khata.png" alt="Customer page with balance, payment and WhatsApp opt-in" width="250" align="right"/>

Total baaki, search, add a customer (name, gali, WhatsApp number), and a per-customer page with
balance, *Jama likho* (payment), last parchi, WhatsApp opt-in, full history, downloadable receipts,
and DPDP erase (*mitayein*) with confirmation.

- **Implementation:** [`KhataScreen.tsx`](components/app/KhataScreen.tsx),
  receipts in [`lib/ledger/receipt.ts`](lib/ledger/receipt.ts).

<br clear="right"/>

### 3. Aaj · today's hisaab

<img src="docs/assets/aaj.png" alt="Aaj tab with today's udhaar, nagad, zero-edit meter and entries" width="250" align="right"/>

Udhaar, nagad, bill count and cash sales for the day, the zero-edit meter, every entry with its
reversal, and **Download aaj ka hisaab**.

- **Implementation:** [`AajScreen.tsx`](components/app/AajScreen.tsx).

<br clear="right"/>

### 4. Aur · settings and tools

<img src="docs/assets/aur.png" alt="Aur tab with shop profile, Chupke, hands-free, language and Shor test" width="250" align="right"/>

Owner & shop profile, Chupke, hands-free, mute, language, **Shor test** (plays generated bazaar
noise while you talk), items & prices (add or edit SKUs), engine selection with live status, the
45-second tour, demo reset, backup JSON, and about.

- **Implementation:** [`AurScreen.tsx`](components/app/AurScreen.tsx).

<br clear="right"/>

### Landing page

Problem, how it works, nine sentence cards that run in the live phone, trust, measured results,
the engine status (read live from `/api/config`), and a judge-oriented summary.

![Landing page with the phone app pinned on the right](docs/assets/landing.png)

- **Implementation:** [`Landing.tsx`](components/landing/Landing.tsx),
  [`Shell.tsx`](components/app/Shell.tsx) (one engine instance shared by page and phone).

---

## Visual gallery

| | | |
|:---:|:---:|:---:|
| <img src="docs/assets/bolo.png" width="230"/> | <img src="docs/assets/chupke.png" width="230"/> | <img src="docs/assets/khata.png" width="230"/> |
| **Slot-level question** · only the unclear customer is asked | **Balance lookup** · ₹420 shown on screen (spoken only when Chupke is off) | **Customer khata** · balance, payment, WhatsApp opt-in, history |
| <img src="docs/assets/aaj.png" width="230"/> | <img src="docs/assets/aur.png" width="230"/> | <img src="docs/assets/eval.png" width="230"/> |
| **Aaj ka hisaab** · day totals, zero-edit meter, reversible entries | **Aur** · profile, Chupke, hands-free, language, Shor test | **`/eval`** · the eval harness running live in the browser |

---

## Try it without a mic

```mermaid
flowchart LR
    A["Open the site"] --> B["▶ Tour<br/>45-second guided flow"]
    A --> C["Tap a sample chip<br/>under the bill"]
    A --> D["Click a sentence card<br/>on the landing page"]
    A --> E["Likho box<br/>type or dictate"]
    B & C & D & E --> F["Real parser · real read-back · real ledger writes"]
    style F fill:#f2f1dd,stroke:#0e5b49,color:#1a1a1a
```

**With a mic:** use Chrome or Edge, tap the big mic (or hold `Space`) and say the hero sentence above.
Other things to try: *"Sunita Devi ne sau rupaye diye"* · *"Ramesh gali paanch ka baaki kitna hai"* ·
*"Arif ko ek packet Haldiram bhujia"* (learns a new item and its price) · *"pichli entry cancel karo"* ·
*"aaj ka hisaab batao"*.

**Wispr Flow, Gboard voice typing or OS dictation:** tap **Likho** and dictate into the box. A burst
detector recognises dictated text and submits it after a 600 ms pause, so any voice keyboard becomes
an input. (Wispr Flow's public developer API is enterprise-only; this works with the regular app.)

---

## System architecture

```mermaid
flowchart TB
    subgraph IN["Input tiers"]
        WS["Web Speech STT<br/>hi-IN / en-IN · N-best ×3"]
        DIC["Wispr Flow / OS dictation<br/>burst detector"]
        UI["Sample chips · typing · tour"]
        SAR["Sarvam saaras:v4<br/>(optional key)"]
    end

    subgraph DEV["Browser: the whole product"]
        NLU["Hinglish NLU<br/>normalize → translit → numbers<br/>→ self-repair → fuzzy match → intent"]
        SM["Counter state machine<br/>pure reducer"]
        LED["Append-only event ledger<br/>Dexie / IndexedDB · integer paise"]
        TTS["Read-back<br/>speechSynthesis or Sarvam bulbul · Chupke filter"]
        NLU --> SM --> LED
        SM --> TTS
    end

    subgraph SRV["Next.js server: optional keys only"]
        API["/api/health · /api/config<br/>/api/assist · /api/stt · /api/tts"]
    end

    IN --> NLU
    SAR -.-> API
    NLU -. "low confidence only" .-> API
    TTS -.-> API
```

- **The browser is the product.** Parsing, state, ledger and speech all run client-side. The server
  only proxies optional cloud calls and reports which engines are configured, never key material.
- **State machine:** `IDLE → LISTENING → DISAMBIGUATING / ASK_PRICE / KEYPAD → CONFIRMING → COMMITTED`
  ([`lib/machine/counter.ts`](lib/machine/counter.ts)), fully unit-tested.
- **Ledger:** events are appended, balances are derived, and undo writes a `REVERSAL` event, so the
  audit trail is never rewritten ([`lib/ledger/`](lib/ledger)).

---

## Repository structure

```
GallaVani/
├── app/                        # Next.js App Router
│   ├── page.tsx · layout.tsx   #   landing + pinned phone · metadata, JSON-LD
│   ├── eval/                   #   live evaluation harness (/eval)
│   └── api/                    #   health · config · assist · stt · tts
│
├── components/
│   ├── app/                    # the phone app: Shell · PhoneApp · Bolo · Khata · Aaj · Aur
│   ├── landing/Landing.tsx     # the landing story and "Try it" cards
│   ├── counter/                # useCounter() engine hook · client-only entry
│   └── ui/                     # logo · waveform · count-up
│
├── lib/
│   ├── nlu/                    # parse · numbers · hindi-words · translit · phonetic · consensus · lexicon
│   ├── machine/counter.ts      # counter state machine (pure reducer)
│   ├── ledger/                 # money (paise math) · ledger · db (Dexie) · receipt
│   ├── voice/                  # Web Speech + Sarvam STT · TTS · bazaar noise · burst detector
│   ├── server/env.ts           # optional key detection
│   └── data/seed.ts            # demo catalog and customers
│
├── eval/                       # 202-utterance corpus · 30 held-out · ASR damage · scorer → REPORT.md
├── tests/                      # Vitest: corpus gate · ledger · machine · numbers · translit
├── scripts/                    # parse-cli · zero-key Docker smoke test
├── public/                     # icons · logo · robots.txt · sitemap.xml · llms.txt
├── docs/
│   ├── design-system.md        # design tokens and component rules
│   └── assets/                 # README screenshots (captured from the live app)
├── deck/                       # pitch deck source (HTML) → PDF + PPTX builders
├── demo/                       # demo video script
├── deploy/                     # nginx site + VM deploy script
├── .github/workflows/ci.yml    # typecheck → tests → eval gate → Docker zero-key smoke
├── Dockerfile · docker-compose.yml
└── LICENSE
```

---

## The voice pipeline

```mermaid
flowchart LR
    A["Audio"] --> B["STT<br/>N-best ×3"]
    B --> C["normalize<br/>fillers · Devanagari"]
    C --> D["translit<br/>schwa deletion"]
    D --> E["numbers<br/>pau · dhai · saadhe"]
    E --> F["self-repair<br/>nahi · matlab"]
    F --> G["fuzzy match<br/>catalog · customers"]
    G --> H{"confident?"}
    H -- yes --> I["read-back"]
    H -- "one slot unsure" --> J["ask that slot"]
    H -- "unparseable" --> K["optional LLM rewrite<br/>→ back to parse"]
    J --> I
    K --> C
    I --> L["haan → append event"]
    style H fill:#fcf8d8,stroke:#5e5515,color:#1a1a1a
    style L fill:#f2f1dd,stroke:#0e5b49,color:#1a1a1a
```

---

## Algorithms

### Hindi number and fraction grammar

[`lib/nlu/numbers.ts`](lib/nlu/numbers.ts) parses cardinals, compounds and the fractions a counter
actually uses: `pau = 0.25`, `aadha = 0.5`, `pauna = 0.75`, `sawa N = N + 0.25`, `dedh = 1.5`,
`dhai = 2.5`, `saadhe N = N + 0.5`, plus `dhai sau = 250` and `sawa sau = 125`. Results are integer
milli-units, so `2.5 kg` is stored as `2500`.

### Mid-sentence self-repair

Repair markers (*nahi, nahin, matlab, sorry, galat, balki, change karo, I mean*) bind to the nearest
compatible preceding item or quantity and overwrite it in place, keeping the original for the
strike-through on screen ([`lib/nlu/parse.ts`](lib/nlu/parse.ts)).

### Transliteration and phonetic matching

[`translit.ts`](lib/nlu/translit.ts) converts Devanagari to Latin with schwa deletion;
[`phonetic.ts`](lib/nlu/phonetic.ts) folds spellings (*Aashirvaad ↔ ashirvad*) and scores names with
Jaro-Winkler, so customer and item lookups survive recognition variance.

### N-best consensus

[`consensus.ts`](lib/nlu/consensus.ts) parses up to three recognition alternatives and compares slots.
If they disagree on a quantity (*do* vs *dus*), only that slot is flagged and asked about.

### Slot-level confidence

Each slot carries its own confidence. Ambiguous customers, unknown items, implausible quantities or
cash amounts each raise one targeted question instead of rejecting the whole utterance.

### Burst detection for dictation

[`burst.ts`](lib/voice/burst.ts) distinguishes dictated text from typing by arrival rate and submits
after a 600 ms quiet period.

---

## Measured, not claimed

`npm run eval` writes [`eval/REPORT.md`](eval/REPORT.md); the same harness runs at `/eval`.

![The /eval page: corpus, bill-exact, held-out, safe-failure, parser p95, noise robustness](docs/assets/eval.png)

| Metric | Result |
|---|---|
| Golden corpus | **202 utterances** (132 hand-written + 70 templated, 19 categories) |
| Bill-exact (intent, customer, every item and quantity, cash) | **100%** |
| Safe-failure rate (wrong parses flagged instead of saved) | **100%** |
| Silent money errors | **0** |
| **Held-out set** (30 utterances written after tuning, scored once) | **96.7% bill-exact (29/30)** |
| Parser latency p50 / p95 | 1.44 ms / 2.84 ms |

**Simulated recognition damage** (respellings, dropped words, fillers, value-changing number swaps):

| Token damage | Bill-exact | Safe-failure |
|---|---|---|
| 0% | 100% | 100% |
| 10% | 94.0% | 80.0% |
| 20% | 88.6% | 78.9% |
| 30% | 80.2% | 60.6% |

> The main corpus was used while building the engine, so its score is optimistic by construction.
> The held-out number is the honest generalisation estimate, and its one miss is left visible on
> purpose (see [limitations](#honest-limitations)).

CI ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) runs typecheck, 94 unit and corpus tests,
the eval gate (fails below 90% bill-exact), a Docker build, and a zero-key boot smoke test.

---

## Technology stack

| Layer | Technology |
|---|---|
| **Framework** | Next.js 16 (App Router) · React 19 · TypeScript 5.9 |
| **Styling** | Tailwind CSS 4 · CSS custom-property design tokens · GSAP |
| **Type** | EB Garamond · Figtree · JetBrains Mono · Noto Sans Devanagari |
| **Storage** | Dexie 4 over IndexedDB (append-only event ledger) |
| **Speech (default)** | Web Speech API (STT) · `speechSynthesis` (TTS) |
| **Speech (optional)** | Sarvam AI `saaras:v4` STT · `bulbul:v4-flash` TTS |
| **Assist (optional)** | Gemini (`gemini-flash-lite-latest`) or Claude, low-confidence rewrite only |
| **Receipts** | free `wa.me` WhatsApp links · downloadable text receipts |
| **Testing** | Vitest · tsx eval harness |
| **Container** | Docker (Node 22 Alpine, standalone output) |

---

## Quick start

**One command, zero keys**

```bash
git clone https://github.com/harshadd-ops/GallaVani.git
cd GallaVani
docker compose up --build
```

Open **http://localhost:3000**. No `.env` file and no API keys are needed; the full voice flow works
out of the box.

**Local development** (Node 22+)

```bash
npm ci
npm run dev          # http://localhost:3000
```

---

## Commands

| Command | Purpose |
|---|---|
| `npm run dev` | Dev server on `:3000` |
| `npm run build` · `npm start` | Production build and server |
| `npm test` | Vitest unit and corpus tests |
| `npm run eval` | Hinglish eval → `eval/REPORT.md` and `deck/metrics.json` |
| `npm run verify` | Typecheck + tests + eval |
| `npx tsx scripts/parse-cli.ts "<sentence>"` | Parse one sentence from the terminal |
| `bash scripts/smoke.sh` | Build the image and check a zero-key boot |
| `node deck/build-deck.mjs` | Rebuild the pitch deck PDF (see `deck/`) |

---

## Optional keys

All optional; see [`.env.example`](.env.example). Copy it to `.env` and `docker compose up` picks the
keys up. **Never commit real keys.**

| Variable | Enables | Without it |
|---|---|---|
| `GEMINI_API_KEY` (`GEMINI_MODEL`) | AI assist for very messy utterances, only when the rules engine fails | UI shows *"AI assist: key not set"*; the rules engine handles everything |
| `ANTHROPIC_API_KEY` (`ANTHROPIC_MODEL`) | The same assist via Claude, if Gemini isn't set | same |
| `SARVAM_API_KEY` (`SARVAM_STT_MODEL`, `SARVAM_TTS_*`) | Sarvam STT (any browser, better in noise) and natural Hindi TTS | browser STT/TTS |
| `NEXT_PUBLIC_SITE_URL` (build arg) | Public origin for canonical / Open Graph URLs | `https://gallavani.duckdns.org` |

---

## API routes

| Route | Method | Purpose |
|---|---|---|
| `/api/health` | GET | `{ ok: true, app: "gallavani", time }` liveness probe |
| `/api/config` | GET | Which optional engines are `ready` / `not set` (never exposes keys) |
| `/api/assist` | POST | Low-confidence text rewrite via Gemini or Claude |
| `/api/stt` | POST | Sarvam speech-to-text proxy |
| `/api/tts` | POST | Sarvam text-to-speech proxy |

Crawler files are served from `public/`: [`robots.txt`](public/robots.txt) (all public pages open to
search and AI crawlers; paid API routes excluded), [`sitemap.xml`](public/sitemap.xml),
[`llms.txt`](public/llms.txt) and [`llms-full.txt`](public/llms-full.txt).

---

## Deployment

The live instance runs on a Linux VM behind nginx with a Let's Encrypt certificate (HTTPS is
required for microphone access).

```bash
# on the VM, from the project folder
bash deploy/deploy.sh gallavani.duckdns.org   # builds, binds 127.0.0.1:3130, installs the nginx site
sudo certbot --nginx -d gallavani.duckdns.org # first time only
```

[`deploy/nginx/gallavani.conf`](deploy/nginx/gallavani.conf) proxies to the container;
`GALLAVANI_BIND` in `.env` keeps the container off public ports.

---

## Privacy & safety

- Ledger data stays in the browser's IndexedDB. Raw audio is never stored. In Chrome, Web Speech
  recognition is processed by Google's speech service; this is disclosed in the engine panel.
- WhatsApp receipts need a per-customer opt-in and go out through free `wa.me` links (no Business
  API messages, no spam).
- **mitayein** (erase) hard-deletes a customer's data after confirmation; **Backup JSON** exports the
  whole khata.
- Nothing is saved without a read-back and an explicit *"haan"* or tap. Reversals are themselves
  ledger entries, so the audit trail stays intact.

---

## Honest limitations

- Browser STT quality varies (best in Chrome and Edge). Firefox has no free Web Speech API; use the
  samples, typing or dictation there, or set a Sarvam key.
- A digit confusion that produces another valid number (*do* → *dus*) can't be detected from one
  transcript. The app relies on N-best disagreement, sanity limits, read-back and undo.
- Known held-out miss: *"ek Amul makkhan"* resolves to Amul milk (alias gap).
- The demo catalog and customers are seeded; **Aur → Demo reset** restores them.

---

## Roadmap

- **Multi-device khata.** Server sync over the event log, so the owner and a counter helper share one ledger.
- **Hands-off capture.** Headset / Bluetooth media-button push-to-talk and a wake word.
- **Collections.** UPI collect deep links and daily WhatsApp Business utility digests (one per day, not per bill).
- **Shop operations.** Stock deduction from sales and a GST statement export.
- **Regional packs.** Marathi, Gujarati and Tamil lexicons through the same pipeline.
- **Field data.** Real recorded bazaar audio added to the eval set; an Android TWA wrapper.

---

## License

Released under the [MIT License](LICENSE). Built during the Scaler × Wispr Flow
"India Runs on Voice" Hackathon 2026, Track 04: Small Business.

<div align="center">
<br/>
<sub><b>GallaVani</b> · Bolke likho, khata pakka</sub>
</div>
