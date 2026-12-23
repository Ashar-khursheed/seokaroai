import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import type { User } from "@/lib/db/schema";
import { getPlan, PAID_PLANS, PLANS, type Cycle, type PlanCode } from "@/lib/plans";
import { dropDowngrade, pendingDowngrade, saveDowngrade } from "./downgrade";
import { paddleCall, planForPrice, priceIdFor } from "./paddle";

/** What a customer can do with a running subscription. Paddle keeps the card and charges it every period; we never see card numbers. */

export const money = (amount: string | number | null | undefined, currency = "USD") => {
  // Paddle sends the smallest unit. Some currencies have no cents.
  const f = new Intl.NumberFormat("en-US", { style: "currency", currency });
  return f.format(Number(amount ?? 0) / 10 ** (f.resolvedOptions().maximumFractionDigits ?? 2));
};

export type Move = "current" | "now" | "later" | "no";
const rank = (c: PlanCode) => PAID_PLANS.indexOf(c);

/** now = charged today for the rest of the period; later = from the next renewal; no = not possible in this combination. */
export function moveFor(from: { plan: PlanCode; cycle: Cycle }, to: { plan: PlanCode; cycle: Cycle }): Move {
  if (from.plan === to.plan && from.cycle === to.cycle) return "current";
  if (from.cycle === to.cycle) return rank(to.plan) > rank(from.plan) ? "now" : "later";
  return from.cycle === "monthly" && rank(to.plan) >= rank(from.plan) ? "now" : "no";
}

export interface Card { id?: string; label: string; expires: string | null }
const cardOf = (m: any): Card | null => {
  if (!m?.type || m.type === "unknown") return null;
  const name = (s: string) => s.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  return m.card?.last4 ? { label: `${name(m.card.type ?? "card")} •••• ${m.card.last4}`, expires: m.card.expiry_month ? `${String(m.card.expiry_month).padStart(2, "0")}/${m.card.expiry_year}` : null } : { label: name(m.type).replace("Paypal", "PayPal"), expires: null };
};
const paidWith = (t: any) => cardOf((t.payments ?? []).find((p: any) => ["captured", "authorized"].includes(p.status))?.method_details);

export interface Payment { id: string; at: string; what: string; total: string; status: string; card: string | null; invoice: string | null }
export interface Billing { status: string; plan: PlanCode; cycle: Cycle; nextAt: string | null; periodEnd: string | null; endsAt: string | null; card: Card | null; saved: Card[]; payments: Payment[]; downgrade: PlanCode | null }

const itemNames = (t: any) => [...new Set((t.items ?? []).map((i: any) => String(i.price?.name ?? i.price?.description ?? "Subscription")))].join(", ") || "Subscription";
const hasSub = (u: User) => !!u.paddleSubscriptionId && ["active", "trialing", "past_due", "paused"].includes(u.planStatus);

/** Live from Paddle. `payments` also works for customers whose subscription has ended. Null when Paddle cannot be reached. */
export async function billingFor(user: User): Promise<Billing | null> {
  if (!user.paddleCustomerId) return null;
  const c = encodeURIComponent(user.paddleCustomerId);
  try {
    const [sub, txns, saved, wait] = await Promise.all([
      hasSub(user) ? paddleCall(`/subscriptions/${encodeURIComponent(user.paddleSubscriptionId!)}`).then((r) => r.data) : null,
      paddleCall(`/transactions?customer_id=${c}&status=billed,paid,completed,past_due&order_by=created_at[DESC]&per_page=30`).then((r) => r.data as any[]),
      paddleCall(`/customers/${c}/payment-methods`).then((r) => r.data as any[]).catch(() => []),
      pendingDowngrade(user.id),
    ]);
    const at = sub && (await planForPrice(sub.items?.[0]?.price?.id ?? ""));
    const own = sub ? txns.filter((t) => t.subscription_id === sub.id) : txns;
    return {
      status: sub?.status ?? user.planStatus, plan: wait?.from ?? at?.plan ?? getPlan(user.plan).code, cycle: at?.cycle ?? (user.billingCycle === "yearly" ? "yearly" : "monthly"),
      nextAt: sub?.next_billed_at ?? null, periodEnd: sub?.current_billing_period?.ends_at ?? null,
      endsAt: sub?.scheduled_change?.action === "cancel" ? sub.scheduled_change.effective_at : null,
      card: own.map(paidWith).find(Boolean) ?? null,
      saved: saved.flatMap((m) => { const x = cardOf(m); return x ? [{ ...x, id: String(m.id) }] : []; }),
      payments: txns.filter((t) => Number(t.details?.totals?.grand_total) > 0).map((t) => ({
        id: t.id, at: t.billed_at ?? t.created_at, what: itemNames(t), total: money(t.details.totals.grand_total, t.currency_code), status: t.status, card: paidWith(t)?.label ?? null,
        invoice: ["completed", "paid"].includes(t.status) ? t.invoice_number ?? "Invoice" : null,
      })),
      downgrade: wait?.to ?? null,
    };
  } catch (e) {
    console.error("[billing]", (e as Error).message);
    return null;
  }
}

const subPath = (u: User) => `/subscriptions/${encodeURIComponent(u.paddleSubscriptionId!)}`;

async function liveSub(user: User) {
  if (!hasSub(user)) throw new Error("You have no running subscription.");
  const sub = (await paddleCall(subPath(user))).data;
  if (sub.status === "past_due") throw new Error("Your last payment failed. Update your card first, then change your plan.");
  if (!["active", "trialing"].includes(sub.status)) throw new Error("Your subscription is not active.");
  return sub;
}

