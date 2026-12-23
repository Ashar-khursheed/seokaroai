import { inArray } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { paddleCall } from "./paddle";

/** Every payment of all customers for the admin pages, read from Paddle, which is the official record. */

export interface PaymentRow {
  id: string; at: string; email: string; name: string; userId: number | null; what: string; kind: string; status: string; currency: string;
  total: number; tax: number; fee: number; earnings: number; refunded: number; method: string; invoice: string; error: string;
}
export interface History { rows: PaymentRow[]; complete: boolean }

const KIND: Record<string, string> = { web: "New", api: "New", subscription_recurring: "Renewal", subscription_update: "Plan change", subscription_charge: "Extra charge", subscription_payment_method_change: "Card change", subscription_import: "Import" };
/** 30 per page is Paddle's maximum. */
const MAX_PAGES = 40;
const cache = new Map<string, { at: number; v: History }>();

const isPaid = (status: string) => status === "completed" || status === "paid";
const units = (v: unknown, currency: string) => Number(v ?? 0) / 10 ** (new Intl.NumberFormat("en-US", { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? 2);

/** from and to are days (YYYY-MM-DD), both included, in UTC. */
export async function paymentHistory(from: string, to: string): Promise<History> {
  const key = `${from}_${to}`, hit = cache.get(key);
  if (hit && hit.at > Date.now() - 60_000) return hit.v;
  const end = new Date(Date.parse(`${to}T00:00:00Z`) + 864e5).toISOString();
  const raw: any[] = [];
  let after = "", complete = false;
  for (let i = 0; i < MAX_PAGES; i++) {
    const q = new URLSearchParams({ status: "billed,paid,completed,past_due", "created_at[GTE]": `${from}T00:00:00Z`, "created_at[LT]": end, include: "customer,adjustments_totals", order_by: "id[DESC]", per_page: "30", ...(after ? { after } : {}) });
    const d = await paddleCall(`/transactions?${q}`);
    raw.push(...d.data);
    if (!d.meta?.pagination?.has_more || !d.data.length) { complete = true; break; }
    after = d.data[d.data.length - 1].id;
  }
  const ids = [...new Set(raw.map((t) => t.customer_id).filter(Boolean))] as string[];
  const users = ids.length ? await db().select({ id: schema.users.id, email: schema.users.email, name: schema.users.name, c: schema.users.paddleCustomerId }).from(schema.users).where(inArray(schema.users.paddleCustomerId, ids)) : [];
  const byCustomer = new Map(users.map((u) => [u.c, u]));
  const rows = raw.filter((t) => Number(t.details?.totals?.grand_total) > 0).map((t): PaymentRow => {
    const cur = t.currency_code, sum = t.details.totals, adj = t.adjustments_totals, u = byCustomer.get(t.customer_id);
    const pay = (t.payments ?? []).find((p: any) => p.status === "captured") ?? t.payments?.[0], m = pay?.method_details;
    return {
      id: t.id, at: t.billed_at ?? t.created_at, email: u?.email ?? t.customer?.email ?? "", name: u?.name ?? t.customer?.name ?? "", userId: u?.id ?? null,
      what: [...new Set((t.items ?? []).map((i: any) => i.price?.name ?? i.price?.description ?? ""))].filter(Boolean).join(", "), kind: KIND[t.origin] ?? "Payment", status: t.status, currency: cur,
      // A failed or open payment has earned nothing yet, so a sum over the downloaded file stays right.
      total: units(sum.grand_total, cur), tax: units(sum.tax, cur), fee: isPaid(t.status) ? units(sum.fee, cur) : 0, earnings: isPaid(t.status) ? units(sum.earnings, cur) - units(adj?.earnings, cur) : 0, refunded: units(adj?.total, cur),
      method: m?.card?.last4 ? `${m.card.type} •••• ${m.card.last4}` : String(m?.type ?? "").replace(/_/g, " "), invoice: t.invoice_number ?? "", error: t.status === "past_due" ? String(pay?.error_code ?? "").replace(/_/g, " ") : "",
    };
  });
  const v = { rows, complete };
  if (cache.size > 20) cache.clear();
  cache.set(key, { at: Date.now(), v });
  return v;
}

export interface Sum { currency: string; payments: number; total: number; tax: number; fee: number; refunded: number; earnings: number; failed: number }

/** Totals per currency: amounts in different currencies are never added together. */
export function sums(rows: PaymentRow[]): Sum[] {
  const m = new Map<string, Sum>();
  for (const r of rows) {
    const s = m.get(r.currency) ?? { currency: r.currency, payments: 0, total: 0, tax: 0, fee: 0, refunded: 0, earnings: 0, failed: 0 };
    if (isPaid(r.status)) { s.payments++; s.total += r.total; s.tax += r.tax; s.fee += r.fee; s.refunded += r.refunded; s.earnings += r.earnings; }
    else if (r.status === "past_due") s.failed++;
    m.set(r.currency, s);
  }
  return [...m.values()].sort((a, b) => b.total - a.total);
}

export const months = (rows: PaymentRow[]) => [...new Set(rows.map((r) => r.at.slice(0, 7)))].sort().reverse().flatMap((month) => sums(rows.filter((r) => r.at.startsWith(month))).map((s) => ({ month, ...s })));

/** Cells that start like a formula are quoted, so a customer's name cannot run in Excel. */
export const csv = (rows: (string | number)[][]) => "\ufeff" + rows.map((r) => r.map((v) => {
  const s = typeof v === "number" ? String(Math.round(v * 100) / 100) : /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}).join(",")).join("\r\n");
