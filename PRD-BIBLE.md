# GallaVani — PRD & Project Bible (Round 2 build, v1.0)

> **One line:** The shopkeeper says the bill out loud, once, the way they already do. GallaVani turns that into a checked, itemised udhaar/cash entry: it handles mid-sentence corrections, asks only about the part it's unsure of, reads the bill back (quietly when it should), and gives an undo for every entry.
>
> **Track:** 04 · Small Business · Scaler × Wispr Flow "India Runs on Voice" 2026
> **Deadline:** 30 Nov 2026, 11:59 PM IST (Submit is final once verified)
> **Owner of this doc:** Claude (Principal Product Architect / Lead Engineer)
> **Status:** Approved and built (29–30 Nov 2026). Changes made during the build:
> - Optional AI assist uses **Google Gemini** (`GEMINI_API_KEY`, default `gemini-flash-lite-latest`), with Anthropic as the fallback. It rewrites messy text that the rules engine then re-parses, so it still never touches prices.
> - Eval: a 202-utterance tuned corpus **plus a 30-utterance held-out set** (96.7% on first scoring), so we report an honest generalisation number.
> - Docker smoke test unsets host-shell keys, so "zero-key" really means zero keys.

---

## 0. TL;DR: the decisions that matter

| Decision | Choice | Why |
|---|---|---|
| App shape | **One Next.js 16 app (App Router, standalone output) in one Docker service**, port `3000:3000` | One container is the least fragile thing the 60-second automated boot can test. It needs no DB container and has no start-up ordering race. |
| Where the intelligence lives | **A deterministic TypeScript Hinglish NLU engine that runs in the browser** (normalise → transliterate → number/fraction parse → self-repair → fuzzy catalog/customer match → intent) | Zero keys, offline, under 10 ms, unit-testable, and it can never make up a rupee amount. This is the core of the product, not a fallback. |
| Speech-to-text (STT) | **Tier 0:** Web Speech API (`hi-IN` / `en-IN`), N-best ×3 · **Tier 1 (optional key):** Sarvam `saaras` via a server proxy · **Tier 2 (always works):** OS dictation into the command pill (Wispr Flow, Gboard voice typing, Windows/macOS dictation) picked up by the design.md *burst detector*, plus sample chips and typing | Every judge can test the full flow: with a mic, without a mic, without keys, and in any browser. |
| Text-to-speech (TTS) | **Tier 0:** browser `speechSynthesis` (`hi-IN` voice when present) · **Tier 1 (optional key):** Sarvam `bulbul` | Zero-key by default. Better voice when a key is set. |
| LLM | **Optional, used only when the rules engine has low confidence** (Anthropic Claude Haiku 5.5, `ANTHROPIC_API_KEY`). It returns *slots only*, which are validated against the catalog. **Prices always come from code.** | It brings in a second system only when it's needed, and it can't change money. With no key, the UI shows "AI assist: key not set". |
| Persistence | **Local-first IndexedDB (Dexie) holding an append-only event ledger.** Money is integer paise and quantities are integer milli-units. Balances are derived from the log. Undo writes a reversal entry. Includes JSON export/import. | Works offline at the counter. Every live-link visitor gets their own clean shop with no shared-DB mess. The event log makes Round 3 server sync simple. |
| Receipts | **`wa.me` deep links** carrying an itemised bilingual receipt, gated per customer on opt-in | ₹0 per message. The WhatsApp Business API would cost about ₹345 per shop per month. |
| Proof of quality | **Hinglish eval harness:** 150+ golden utterances plus an ASR-noise perturbation generator. Runs in Vitest/CI **and** live on an in-app `/eval` page | Accuracy we measure, not accuracy we claim. Nexus and Together Fund both look for this. |
| Design | `design.md` foundation: cream paper, EB Garamond + Figtree + JetBrains Mono, the double-border dark **CommandPill**, DiffChips, CountUp, signal-flash, FLIP beats, a reduced-motion contract | A calm, Wispr-grade feel instead of a purple-gradient dashboard. |

---

## 1. Product scope

### 1.1 Problem (from Round 1, kept)
Rush hour at a kirana counter: hands covered in atta or oil, 3–5 customers waiting, 70–80 dB of noise. Typing one 3-item udhaar entry into Khatabook or OkCredit takes about 45 s and about 14 taps, so shopkeepers write on parchis or rely on memory. They lose **₹3,500–₹8,000 a month** (Round 1 estimate) to unrecorded items, arithmetic mistakes and disputes. On Reddit in 2026, merchants say they're leaving OkCredit over its 2-transaction-a-day paywall and its ads [war-room S34].

### 1.2 Users
- **Primary:** the kirana owner or counter helper. Speaks Hindi or Hinglish with a regional accent, often semi-literate in English, using a mid-range Android phone propped at the counter or a cheap laptop.
- **Secondary:** the household customer who receives the itemised WhatsApp parchi (trust, fewer disputes).
- **Evaluator persona (Round 2 specific):** a judge on a laptop who may have **no mic, no keys, Firefox, or no patience.** They must reach a full end-to-end "wow" in under 60 s.

