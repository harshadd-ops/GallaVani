"use client";

import { useMemo, useState } from "react";
import { useApp } from "./context";
import { Avatar, ScreenTitle, Sheet, Toggle, field, usePhone } from "./ui";
import { balances, balanceOf, isReversed, type LedgerEvent } from "@/lib/ledger/ledger";
import { formatQty, formatRupees } from "@/lib/ledger/money";
import { ChevronLeft, ChevronRight, MicIcon, PhoneIcon, PlusIcon, ReceiptIcon, SearchIcon, TrashIcon, UndoIcon, WhatsAppIcon } from "./icons";

export function KhataScreen() {
  const phone = usePhone();
  return phone.customerId ? <CustomerDetail id={phone.customerId} /> : <CustomerList />;
}

function CustomerList() {
  const { api } = useApp();
  const phone = usePhone();
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState(false);
  const bal = useMemo(() => balances(api.events), [api.events]);
  const priv = api.settings.privacy;
  const total = [...bal.values()].reduce((s, v) => s + Math.max(0, v), 0);
  const list = [...api.customers]
    .filter((c) => !q.trim() || `${c.name} ${c.locality ?? ""}`.toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => (bal.get(b.id) ?? 0) - (bal.get(a.id) ?? 0));

  return (
    <div className="pb-6">
      <ScreenTitle eyebrow={`${api.customers.length} grahak · खाता`} title={<>Khata</>}
        right={<button className="btn btn--sm btn--primary" onClick={() => setAdding(true)}><PlusIcon size={16} /> Naya</button>} />
      <div className="px-4">
        <div className="rounded-[1.25rem] bg-vast px-4 py-3 text-lumen">
          <div className="text-[.75rem] font-medium tracking-[.06em] text-[var(--light-70)] uppercase">Kul baaki lena hai</div>
          <div className={`mt-1 font-serif text-[2.25rem] leading-none tracking-[-0.02em] money ${priv ? "privacy-blur" : ""}`} tabIndex={0}>{formatRupees(total)}</div>
        </div>
        <label className="relative mt-3 block">
          <span className="sr-only">Grahak dhoondhein</span>
          <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted"><SearchIcon size={18} /></span>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Naam ya gali…" className={`${field} pl-10`} />
        </label>
        <ul className="mt-2 divide-y divide-[var(--dark-10)]">
          {list.map((c) => {
            const b = bal.get(c.id) ?? 0;
            return (
              <li key={c.id}>
                <button onClick={() => phone.openCustomer(c.id)} className="flex w-full items-center gap-3 py-3 text-left">
                  <Avatar name={c.name} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[1.0625rem] font-semibold">{c.name}</span>
                    <span className="block text-[.8125rem] text-muted">{c.locality ?? "—"}{c.waOptIn ? " · WhatsApp ✓" : ""}</span>
                  </span>
                  <span className={`money text-[1.1875rem] ${b < 0 ? "text-[var(--fathom)]" : ""} ${priv ? "privacy-blur" : ""}`}>{formatRupees(b)}</span>
                  <ChevronRight size={18} className="text-muted" />
                </button>
              </li>
            );
          })}
          {!list.length && <li className="py-6 text-center text-muted">Koi grahak nahi mila.</li>}
        </ul>
        <p className="mt-3 text-[.8125rem] leading-snug text-muted">Naya grahak bolke bhi ban jaata hai: “Pooja Verma ke khaate mein do kilo chini”.</p>
      </div>
      <AddCustomerSheet open={adding} onClose={() => setAdding(false)} />
    </div>
  );
}

function AddCustomerSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { api } = useApp();
  const phone = usePhone();
  const [name, setName] = useState("");
  const [gali, setGali] = useState("");
  const [mob, setMob] = useState("");
  const save = async () => {
    const c = await api.actions.addCustomer(name, gali ? Number(gali) : undefined, mob);
    if (!c) return;
    setName(""); setGali(""); setMob("");
    onClose();
    phone.openCustomer(c.id);
  };
  return (
    <Sheet open={open} onClose={onClose} title={<>Naya <em>grahak</em></>} label="Naya grahak">
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void save(); }}>
        <label className="block"><span className="mb-1 block text-[.875rem] font-semibold">Naam</span><input className={field} value={name} onChange={(e) => setName(e.target.value)} placeholder="jaise Pooja Verma" required /></label>
        <label className="block"><span className="mb-1 block text-[.875rem] font-semibold">Gali number (agar hai)</span><input className={field} value={gali} onChange={(e) => setGali(e.target.value.replace(/\D/g, "").slice(0, 3))} inputMode="numeric" placeholder="3" /></label>
        <label className="block"><span className="mb-1 block text-[.875rem] font-semibold">WhatsApp number (agar grahak de)</span><input className={field} value={mob} onChange={(e) => setMob(e.target.value.replace(/[^\d+ ]/g, "").slice(0, 16))} inputMode="tel" placeholder="98xxxxxxxx" /></label>
        <p className="text-[.8125rem] text-muted">Number dene ka matlab: grahak ne parchi WhatsApp pe lene ki anumati di.</p>
        <button className="btn btn--primary w-full" disabled={!name.trim()}>Khata kholein</button>
      </form>
    </Sheet>
  );
}

