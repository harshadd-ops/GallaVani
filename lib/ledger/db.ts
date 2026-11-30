import Dexie, { type Table } from "dexie";
import type { CatalogItem, Customer } from "@/lib/types";
import { SEED_CATALOG, SEED_CUSTOMERS, SEED_OPENING } from "@/lib/data/seed";
import { netDeltaFor, newId, startOfDay, type LedgerEvent, type NewEvent } from "./ledger";

/**
 * Local-first persistence (IndexedDB via Dexie). The ledger never leaves the device in the zero-key tier.
 * Append-only `events`; `customers` and `catalog` are reference data (learned items/aliases land here).
 */
class GallaDB extends Dexie {
  events!: Table<LedgerEvent, string>;
  customers!: Table<Customer, string>;
  catalog!: Table<CatalogItem, string>;
  meta!: Table<{ key: string; value: unknown }, string>;
  constructor() {
    super("gallavani");
    this.version(1).stores({ events: "id, customerId, createdAt, kind", customers: "id", catalog: "id", meta: "key" });
  }
}

let _db: GallaDB | null = null;
export function db(): GallaDB {
  if (!_db) _db = new GallaDB();
  return _db;
}

export interface Snapshot {
  events: LedgerEvent[];
  customers: Customer[];
  catalog: CatalogItem[];
}

function openingEvents(): LedgerEvent[] {
  const at = startOfDay() - 86_400_000; // yesterday, so today's stats start clean
  return Object.entries(SEED_OPENING).map(([cid, paise]) => ({
    id: `open_${cid}`, createdAt: at, customerId: cid, kind: "OPENING", lines: [], itemsTotalPaise: paise, cashPaise: 0,
    netDeltaPaise: netDeltaFor("OPENING", paise, 0), transcript: "Opening balance", source: "seed", parser: "none", stt: "none",
    confidence: 1, corrections: [], editsBeforeConfirm: 0, firstTryConfirm: true, speakToCommitMs: 0,
  }));
}

export async function loadOrSeed(): Promise<Snapshot> {
  const d = db();
  const seeded = await d.meta.get("seeded");
  if (!seeded) await seed();
  const [events, customers, catalog] = await Promise.all([d.events.orderBy("createdAt").toArray(), d.customers.toArray(), d.catalog.toArray()]);
  return { events, customers: customers.filter((c) => !c.deletedAt), catalog };
}

async function seed() {
  const d = db();
  await d.transaction("rw", d.events, d.customers, d.catalog, d.meta, async () => {
    await Promise.all([d.events.clear(), d.customers.clear(), d.catalog.clear()]);
    await d.customers.bulkPut(SEED_CUSTOMERS);
    await d.catalog.bulkPut(SEED_CATALOG);
    await d.events.bulkPut(openingEvents());
    await d.meta.put({ key: "seeded", value: Date.now() });
  });
}

export async function resetDemo(): Promise<Snapshot> {
  await seed();
  return loadOrSeed();
}

export async function appendEvent(e: NewEvent, at = Date.now(), id?: string): Promise<LedgerEvent> {
  const d = db();
  if (id) {
    return d.transaction("rw", d.events, async () => {
      const existing = await d.events.get(id);
      if (existing) return existing;
      const full: LedgerEvent = { ...e, id, createdAt: at };
      await d.events.add(full);
      return full;
    });
  }
  const full: LedgerEvent = { ...e, id: newId(), createdAt: at };
  await d.events.add(full);
  return full;
}

export async function addCustomer(name: string, localityNo?: number): Promise<Customer> {
  const c: Customer = {
    id: newId("c"), name, aliases: [name.toLowerCase(), name.toLowerCase().split(" ")[0]],
    locality: localityNo ? `Gali ${localityNo}` : undefined, localityNo, waOptIn: false,
  };
  await db().customers.put(c);
  return c;
}

export async function updateCustomer(c: Customer) {
  await db().customers.put(c);
}

export async function addCatalogItems(items: CatalogItem[]) {
  if (items.length) await db().catalog.bulkPut(items);
}

/** DPDP: erase a customer's personal data and their ledger entries (hard delete, on explicit request). */
export async function eraseCustomer(id: string) {
  const d = db();
  await d.transaction("rw", d.events, d.customers, async () => {
    await d.events.where("customerId").equals(id).delete();
    await d.customers.delete(id);
  });
}

export async function exportJSON(): Promise<string> {
  const s = await loadOrSeed();
  return JSON.stringify({ app: "gallavani", version: 1, exportedAt: new Date().toISOString(), ...s }, null, 2);
}