### 1.3 Round 2 scope (must ship today)
1. **Voice bill entry (credit sale):** one sentence produces customer, items, quantities with fractions, price and an updated balance.
2. **Cash payment / jama:** "Sunita ne sau rupaye jama kiye" adds a payment entry.
3. **Mixed sale and part payment in one sentence:** items plus "pachaas nagad jama".
4. **Mid-sentence self-correction:** markers like *nahi, matlab, sorry, galat, balki, change karo* overwrite the item or quantity in place. The UI shows a red strikethrough that turns into the green new value.
5. **Slot-level disambiguation:** a duplicate customer ("Gali 2 ya Gali 5?"), a low-confidence quantity, or an N-best disagreement on a digit each trigger a question about **that slot only**. The answer comes by voice ("do wala", "gali paanch", "pehla") or by tapping a large numbered card.
6. **Read-back and voice confirmation:** "haan / save karo / bhej do / theek hai" commits. "nahi / cancel" aborts. Edits work while confirming: "ek Maggi aur jodo", "tel hatao", "tel teen litre karo".
7. **Voice lookups:** "Ramesh ka baaki kitna hai?", "aaj ka kul udhaar?", "aaj ki bikri?"
8. **Undo by voice or Ctrl+Z:** "pichla wala cancel karo" asks for confirmation, then writes a reversal entry. Nothing is ever deleted silently.
9. **Unknown item learning:** "Yeh naya item hai, daam kitna?" → "saath rupaye kilo" → the item is added to the catalog and the alias is saved. This builds **personal context memory**, the Wispr/Together Fund moat.
10. **Chupke (privacy) mode:** balances and debts are **never spoken aloud** while it's on. The shopkeeper sees them on screen and the speaker says only "Bill taiyaar hai, screen dekhiye". On by default for balance lookups.
11. **WhatsApp receipt** through a `wa.me` link (per-customer opt-in) and a receipt preview drawer.
12. **Bazaar noise simulator:** WebAudio-generated traffic, horns and chatter played **through the real speakers**, so the mic actually hears the noise during the demo. No audio files.
13. **Zero-mic judge path:** sample chips for the whole script (including "haan"), typed input, OS dictation, and a **"▶ 45-second tour"** that plays the full flow automatically with TTS.
14. **Trust meter:** a live **Zero-Edit Rate** (% of bills confirmed on the first read-back), median speak-to-commit time and parser latency. These are Wispr's own north-star metrics, shown in the product.
15. **`/eval` page:** runs the golden Hinglish corpus in the browser and shows accuracy per category and the noise-robustness curve.

### 1.4 Explicitly out of scope for Round 2 (planned for Round 3, see §14)
Multi-device server sync, the WhatsApp Business API, UPI collect links, inventory/stock, GST invoices, wake-word, headset media-button trigger, regional TTS beyond Hindi, a native Android shell.

---

## 2. User flows (canonical demo script = test corpus)

### Flow A: Credit sale with self-correction and duplicate customer (the hero flow)
```
IDLE ──tap mic / hold Space / say via OS dictation──▶ LISTENING
Shopkeeper: "Ramesh Sharma ke khaate mein do kilo Aashirvaad atta, ek litre Fortune tel —
             nahi, do litre tel — aur pachaas rupaye nagad jama."
LISTENING ──final result (N-best×3)──▶ PARSING (<10 ms)
  items:  Atta 2 kg × ₹55 = ₹110 · Oil 1 L → 2 L × ₹145 = ₹290 (correction chip "1L→2L")
  cash:   ₹50 · net udhaar +₹350
  customer: "Ramesh Sharma" → 2 matches  ─▶ DISAMBIGUATING
GallaVani (TTS): "Do Ramesh Sharma hain — Gali do wale ya Gali paanch wale?"
  UI: two giant cards [1] Gali 2 (baaki ₹0)  [2] Gali 5 (baaki ₹420)
Shopkeeper: "Gali do wale"  (or "pehla", or tap [1])
DISAMBIGUATING ──▶ CONFIRMING
GallaVani: "Ramesh Sharma, Gali do: do kilo atta ek sau das, do litre tel do sau nabbe,
            pachaas jama. Naya baaki teen sau pachaas. Save karein?"
  (Chupke mode: "Bill taiyaar hai — screen dekh ke haan boliye.")
Mic auto-rearms for 7 s ─▶ Shopkeeper: "Haan, bhej do"
CONFIRMING ──▶ COMMITTED: ledger event written · CountUp + signal flash · WhatsApp button pulses
GallaVani: "Save ho gaya." ─▶ IDLE (400 ms)
```

### Flow B: Payment
"Sunita Devi ne sau rupaye diye" → read-back "Sunita Devi, sau rupaye jama. Baaki assi." → "haan" → saved.

### Flow C: Lookup (privacy-aware)
"Ramesh Gali paanch ka baaki kitna hai?" → the screen shows a big **₹420** card. TTS: in Chupke mode "Screen pe dikha diya"; in public mode "Ramesh Sharma Gali paanch ka baaki chaar sau bees rupaye hai."

### Flow D: Noisy slot recovery
A horn masks the oil quantity, or the N-best alternatives disagree ("do litre" vs "dus litre") → "Atta do kilo note ho gaya. Tel kitna litre bola?" → "do" → continue. After **2 failed attempts** on a slot, a large touch keypad card appears (`1 · 2 · 5 · ½ · ¼ · Retry voice`).

### Flow E: Unknown item
"Sunita ko ek packet Haldiram bhujia" → "Haldiram bhujia naya item hai — daam kitna?" → "pachpan rupaye packet" → item added and line priced → continue to confirm.

### Flow F: Edit during confirmation
In CONFIRMING: "ek Maggi aur jodo" → line added, the bill re-reads only the change and the new total. "atta hatao" → line removed with a strikethrough.

### Flow G: Undo
"pichli entry cancel karo" or Ctrl+Z → "Ramesh Sharma ki ₹350 wali entry wapas lein?" → "haan" → reversal event (the audit trail stays intact).

### Flow H: Judge without a mic
Lands on `/` → the mic-permission card says "Mic nahi mila? Koi baat nahi" → **▶ 45-sec tour** or the sample chips run Flows A, B and C with real TTS and real ledger writes.

---

## 3. Edge cases (each one has a test)

