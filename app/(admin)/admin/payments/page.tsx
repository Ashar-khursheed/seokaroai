import { and, desc, isNotNull, ne } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { getPlan } from "@/lib/plans";
import { months, paymentHistory, sums, type History } from "@/lib/billing/history";
import { period } from "@/lib/billing/period";
import { PrintButton } from "@/components/client";
import { Icon } from "@/components/icons";
import { Card, Empty } from "@/components/ui";

export const metadata = { title: "Payments" };

const day = (s: string | Date | null) => (s ? new Date(s).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "–");
const cash = (n: number, currency: string) => new Intl.NumberFormat("en-US", { style: "currency", currency }).format(n);
const STATUS: Record<string, [string, string]> = { completed: ["Paid", "text-emerald-700"], paid: ["Paid", "text-emerald-700"], billed: ["Open", "text-amber-700"], past_due: ["Failed", "text-rose-700"] };

export default async function Payments({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const { from, to, preset } = period(sp);
  const term = (sp.q ?? "").trim().toLowerCase().slice(0, 100), only = ["paid", "failed", "refunded"].includes(sp.show ?? "") ? sp.show! : "";
  let data: History | null = null, error = "";
  const [subs] = await Promise.all([
    db().select().from(schema.users).where(and(isNotNull(schema.users.paddleSubscriptionId), ne(schema.users.planStatus, "canceled"))).orderBy(desc(schema.users.planRenewsAt)).limit(500),
    paymentHistory(from, to).then((d) => { data = d; }, (e) => { error = (e as Error).message; }),
  ]);
  const h = data as History | null;
  const rows = (h?.rows ?? []).filter((r) => (!term || `${r.email} ${r.name} ${r.invoice} ${r.id}`.toLowerCase().includes(term)) && (!only || (only === "failed" ? r.status === "past_due" : only === "refunded" ? r.refunded > 0 : r.status === "completed" || r.status === "paid")));
  const total = sums(h?.rows ?? []);
  const link = (o: Record<string, string>) => `?${new URLSearchParams({ range: preset, ...(preset === "custom" ? { from, to } : {}), ...(term ? { q: term } : {}), ...(only ? { show: only } : {}), ...o })}`;
  const file = (type: string) => `/admin/payments/export?${new URLSearchParams({ type, range: "custom", from, to })}`;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-xl font-semibold tracking-[-0.02em] sm:text-2xl">Payments</h1>
        <span className="flex flex-wrap gap-2 print:hidden">
          {[["payments", "Payments"], ["months", "Monthly report"], ["subscribers", "Subscribers"]].map(([t, l]) => <a key={t} href={file(t)} className="btn !py-1.5 text-[13px]"><Icon name="Download" size={14} />{l} (CSV)</a>)}
          <PrintButton />
        </span>
      </div>

      <form className="panel flex flex-wrap items-center gap-3 p-3 print:hidden">
        <div className="flex flex-wrap gap-1">{[["30", "30 days"], ["90", "3 months"], ["year", "This year"], ["365", "12 months"]].map(([v, l]) => <a key={v} href={`?range=${v}`} aria-current={preset === v || undefined} className={`rounded-full px-3 py-1.5 text-[12.5px] ${preset === v ? "bg-[var(--ink)] text-white" : "muted bg-[var(--panel2)]"}`}>{l}</a>)}</div>
        <input type="hidden" name="range" value="custom" />
        <input type="date" name="from" defaultValue={from} aria-label="From" className="input !w-auto !py-1" /><span className="muted text-sm">to</span><input type="date" name="to" defaultValue={to} aria-label="To" className="input !w-auto !py-1" />
        <select name="show" defaultValue={only} aria-label="Status" className="input !w-auto !py-1"><option value="">All</option><option value="paid">Paid</option><option value="failed">Failed</option><option value="refunded">Refunded</option></select>
        <input name="q" defaultValue={term} placeholder="Email, name or invoice" className="input min-w-0 flex-1 !py-1" />
        <button className="btn !py-1.5 text-[13px]">Show</button>
      </form>

      {error && <p className="break-words rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Payments could not be read from Paddle. {error}</p>}
      {h && !h.complete && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">This period has more payments than one report can hold. Totals cover the newest {h.rows.length} only: choose a shorter period.</p>}

      {total.map((s) => (
        <div key={s.currency} className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          {([["Collected", cash(s.total, s.currency), `${s.payments} payment${s.payments === 1 ? "" : "s"}${total.length > 1 ? ` in ${s.currency}` : ""}`], ["Sales tax", cash(s.tax, s.currency), "paid on by Paddle"], ["Paddle fees", cash(s.fee, s.currency), ""], ["Refunds and credits", cash(s.refunded, s.currency), ""], ["You earned", cash(s.earnings, s.currency), s.failed ? `${s.failed} failed payment${s.failed === 1 ? "" : "s"}` : "after tax, fees and refunds"]] as const).map(([l, v, n]) => (
            <div key={l} className="panel p-4"><div className="muted text-[12.5px]">{l}</div><div className="mt-1 text-[20px] font-semibold tabular-nums">{v}</div><div className="muted text-[12px]">{n}</div></div>
          ))}
        </div>
      ))}

      <Card title={`${day(from)} to ${day(to)} · ${rows.length} payment${rows.length === 1 ? "" : "s"}`}>
        {!rows.length ? <Empty title="No payments in this period" text={h ? "Choose a longer period or another filter." : "They appear here once Paddle can be reached."} /> : (
          <div className="table-wrap"><table className="w-full min-w-[960px] text-sm">
            <thead><tr className="muted border-b line text-left text-xs"><th className="py-2 pr-3">Date</th><th className="pr-3">Customer</th><th className="pr-3">For</th><th className="pr-3">Type</th><th className="pr-3">Paid with</th><th className="pr-3">Status</th><th className="pr-3 text-right">Amount</th><th className="pr-3 text-right">You earned</th><th className="text-right">Invoice</th></tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.id} className="border-b line align-top last:border-0">
                <td className="whitespace-nowrap py-2.5 pr-3">{day(r.at)}</td>
                <td className="pr-3">{r.userId ? <a href={`/admin/users?q=${encodeURIComponent(r.email)}`} className="font-medium hover:text-brand-500">{r.email}</a> : <span className="font-medium">{r.email || "–"}</span>}<div className="muted text-xs">{r.name}</div></td>
                <td className="pr-3">{r.what}</td><td className="pr-3">{r.kind}</td><td className="pr-3">{r.method || "–"}</td>
                <td className={`pr-3 ${STATUS[r.status]?.[1] ?? ""}`}>{STATUS[r.status]?.[0] ?? r.status}{r.error && <div className="text-xs">{r.error}</div>}{r.refunded > 0 && <div className="text-xs text-amber-700">{cash(r.refunded, r.currency)} returned</div>}</td>
                <td className="pr-3 text-right tabular-nums">{cash(r.total, r.currency)}</td><td className="pr-3 text-right tabular-nums">{STATUS[r.status]?.[0] === "Paid" ? cash(r.earnings, r.currency) : "–"}</td>
                <td className="text-right">{STATUS[r.status]?.[0] === "Paid" ? <a href={`/api/billing/invoice?id=${r.id}`} className="text-brand-600 hover:underline">{r.invoice || "PDF"}</a> : "–"}</td>
              </tr>
            ))}</tbody></table></div>
        )}
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="By month">
          <div className="table-wrap"><table className="w-full text-sm"><thead><tr className="muted border-b line text-left text-xs"><th className="py-2 pr-3">Month</th><th className="pr-3 text-right">Payments</th><th className="pr-3 text-right">Collected</th><th className="pr-3 text-right">Returned</th><th className="text-right">You earned</th></tr></thead>
            <tbody>{months(h?.rows ?? []).map((m) => <tr key={m.month + m.currency} className="border-b line last:border-0"><td className="py-2 pr-3">{new Date(`${m.month}-01T00:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" })}</td><td className="pr-3 text-right">{m.payments}</td><td className="pr-3 text-right tabular-nums">{cash(m.total, m.currency)}</td><td className="pr-3 text-right tabular-nums">{cash(m.refunded, m.currency)}</td><td className="text-right tabular-nums">{cash(m.earnings, m.currency)}</td></tr>)}</tbody></table></div>
        </Card>
        <Card title={`Subscribers now · ${subs.length}`}>
          {!subs.length ? <p className="muted text-sm">No running subscriptions yet.</p> : <div className="table-wrap max-h-[420px] overflow-y-auto"><table className="w-full text-sm"><thead><tr className="muted border-b line text-left text-xs"><th className="py-2 pr-3">Customer</th><th className="pr-3">Plan</th><th className="pr-3">Status</th><th>Next renewal</th></tr></thead>
            <tbody>{subs.map((u) => <tr key={u.id} className="border-b line last:border-0"><td className="py-2 pr-3">{u.email}</td><td className="pr-3">{getPlan(u.plan).name} <span className="muted text-xs">{u.billingCycle}</span></td><td className={`pr-3 ${u.planStatus === "past_due" ? "text-rose-700" : ""}`}>{u.planStatus.replace("_", " ")}</td><td>{day(u.planRenewsAt)}</td></tr>)}</tbody></table></div>}
        </Card>
      </div>
    </div>
  );
}
