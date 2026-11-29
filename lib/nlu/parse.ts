import type {
  CatalogItem,
  Correction,
  Customer,
  CustomerCandidate,
  Intent,
  ParseContext,
  ParsedLine,
  ParseResult,
  Unit,
} from "@/lib/types";
import { normalize, tokenize } from "./normalize";
import { phraseSimilarity, phoneticKey } from "./phonetic";
import { AMBIGUOUS_NUMBER_WORDS, isNumberWord, parseNumberAt, vnorm } from "./numbers";
import { classesOf, dimOf, isClass, ORDINAL_VALUE, unitOf, type SpokenUnit } from "./lexicon";

/**
 * GallaVani rules engine: one Hinglish utterance → structured, state-aware intent + slots.
 *
 * Pipeline: normalize → tokenize → classify function words → customer span → locality → item spans
 * (fuzzy phonetic over catalog aliases) → number/unit/money events → line assembly with
 * self-repair ("ek litre tel — nahi, do litre") and merge → intent decision gated by state.
 *
 * It NEVER produces prices. Pricing is done by lib/ledger/money.ts from the catalog.
 */

export interface ParseOptions {
  catalog: CatalogItem[];
  customers: Customer[];
  state?: ParseContext;
  /** item ids currently in the draft bill (helps EDIT_QTY vs EDIT_ADD in CONFIRMING) */
  draftItemIds?: string[];
  /** ASR confidence of this transcript (0..1), folded into slot confidence */
  asrConfidence?: number;
}

const ITEM_THRESHOLD = 0.87;
const CUSTOMER_THRESHOLD = 0.88;

type Tok = {
  raw: string;
  kind: "NUM" | "UNIT" | "RUPEE" | "ITEM" | "CUSTOMER" | "LOCALITY" | "FUNC" | "UNK" | "CONN" | "REPAIR";
  num?: number; // milli
  numHadFraction?: boolean;
  unit?: SpokenUnit;
  itemId?: string;
  itemScore?: number;
  span?: number; // tokens covered by this event (for ITEM/NUM)
  partOf?: boolean; // consumed as part of a multi-token span; never re-interpreted
};

interface AliasEntry {
  itemId: string;
  phrase: string;
  words: number;
  firstKey: string;
}

const aliasCache = new WeakMap<CatalogItem[], AliasEntry[]>();
function aliasesFor(catalog: CatalogItem[]): AliasEntry[] {
  let a = aliasCache.get(catalog);
  if (a) return a;
  a = [];
  for (const it of catalog) {
    const phrases = new Set([it.name.toLowerCase(), ...it.aliases.map((x) => normalize(x))]);
    for (const p of phrases) {
      if (!p) continue;
      const words = p.split(/\s+/);
      a.push({ itemId: it.id, phrase: p, words: words.length, firstKey: phoneticKey(words[0]) });
    }
  }
  aliasCache.set(catalog, a);
  return a;
}

function bestItemMatch(words: string[], aliases: AliasEntry[]): { itemId: string; score: number } | null {
  const phrase = words.join(" ");
  let best: { itemId: string; score: number } | null = null;
  for (const al of aliases) {
    if (Math.abs(al.words - words.length) > 1) continue;
    const s = phraseSimilarity(phrase, al.phrase);
    if (!best || s > best.score) best = { itemId: al.itemId, score: s };
  }
  return best;
}

function titleCase(s: string): string {
  return s.replace(/\b[a-z]/g, (c) => c.toUpperCase());
}

