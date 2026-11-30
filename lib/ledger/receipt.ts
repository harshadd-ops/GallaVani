import type { Customer } from "@/lib/types";
import { isReversed, startOfDay, type DayStats, type LedgerEvent } from "./ledger";
import { formatQty, formatRupees } from "./money";

export interface ShopProfileLike {
  shopName: string;
  ownerName?: string;
  phone?: string;
  address?: string;
  upiId?: string;
}

/** Local YYYY-MM-DD stamp (avoids UTC date shift in IST between 00:00 and 05:29). */
export function localDateStamp(ms = Date.now()): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Bilingual itemised parchi for WhatsApp (sent via a free wa.me deep link — no Business API cost). */
export function receiptText(
  ev: LedgerEvent,
  customer: Customer | undefined,
  balanceAfterPaise: number,
  shop: string | ShopProfileLike = "GallaVani Kirana",
): string {
  const profile: ShopProfileLike = typeof shop === "string" ? { shopName: shop } : shop;
  const shopName = profile.shopName.trim() || "GallaVani Kirana";
  const d = new Date(ev.createdAt);
  const when = `${d.toLocaleDateString("en-IN", { day: "2-digit", month: "short" })} ${d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}`;
  const out: string[] = [`🧾 *${shopName}* · parchi`, when, customer ? `Grahak: ${customer.name}${customer.locality ? ` (${customer.locality})` : ""}` : "Nagad bikri", ""];
  for (const l of ev.lines) out.push(`• ${l.name} — ${formatQty(l.qtyMilli, l.unit)} × ${formatRupees(l.unitPricePaise)} = *${formatRupees(l.amountPaise)}*`);
  if (ev.lines.length) out.push(`Kul saamaan: ${formatRupees(ev.itemsTotalPaise)}`);
  if (ev.cashPaise && ev.kind === "CREDIT_SALE") out.push(`Jama (nagad): ${formatRupees(ev.cashPaise)}`);
  if (ev.kind === "PAYMENT") out.push(`Jama mila: ${formatRupees(ev.cashPaise)} 🙏`);
  if (customer) out.push("", `*Kul baaki / Balance: ${formatRupees(balanceAfterPaise)}*`);
  if (profile.upiId?.trim()) out.push(`UPI: ${profile.upiId.trim()}`);
  out.push("", "Dhanyavaad! — voice se likha gaya, GallaVani");
  return out.join("\n");
}

export function waLink(phone: string | undefined, text: string): string {
  const p = (phone ?? "").replace(/\D/g, "");
  return `https://wa.me/${p}?text=${encodeURIComponent(text)}`;
}

/** Human-readable daily register summary for offline .txt download from the Aaj screen. */
export function todayHisaabText(
  events: LedgerEvent[],
  customers: Customer[],
  stats: DayStats,
  profile: ShopProfileLike = { shopName: "GallaVani Kirana" },
  since = startOfDay(),
): string {
  const shopName = profile.shopName.trim() || "GallaVani Kirana";
  const ownerLine = [profile.ownerName?.trim() ? `Maalik: ${profile.ownerName.trim()}` : "", profile.phone?.trim() ?? ""].filter(Boolean).join(" · ");
  const todayDate = new Date(since).toLocaleDateString("en-IN", { weekday: "long", day: "2-digit", month: "short", year: "numeric" });
  const header: string[] = [
    `${shopName} — Aaj ka Hisaab`,
    ...(ownerLine ? [ownerLine] : []),
    ...(profile.address?.trim() ? [`Pata: ${profile.address.trim()}`] : []),
    ...(profile.upiId?.trim() ? [`UPI: ${profile.upiId.trim()}`] : []),
    `Taarikh: ${todayDate}`,
    "----------------------------------------",
    `Udhaar diya : ${formatRupees(stats.udhaarAddedPaise)}`,
    `Nagad aaya  : ${formatRupees(stats.jamaPaise)}`,
    `Nagad bikri : ${formatRupees(stats.cashSalesPaise)}`,
    `Kul bill    : ${stats.bills}`,
    "----------------------------------------",
    "",
  ];
  const todayEntries = events.filter(
    (e) => e.createdAt >= since && e.kind !== "OPENING" && e.kind !== "REVERSAL" && !isReversed(events, e.id),
  );
  if (!todayEntries.length) {
    header.push("Aaj abhi koi pakki entry nahi hai.");
  } else {
    header.push(`AAJ KI ENTRIES (${todayEntries.length}):`);
    for (const e of todayEntries) {
      const c = customers.find((x) => x.id === e.customerId);
      const time = new Date(e.createdAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
      const kindLabel = e.kind === "PAYMENT" ? "Jama" : e.kind === "CASH_SALE" ? "Nagad" : "Udhaar";
      const amt = e.kind === "CASH_SALE" ? e.itemsTotalPaise : e.netDeltaPaise;
      const who = c ? `${c.name}${c.locality ? ` (${c.locality})` : ""}` : "Nagad grahak";
      header.push(`[${time}] ${who} · ${kindLabel} · ${formatRupees(amt, { sign: e.kind !== "CASH_SALE" })}`);
      if (e.lines.length) {
        header.push(`   ${e.lines.map((l) => `${formatQty(Math.abs(l.qtyMilli), l.unit)} ${l.name} (${formatRupees(l.amountPaise)})`).join(", ")}`);
      }
      if (e.kind === "CREDIT_SALE" && e.cashPaise > 0) {
        header.push(`   Nagad jama: ${formatRupees(e.cashPaise)}`);
      }
    }
  }
  header.push("", "GallaVani · bolke likho, khata pakka");
  return header.join("\n");
}

/** Trigger a client-side UTF-8 text download (works 100% offline with zero backend calls). */
export function downloadTextFile(filename: string, content: string): void {
  if (typeof document === "undefined") return;
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