| # | Case | Behaviour |
|---|---|---|
| E1 | Devanagari ASR output (`रमेश शर्मा के खाते में दो किलो आटा`) | Transliterate to Latin first, so one lexicon handles both scripts |
| E2 | Devanagari / ASCII digits mixed with number words ("2 किलो", "ढाई सौ") | Number parser handles digits, ०-९, words and compound numbers (*dhai sau* = 250, *sava sau* = 125) |
| E3 | Fractions: pau, aadha, sawa, dedh, dhai, saadhe-N, "aadha kilo", "pav kilo", "250 gram" | Converted to integer milli-units; grams and ml convert to kg and L |
| E4 | Repair markers: nahi / nahin / matlab / sorry / galat / balki / change karo / I mean | Overwrite the nearest preceding item or quantity of compatible type and record a correction diff |
| E5 | Repeated item without a repair marker ("do Maggi … aur ek Maggi") | Merge additively (3 Maggi) and show a "merged" chip |
| E6 | Brand-only or generic-only ("Fortune", "tel", "chini", "shakkar") | Alias and phonetic match to a SKU |
| E7 | ASR misspellings ("ashirwad", "forchun", "magi", "parle ji", "toor daal") | Phonetic key (vowel collapse, aspiration folding) plus Jaro-Winkler, with a threshold |
| E8 | Duplicate customer names | Disambiguate by locality, by "pehla/doosra", or by tap |
| E9 | New customer ("Naya customer Raju, gali teen") | Create the customer after confirmation |
| E10 | No customer named, items only | Cash sale ("nagad bikri"), or ask "Kiske khaate mein?" if credit words are present |
| E11 | ₹50 vs ₹500 confusion ("pachaas" / "paanch sau") | Sanity guard: cash > bill × 3, or cash > ₹2,000, triggers a slot confirmation |
| E12 | Quantity outliers (dus kilo tel) | Per-unit bounds per SKU trigger a confirmation |
| E13 | Over-payment (jama > bill) | Allowed. The balance goes down and may go negative ("advance"), labelled clearly |
| E14 | Filler words (umm, accha, haan toh, bhaiya, ji) | Stripped, except when "haan" is the whole utterance in CONFIRMING |
| E15 | Accidental "haan" from a customer conversation | Confirmation window is only 7 s. Confirm is a no-op outside CONFIRMING. Undo is always one step away |
| E16 | Mic permission denied / no mic / Firefox (no Web Speech) | Recovery card with retry, sample chips, typing, OS dictation, and Sarvam when a key is set (MediaRecorder works in every browser) |
| E17 | Offline | Everything except the optional cloud tiers works. The badge shows "Offline · sab local save" |
| E18 | Key present but provider fails or times out (3 s) | Fall back silently to Tier 0, with a muted "fallback" tag in the HUD |
| E19 | Double-commit (tap plus voice) | Commit is idempotent on the draft id |
| E20 | Empty or garbage utterance | "Samajh nahi aaya — dobara boliye" plus pill error shake. The draft is preserved |

---

## 4. Differentiation vs. the live Track 04 field

| Capability | bolo-khata | pakka | kiranaledger | BolKhata (demo-KVA) | Dukan-dost | **GallaVani** |
|---|---|---|---|---|---|---|
| Boots with zero keys in Docker | ✗ (Gemini) | ✗ (Gnani+Gemini+Neon) | ✓ | ? | ✓ | **✓ single container, full flow** |
| Works with no mic (judge path) | partial | ✗ | partial | ? | ✓ | **✓ tour + chips + OS dictation** |
| Mid-sentence self-correction | ✗ | ✗ | ✗ | ✓ | ✗ | **✓ with visual strike→fix diff** |
| Slot-level disambiguation by voice | ✗ | ✗ | ✗ | ? | ✗ | **✓ customer + qty + digit** |
| Hands-free confirm loop (mic re-arms) | ✗ | ✗ (tap) | ✗ | ? | ✗ | **✓** |
| Counter privacy (no debt spoken aloud) | ✗ | ✗ | ✗ | ✗ | ✗ | **✓ Chupke mode** |
| Noise handling | — | DeepFilterNet dual-pass | — | — | — | **N-best consensus + real speaker noise sim + sanity guards** |
| Integer-paise ledger + reversal undo | ✗ / no undo | ✓ undo | ? | ? | ✓ paise | **✓ event-sourced** |
| Learns new items/aliases (personal context) | ✗ | ✗ | ✗ | ✗ | ✗ | **✓** |
| Measured eval | synthetic | 40 noise clips | 20 pytest | ? | verify script | **150+ golden + noise curve, CI + live `/eval`** |
| Wispr Flow / OS dictation as first-class input | ✗ | ✗ | ✗ | ✗ | ✗ | **✓ burst detector** |
| Zero-Edit Rate shown in product | ✗ | ✗ | ✗ | ✗ | ✗ | **✓ Trust meter** |
| ₹0 marginal cost per shop (base tier) | ✗ | ✗ | ✓ | ? | ✓ | **✓ (modelled in deck)** |

**Positioning line:** *"Everyone else built a voice form for a ledger. We built the ledger around how the counter already talks."*

**Honesty line (for Wispr engineers):** Wispr Flow's public API is enterprise-only, so we don't pretend to call it. GallaVani treats **any OS dictation layer (Wispr Flow, Gboard voice typing) as a first-class input** through burst detection, and Canto-class models can plug in as an STT tier through an enterprise agreement.

---

## 5. System architecture

```
┌──────────────────────────── Browser (the whole product runs here) ───────────────────────────┐
│                                                                                              │
│  Input layer                         Understanding layer (pure TS, <10 ms)    Ledger layer   │
│  ┌──────────────────────┐            ┌────────────────────────────────┐     ┌──────────────┐ │
│  │ WebSpeech STT N-best │──┐         │ normalize → translit(Deva→Lat) │     │ Dexie/IDB    │ │
│  │ Sarvam STT (opt,proxy)│──┼─text──▶ │ → tokens → numbers/fractions   │──▶  │ append-only  │ │
│  │ OS dictation (burst)  │──┤  +conf  │ → repair (self-correction)     │draft│ events (paise│ │
│  │ Chips / typed / tour  │──┘         │ → catalog+customer fuzzy match │     │ & milli-unit)│ │
│  └──────────────────────┘            │ → intent + slot confidence     │     │ derived bal. │ │
│            ▲                          │ → N-best consensus             │     └──────┬───────┘ │
│            │ re-arm                   └───────────┬────────────────────┘            │         │
│  ┌─────────┴────────────┐   low conf ┌───────────▼──────────┐  ┌───────────────┐    │         │
│  │ Counter state machine│◀──────────▶│ LLM assist (opt,proxy)│  │ Pricing engine │◀───┘         │
│  │ IDLE→LISTEN→PARSE→   │            │ slots only, validated │  │ (code owns ₹)  │              │
│  │ DISAMBIG→CONFIRM→    │            └──────────────────────┘  └───────────────┘              │
│  │ COMMIT  (pure reducer)│──▶ TTS: speechSynthesis | Sarvam bulbul (opt)  ─ Chupke filter      │
│  └──────────────────────┘──▶ UI: CommandPill · LiveBill · DiffChips · Khata · History · Eval   │
└──────────────────────────────────────────────────────────────────────────────────────────────┘
              │ only if keys present                                  
┌─────────────▼──────────────── Next.js server (same container, stateless) ────────────────────┐
│ GET /api/config  → which optional tiers are live ("key not set" flags; never leaks keys)     │
│ POST /api/stt    → Sarvam saaras proxy (audio blob → transcript)        503 if no key        │
│ POST /api/tts    → Sarvam bulbul proxy (text → audio)                   503 if no key        │
│ POST /api/assist → Claude Haiku 5.5 JSON-slot extraction (strict schema) 503 if no key       │
│ GET /api/health  → {ok:true} (Docker healthcheck)                                            │
└──────────────────────────────────────────────────────────────────────────────────────────────┘
```