function CustomerDetail({ id }: { id: string }) {
  const { api, ui } = useApp();
  const phone = usePhone();
  const c = api.customers.find((x) => x.id === id);
  const [paySheet, setPaySheet] = useState(false);
  const [editPhone, setEditPhone] = useState(false);
  const [confirmErase, setConfirmErase] = useState(false);
  const priv = api.settings.privacy;
  const evs = useMemo(() => [...api.events].filter((e) => e.customerId === id).reverse(), [api.events, id]);
  if (!c) {
    return (
      <div className="p-6 text-center">
        <p>Yeh khata mita diya gaya.</p>
        <button className="btn btn--sm mt-3" onClick={() => phone.openCustomer(null)}>Khata list</button>
      </div>
    );
  }
  const b = balanceOf(api.events, id);
  const lastEv = evs.find((e) => e.kind !== "OPENING" && e.kind !== "REVERSAL" && !isReversed(api.events, e.id));

  return (
    <div className="pb-6">
      <div className="flex items-center gap-2 px-3 pt-3">
        <button onClick={() => phone.openCustomer(null)} className="grid size-10 place-items-center rounded-full bg-panel" aria-label="Wapas khata list"><ChevronLeft size={20} /></button>
        <span className="text-[.9375rem] text-muted">Khata</span>
      </div>
      <div className="px-5 pt-2">
        <div className="flex items-center gap-3">
          <Avatar name={c.name} tone="dark" />
          <div className="min-w-0">
            <h2 className="truncate font-serif text-[2rem] leading-none tracking-[-0.03em]">{c.name}</h2>
            <p className="text-[.875rem] text-muted">{c.locality ?? "—"}{c.phone ? ` · ${c.phone}` : ""}</p>
          </div>
        </div>
        <div className={`mt-4 rounded-[1.25rem] px-4 py-3 ${b > 0 ? "bg-vast text-lumen" : "bg-[var(--success-bg)] text-[var(--success-fg)]"}`}>
          <div className={`text-[.75rem] font-medium tracking-[.06em] uppercase ${b > 0 ? "text-[var(--light-70)]" : ""}`}>{b > 0 ? "Baaki lena hai" : b < 0 ? "Advance jama hai" : "Hisaab saaf"}</div>
          <div className={`mt-1 font-serif text-[2.75rem] leading-none tracking-[-0.03em] money ${priv ? "privacy-blur" : ""}`} tabIndex={0}>{formatRupees(Math.abs(b))}</div>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button className="btn btn--sm btn--glow" onClick={() => setPaySheet(true)}>₹ Jama likho</button>
          <button className="btn btn--sm" onClick={() => { ui.setTab("bolo"); api.actions.startListening(); }}><MicIcon size={16} /> Udhaar bolo</button>
          <button className="btn btn--sm btn--ghost" disabled={!lastEv} onClick={() => lastEv && phone.openReceipt(lastEv)}><ReceiptIcon size={16} /> Aakhiri parchi</button>
          <button className="btn btn--sm btn--ghost" onClick={() => setEditPhone(true)}><PhoneIcon size={16} /> Number</button>
        </div>
        <div className="mt-3">
          <Toggle on={c.waOptIn} onChange={() => void api.actions.toggleWa(c)} icon={<WhatsAppIcon size={20} />} label="WhatsApp parchi"
            hint={c.waOptIn ? "Grahak ne anumati di hai" : "Anumati ke bina parchi nahi jaati"} />
        </div>

        <h3 className="eyebrow mt-5 mb-1">Hisaab · {evs.length} entry</h3>
        <ol className="divide-y divide-[var(--dark-10)]">
          {evs.map((e) => <EventRow key={e.id} e={e} />)}
        </ol>

        <div className="mt-6 rounded-[1rem] border-2 border-[var(--dark-10)] p-4">
          <p className="text-[.875rem] font-semibold">Grahak ka data mitayein (DPDP)</p>
          <p className="mt-0.5 text-[.8125rem] text-muted">Grahak ke kehne par naam, number aur saari entries is phone se hamesha ke liye hat jaati hain.</p>
          {confirmErase ? (
            <div className="mt-2 flex gap-2">
              <button className="btn btn--xs !bg-[var(--error-bg)] !text-pulse" onClick={() => { void api.actions.eraseCustomer(c.id); phone.openCustomer(null); }}>Haan, pakka mitayein</button>
              <button className="btn btn--xs btn--ghost" onClick={() => setConfirmErase(false)}>Rehne do</button>
            </div>
          ) : (
            <button className="btn btn--xs btn--ghost mt-2" onClick={() => setConfirmErase(true)}><TrashIcon size={14} /> Mitayein</button>
          )}
        </div>
      </div>
      <PaySheet open={paySheet} onClose={() => setPaySheet(false)} name={c.name} locality={c.locality} />
      <PhoneSheet open={editPhone} onClose={() => setEditPhone(false)} id={c.id} />
    </div>
  );
}

