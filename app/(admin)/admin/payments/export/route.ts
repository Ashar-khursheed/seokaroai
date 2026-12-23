import { and, isNotNull, ne } from "drizzle-orm";
import { currentUser } from "@/lib/auth";
import { logActivity } from "@/lib/activity";
import { db, schema } from "@/lib/db";
import { getPlan } from "@/lib/plans";
import { csv, months, paymentHistory } from "@/lib/billing/history";
import { period } from "@/lib/billing/period";

export const dynamic = "force-dynamic";

/** CSV downloads for admins: payments, months or subscribers. */
export async function GET(req: Request) {
  const user = await currentUser();
  if (user?.role !== "admin") return new Response("Not found", { status: 404 });
  const q = Object.fromEntries(new URL(req.url).searchParams), { from, to } = period(q);
  const type = ["months", "subscribers"].includes(q.type) ? q.type : "payments";
  let rows: (string | number)[][];
  try {
    if (type === "subscribers") {
      const u = await db().select().from(schema.users).where(and(isNotNull(schema.users.paddleSubscriptionId), ne(schema.users.planStatus, "canceled")));
      rows = [["Email", "Name", "Plan", "Billing", "Status", "Next renewal"], ...u.map((x) => [x.email, x.name, getPlan(x.plan).name, x.billingCycle ?? "", x.planStatus, x.planRenewsAt?.toISOString().slice(0, 10) ?? ""])];
    } else {
      const h = await paymentHistory(from, to);
      if (!h.complete) return new Response("This period has too many payments for one file. Choose a shorter period.", { status: 413 });
      rows = type === "months"
        ? [["Month", "Currency", "Payments", "Failed", "Collected", "Tax", "Paddle fees", "Refunds and credits", "Earned"], ...months(h.rows).map((m) => [m.month, m.currency, m.payments, m.failed, m.total, m.tax, m.fee, m.refunded, m.earnings])]
        : [["Date (UTC)", "Email", "Name", "For", "Type", "Status", "Currency", "Amount", "Tax", "Paddle fee", "Refunds and credits", "Earned", "Paid with", "Invoice", "Transaction"],
          ...h.rows.map((r) => [r.at.slice(0, 19).replace("T", " "), r.email, r.name, r.what, r.kind, r.status, r.currency, r.total, r.tax, r.fee, r.refunded, r.earnings, r.method, r.invoice, r.id])];
    }
  } catch (e) { return new Response(`Payments could not be read from Paddle. ${(e as Error).message}`, { status: 502 }); }
  await logActivity(user.id, { icon: "Download", title: `Report downloaded: ${type}`, link: "/admin/payments" });
  return new Response(csv(rows), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="seokaroai-${type}-${type === "subscribers" ? to : `${from}-to-${to}`}.csv"`, "Cache-Control": "no-store" } });
}
