"use server";

import { redirect } from "next/navigation";
import { rateLimit, requireUser } from "@/lib/auth";
import { logActivity } from "@/lib/activity";
import { PAID_PLANS, PLANS, type Cycle, type PlanCode } from "@/lib/plans";
import { cancelAtPeriodEnd, cardChangeTransaction, changePlan, keepPlan, removeCard, undoDowngrade } from "@/lib/billing/manage";

const go = (q: Record<string, string>): never => redirect(`/app/billing?${new URLSearchParams(q)}`);

/** Runs one change at Paddle and comes back to the billing page with the result. */
async function act(job: (user: Awaited<ReturnType<typeof requireUser>>) => Promise<{ done: string; log?: string }>) {
  const user = await requireUser();
  if (!rateLimit(`billing:${user.id}`, 10, 600)) go({ error: "Please wait a few minutes and try again." });
  let r: { done: string; log?: string };
  try { r = await job(user); }
  catch (e) {
    const m = String((e as Error).message ?? e);
    if (/^Paddle \d/.test(m)) console.error("[billing]", user.id, m);
    return go({ error: /permission/i.test(m) ? "This is not available right now. Please email us and we will do it for you." : /declin|payment/i.test(m) && /^Paddle/.test(m) ? "Your card was not accepted, so nothing changed. Update your card and try again." : /^Paddle \d/.test(m) ? "The payment provider did not accept this change, so nothing changed. Try again, or email us." : m });
  }
  if (r.log) await logActivity(user.id, { icon: "CreditCard", title: r.log, link: "/app/billing" });
  go({ done: r.done });
}

export async function confirmPlanChange(fd: FormData) {
  const to = String(fd.get("plan")) as PlanCode, cycle: Cycle = fd.get("cycle") === "yearly" ? "yearly" : "monthly";
  if (!PAID_PLANS.includes(to)) go({});
  await act(async (u) => {
    const move = await changePlan(u, to, cycle);
    return { done: move === "now" ? "changed" : "scheduled", log: move === "now" ? `Plan changed to ${PLANS[to].name}` : `Change to ${PLANS[to].name} scheduled for the next renewal` };
  });
}
export async function cancelPlanChange() { await act(async (u) => { await undoDowngrade(u); return { done: "kept", log: "Planned downgrade cancelled" }; }); }
export async function cancelSubscription() { await act(async (u) => { await cancelAtPeriodEnd(u); return { done: "ending", log: "Subscription set to end after the paid period" }; }); }
export async function keepSubscription() { await act(async (u) => { await keepPlan(u); return { done: "kept", log: "Subscription continues" }; }); }
export async function deleteCard(fd: FormData) { await act(async (u) => { await removeCard(u, String(fd.get("id") ?? "")); return { done: "card_removed", log: "Saved card removed" }; }); }

export async function startCardChange(): Promise<{ txn?: string; error?: string }> {
  const user = await requireUser();
  if (!rateLimit(`billing:${user.id}`, 10, 600)) return { error: "Please wait a few minutes and try again." };
  try { return { txn: await cardChangeTransaction(user) }; }
  catch (e) { console.error("[billing] card", (e as Error).message); return { error: "The card form is not available right now. Try again in a few minutes." }; }
}
