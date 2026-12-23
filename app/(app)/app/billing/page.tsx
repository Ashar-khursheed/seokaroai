import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { config } from "@/lib/config";
import { effectivePlan, PAID_PLANS, PLANS, type Cycle } from "@/lib/plans";
import { ADDON_LIST, hasAddon } from "@/lib/addons";
import { aiAllowance, fmtReset, monthlyUsage } from "@/lib/usage";
import { paddleSettings } from "@/lib/integrations";
import { addonPriceIdFor, billingConfigured, priceIdFor, signedCustomData } from "@/lib/billing/paddle";
import { billingFor, moveFor, previewChange, type Billing as Live, type Preview } from "@/lib/billing/manage";
import { ChangeCardButton, CheckoutButton, ConfirmButton, SubmitButton } from "@/components/client";
import { Icon } from "@/components/icons";
import { AllowanceMeter, Card, Meter, PageHeader } from "@/components/ui";
import { openBillingPortal } from "../actions";
import { cancelPlanChange, cancelSubscription, confirmPlanChange, deleteCard, keepSubscription, startCardChange } from "./actions";

export const metadata = { title: "Billing" };

const DONE: Record<string, string> = {
  changed: "Your plan has changed and the new limits are active.",
  scheduled: "Done. You keep your current plan until the end of the paid period, then the smaller plan starts.",
  kept: "Your plan stays as it is and renews as usual.",
  ending: "Your subscription will not renew. You keep your plan until the end of the paid period.",
  card: "Your card was updated. It is used from the next payment on.",
  card_removed: "The card was removed.",
};
const day = (s: string | Date | null) => (s ? new Date(s).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "–");