**Why the browser owns the logic:** it means zero cost per shop, offline operation, privacy (audio and ledger never leave the device in Tier 0), instant response, and per-visitor isolation on the live link. The server exists only to hold optional secrets.

---

## 6. Voice pipeline in detail

### 6.1 STT tiers and selection
1. **Web Speech** (`webkitSpeechRecognition`): `lang = hi-IN` (default; switchable to `en-IN` for Latin-script Hinglish), `interimResults: true`, `maxAlternatives: 3`, `continuous: false` per turn, auto-restart while the turn is open. In line with the Wispr neuroscience insight, **interim text is shown faint and small; the clean parsed result appears at the pause.**
2. **Sarvam saaras** (when `SARVAM_API_KEY` is set): MediaRecorder (opus/webm) → `/api/stt` with a 3 s timeout. Used **selectively**: as the primary engine when the user picks "Sarvam" in settings, or automatically when Web Speech isn't available (Firefox/Safari). Cost control: only the turn's audio is sent, never continuous streaming.
3. **OS dictation:** the CommandPill textarea runs `burstTracker` (12 chars / 50 ms) and a `QUIET_MS = 600` settle timer, then auto-submits with `source: "dictation"`. Wispr Flow and Gboard voice typing therefore work with zero integration.
4. **Push-to-talk:** a large mic orb tap toggles listening, holding **Space** talks, **Enter** submits typed text, **Esc** cancels.

### 6.2 Understanding (NLU) pipeline: `lib/nlu/*`
1. **Normalise:** lowercase, Unicode NFC, strip punctuation, Devanagari digits → ASCII, ₹/rs/rupaye/rupay/rupees → `RUPEE`.
2. **Transliterate** Devanagari to Latin with a custom akshara mapper (consonant + matra + halant + nukta + anusvara). Produces "khaate", "aata", "tel", "doo".
3. **Phonetic key** for matching: fold aspirates (kh→k, bh→b), collapse doubled vowels (aa→a, ee→i, oo→u), w→v, z→j, ph→f, drop final schwa, de-duplicate consonants. Applied to both lexicon and input.
4. **Filler strip:** umm, accha, haan toh, bhaiya, ji, na, please. A context-aware "haan" rule applies.
5. **Number grammar:** Hindi 1–100 words (ek…sau, including irregulars like *unnees, pachpan, nabbe*), *sau / hazaar / lakh* multipliers, prefixes *sawa (+¼), saadhe (+½), paune (−¼), dedh (1.5), dhai (2.5)*, standalone *pau/paav (0.25), aadha (0.5)*, English words, digits, and "dhai sau" → 250. Output is integer milli-units.
6. **Unit grammar:** kilo/kg/kilogram, gram/gm, litre/liter/ltr, ml, packet/pack/paketa, piece/peese/nag, dozen/darjan, bottle. A brand with an implicit unit takes the SKU's default unit.
7. **Segmentation:** split into clauses on *aur / and / , / phir / plus*. Each clause becomes a candidate line {qty, unit, item} in any order (Hindi puts qty before the item; "atta do kilo" also works).
8. **Self-repair:** on a repair marker, the next clause **replaces** the most recent compatible slot (same item → replace qty; different item of the same category with no qty → replace the item; qty only → replace the last qty). Output: a `corrections[]` diff for the UI strike→fix animation.
9. **Payment detection:** *jama, nagad, cash, diye, de diye, paid, chuka diye* + amount → `cashPaise`. "*X ne N rupaye diye*" with no items → `PAYMENT` intent.
10. **Customer extraction:** the span before *ke khaate mein / ka / ki / ke / ko / ne / ke naam*, fuzzy-matched over names + aliases + locality ("gali 2", "gali do", "doosri gali"). Returns 0, 1 or N candidates with scores.
11. **Intents:** `CREDIT_SALE · CASH_SALE · PAYMENT · LOOKUP_BALANCE · LOOKUP_DAY · UNDO · CONFIRM · CANCEL · EDIT_ADD · EDIT_REMOVE · EDIT_QTY · DISAMBIG_ANSWER · NEW_ITEM_PRICE · HELP`. Scoring is by keyword family plus state context; the state machine restricts which intents are legal in each state.
12. **Slot confidence** = min(ASR confidence, match score, N-best agreement, sanity score). **Ask about a slot if < 0.75.**
13. **N-best consensus:** parse all 3 alternatives. If they agree on a slot, confidence goes up. If they disagree on a digit or quantity, the slot is flagged and the question offers both readings ("do ya dus?"). This is a free, zero-key version of pakka's dual-pass idea.

### 6.3 LLM assist (optional, Tier 1)
- Triggered only when the rules output has an unresolved item, an unknown intent, or overall confidence < 0.5, **and** a key is present.
- Claude Haiku 5.5 (`claude-haiku-5-5`) with a strict JSON schema: `{intent, customer_text, lines:[{item_text, qty_text, unit}], cash_text, corrections}`. **The response returns to the rules matcher, which resolves it against the catalog and prices it.** The LLM never outputs a price or a total. Timeout 2.5 s, falling back to the rules result plus a clarification question.
- The HUD tags the parse `rules` or `rules+ai`. HistoryPanel shows it per entry.