export function parse(text: string, opts: ParseOptions): ParseResult {
  const t0 = typeof performance !== "undefined" ? performance.now() : Date.now();
  const state: ParseContext = opts.state ?? "IDLE";
  const normalized = normalize(text);
  const words = tokenize(normalized);
  const toks: Tok[] = words.map((raw) => ({ raw, kind: "UNK" }));
  const catalogById = new Map(opts.catalog.map((c) => [c.id, c]));
  const flags: string[] = [];

  // ── 1. function words, units, rupee, repair, connectors ───────────────────
  for (const t of toks) {
    const cls = classesOf(t.raw);
    if (t.raw === ",") t.kind = "CONN";
    else if (cls.has("RUPEE")) t.kind = "RUPEE";
    else if (unitOf(t.raw) && !isNumberWord(t.raw)) t.kind = "UNIT";
    else if (cls.has("REPAIR")) t.kind = "REPAIR";
    else if (cls.has("CONN")) t.kind = "CONN";
    else if (cls.size > 0 && !isNumberWord(t.raw)) t.kind = "FUNC";
    if (t.kind === "UNIT") t.unit = unitOf(t.raw)!;
  }

  // ── 2. numbers (non-ambiguous now; ambiguous ones resolved after items) ──
  for (let i = 0; i < toks.length; i++) {
    if (toks[i].kind !== "UNK" && toks[i].kind !== "FUNC") continue;
    if (!isNumberWord(toks[i].raw)) continue;
    const m = parseNumberAt(words, i);
    if (!m) continue;
    const single = m.consumed === 1;
    if (single && AMBIGUOUS_NUMBER_WORDS.has(vnorm(toks[i].raw))) continue; // decide later
    toks[i].kind = "NUM";
    toks[i].num = m.milli;
    toks[i].numHadFraction = m.hadFraction;
    toks[i].span = m.consumed;
    for (let k = 1; k < m.consumed; k++) {
      toks[i + k].kind = "FUNC";
      toks[i + k].partOf = true;
    }
    i += m.consumed - 1;
  }

  // ── 3. customer span (windows of 1–3 content tokens) ──────────────────────
  let customers: CustomerCandidate[] = [];
  let customerText: string | null = null;
  {
    let bestSpan: { i: number; n: number; score: number } | null = null;
    const scores = new Map<string, number>();
    for (let i = 0; i < toks.length; i++) {
      for (let n = 3; n >= 1; n--) {
        const win = toks.slice(i, i + n);
        if (win.length < n || win.some((t) => t.kind !== "UNK" || isNumberWord(t.raw))) continue;
        const phrase = win.map((t) => t.raw).join(" ");
        for (const c of opts.customers) {
          if (c.deletedAt) continue;
          const names = [c.name.toLowerCase().replace(/\./g, ""), ...c.aliases];
          let s = 0;
          for (const nm of names) s = Math.max(s, phraseSimilarity(phrase, nm));
          // first-name-only bonus handled by aliases ("ramesh"); longer spans preferred on ties
          const adj = s + n * 0.001;
          if (s >= CUSTOMER_THRESHOLD) {
            scores.set(c.id, Math.max(scores.get(c.id) ?? 0, adj));
            if (!bestSpan || adj > bestSpan.score) bestSpan = { i, n, score: adj };
          }
        }
      }
    }
    if (bestSpan) {
      const top = bestSpan.score;
      customers = [...scores.entries()]
        .filter(([, s]) => s >= top - 0.02)
        .map(([id, score]) => ({ id, score: Math.min(1, score) }))
        .sort((a, b) => b.score - a.score);
      customerText = toks
        .slice(bestSpan.i, bestSpan.i + bestSpan.n)
        .map((t) => t.raw)
        .join(" ");
      // extend span over other matched customer tokens adjacent (e.g., "ramesh sharma ji")
      for (let k = bestSpan.i; k < bestSpan.i + bestSpan.n; k++) toks[k].kind = "CUSTOMER";
    }
  }

  // ── 4. locality: "gali 2", "gali do wale", "doosri gali" ─────────────────
  let localityNo: number | null = null;
  for (let i = 0; i < toks.length; i++) {
    if (!isClass(toks[i].raw, "LOCALITY")) continue;
    const nxt = words[i + 1];
    const prev = words[i - 1];
    if (nxt !== undefined) {
      const m = parseNumberAt(words, i + 1);
      if (m) {
        localityNo = Math.round(m.milli / 1000);
        toks[i].kind = "LOCALITY";
        for (let k = 1; k <= m.consumed; k++) {
          toks[i + k].kind = "LOCALITY";
          toks[i + k].partOf = true;
        }
        continue;
      }
    }
    if (prev !== undefined && ORDINAL_VALUE[phoneticKey(prev)]) {
      localityNo = ORDINAL_VALUE[phoneticKey(prev)];
      toks[i].kind = "LOCALITY";
      toks[i - 1].kind = "LOCALITY";
    }
  }
  if (localityNo !== null && customers.length > 1) {
    const byLoc = customers.filter((c) => opts.customers.find((x) => x.id === c.id)?.localityNo === localityNo);
    if (byLoc.length) customers = byLoc;
  }

  // ── 5. items over runs of content tokens (greedy, longest window first) ──
  const aliases = aliasesFor(opts.catalog);
  for (let i = 0; i < toks.length; i++) {
    if (toks[i].kind !== "UNK") continue;
    for (let n = 3; n >= 1; n--) {
      const win = toks.slice(i, i + n);
      if (win.length < n || win.some((t) => t.kind !== "UNK" || (isNumberWord(t.raw) && !unitOf(t.raw)))) continue;
      const m = bestItemMatch(
        win.map((t) => t.raw),
        aliases,
      );
      const short = win.length === 1 && phoneticKey(win[0].raw).length <= 3;
      if (m && m.score >= (short ? 0.99 : ITEM_THRESHOLD)) {
        toks[i].kind = "ITEM";
        toks[i].itemId = m.itemId;
        toks[i].itemScore = m.score;
        toks[i].span = n;
        toks[i].raw = win.map((t) => t.raw).join(" ");
        for (let k = 1; k < n; k++) toks[i + k].kind = "FUNC";
        i += n - 1;
        break;
      }
    }
  }

  // ── 6. resolve ambiguous number words by quantity context ────────────────
  const nextMeaningful = (i: number) => {
    for (let k = i + 1; k < toks.length; k++) if (toks[k].kind !== "FUNC" || isClass(toks[k].raw, "PAY")) return toks[k];
    return undefined;
  };
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i];
    if (t.partOf || (t.kind !== "UNK" && t.kind !== "FUNC") || !AMBIGUOUS_NUMBER_WORDS.has(vnorm(t.raw))) continue;
    const m = parseNumberAt(words, i);
    if (!m) continue;
    const nx = toks[i + m.consumed];
    const nxKind = nx?.kind;
    const answerState = state === "DISAMBIGUATING" || state === "ASK_PRICE";
    const quantityContext =
      nxKind === "UNIT" || nxKind === "RUPEE" || nxKind === "ITEM" || nxKind === "UNK" ||
      (nx && isClass(nx.raw, "PAY")) || (answerState && words.length <= 4) ||
      (toks[i - 1] && toks[i - 1].kind === "REPAIR" && (!nx || nxKind === "CONN" || nxKind === "REPAIR"));
    if (quantityContext) {
      t.kind = "NUM";
      t.num = m.milli;
      t.span = m.consumed;
      for (let k = 1; k < m.consumed; k++) {
        toks[i + k].kind = "FUNC";
        toks[i + k].partOf = true;
      }
      i += m.consumed - 1;
    } else {
      t.kind = "FUNC";
    }
  }

  // ── 7. whole-utterance signals ───────────────────────────────────────────
  const has = (cls: Parameters<typeof isClass>[1]) => toks.some((t) => (t.kind === "FUNC" || t.kind === "REPAIR" || t.kind === "UNK") && isClass(t.raw, cls));
  const sig = {
    pay: has("PAY"),
    credit: has("CREDIT"),
    lookup: has("LOOKUP"),
    day: has("DAY"),
    dayWhat: has("DAY_WHAT"),
    undoObj: has("UNDO_OBJ"),
    undoAct: has("UNDO_ACT"),
    confirm: has("CONFIRM"),
    cancel: has("CANCEL"),
    add: has("ADD"),
    remove: has("REMOVE"),
    set: has("SET"),
    isNew: has("NEW"),
    customerWord: has("CUSTOMER_WORD"),
    privacy: has("PRIVACY"),
    loud: has("LOUD"),
    help: has("HELP"),
    repairWord: toks.some((t) => t.kind === "REPAIR"),
  };
  const ordinalTok = toks.find((t) => ORDINAL_VALUE[phoneticKey(t.raw)] !== undefined && t.kind !== "LOCALITY");
  const ordinal = ordinalTok ? ORDINAL_VALUE[phoneticKey(ordinalTok.raw)] : null;

  // ── 8. line assembly with self-repair + money ─────────────────────────────
  const lines: ParsedLine[] = [];
  const corrections: Correction[] = [];
  const itemMentions: string[] = [];
  const money: { paise: number; payNear: boolean; repaired: boolean; from?: number }[] = [];
  const firstItem = toks.findIndex((t) => t.kind === "ITEM" || t.kind === "UNK");
  const firstNum = toks.findIndex((t) => t.kind === "NUM");
  const postStyle = firstItem >= 0 && (firstNum < 0 || firstItem < firstNum);

  let pendingNum: number | null = null;
  let pendingUnit: SpokenUnit | null = null;
  let repairPending = false;
  let dangling: number | null = null; // number spoken right before a repair marker ("ek — nahi, do kilo atta")
  const asr = opts.asrConfidence ?? 1;

  const payNearAt = (i: number) => {
    for (let k = i + 1; k < Math.min(toks.length, i + 5); k++) {
      if (toks[k].kind === "ITEM" || toks[k].kind === "NUM" || toks[k].kind === "REPAIR") break;
      if (isClass(toks[k].raw, "PAY")) return true;
    }
    for (let k = i - 1; k >= Math.max(0, i - 2); k--) if (isClass(toks[k].raw, "PAY")) return true;
    return false;
  };

  const makeLine = (itemId: string | null, text: string, qtyMilliSpoken: number | null, unit: SpokenUnit | null, matchScore: number): ParsedLine => {
    const item = itemId ? catalogById.get(itemId) : undefined;
    let conf = Math.min(asr, matchScore);
    let reason: ParsedLine["reason"] = "match";
    let qty: number;
    let explicit = true;
    if (qtyMilliSpoken === null) {
      qty = 1000;
      explicit = false;
      reason = "implicit";
      conf = Math.min(conf, 0.86);
    } else if (!unit) {
      qty = qtyMilliSpoken;
      // eggs: "baara ande" means 12 pieces = 1 dozen
      if (item?.unit === "dozen" && qtyMilliSpoken >= 6000) qty = Math.round(qtyMilliSpoken / 12);
    } else if (item && unit.dim !== dimOf(item.unit)) {
      qty = qtyMilliSpoken; // keep the number, ask about the unit
      conf = Math.min(conf, 0.6);
      reason = "dimension";
    } else {
      qty = Math.round((qtyMilliSpoken / 1000) * unit.perOne);
    }
    if (!item) {
      reason = "unknown";
      conf = Math.min(conf, 0.5);
    } else if (qty > item.maxQtyMilli || qty <= 0) {
      conf = Math.min(conf, 0.5);
      reason = "outlier";
    }
    return { itemId, text, qtyMilli: qty, qtyExplicit: explicit, confidence: conf, reason };
  };

  const pushLine = (ln: ParsedLine) => {
    if (repairPending) {
      repairPending = false;
      const last = lines[lines.length - 1];
      if (last) {
        if (ln.itemId && last.itemId === ln.itemId) {
          if (ln.qtyExplicit) {
            corrections.push({ kind: "qty", itemId: ln.itemId, text: ln.text, fromQtyMilli: last.qtyMilli, toQtyMilli: ln.qtyMilli });
            last.qtyMilli = ln.qtyMilli;
            last.qtyExplicit = true;
            last.confidence = ln.confidence;
            last.reason = ln.reason;
          }
          return;
        }
        corrections.push({ kind: "item", fromItemId: last.itemId, fromText: last.text, toItemId: ln.itemId, toText: ln.text });
        if (!ln.qtyExplicit) {
          ln.qtyMilli = last.qtyMilli;
          ln.qtyExplicit = last.qtyExplicit;
          ln.reason = ln.reason === "implicit" ? "match" : ln.reason;
          ln.confidence = Math.max(ln.confidence, Math.min(0.95, last.confidence));
        }
        lines[lines.length - 1] = ln;
        return;
      }
      if (dangling !== null && ln.qtyExplicit) {
        corrections.push({ kind: "qty", itemId: ln.itemId, text: ln.text, fromQtyMilli: dangling, toQtyMilli: ln.qtyMilli });
      }
    }
    const same = ln.itemId ? lines.find((l) => l.itemId === ln.itemId) : lines.find((l) => !l.itemId && l.text === ln.text);
    if (same) {
      corrections.push({ kind: "merge", itemId: ln.itemId, text: ln.text, addedQtyMilli: ln.qtyMilli });
      same.qtyMilli += ln.qtyMilli;
      same.qtyExplicit = same.qtyExplicit || ln.qtyExplicit;
      return;
    }
    lines.push(ln);
  };

  // look ahead for a post-positioned quantity: "atta do kilo"
  const lookaheadQty = (i: number): { num: number; unit: SpokenUnit | null; endIdx: number } | null => {
    for (let k = i + 1; k < toks.length; k++) {
      const t = toks[k];
      if (t.kind === "ITEM" || t.kind === "UNK" || t.kind === "CONN" || t.kind === "REPAIR" || t.kind === "RUPEE") return null;
      if (t.kind === "NUM") {
        const ai = k + (t.span ?? 1);
        const after = toks[ai];
        if (after?.kind === "RUPEE") return null;
        if (after?.kind === "UNIT") return { num: t.num!, unit: after.unit!, endIdx: ai };
        return { num: t.num!, unit: null, endIdx: ai - 1 };
      }
    }
    return null;
  };

  const consumed = new Set<number>();
  for (let i = 0; i < toks.length; i++) {
    if (consumed.has(i)) continue;
    const t = toks[i];
    switch (t.kind) {
      case "NUM": {
        const span = t.span ?? 1;
        const ni = i + span;
        const nx = toks[ni];
        // money: NUM RUPEE  |  NUM PAY  |  PAY NUM (end of clause: "nagad pachaas")
        const prevPay = i > 0 && isClass(toks[i - 1].raw, "PAY") && toks[i - 1].kind === "FUNC";
        const clauseEnd = !nx || nx.kind === "CONN" || nx.kind === "CUSTOMER" || (nx.kind === "FUNC" && !unitOf(nx.raw));
        if (nx?.kind === "RUPEE" || (nx && isClass(nx.raw, "PAY") && nx.kind === "FUNC") || (prevPay && clauseEnd)) {
          const paise = Math.round(t.num! / 10);
          // amount-based purchase: "bees rupaye ki chini", "pachaas rupaye ka tel"
          const k2 = nx?.kind === "RUPEE" ? ni + 1 : -1;
          const postp = k2 > 0 ? toks[k2] : undefined;
          const itemTok = postp && isClass(postp.raw, "POSTP") ? toks[k2 + 1] : undefined;
          if (itemTok?.kind === "ITEM") {
            const item = catalogById.get(itemTok.itemId!)!;
            const qty = Math.round((paise * 1000) / item.pricePaise);
            const ln = makeLine(item.id, itemTok.raw, qty, null, itemTok.itemScore ?? 1);
            ln.byAmountPaise = paise;
            itemMentions.push(item.id);
            pushLine(ln);
            consumed.add(k2 + 1);
            consumed.add(ni);
            break;
          }
          // reverse amount-based purchase: "tel do sau rupaye ka"
          const prevItem = toks[i - 1];
          const lastLine = lines[lines.length - 1];
          if (postp && isClass(postp.raw, "POSTP") && !itemTok && prevItem?.kind === "ITEM" && lastLine?.itemId === prevItem.itemId && !lastLine.qtyExplicit) {
            const item = catalogById.get(lastLine.itemId!)!;
            const fresh = makeLine(item.id, lastLine.text, Math.round((paise * 1000) / item.pricePaise), null, prevItem.itemScore ?? 1);
            fresh.byAmountPaise = paise;
            lines[lines.length - 1] = fresh;
            consumed.add(ni);
            consumed.add(k2);
            break;
          }
          money.push({ paise, payNear: prevPay || payNearAt(nx?.kind === "RUPEE" ? ni : i), repaired: repairPending, from: dangling ?? undefined });
          if (repairPending) repairPending = false;
          if (nx?.kind === "RUPEE") consumed.add(ni);
          pendingNum = null;
          break;
        }
        pendingNum = t.num!;
        pendingUnit = nx?.kind === "UNIT" ? nx.unit! : null;
        if (pendingUnit) consumed.add(ni);
        break;
      }
      case "UNIT": {
        if (pendingNum === null) {
          pendingNum = 1000; // "kilo atta" → 1 kg
          pendingUnit = t.unit!;
        }
        break;
      }
      case "ITEM":
      case "UNK": {
        if (t.kind === "UNK") {
          // unknown words only become an item when attached to a quantity
          if (classesOf(t.raw).size > 0) break;
          let j = i;
          const parts = [t.raw];
          while (toks[j + 1]?.kind === "UNK" && classesOf(toks[j + 1].raw).size === 0) {
            j++;
            parts.push(toks[j].raw);
          }
          const hasPre = !postStyle && pendingNum !== null;
          const post = postStyle && pendingNum === null ? lookaheadQty(j) : null;
          // ignore unknown words directly before a customer marker (likely a name we don't know)
          const nextTok = toks[j + 1];
          const beforeCredit = nextTok && isClass(nextTok.raw, "POSTP") && toks.slice(j + 1, j + 4).some((x) => isClass(x.raw, "CREDIT"));
          if (repairPending && !hasPre && !post && lines.length) {
            // "ek kilo chini — nahi, gud": item swapped for an unknown item, quantity inherited
            pushLine(makeLine(null, parts.join(" "), null, null, 1));
            flags.push("unknown_item");
          } else if ((hasPre || post) && !beforeCredit) {
            const num = hasPre ? pendingNum : post!.num;
            const unit = hasPre ? pendingUnit : post!.unit;
            pushLine(makeLine(null, parts.join(" "), num, unit, 1));
            if (post) for (let k = j + 1; k <= post.endIdx; k++) consumed.add(k);
            pendingNum = null;
            pendingUnit = null;
            flags.push("unknown_item");
          }
          i = j;
          break;
        }
        itemMentions.push(t.itemId!);
        if (!postStyle && pendingNum !== null) {
          pushLine(makeLine(t.itemId!, t.raw, pendingNum, pendingUnit, t.itemScore ?? 1));
          pendingNum = null;
          pendingUnit = null;
        } else {
          const post = lookaheadQty(i);
          if (post) {
            pushLine(makeLine(t.itemId!, t.raw, post.num, post.unit, t.itemScore ?? 1));
            for (let k = i + 1; k <= post.endIdx; k++) consumed.add(k);
          } else {
            const ln = makeLine(t.itemId!, t.raw, pendingNum, pendingUnit, t.itemScore ?? 1);
            // no quantity heard, and an unrecognised word sits right before the item ("tee Maggi"): a number was
            // probably mangled by ASR — ask instead of assuming 1
            const before = toks[i - 1];
            if (pendingNum === null && before && before.kind === "UNK" && classesOf(before.raw).size === 0) {
              ln.confidence = Math.min(ln.confidence, 0.6);
              ln.reason = "implicit";
            }
            pushLine(ln);
            pendingNum = null;
            pendingUnit = null;
          }
        }
        break;
      }
      case "REPAIR": {
        // only a repair if something follows that can repair (else it's a "no"/cancel word)
        const rest = toks.slice(i + 1).some((x) => x.kind === "NUM" || x.kind === "ITEM" || x.kind === "UNK");
        if (rest) {
          repairPending = true;
          dangling = pendingNum;
          pendingNum = null;
          pendingUnit = null;
        }
        break;
      }
      case "CONN": {
        if (repairPending && pendingNum !== null) applyBareQty();
        break;
      }
      default:
        break;
    }
  }
  if (repairPending && pendingNum !== null) applyBareQty();

  function applyBareQty() {
    // "do Maggi — nahi, teen" → replace the last line's quantity
    const last = lines[lines.length - 1];
    if (last && pendingNum !== null) {
      const item = last.itemId ? catalogById.get(last.itemId) : undefined;
      let qty = pendingNum;
      if (pendingUnit && item && pendingUnit.dim === dimOf(item.unit)) qty = Math.round((pendingNum / 1000) * pendingUnit.perOne);
      corrections.push({ kind: "qty", itemId: last.itemId, text: last.text, fromQtyMilli: last.qtyMilli, toQtyMilli: qty });
      last.qtyMilli = qty;
      last.qtyExplicit = true;
    }
    repairPending = false;
    pendingNum = null;
    pendingUnit = null;
  }

  // ── 9. money → cash / amount ─────────────────────────────────────────────
  let cashPaise: number | null = null;
  let cashConfidence = 1;
  let altCashPaise: number[] | undefined;
  let amountPaise: number | null = null;
  if (money.length) {
    const last = money[money.length - 1];
    const prev = money.length > 1 ? money[money.length - 2] : undefined;
    if (last.repaired && (prev || last.from !== undefined)) {
      const from = prev ? prev.paise : Math.round((last.from ?? 0) / 10);
      corrections.push({ kind: "cash", fromPaise: from, toPaise: last.paise });
    }
    const chosen = last.repaired || !money.some((m) => m.payNear) ? last : [...money].reverse().find((m) => m.payNear)!;
    amountPaise = chosen.paise;
    if (lines.length) {
      cashPaise = chosen.paise;
      if (!money.some((m) => m.payNear)) {
        cashConfidence = 0.6;
        flags.push("cash_unclear");
      }
    }
  }
  // dangling number before repair with nothing else → it may be a money amount being repaired
  const billGuess = lines.reduce((s, l) => {
    const it = l.itemId ? catalogById.get(l.itemId) : undefined;
    return s + (it ? Math.round((l.qtyMilli * it.pricePaise) / 1000) : 0);
  }, 0);
  if (cashPaise !== null && billGuess > 0 && cashPaise >= 20000 && cashPaise > billGuess * 1.5) {
    cashConfidence = Math.min(cashConfidence, 0.5);
    altCashPaise = [Math.round(cashPaise / 10)];
    flags.push("cash_sanity");
  }

  // ── 10. new customer name ("Raju ke khaate mein", "naya customer Raju gali teen") ──
  let newCustomerName: string | null = null;
  if (!customers.length) {
    const creditIdx = toks.findIndex((t) => isClass(t.raw, "CREDIT") || isClass(t.raw, "CUSTOMER_WORD"));
    const postpIdx = toks.findIndex((t, i) => isClass(t.raw, "POSTP") && toks.slice(i + 1, i + 3).some((x) => isClass(x.raw, "CREDIT")));
    const nameToks: string[] = [];
    if (sig.isNew && sig.customerWord) {
      const start = toks.findIndex((t) => isClass(t.raw, "CUSTOMER_WORD")) + 1;
      for (let k = start; k < toks.length && toks[k].kind === "UNK" && classesOf(toks[k].raw).size === 0; k++) nameToks.push(toks[k].raw);
    } else if (postpIdx > 0) {
      for (let k = postpIdx - 1; k >= 0 && toks[k].kind === "UNK" && classesOf(toks[k].raw).size === 0; k--) nameToks.unshift(toks[k].raw);
    } else if (creditIdx > 0 && toks[creditIdx - 1]?.kind === "UNK") {
      nameToks.push(toks[creditIdx - 1].raw);
    }
    if (nameToks.length && nameToks.length <= 3) newCustomerName = titleCase(nameToks.join(" "));
  }

  // first number in utterance as a bare answer (for DISAMBIGUATING qty / ASK_PRICE)
  const firstNumTok = toks.find((t) => t.kind === "NUM");
  const numberAnswer = firstNumTok ? firstNumTok.num! : null;
  const unitTok = toks.find((t) => t.kind === "UNIT");
  const priceUnit: Unit | null = unitTok?.unit ? unitTok.unit.unit : null;

  // ── 11. intent ────────────────────────────────────────────────────────────
  const hasLines = lines.length > 0;
  const hasMoney = money.length > 0;
  const onlyFunc = !hasLines && !hasMoney && !customers.length;
  let intent: Intent = "UNKNOWN";
  const removeItemIds: string[] = [];

  if (state === "CONFIRMING") {
    if (sig.remove && itemMentions.length) {
      intent = "EDIT_REMOVE";
      removeItemIds.push(...new Set(itemMentions));
    } else if (hasLines && sig.add) intent = "EDIT_ADD";
    else if (hasLines && (sig.set || sig.repairWord)) intent = "EDIT_QTY";
    else if (hasLines) intent = lines.every((l) => l.itemId && opts.draftItemIds?.includes(l.itemId)) ? "EDIT_QTY" : "EDIT_ADD";
    else if (hasMoney) {
      intent = "EDIT_QTY";
      cashPaise = amountPaise;
    } else if (sig.cancel && !sig.confirm) intent = "CANCEL";
    else if (sig.confirm && onlyFunc) intent = "CONFIRM";
    else if (sig.cancel) intent = "CANCEL";
  } else if (state === "DISAMBIGUATING") {
    if (sig.cancel && !sig.confirm && numberAnswer === null && ordinal === null && localityNo === null && !customers.length) intent = "CANCEL";
    else if (ordinal !== null || localityNo !== null || numberAnswer !== null || customers.length || sig.confirm || hasLines) intent = "DISAMBIG_ANSWER";
    if (sig.confirm && intent === "DISAMBIG_ANSWER" && numberAnswer === null && ordinal === null && localityNo === null) flags.push("yes");
  } else if (state === "ASK_PRICE") {
    if (amountPaise !== null || numberAnswer !== null) {
      intent = "NEW_ITEM_PRICE";
      if (amountPaise === null && numberAnswer !== null) amountPaise = Math.round(numberAnswer / 10);
    } else if (sig.cancel) intent = "CANCEL";
  } else {
    // IDLE
    if ((sig.undoObj && sig.undoAct) || words.includes("undo")) intent = "UNDO";
    else if (sig.privacy && !hasLines) intent = sig.repairWord && !sig.cancel ? "PRIVACY_OFF" : "PRIVACY_ON";
    else if (sig.loud && !hasLines && !customers.length) intent = "PRIVACY_OFF";
    else if (sig.help && onlyFunc) intent = "HELP";
    else if (sig.day && (sig.lookup || sig.dayWhat) && !customers.length && !hasLines) intent = "LOOKUP_DAY";
    else if (customers.length && sig.lookup && !hasLines && !(hasMoney && sig.pay)) intent = "LOOKUP_BALANCE";
    else if (hasLines) intent = customers.length || sig.credit || newCustomerName ? "CREDIT_SALE" : "CASH_SALE";
    else if (hasMoney && (sig.pay || customers.length || newCustomerName)) intent = "PAYMENT";
    else if (sig.isNew && sig.customerWord && newCustomerName) intent = "NEW_CUSTOMER";
    else if (sig.confirm && onlyFunc) intent = "CONFIRM";
    else if (sig.cancel && onlyFunc && words.length <= 3) intent = "CANCEL";
  }

  if (customers.length > 1 && (intent === "CREDIT_SALE" || intent === "PAYMENT" || intent === "LOOKUP_BALANCE")) flags.push("ambiguous_customer");
  if (intent === "CREDIT_SALE" && !customers.length && !newCustomerName) flags.push("no_customer");
  if (lines.some((l) => l.reason === "outlier")) flags.push("qty_outlier");
  if (lines.some((l) => l.reason === "dimension")) flags.push("dimension_mismatch");

  const lineConf = lines.length ? Math.min(...lines.map((l) => l.confidence)) : 1;
  const custConf = customers.length > 1 ? 0.5 : 1;
  let confidence = Math.min(lineConf, cashConfidence, custConf, asr);
  if (intent === "UNKNOWN") confidence = 0;

  const t1 = typeof performance !== "undefined" ? performance.now() : Date.now();
  return {
    intent,
    normalized,
    customerText,
    customers,
    localityNo,
    newCustomerName,
    lines,
    cashPaise,
    cashConfidence,
    altCashPaise,
    amountPaise,
    priceUnit,
    ordinal,
    numberAnswer,
    removeItemIds,
    corrections,
    confidence,
    flags,
    latencyMs: Math.round((t1 - t0) * 100) / 100,
  };
}
