/**
 * Shared domain types. All money is integer PAISE; all quantities are integer MILLI-units
 * (1 kg = 1000, 1 L = 1000, 1 pack = 1000). Floats never touch money.
 */

export type Unit = "kg" | "L" | "pack" | "pc" | "dozen";
export type Dimension = "mass" | "volume" | "count";

export interface CatalogItem {
  id: string;
  name: string; // display (English/brand)
  nameHi: string; // Devanagari display
  speak: string; // how TTS says it in Hinglish ("atta", "tel")
  aliases: string[]; // romanized + Devanagari aliases, multi-word allowed
  unit: Unit;
  pricePaise: number; // price per ONE unit
  maxQtyMilli: number; // sanity bound; above this we ask
  learned?: boolean;
}

export interface Customer {
  id: string;
  name: string;
  aliases: string[];
  locality?: string; // "Gali 2"
  localityNo?: number; // 2
  phone?: string;
  waOptIn: boolean;
  deletedAt?: number;
}

export type Intent =
  | "CREDIT_SALE"
  | "CASH_SALE"
  | "PAYMENT"
  | "LOOKUP_BALANCE"
  | "LOOKUP_DAY"
  | "UNDO"
  | "CONFIRM"
  | "CANCEL"
  | "EDIT_ADD"
  | "EDIT_REMOVE"
  | "EDIT_QTY"
  | "DISAMBIG_ANSWER"
  | "NEW_ITEM_PRICE"
  | "NEW_CUSTOMER"
  | "PRIVACY_ON"
  | "PRIVACY_OFF"
  | "HELP"
  | "UNKNOWN";

/** Which state the conversation is in; parsing is state-aware. */
export type ParseContext = "IDLE" | "CONFIRMING" | "DISAMBIGUATING" | "ASK_PRICE";

export interface CustomerCandidate {
  id: string;
  score: number;
}

export interface ParsedLine {
  itemId: string | null; // null => unknown item
  text: string; // the words the shopkeeper used
  qtyMilli: number;
  qtyExplicit: boolean;
  /** amount-based purchase: "bees rupaye ki chini" */
  byAmountPaise?: number;
  /** spoken unit dimension (used for gram->kg etc.) */
  confidence: number;
  reason?: "match" | "dimension" | "outlier" | "nbest" | "unknown" | "implicit";
  /** alternative quantities from N-best disagreement */
  altQtyMilli?: number[];
}

export type Correction =
  | { kind: "qty"; itemId: string | null; text: string; fromQtyMilli: number; toQtyMilli: number }
  | { kind: "item"; fromItemId: string | null; fromText: string; toItemId: string | null; toText: string }
  | { kind: "cash"; fromPaise: number; toPaise: number }
  | { kind: "merge"; itemId: string | null; text: string; addedQtyMilli: number };

export interface ParseResult {
  intent: Intent;
  normalized: string;
  customerText: string | null;
  customers: CustomerCandidate[]; // ranked; >1 with equal-ish score => disambiguate
  localityNo: number | null;
  newCustomerName: string | null;
  lines: ParsedLine[];
  cashPaise: number | null;
  cashConfidence: number;
  altCashPaise?: number[];
  amountPaise: number | null; // payment amount / price answer
  priceUnit: Unit | null; // for NEW_ITEM_PRICE
  ordinal: number | null; // 1-based answer "pehla"/"doosra"
  numberAnswer: number | null; // bare numeric answer in milli-units
  removeItemIds: string[];
  corrections: Correction[];
  confidence: number;
  flags: string[];
  latencyMs: number;
}