### 6.4 TTS
- `speechSynthesis` picks a `hi-IN` voice (Google हिन्दी / Microsoft Swara / Kalpana), else `en-IN`, else the default. Numbers are spoken as Hindi words by our own `toHindiWords()` (₹350 → "teen sau pachaas"). This avoids English digit read-out from the voice engine.
- Sarvam `bulbul` when a key is present, with an LRU cache of audio per phrase.
- **Mic and TTS never overlap:** recognition pauses while TTS speaks, and re-arms on `onend` (stops the system hearing itself).
- **Chupke filter:** a single `speak(text, {sensitive})` function. Sensitive segments (balances, debts) are replaced with "screen dekhiye" when privacy is on.

### 6.5 Noise and robustness
- **Bazaar simulator:** WebAudio graph = brown noise (traffic) + band-passed noise bursts (chatter) + randomised two-tone oscillator horns every 4–9 s, with levels Low/Med/High. **It plays out loud, so real mic tests are genuinely noisy.** It ducks automatically while TTS speaks.
- **Defences:** N-best consensus, catalog-only pricing, per-SKU quantity bounds, the cash sanity guard, slot-only re-ask, two-strike keypad, read-back before every commit, undo after every commit.
- **Honest claim:** We don't claim accuracy in 80 dB. We claim that *misrecognition is caught before money moves*. The deck cites Vimarsha (27–34% WER in the wild for SOTA Indic ASR) as the reason this design is necessary.

### 6.6 Privacy and DPDP readiness
- Tier 0: **no audio leaves the device to us**. (Chrome's Web Speech uses Google's service; we disclose this in Settings and the README.)
- Raw audio is never stored. Transcripts are stored locally with each entry for audit, and can be erased per customer ("Customer data delete karo" → hard delete after a typed confirmation).
- WhatsApp receipts require a per-customer opt-in flag. Messages are user-initiated through `wa.me` (no API spam).
- No funds are held and there is no credit underwriting, so no RBI licensing exposure.

---

## 7. State machine (`lib/machine/counter.ts`, pure reducer, fully unit-tested)

| State | Entered by | Legal inputs | Exits |
|---|---|---|---|
| `IDLE` | start, commit, cancel | utterance (any sale/payment/lookup/undo intent), tour | `LISTENING` (mic) · `PARSING` (text) |
| `LISTENING` | mic tap/Space/re-arm | final transcript(s), stop, error | `PARSING` · `IDLE` (silence 8 s) · `ERROR` |
| `PARSING` | transcript | — (sync) | `DISAMBIGUATING` · `ASK_PRICE` · `CONFIRMING` · `IDLE` (lookup answered) · `ERROR` |
| `DISAMBIGUATING` | ≥1 low-conf slot or N customers | answer utterance / card tap / cancel | next pending slot · `CONFIRMING` · `KEYPAD` (2 strikes) |
| `ASK_PRICE` | unknown item | price utterance / cancel | `CONFIRMING` / `DISAMBIGUATING` |
| `KEYPAD` | 2 failed attempts | tap value / "retry voice" | previous state |
| `CONFIRMING` | draft complete | CONFIRM / CANCEL / EDIT_* | `COMMITTED` · `IDLE` · `CONFIRMING` (re-read delta) |
| `COMMITTED` | confirm | — | `IDLE` after 400 ms |
| `ERROR` | parse fail / mic error | any input | `IDLE` after 1.6 s (draft preserved) |

Every transition emits a `beat` (`{id, diffs, changed, moved, corrections, parser, latencyMs}`) that drives the design.md coordinated update beat (FLIP, signal flash, CountUp, DiffChips).

---

## 8. Data model and persistence

**Store:** IndexedDB via Dexie, DB `gallavani`, versioned schema. **All money is integer paise. All quantities are integer milli-units** (g, ml, or 1/1000 of a pack).

```ts
Shop        { id, name, ownerName, lang: 'hi-IN'|'en-IN', privacy: boolean, sttTier, ttsTier, createdAt }
Customer    { id, name, aliases: string[], locality?: string, phone?: string, waOptIn: boolean, createdAt, deletedAt? }
CatalogItem { id, name, nameHi, brand?, aliases: string[], unit: 'kg'|'L'|'pack'|'pc'|'dozen',
              pricePaise /* per 1 unit */, maxQtyMilli, learned: boolean, createdAt }
LedgerEvent { id /* ulid, idempotency key */, customerId | null, kind: 'CREDIT_SALE'|'CASH_SALE'|'PAYMENT'|'REVERSAL',
              lines: [{ itemId, nameSnap, qtyMilli, unit, unitPricePaise, amountPaise }],
              itemsTotalPaise, cashPaise, netDeltaPaise /* +udhaar, −payment */, reversesId?,
              transcript, source: 'voice'|'dictation'|'typed'|'chip'|'tour', parser: 'rules'|'rules+ai',
              stt: 'webspeech'|'sarvam'|'none', confidence, corrections: Diff[], editsBeforeConfirm: number,
              speakToCommitMs, createdAt }
VoiceTurn   { id, state, transcriptNbest: string[], parsedSnapshot, outcome, latencyMs, createdAt }   // metrics only
AliasMemory { phoneticKey, targetType: 'item'|'customer', targetId, hits, createdAt }                // personal context
```
- **Invariants (tested):** `balance(c) = Σ netDelta(c)`; `amountPaise = round(qtyMilli × unitPricePaise / 1000)` (half-up, computed in integers); a reversal negates its target exactly, can only happen once, and can't target another reversal; events are never updated in place.
- **Seed** (first run, idempotent): 4 customers (Ramesh Sharma · Gali 2 · ₹0; Ramesh Sharma · Gali 5 · ₹420; Sunita Devi · ₹180; Mohd. Arif · ₹0) as opening-balance events, and about 18 SKUs (Aashirvaad Atta ₹55/kg, Fortune Oil ₹145/L, Tata Salt ₹28/pack, Toor Dal ₹160/kg, Sugar ₹44/kg, Parle-G ₹10/pack, Amul Milk ₹34/pack, Maggi ₹14/pack, Basmati ₹90/kg, Surf Excel ₹65/pack, Amul Butter ₹58/pack, Eggs ₹84/dozen, Chai patti ₹120/pack, Haldi ₹30/pack, Poha ₹50/kg, Besan ₹95/kg, Lux ₹38/pc, Colgate ₹55/pc) with Hindi names and aliases. A "Reset demo shop" option exists in settings.
- **Backup:** export/import JSON (Round 3: server sync. The append-only log with ULIDs makes merges trivial).