export function EventRow({ e, showCustomer }: { e: LedgerEvent; showCustomer?: boolean }) {
  const { api } = useApp();
  const phone = usePhone();
  const reversed = isReversed(api.events, e.id);
  const c = showCustomer ? api.customers.find((x) => x.id === e.customerId) : null;
  const amt = e.kind === "CASH_SALE" ? e.itemsTotalPaise : e.netDeltaPaise;
  const label = e.kind === "OPENING" ? "Pichla baaki" : e.kind === "REVERSAL" ? "Wapas li gayi entry" : e.kind === "PAYMENT" ? "Jama" : e.kind === "CASH_SALE" ? "Nagad bikri" : "Udhaar";
  return (
    <li className={`py-3 ${reversed ? "opacity-50" : ""}`}>
      <div className="flex items-baseline justify-between gap-3">
        <span className="min-w-0">
          <span className="font-semibold">{showCustomer ? (c?.name ?? "Nagad") : label}</span>
          <span className="ml-1.5 mono !text-[.75rem] text-muted">{new Date(e.createdAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}{showCustomer ? ` · ${label.toLowerCase()}` : ""}</span>
        </span>
        <span className={`money shrink-0 text-[1.0625rem] ${amt < 0 ? "text-[var(--fathom)]" : ""} ${reversed ? "line-through" : ""}`}>{formatRupees(amt, { sign: e.kind !== "CASH_SALE" })}</span>
      </div>
      {e.lines.length > 0 && <p className="mt-0.5 text-[.875rem] text-muted">{e.lines.map((l) => `${formatQty(Math.abs(l.qtyMilli), l.unit)} ${l.name}`).join(" · ")}</p>}
      {e.transcript && e.kind !== "OPENING" && <q className="mt-1 block font-serif text-[.9375rem] leading-snug italic text-[var(--dark-70)]">{e.transcript}</q>}
      {e.kind !== "OPENING" && e.kind !== "REVERSAL" && !reversed && (
        <div className="mt-2 flex gap-2">
          <button className="btn btn--xs btn--ghost" onClick={() => phone.openReceipt(e)}><ReceiptIcon size={14} /> Parchi</button>
          <button className="btn btn--xs btn--ghost" onClick={() => api.actions.reverse(e.id)}><UndoIcon size={14} /> Wapas</button>
        </div>
      )}
    </li>
  );
}

function PaySheet({ open, onClose, name, locality }: { open: boolean; onClose: () => void; name: string; locality?: string }) {
  const { ui } = useApp();
  const [amt, setAmt] = useState("");
  const go = (rupees: number) => {
    if (!rupees) return;
    // Goes through the same voice pipeline: parsed, read back, confirmed with "haan".
    ui.trySentence(`${name}${locality ? ` ${locality.toLowerCase()}` : ""} ne ${rupees} rupaye diye`);
    setAmt("");
    onClose();
  };
  return (
    <Sheet open={open} onClose={onClose} title={<>{name.split(" ")[0]} ne <em>kitna diya?</em></>} label="Jama likho">
      <div className="grid grid-cols-3 gap-2">
        {[50, 100, 200, 500, 1000, 2000].map((v) => <button key={v} className="btn btn--ghost bg-panel" onClick={() => go(v)}>₹{v}</button>)}
      </div>
      <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); go(Number(amt)); }}>
        <input className={field} inputMode="numeric" value={amt} onChange={(e) => setAmt(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="Doosri raqam ₹" aria-label="Raqam" />
        <button className="btn btn--primary" disabled={!amt}>Aage</button>
      </form>
      <p className="mt-3 text-[.8125rem] text-muted">Main padh ke sunaungi, phir “haan” ya ✓ se pakka hoga.</p>
    </Sheet>
  );
}

function PhoneSheet({ open, onClose, id }: { open: boolean; onClose: () => void; id: string }) {
  const { api } = useApp();
  const c = api.customers.find((x) => x.id === id);
  const [v, setV] = useState(c?.phone ?? "");
  if (!c) return null;
  return (
    <Sheet open={open} onClose={onClose} title={<>WhatsApp <em>number</em></>} label="WhatsApp number">
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void api.actions.updateCustomer({ ...c, phone: v.replace(/\D/g, "") || undefined }); onClose(); }}>
        <input className={field} inputMode="tel" value={v} onChange={(e) => setV(e.target.value.replace(/[^\d+ ]/g, "").slice(0, 16))} placeholder="98xxxxxxxx" aria-label="Number" />
        <button className="btn btn--primary w-full">Save</button>
      </form>
    </Sheet>
  );
}