export default async function Billing({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const user = await requireUser();
  const plan = effectivePlan(user);
  const [usage, allowance] = await Promise.all([monthlyUsage(user.id), aiAllowance(user)]);
  const [ready, paddle] = await Promise.all([billingConfigured(), paddleSettings()]);
  const cycle: Cycle = (sp.cycle ?? user.billingCycle) === "yearly" ? "yearly" : "monthly";
  const priceIds = Object.fromEntries(await Promise.all(PAID_PLANS.map(async (c) => [c, await priceIdFor(c, cycle)] as const)));
  const addonState = await Promise.all(
    ADDON_LIST.map(async (a) => ({
      addon: a,
      active: await hasAddon(user, a.code),
      priceId: await addonPriceIdFor(a.code),
    })),
  );
  const hasSub = !!user.paddleSubscriptionId && ["active", "trialing", "past_due", "paused"].includes(user.planStatus);
  const customData = signedCustomData(user.id);
  const live = await billingFor(user);
  const cur = hasSub && live ? { plan: live.plan, cycle: live.cycle } : null;
  // An admin has every feature without paying, and a plan given by hand has no subscription to change.
  const free = plan.code !== "free" && !hasSub;
  const order = (c: string) => PAID_PLANS.indexOf(c as (typeof PAID_PLANS)[number]);
  const target = PAID_PLANS.find((c) => c === sp.change);
  let preview: Preview | null = null, previewError = "";
  if (target && cur) { try { preview = await previewChange(user, target, cycle); } catch (e) { previewError = /^Paddle/.test((e as Error).message) ? "The price of this change could not be read. Try again in a moment." : (e as Error).message; } }

  return (
    <div className="space-y-8">
      <PageHeader title="Billing" subtitle="Plans, usage and invoices" />
      {sp.checkout === "success" && <Notice icon="CircleCheck" tone="ok">Payment received. Your plan updates within a minute (refresh if it still shows the old plan).</Notice>}
      {sp.done && DONE[sp.done] && <Notice icon="CircleCheck" tone="ok">{DONE[sp.done]}</Notice>}
      {sp.error && <Notice icon="TriangleAlert" tone="warn">{sp.error}</Notice>}
      {sp.portal === "unavailable" && <Notice icon="TriangleAlert" tone="warn">The billing portal is not available right now. Email {config.supportEmail} and we will help.</Notice>}

      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="Current plan" className="lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-3xl font-semibold tracking-tight">{plan.name}</div>
              <div className="muted mt-1 text-[14px]">
                {plan.code === "free" ? "Free forever" : `$${user.billingCycle === "yearly" ? `${plan.priceYearly}/year` : `${plan.priceMonthly}/month`}`}
                {user.planStatus !== "active" && plan.code !== "free" && <> · status <b>{user.planStatus}</b></>}
                {user.planRenewsAt && plan.code !== "free" && <> · {user.planStatus === "canceled" || live?.endsAt ? "ends" : "renews automatically"} {day(live?.endsAt ?? user.planRenewsAt)}</>}
                {free && <> · {user.role === "admin" ? "included with your admin account" : "set up by our team"}, no card is charged</>}
              </div>
            </div>
            {hasSub && <form action={openBillingPortal} className="w-full sm:w-auto"><button className="btn w-full sm:w-auto"><Icon name="ExternalLink" size={15} className="shrink-0" />Open billing portal</button></form>}
          </div>
          {user.planStatus === "past_due" && <p className="mt-4 rounded-lg border border-crit/30 bg-crit/10 p-3 text-[14px]">Your last payment failed. Update your card below to keep your plan.</p>}
          {live?.downgrade && <div className="mt-4 flex flex-wrap items-center gap-3 rounded-lg border line p-3 text-[14px]"><span className="min-w-0 flex-1 basis-[240px]">You move to <b>{PLANS[live.downgrade].name}</b> on {day(live.periodEnd)}. Until then you keep {PLANS[live.plan].name}.</span><form action={cancelPlanChange}><SubmitButton className="btn !py-1.5 text-[13px]" pendingText="Saving…">Keep {PLANS[live.plan].name}</SubmitButton></form></div>}
          {live?.endsAt && <div className="mt-4 flex flex-wrap items-center gap-3 rounded-lg border border-high/30 bg-high/10 p-3 text-[14px]"><span className="min-w-0 flex-1 basis-[240px]">Your subscription ends on {day(live.endsAt)} and will not renew. After that you are on Free.</span><form action={keepSubscription}><SubmitButton className="btn !py-1.5 text-[13px]" pendingText="Saving…">Keep my plan</SubmitButton></form></div>}
          {hasSub && user.planStatus !== "canceled" && !live?.endsAt && <form action={cancelSubscription} className="mt-4"><ConfirmButton className="btn btn-ghost !px-0 text-[13px] muted" message="Cancel your subscription? You keep your plan until the end of the paid period, then you move to Free.">Cancel subscription</ConfirmButton></form>}
        </Card>
        <Card title="Usage this month">
          <div className="space-y-3.5">
            <AllowanceMeter pct={allowance.pct} resets={fmtReset(allowance.resetsAt)} />
            <Meter label="Site audits" used={usage.quick} limit={plan.limits.quickAudits} />
            <Meter label="AI deep audits" used={usage.deep} limit={plan.limits.deepAudits} />
            <Meter label="Keyword battles" used={usage.keyword} limit={plan.limits.battles} />
            <Meter label="AI auto-fixes" used={usage.fix} limit={plan.limits.fixes} />
            <Meter label="Tracked keywords" used={usage.keywords} limit={plan.limits.keywords} />
          </div>
        </Card>
      </div>

      {user.paddleCustomerId && <Payments live={live} hasSub={hasSub} env={paddle.env} token={paddle.clientToken} />}

      <section id="plans" className="scroll-mt-6">
        {target && cur && <Confirm preview={preview} error={previewError} to={target} cycle={cycle} card={live?.card?.label ?? null} />}
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <h2 className="text-xl font-semibold tracking-tight">{plan.code === "free" ? "Upgrade" : "Change plan"}</h2>
          <div className="inline-flex w-fit max-w-full rounded-xl border line p-1" style={{ background: "var(--panel)" }}>
            <a href="?cycle=monthly" className={`rounded-lg px-3 py-1.5 text-[13px] font-medium sm:px-4 ${cycle === "monthly" ? "bg-[var(--ink)] text-[var(--bg)]" : "muted"}`}>Monthly</a>
            <a href="?cycle=yearly" className={`rounded-lg px-3 py-1.5 text-[13px] font-medium sm:px-4 ${cycle === "yearly" ? "bg-[var(--ink)] text-[var(--bg)]" : "muted"}`}>Yearly · 2 months free</a>
          </div>
        </div>
        {!ready && <Notice icon="Clock" tone="warn">Online payments are being set up. To upgrade now, email {config.supportEmail}.</Notice>}
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          {PAID_PLANS.map((c) => {
            const p = PLANS[c];
            const move = cur ? moveFor(cur, { plan: c, cycle }) : null;
            const current = move ? move === "current" : plan.code === c;
            const verb = order(c) > order(plan.code) ? "Upgrade" : c === plan.code ? "Switch" : "Downgrade";
            const label = c === plan.code ? `Switch to ${cycle}` : `${verb} to ${p.name}`;
            const priceId = priceIds[c];
            return (
              <div key={c} className={`panel flex flex-col p-4 sm:p-6 ${sp.plan === c || p.popular ? "border-brand-500/60 shadow-[0_0_0_1px_var(--color-brand-500)]" : ""}`}>
                <div className="flex items-center justify-between"><span className="font-semibold">{p.name}</span>{p.popular && <span className="chip !py-0.5 text-brand-500">Popular</span>}</div>
                <div className="mt-3 text-4xl font-semibold tracking-tight">${cycle === "yearly" ? p.priceYearly : p.priceMonthly}<span className="muted text-sm font-normal">/{cycle === "yearly" ? "year" : "month"}</span></div>
                <ul className="mt-5 flex-1 space-y-2 text-[13.5px]">{p.highlights.map((h) => <li key={h} className="flex gap-2"><Icon name="Check" size={15} className="mt-0.5 shrink-0 text-low" />{h}</li>)}</ul>
                <div className="mt-6">
                  {current ? <span className="btn w-full" aria-disabled>Current plan</span>
                    : live?.downgrade === c && cycle === live.cycle ? <span className="btn w-full" aria-disabled>Starts {day(live.periodEnd)}</span>
                    : move === "no" ? <p className="muted text-center text-[12.5px]">{live!.cycle === "yearly" ? `You paid for a year. Monthly billing is possible after ${day(live!.periodEnd)}.` : "To move to a smaller plan, choose Monthly above."}</p>
                    : move ? <Link prefetch={false} href={`?cycle=${cycle}&change=${c}#plans`} className={`btn w-full ${verb === "Upgrade" ? "btn-brand" : ""}`}>{label}</Link>
                    : hasSub ? <form action={openBillingPortal}><button className="btn w-full">{label}</button></form>
                    : user.role === "admin" ? <span className="btn w-full opacity-60" aria-disabled title="Your admin account is not billed.">{label}</span>
                    : ready && priceId ? <CheckoutButton priceId={priceId} email={user.email} customData={customData} env={paddle.env} token={paddle.clientToken} label={label} className={`btn w-full ${verb === "Upgrade" ? "btn-brand" : ""}`} />
                    : <a className="btn w-full" href={`mailto:${config.supportEmail}?subject=${encodeURIComponent(`Upgrade to ${p.name}`)}`}>Contact us</a>}
                </div>
              </div>
            );
          })}
        </div>
        <p className="muted mt-4 text-[12.5px]">Plans renew automatically every {cycle === "yearly" ? "year" : "month"} until you cancel. An upgrade starts right away and you pay only the difference for the days left. A downgrade starts at your next renewal. Payments are processed by Paddle.com, our Merchant of Record, which stores your card and handles invoices and sales tax. Cancel anytime; you keep your plan until the end of the paid period.</p>
      </section>

      <section id="addons" className="scroll-mt-6">
        <div className="mb-4">
          <h2 className="text-xl font-semibold tracking-tight">Paid Add-ons (sold separately)</h2>
          <p className="muted mt-1 text-sm">Optional power-ups billed separately from your main plan. Add or cancel anytime.</p>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {addonState.map(({ addon, active, priceId }) => (
            <div key={addon.code} className={`panel flex flex-col p-5 sm:p-6 ${active ? "border-low/50" : "border-brand-500/40"}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-semibold">
                  <Icon name="Sparkles" size={17} className="text-brand-500" />
                  {addon.name}
                </div>
                {active ? (
                  <span className="chip !py-0.5 text-low">Active</span>
                ) : (
                  <span className="chip !py-0.5 text-brand-500">Add-on</span>
                )}
              </div>
              <div className="mt-3 text-3xl font-semibold tracking-tight">
                ${addon.priceMonthly}<span className="muted text-sm font-normal">/month</span>
              </div>
              <p className="muted mt-2 text-[13.5px] leading-relaxed">{addon.tagline}</p>
              <ul className="mt-4 flex-1 space-y-2 text-[13px]">
                {addon.highlights.map((h) => (
                  <li key={h} className="flex gap-2"><Icon name="Check" size={14} className="mt-0.5 shrink-0 text-low" />{h}</li>
                ))}
              </ul>
              <div className="mt-5">
                {active ? (
                  <div className="flex flex-col gap-2"><Link href="/app/outreach" className="btn btn-primary w-full">Open Reddit &amp; Quora Outreach <Icon name="ArrowRight" size={15} /></Link>
                    {user.paddleCustomerId && <form action={openBillingPortal}><button className="btn btn-ghost w-full text-[13px]">Card, invoices or cancel this add-on</button></form>}</div>
                ) : ready && priceId ? (
                  <CheckoutButton
                    priceId={priceId}
                    email={user.email}
                    customData={customData}
                    env={paddle.env}
                    token={paddle.clientToken}
                    label={`Add for $${addon.priceMonthly}/mo`}
                    className="btn btn-brand w-full"
                  />
                ) : (
                  <a className="btn w-full" href={`mailto:${config.supportEmail}?subject=${encodeURIComponent(`Add-on: ${addon.name}`)}`}>Contact us to activate</a>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

/** What a plan change costs, before anything happens. */
function Confirm({ preview: v, error, to, cycle, card }: { preview: Preview | null; error: string; to: keyof typeof PLANS; cycle: Cycle; card: string | null }) {
  const name = PLANS[to].name, per = cycle === "yearly" ? "year" : "month";
  return (
    <Card title={v ? `${v.move === "later" ? "Downgrade" : v.from === to ? "Switch" : "Upgrade"} to ${name} (${cycle})` : "Change plan"} className="mb-6">
      {!v ? <p className="text-[14px]">{error}</p> : (
        <ul className="space-y-1.5 text-[14px]">
          {v.move === "now" ? <>
            <li>{v.credit ? <>Nothing to pay today. <b>{v.today}</b> is credited to your next payments.</> : <>You pay <b>{v.today}</b> today{card ? ` with ${card}` : ""}. Your unused days on {PLANS[v.from].name} are already deducted.</>}</li>
            <li>{name} starts as soon as the payment works. If it fails, nothing changes.</li>
            <li>From {day(v.nextAt)} it renews automatically for <b>{v.next}</b> a {per}.</li>
          </> : <>
            <li>Nothing to pay today, and you keep {PLANS[v.from].name} until <b>{day(v.nextAt)}</b>.</li>
            <li>From then on {name} renews automatically for <b>{v.next}</b> a {per}.</li>
            <li>{name} includes {PLANS[to].limits.projects} websites and {PLANS[to].limits.keywords.toLocaleString("en-US")} tracked keywords. Nothing you have is deleted.</li>
          </>}
        </ul>
      )}
      <div className="mt-5 flex flex-wrap gap-2">
        {v && <form action={confirmPlanChange}><input type="hidden" name="plan" value={to} /><input type="hidden" name="cycle" value={cycle} /><SubmitButton className="btn btn-brand" pendingText="Please wait…">{v.move === "later" ? `Confirm downgrade` : v.credit ? "Confirm change" : `Pay ${v.today} and change`}</SubmitButton></form>}
        <Link prefetch={false} href={`?cycle=${cycle}#plans`} className="btn">Back</Link>
      </div>
    </Card>
  );
}

function Payments({ live, hasSub, env, token }: { live: Live | null; hasSub: boolean; env: "sandbox" | "production"; token: string }) {
  if (!live) return <Card title="Cards and payments"><p className="mb-3 text-[14px]">Your cards and payments could not be loaded right now. Reload the page in a moment, or use the billing portal.</p><form action={openBillingPortal}><button className="btn"><Icon name="ExternalLink" size={15} />Open billing portal</button></form></Card>;
  const others = live.saved.filter((c) => c.label !== live.card?.label);
  const same = live.saved.find((c) => c.label === live.card?.label);
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Card title="Card">
        {hasSub && <><div className="flex items-center gap-3"><Icon name="CreditCard" size={20} className="shrink-0 text-brand-500" /><div className="min-w-0"><div className="font-medium">{live.card?.label ?? "Saved with Paddle"}</div><div className="muted text-[12.5px]">{live.card?.expires ? `Expires ${live.card.expires} · ` : ""}used for renewals</div></div></div>
          <div className="mt-4"><ChangeCardButton start={startCardChange} env={env} token={token} label="Add a new card" /></div>
          <p className="muted mt-2 text-[12.5px]">The new card replaces this one for renewals.</p></>}
        {(others.length > 0 || (!hasSub && same)) && <ul className={`text-[13.5px] ${hasSub ? "mt-4 border-t line pt-2" : ""}`}>{(hasSub ? others : live.saved).map((c) => (
          <li key={c.id} className="flex items-center gap-3 py-2"><span className="min-w-0 flex-1">{c.label}{c.expires && <span className="muted"> · {c.expires}</span>}</span>
            <form action={deleteCard}><input type="hidden" name="id" value={c.id} /><ConfirmButton className="btn btn-ghost !px-2 !py-1 text-[12.5px]" message={`Remove ${c.label}? This cannot be undone.`}><Icon name="Trash2" size={13} />Remove</ConfirmButton></form></li>
        ))}</ul>}
        {!hasSub && !live.saved.length && <p className="muted text-[14px]">No card is saved. You add one at checkout when you choose a plan.</p>}
        <p className="muted mt-3 flex gap-1.5 text-[12.5px]"><Icon name="Lock" size={12} className="mt-0.5 shrink-0" />Paddle stores your card. We never see the number.{hasSub ? " The card in use can be removed after you add another one or your subscription ends." : ""}</p>
      </Card>
      <Card title="Payment history" className="lg:col-span-2">
        {live.payments.length === 0 ? <p className="muted text-[14px]">No payments yet.</p> : (
          <div className="table-wrap max-h-[340px] overflow-y-auto"><table className="w-full min-w-[520px] text-[13.5px]">
            <thead><tr className="muted border-b line text-left text-[12px]"><th className="py-2 font-medium">Date</th><th className="font-medium">For</th><th className="font-medium">Paid with</th><th className="text-right font-medium">Amount</th><th className="text-right font-medium">Invoice</th></tr></thead>
            <tbody>{live.payments.map((t) => (
              <tr key={t.id} className="border-b line last:border-0"><td className="whitespace-nowrap py-2.5 pr-3">{day(t.at)}</td><td className="pr-3">{t.what}</td><td className="muted pr-3">{t.card ?? "–"}</td><td className="text-right tabular-nums">{t.total}</td>
                <td className="pl-3 text-right">{t.invoice ? <a href={`/api/billing/invoice?id=${t.id}`} className="inline-flex items-center gap-1 text-brand-600 hover:underline"><Icon name="Download" size={13} />PDF</a> : <span className={t.status === "past_due" ? "text-rose-700" : "muted"}>{t.status === "past_due" ? "Failed" : "Open"}</span>}</td></tr>
            ))}</tbody></table></div>
        )}
      </Card>
    </div>
  );
}

function Notice({ icon, tone, children }: { icon: string; tone: "ok" | "warn"; children: React.ReactNode }) {
  return <div className={`flex items-start gap-2 rounded-xl border px-4 py-3 text-[14px] sm:items-center ${tone === "ok" ? "border-low/30 bg-low/10" : "border-high/30 bg-high/10"}`}><Icon name={icon} size={16} className={`mt-0.5 shrink-0 sm:mt-0 ${tone === "ok" ? "text-low" : "text-high"}`} /><span className="min-w-0 flex-1">{children}</span></div>;
}