---

## 9. UI/UX plan (faithful to `design.md`)

**Foundation (Layer 1, adopted verbatim):** tokens (`--lumen`, `--panel`, `--vast`, `--glow`, `--fathom`, `--signal`, `--flare`, `--pulse`, warning/success/error pairs), EB Garamond/Figtree/JetBrains Mono via `next/font` **plus `Noto Sans Devanagari` / `Tiro Devanagari Hindi`** appended for Hindi copy (design.md §1.2 note), `.btn` family, `.lift`, `.kbd`, `.shimmer`, `.money` tabular nums, GSAP 3.15 (Flip, SplitText, DrawSVG, all free), `reducedMotion()` contract, the print contract (printable khata statement), and modality-aware focus.

**Screen map**
- `/`: **Counter** (main screen judges land on, no login):
  1. **AppBar** (design.md §8.13): Wordmark *Galla*<em>Vani</em> · language pill `हिंदी / Hinglish` · engine badges (`Mic: Browser` · `AI assist: key not set` · `Voice: Device`) · connectivity · **Chupke** switch (`role="switch"`) · **Bazaar noise** switch · ▶ Tour.
  2. **Compact HeroStrip** (`.h1-sm`, so the workspace stays above the fold): eyebrow "Kirana counter ka voice khata"; headline "Bolke likho. <em>Khata pakka.</em>" with the DrawSVG hand-drawn strike across the word "*parchi*" in a subline.
  3. **Today band** (fathom panel, ClientHeader pattern): Aaj ka udhaar · Aaj ka jama · Bills · **Zero-Edit Rate** · Median speak→save, each a `CountUp`.
  4. **CommandPill** (§8.4, six states mapped: idle/listening/thinking/applied/clarify/error) with a big waveform orb as the mic button, a textarea for dictation and typing, and KbdHints (`Space` hold to talk · `⏎` · `Esc` · `Ctrl Z`). The interim transcript shows faint under the pill.
  5. **SampleChips / DiffChips** overlap slot (§8.5): chips fly into the pill. Diff chips: `✓ Ramesh · Gali 2`, `1L → 2L tel`, `+₹350 udhaar`, `rules · 4 ms`. A clarify chip for questions.
  6. **Grid (8 + 4):**
     - **LiveBill board** (`bg-panel rounded-[2rem]`): the customer header in serif, line-item cards (`data-flip-id`, `data-arc`) at 24px+, a **strikethrough morph** for corrections (old value in `--flare` with a DrawSVG strike → new value with a signal flash), **uncertain slots in warning-bg with a `?`**, disambiguation as large numbered cards `[1] Gali 2 · baaki ₹0` / `[2] Gali 5 · baaki ₹420`, and a totals ledger (`<dl>`, serif 2rem total, CountUp). A confirm banner (fathom, pulsing) shows "Boliye **haan** ya **nahi**" plus Save/Cancel buttons for touch.
     - **Khata panel** (sticky summary, §8.10): customer list with balances (privacy blur in Chupke mode, revealed on hover or press), selected customer's last entries, WhatsApp receipt button (`btn--glow`), and the **Trust meter** (`role="meter"`, Zero-Edit Rate against the 90% target tick).
  7. **HistoryPanel** (dark right drawer, §8.11): each entry shows the transcript as an italic serif `<q>`, `source · parser · latency · HH:MM`, diff pills, and a ghost "↶ Wapas" (reversal).
  8. **ReceiptDrawer** (ShareDrawer pattern, §8.12): bilingual itemised parchi preview, "WhatsApp pe bhejo" (`wa.me`), copy, print.
  9. **Mic recovery card:** shown when permission is denied or the browser lacks Web Speech.
- `/eval`: the eval dashboard (corpus table, per-category accuracy, noise-robustness curve built from DOM bars, "Run again").
- `/about`: a short landing page (HowItWorks 3 steps, FAQ chat-style, FooterCTA). Nice to have, built last.

**Counter-specific overrides of design.md** (documented deviations): body text minimum 18px on the counter screen, money at 24–40px (readable from 3 ft), touch targets ≥ 56px, and the mic orb is 64px on mobile with the pill pinned to the bottom (`max-md:fixed inset-x-3 bottom-3`). No Lenis on `/` (an app screen, not a scroller). No Ribbon on the app screen.

**Accessibility:** design.md §9.2 roles, `aria-live` announcements for every beat, full keyboard operation, reduced-motion fallbacks, and the WCAG pairs as specified (never glow text on lumen).

---

## 10. Testing and the Hinglish evaluation harness

**Unit (Vitest):** `numbers.test.ts` (≥80 cases: every fraction, compound and script), `translit.test.ts`, `match.test.ts` (aliases, phonetics, thresholds), `money.test.ts` (paise rounding and the invariants), `machine.test.ts` (every transition in the §7 table, including timeouts and two-strike), `ledger.test.ts` (reversal rules, idempotency).

**Golden corpus:** `eval/corpus.jsonl`, **150+ utterances**, each `{id, category, utterance, state?, expect:{intent, customerId|candidates, lines:[{itemId,qtyMilli}], cashPaise, corrections, needsClarify}}`. Categories:
`basic_credit · fractions · self_correction · payment · mixed_pay · lookup · disambiguation · unknown_item · edits_in_confirm · undo · devanagari · asr_misspellings · filler_heavy · numbers_big · negative_cases`.

**Noise perturbation generator** (`eval/perturb.ts`, seeded): simulates ASR damage. Phonetic substitution (atta→ata, fortune→forchun), vowel drift, dropped short words, word merges and splits, and digit confusions (do↔dus, pachaas↔paanch sau, chaar↔char). Levels 0 / 10 / 20 / 30% token corruption.

**Metrics reported** (CLI `npm run eval` writes `eval/REPORT.md`; `/eval` renders the same live):
- Intent accuracy · customer resolution accuracy · line-item exact match · **bill-exact (₹ to the paisa)** · correction-resolution rate
- **Safe-failure rate** = % of wrong parses that were *flagged for clarification* rather than silently confirmed. This is the money-safety metric.
- A robustness curve of bill-exact and safe-failure against perturbation level.
- Parser p50/p95 latency.

