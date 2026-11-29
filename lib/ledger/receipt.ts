import type { Customer } from "@/lib/types";
import type { LedgerEvent } from "./ledger";
import { formatQty, formatRupees } from "./money";

/** Bilingual itemised parchi for WhatsApp (sent via a free wa.me deep link — no Business API cost). */
export function receiptText(ev: LedgerEvent, customer: Customer | undefined, balanceAfterPaise: number, shopName = "GallaVani Kirana"): string {
  const d = new Date(ev.createdAt);
  const when = `${d.toLocaleDateString("en-IN", { day: "2-digit", month: "short" })} ${d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}`;
  const out: string[] = [`🧾 *${shopName}* · parchi`, when, customer ? `Grahak: ${customer.name}${customer.locality ? ` (${customer.locality})` : ""}` : "Nagad bikri", ""];
  for (const l of ev.lines) out.push(`• ${l.name} — ${formatQty(l.qtyMilli, l.unit)} × ${formatRupees(l.unitPricePaise)} = *${formatRupees(l.amountPaise)}*`);
  if (ev.lines.length) out.push(`Kul saamaan: ${formatRupees(ev.itemsTotalPaise)}`);
  if (ev.cashPaise && ev.kind !== "CASH_SALE") out.push(`Jama (nagad): ${formatRupees(ev.cashPaise)}`);
  if (ev.kind === "PAYMENT") out.push(`Jama mila: ${formatRupees(ev.cashPaise)} 🙏`);
  if (customer) out.push("", `*Kul baaki / Balance: ${formatRupees(balanceAfterPaise)}*`);
  out.push("", "Dhanyavaad! — voice se likha gaya, GallaVani");
  return out.join("\n");
}

export function waLink(phone: string | undefined, text: string): string {
  const p = (phone ?? "").replace(/\D/g, "");
  return `https://wa.me/${p}?text=${encodeURIComponent(text)}`;
}
