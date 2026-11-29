/**
 * Integer money math. Paise everywhere, milli-units for quantities. No floats touch a balance.
 */

/** amountPaise = round_half_up(qtyMilli × unitPricePaise / 1000), computed in integers. */
export function lineAmountPaise(qtyMilli: number, unitPricePaise: number): number {
  const num = qtyMilli * unitPricePaise; // safe: < 2^53 for any realistic counter value
  const q = Math.floor(num / 1000);
  const r = num - q * 1000;
  return r >= 500 ? q + 1 : q;
}

/** Display: ₹1,234 or ₹12.50 (Indian grouping). */
export function formatRupees(paise: number, opts: { sign?: boolean } = {}): string {
  const neg = paise < 0;
  const abs = Math.abs(paise);
  const r = Math.floor(abs / 100);
  const p = abs % 100;
  const s = r.toString();
  const last3 = s.slice(-3);
  const rest = s.slice(0, -3);
  const grouped = rest ? rest.replace(/\B(?=(\d{2})+(?!\d))/g, ",") + "," + last3 : last3;
  const body = `₹${grouped}${p ? "." + p.toString().padStart(2, "0") : ""}`;
  if (neg) return `−${body}`;
  return opts.sign && paise > 0 ? `+${body}` : body;
}

const UNIT_LABEL: Record<string, string> = { kg: "kg", L: "L", pack: "pkt", pc: "pc", dozen: "dz" };

/** Display quantity: 2.5 kg, 250 g, 500 ml, 3 pkt. */
export function formatQty(qtyMilli: number, unit: string): string {
  if ((unit === "kg" || unit === "L") && qtyMilli < 1000) return `${qtyMilli} ${unit === "kg" ? "g" : "ml"}`;
  const v = qtyMilli / 1000;
  const txt = Number.isInteger(v) ? v.toString() : v.toFixed(3).replace(/0+$/, "").replace(/\.$/, "");
  return `${txt} ${UNIT_LABEL[unit] ?? unit}`;
}