**Targets (stated honestly; the final numbers come from the report and nothing is invented):** ≥ 95% bill-exact on clean, ≥ 98% safe-failure at all noise levels, p95 < 15 ms.

**E2E smoke:** `scripts/smoke.sh` runs `docker compose up -d --build` with **no `.env`**, polls `/api/health`, checks that `GET /` contains `GallaVani`, checks that `/api/config` reports every key as `"not set"`, then tears down.

**CI:** GitHub Actions `ci.yml` runs lint → typecheck → vitest → eval (fails if bill-exact on clean < 90%) → docker build → zero-key smoke. The eval report is uploaded as an artifact. A CI badge goes in the README.

---

## 11. Docker and zero-key boot

```yaml
# docker-compose.yml
services:
  gallavani:
    build: .
    image: gallavani:latest
    ports:
      - "3000:3000"
    environment:          # every var optional; app boots with none of them
      - SARVAM_API_KEY=${SARVAM_API_KEY:-}
      - ANTHROPIC_API_KEY=${ANTHROPIC_API_KEY:-}
      - ANTHROPIC_MODEL=${ANTHROPIC_MODEL:-claude-haiku-5-5}
    healthcheck:
      test: ["CMD", "node", "-e", "fetch('http://localhost:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
      interval: 10s
      timeout: 3s
      retries: 5
    restart: unless-stopped
```
- **No `env_file:` directive.** A missing `.env` can never break boot. The `${VAR:-}` interpolation reads `.env` only if it exists.
- `Dockerfile`: `node:22-alpine` multi-stage (deps → build → runner), Next `output: "standalone"`, non-root user, `PORT=3000`, `HOSTNAME=0.0.0.0`. Fonts are bundled at build time by `next/font` (no runtime Google fetch). Target image under 250 MB, cold build about 2–3 min.
- `.env.example` lists all three variables with placeholders and comments. `.gitignore` covers `.env*` except `.env.example`.
- `/api/config` returns `{stt:{sarvam:"not set"|"ready"}, assist:{anthropic:"not set"|"ready"}, tts:{sarvam:…}}`. The UI badges show **"key not set"** verbatim, as the FAQ suggests.

---

## 12. Repository layout

```
/
├─ docker-compose.yml · Dockerfile · .dockerignore · .env.example · .gitignore
├─ README.md                    # 1-command verify, judge path, architecture, eval results, honesty notes
├─ PRD-BIBLE.md                 # this file
├─ package.json · next.config.ts · tsconfig.json · vitest.config.ts · postcss.config.mjs
├─ app/
│  ├─ layout.tsx · globals.css · page.tsx (Counter) · eval/page.tsx · about/page.tsx
│  └─ api/{health,config,stt,tts,assist}/route.ts
├─ components/
│  ├─ counter/ AppBar · HeroStrip · TodayBand · CommandPill · Chips · LiveBill · DisambigCards
│  │           · ConfirmBanner · Keypad · KhataPanel · TrustMeter · HistoryPanel · ReceiptDrawer · MicRecovery
│  └─ ui/ Waveform · CountUp · Strike
├─ lib/
│  ├─ nlu/ normalize · translit · phonetic · numbers · units · lexicon · match · repair · intents · parse
│  ├─ voice/ stt-webspeech · stt-sarvam · tts · noise-sim · burst · hindi-words
│  ├─ machine/ counter (reducer) · beats
│  ├─ ledger/ money · db (dexie) · ledger · seed · receipt · metrics
│  └─ motion.ts · choreo.ts
├─ eval/ corpus.jsonl · perturb.ts · run.ts · REPORT.md
├─ tests/ *.test.ts
├─ scripts/ smoke.sh · smoke.ps1
├─ deck/ deck.html · build-deck.mjs · GallaVani-Pitch-Deck.pdf
├─ demo/ DEMO-SCRIPT.md
└─ .github/workflows/ci.yml
```
Expected original code: about 4,000–5,500 lines of TS/TSX, well over the 300-line floor.

---

## 13. Round 2 deliverables plan

### D1 · Public GitHub repo
- The remote exists: `harshadd-ops/GallaVani` (**currently PRIVATE**; we have WRITE access). It must be made **public** before submitting.
- ⚠️ **The current history contains the internal handoff pack** (including the war-room "judge psychology" doc and `design.md`, which references another hackathon repo path). Recommendation: move `00–04`, `design_draft.md` and `goldfish_review_report.md` out of the public tree (keep them locally in a git-ignored `/internal`), keep `design.md` as `docs/design-system.md`, and **rewrite the history to a fresh root commit** before making the repo public. **Needs your OK (Q2).**
- Verification: fresh `git clone` into a temp directory → `docker compose up --build` with no `.env` → open `http://localhost:3000` → full flow → `scripts/smoke.sh` passes.

### D2 · YouTube demo (≤ 3:00, target 2:40)
| Time | Shot | Audio / action |
|---|---|---|
| 0:00–0:15 | Kirana counter B-roll or a still with title "Haath mein aata, counter pe 4 customer" | VO: problem in two lines and the ₹3.5–8k/month loss |
| 0:15–0:25 | Terminal: `docker compose up` → browser opens `localhost:3000` with no `.env` | "Zero keys. One command." |
| 0:25–1:05 | **Hero flow A live by voice**: correction strike animation, duplicate Ramesh question, answer "Gali do wale", read-back, "Haan bhej do", CountUp | Real mic audio |
| 1:05–1:25 | Turn on **Bazaar noise** (audible), speak a payment. The N-best digit flag asks "do ya dus?" | Noise is audible in the video |
| 1:25–1:40 | **Chupke mode** lookup: the screen shows ₹420, the speaker says "screen pe dikha diya" | Privacy beat |
| 1:40–1:55 | Unknown item learned ("Haldiram bhujia… pachpan rupaye") and undo by voice | Personal context and safety |
| 1:55–2:10 | Wispr Flow / Gboard dictating into the pill (burst auto-submit) | "Any voice keyboard is an input" |
| 2:10–2:25 | `/eval` page: bill-exact %, safe-failure %, noise curve | Measured, not claimed |
| 2:25–2:40 | WhatsApp receipt opens. Close card: "₹0 per shop per month base cost · Free forever core" | CTA |
Full script with exact lines in `demo/DEMO-SCRIPT.md`. **You record and upload it** (Unlisted is fine).