async function change(user: User, to: PlanCode, cycle: Cycle) {
  const sub = await liveSub(user);
  if (sub.scheduled_change) throw new Error("Your subscription is set to end. Press “Keep my plan” first, then change it.");
  const wait = await pendingDowngrade(user.id);
  if (wait) throw new Error(`You are already moving to ${PLANS[wait.to].name}. Cancel that change first.`);
  const at = await planForPrice(sub.items?.[0]?.price?.id ?? "");
  const price = await priceIdFor(to, cycle);
  if (!at || !price) throw new Error("This plan cannot be changed here. Please email us.");
  const move = moveFor(at, { plan: to, cycle });
  if (move === "current" || move === "no") throw new Error("This change is not possible for your subscription.");
  return { sub, at, move, body: { items: [{ price_id: price, quantity: 1 }], proration_billing_mode: move === "now" ? "prorated_immediately" : "do_not_bill" } };
}

export interface Preview { move: "now" | "later"; from: PlanCode; today: string | null; credit: boolean; next: string; nextAt: string | null }

/** What the change costs, asked from Paddle so tax and credit for unused days are exact. */
export async function previewChange(user: User, to: PlanCode, cycle: Cycle): Promise<Preview> {
  const { sub, at, move, body } = await change(user, to, cycle);
  const d = (await paddleCall(`${subPath(user)}/preview`, { method: "PATCH", body: JSON.stringify({ ...body, ...(move === "now" ? { on_payment_failure: "prevent_change" } : {}) }) })).data;
  const cur = d.currency_code ?? sub.currency_code, r = d.update_summary?.result, now = d.immediate_transaction?.details?.totals?.grand_total;
  return {
    move: move as "now" | "later", from: at.plan, credit: r?.action === "credit",
    today: move === "now" ? money(r?.action === "credit" ? Math.abs(Number(r.amount)) : now ?? r?.amount ?? 0, cur) : null,
    next: money(d.recurring_transaction_details?.totals?.grand_total ?? d.recurring_transaction_details?.totals?.total ?? d.next_transaction?.details?.totals?.grand_total, cur),
    nextAt: d.next_billed_at ?? sub.next_billed_at ?? null,
  };
}

/** An upgrade charges the saved card now and starts when that works. A downgrade waits for the next renewal. */
export async function changePlan(user: User, to: PlanCode, cycle: Cycle): Promise<Move> {
  const { sub, at, move, body } = await change(user, to, cycle);
  const until = sub.current_billing_period?.ends_at;
  // Saved first: Paddle's event about this change can be here before its answer.
  if (move === "later" && until) await saveDowngrade(user.id, { from: at.plan, to, until });
  try { await paddleCall(subPath(user), { method: "PATCH", body: JSON.stringify({ ...body, ...(move === "now" ? { on_payment_failure: "prevent_change" } : {}) }) }); }
  catch (e) { if (move === "later") await dropDowngrade(user.id); throw e; }
  if (move === "now") await db().update(schema.users).set({ plan: to, billingCycle: cycle }).where(eq(schema.users.id, user.id)); // Paddle only answers OK once it is paid
  return move;
}

export async function undoDowngrade(user: User) {
  const wait = await pendingDowngrade(user.id);
  if (!wait || Date.parse(wait.until) <= Date.now()) throw new Error("There is no plan change to cancel.");
  const sub = await liveSub(user);
  const at = await planForPrice(sub.items?.[0]?.price?.id ?? "");
  await paddleCall(subPath(user), { method: "PATCH", body: JSON.stringify({ items: [{ price_id: await priceIdFor(wait.from, at?.cycle ?? "monthly"), quantity: 1 }], proration_billing_mode: "do_not_bill" }) });
  await dropDowngrade(user.id);
}

export async function cancelAtPeriodEnd(user: User) {
  if (!hasSub(user)) throw new Error("You have no running subscription.");
  await paddleCall(`${subPath(user)}/cancel`, { method: "POST", body: JSON.stringify({ effective_from: "next_billing_period" }) });
}

export async function keepPlan(user: User) {
  if (!hasSub(user)) throw new Error("You have no running subscription.");
  await paddleCall(subPath(user), { method: "PATCH", body: JSON.stringify({ scheduled_change: null }) });
}

/** A transaction that opens Paddle's own card form for this subscription. */
export async function cardChangeTransaction(user: User): Promise<string> {
  if (!hasSub(user)) throw new Error("You have no running subscription.");
  return String((await paddleCall(`${subPath(user)}/update-payment-method-transaction`)).data.id);
}

export async function removeCard(user: User, id: string) {
  if (!user.paddleCustomerId || !/^paymtd_[a-z0-9]+$/.test(id)) throw new Error("Card not found.");
  await paddleCall(`/customers/${encodeURIComponent(user.paddleCustomerId)}/payment-methods/${id}`, { method: "DELETE" });
}

/** Download address of an invoice, valid for an hour. `customerId` null = staff, who may open any. */
export async function invoiceUrl(id: string, customerId: string | null): Promise<string | null> {
  if (!/^txn_[a-z0-9]+$/.test(id)) return null;
  if (customerId && (await paddleCall(`/transactions/${id}`)).data?.customer_id !== customerId) return null;
  return (await paddleCall(`/transactions/${id}/invoice`)).data?.url ?? null;
}