### D3 · Pitch deck PDF (selectable text, ≤ 30 pages, ≤ 10 MB)
Built as **HTML/CSS → headless Chrome `--print-to-pdf`** (all text stays real, selectable text; no rasterised slides). Verified with `pdftotext` + a word-count check per section + `pdfinfo` page count and size.
Planned slides (about 16):
1. Title: GallaVani, "Bolke likho. Khata pakka."
2. **Problem:** the rush-hour counter, 45 s / 14 taps vs 6 s of speech, ₹3.5–8k monthly leakage, parchis
3. Why existing apps fail (Khatabook entry caps, OkCredit's Jan 2026 2-tx paywall and ads, Vyapar's complexity; quotes)
4. **Solution:** one sentence → checked entry (Flow A, walked through as text)
5. Why voice-first, not voice-added (hands, eyes, the existing habit of saying items aloud)
6. Product: 8 capabilities (self-correction, slot clarification, Chupke, undo, learning, receipts, noise, offline)
7. Architecture as text (tiered STT, deterministic NLU, code-owned money, event ledger)
8. Measured proof: eval numbers from `eval/REPORT.md` (real numbers only)
9. **Addressable market:** ~1.2–1.3 Cr kiranas, ~1.8 Cr helpers, 15–20 Cr credit-buying customers; TAM/SAM/SOM with stated assumptions and sources
10. Who exactly: beachhead persona (Hindi-belt Tier-2/3, 60–120 entries a day)
11. **Third-party dependencies and risks:** a table per dependency covering what it does, cost per unit, cost per shop per month, failure mode, and fallback (Web Speech/Google, Sarvam saaras and bulbul, Anthropic Claude, WhatsApp `wa.me` vs the Business API, Bhashini as a sovereign alternative, Wispr Flow enterprise API, hosting)
12. Unit economics: base tier ₹0 marginal cost; Pro tier cost ceiling with selective cloud STT (≈₹29/shop/month at 20% escalation) and why paid utility WhatsApp is avoided (₹345/shop/month)
13. Business model: free core with no ads and no caps; Pro ₹49/month (premium voice, sync, reminder digests, statements); later distributor and UPI partnerships with consent
14. **Go-to-market:** cluster-density launch (one bazaar → 50 shops), the FMCG distributor-salesman channel, receipts as a viral loop to customers who are also other shopkeepers' customers, vernacular shorts, OkCredit switchers; 30/60/90-day targets and Round 1 metrics (≥75% rush-hour voice share, ≥90% first-read confirm, ≥65% D30 retention)
15. Risks and mitigations (noise, accidental "haan", privacy, provider cost, incumbents copying) and the moat (edit-informed alias memory, daily habit, trust)
16. Round 3 roadmap and the team ask
**Numbers policy:** every market or price figure carries a source line or is labelled as an estimate. No invented interviews or traction.

### D4 · Optional live link
GallaVani is static-plus-stateless (data lives in each visitor's browser), so it deploys cleanly to **Vercel** (native Next.js, free tier, no login wall) or **Render/Railway** from the same Dockerfile. It uses the same commit as the repo and no keys (or your keys, if you want the premium tiers live; see Q3). **Needs your account/decision (Q4).**

---

## 14. Build order (today) and Round 3 runway

**Today, in order** (each step ends green before the next starts):
1. Scaffold Next 16 + Tailwind 4 + design tokens + Dockerfile/compose → **zero-key boot verified first** (≈30 min)
2. NLU core plus a starter corpus of 60 and unit tests (≈2.5 h). *This is where the product is won.*
3. State machine reducer plus tests (≈1 h)
4. Ledger (Dexie, paise math, seed, reversal) plus tests (≈1 h)
5. Voice I/O: Web Speech N-best, TTS with Hindi number words, burst detector, noise simulator (≈1.5 h)
6. Counter UI per design.md with beats and animations (≈3 h)
7. Optional tiers: `/api/config`, Sarvam STT/TTS proxies, Claude assist (≈1 h)
8. Corpus expanded to 150+, perturbation, `/eval` page, `npm run eval` report (≈1.5 h)
9. Tour mode, mic recovery, receipts, Chupke polish, mobile pass, a11y pass (≈1.5 h)
10. README, CI, smoke scripts, fresh-clone verification (≈45 min)
11. Pitch deck HTML → PDF with text verification; demo script (≈1.5 h)
12. Checklist audit (`04-…`) → hand over the submission steps to you

**Round 3 (13 Dec, 24 h) runway, already designed in:** server sync over the event log (multi-device: owner + helper), headset/Bluetooth media-button push-to-talk, wake word, WhatsApp Business API utility digests (daily, not per bill), UPI collect deep links, stock deduction, GST statement export, regional packs (Marathi/Gujarati/Tamil lexicons through the same pipeline), field-recorded noisy audio for the eval set, and an Android TWA wrapper.

---

## 15. What we need from you (blocking questions)

1. **API keys (optional enhancements only; the app is fully functional without them).** I'll build the Sarvam STT/TTS and Claude assist tiers either way, all key-gated with "key not set" badges. Do you have a **Sarvam AI** key and/or an **Anthropic** key for *your local demo recording / live link*? (They go only in your local `.env` or the host's secret settings, never in git.)
2. **GitHub repo hygiene:** OK to (a) move the internal handoff docs out of the public tree into a git-ignored `/internal` folder, keep `design.md` as `docs/design-system.md`, and (b) **rewrite `harshadd-ops/GallaVani` history to a fresh root commit and force-push**, then flip it **public** near submission? (Force-push and visibility change are on the shared repo, so I need an explicit yes.)
3. **Database / cloud:** none needed. Everything runs inside the single Docker container plus the browser. Confirm you're fine with local-first (no server DB in Round 2).
4. **Live link:** do you want one? If yes, which host: **Vercel** (you'd run `vercel login` once or connect the GitHub repo in their dashboard), **Render**, or skip?
5. **Manual actions only you can do:** record and upload the YouTube video (I'll provide the script and shot list), click Submit on HackOS, and optionally test on a friend's machine.
6. **PRD approval:** any changes to scope, name or tone before I start building?
