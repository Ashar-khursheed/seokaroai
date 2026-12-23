import Link from "next/link";
import { and, desc, eq, inArray } from "drizzle-orm";
import { db, parseJson, schema } from "@/lib/db";
import type { Project, Run } from "@/lib/db/schema";
import { connectorCreds, projectConnectors } from "@/lib/connectors";
import { pullRequestMergedAt } from "@/lib/connectors/github";
import { fixOutcome, PROBLEMS, type GscFocus } from "@/lib/gsc/fix";
import type { Metrics } from "@/lib/gsc/insights";
import { INDEX_PROBLEMS } from "@/lib/gsc/index-problems";
import type { IndexFocus } from "@/lib/gsc/indexing";
import { gscLink } from "@/lib/gsc/sync";
import { ActionForm, SubmitButton } from "@/components/client";
import { Icon } from "@/components/icons";
import { Card, Field, StatusPill, timeAgo } from "@/components/ui";
import { startGscFix } from "@/app/(app)/app/gsc-actions";
import { ClickChange, fmtDayYear, num, pagePath, PosChange } from "./format";

const pct = (n: number) => `${(n * 100).toFixed(1)}%`;

/** Confirm step of "Fix with AI": shows what is sent, asks which connection to use, then starts the run. */
export async function FixPanel({ p, focus, back, period }: { p: Project; focus: GscFocus | null; back: string; period: Record<string, string | undefined> }) {
  const link = <Link prefetch={false} href={back} className="muted text-[13px] hover:text-[var(--ink)]">← Opportunities</Link>;
  if (!focus) return <div className="space-y-4">{link}<Card><p className="text-[14px]">This page and keyword are not in Google&apos;s data for the selected period.</p></Card></div>;
  const conns = (await projectConnectors(p.id)).filter((c) => c.status === "ok" && c.kind !== "local");
  const row = focus.keyword ?? focus.row;
  return (
    <div className="space-y-4">
      <div>{link}<h2 className="mt-1 break-words text-[19px] font-semibold tracking-[-0.02em]">Fix {pagePath(focus.page)} with AI</h2>
        <p className="muted mt-1 text-[13.5px]">{PROBLEMS[focus.problem]}{focus.query && <> · keyword “{focus.query}”</>}{row && <> · {num(row.i)} impressions, {num(row.c)} clicks{row.p != null && <>, position {row.p.toFixed(1)}</>}</>}</p></div>
      {conns.length === 0 ? (
        <Card title="Connect your website first"><p className="mb-4 text-[14px]">AI needs a WordPress, Shopify or GitHub connection to prepare changes for this page.</p>
          <Link href={`/app/projects/${p.id}?tab=fix`} className="btn btn-brand"><Icon name="Plug" size={15} />Open Connect &amp; Fix</Link></Card>
      ) : (
        <Card title="Prepare changes">
          <ActionForm action={startGscFix} className="space-y-4" keepValues>
            <input type="hidden" name="projectId" value={p.id} /><input type="hidden" name="problem" value={focus.problem} />
            <input type="hidden" name="page" value={focus.page} /><input type="hidden" name="query" value={focus.query ?? ""} />
            {Object.entries(period).map(([k, v]) => v && <input key={k} type="hidden" name={k} value={v} />)}
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Change it through"><select name="connectorId" className="input">{conns.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
              <Field label="Instructions (optional)"><input name="instructions" maxLength={1000} className="input" placeholder="e.g. keep the brand name at the end of the title" /></Field>
            </div>
            <ul className="muted list-disc space-y-1 pl-5 text-[13px]">
              <li>Nothing changes on your site until you approve it. This uses 1 auto-fix from your plan.</li>
              <li>GitHub: title, description, headings and text of this page. WordPress: title and excerpt; if an SEO plugin sets its own title for this page, change it there too. Shopify: title, SEO title and description of products.</li>
              <li>We send this page&apos;s address, its content and {focus.queries.length === 1 ? "1 search with its numbers" : `${focus.queries.length} searches with their numbers`} to our AI provider. No other Search Console data is sent.</li>
            </ul>
            <SubmitButton className="btn btn-brand" pendingText="Starting…"><Icon name="WandSparkles" size={15} />Prepare changes</SubmitButton>
          </ActionForm>
        </Card>
      )}
    </div>
  );
}

/** Fixes started from the Opportunities or Indexing view, newest first, each linking to its changes and result. */
export async function FixHistory({ projectId, kind = "gsc" }: { projectId: number; kind?: "gsc" | "index" }) {
  const runs = await db().select().from(schema.runs).where(and(eq(schema.runs.projectId, projectId), eq(schema.runs.kind, "fix"))).orderBy(desc(schema.runs.createdAt)).limit(50);
  const list = runs.map((run) => {
    const { gsc, index } = parseJson<{ gsc?: GscFocus; index?: IndexFocus }>(run.input, {});
    return { run, name: kind === "gsc" ? gsc && pagePath(gsc.page) : index && INDEX_PROBLEMS[index.problem][0], about: kind === "gsc" ? gsc?.query && `“${gsc.query}”` : index?.pages.length && `${index.pages.length} page${index.pages.length === 1 ? "" : "s"}` };
  }).filter((x) => x.name).slice(0, 10);
  if (!list.length) return null;
  const changes = await db().select({ runId: schema.fixChanges.runId, status: schema.fixChanges.status }).from(schema.fixChanges).where(inArray(schema.fixChanges.runId, list.map((x) => x.run.id)));
  return (
    <Card title="Your AI fixes">
      <ul className="-my-2">{list.map(({ run, name, about }) => {
        const mine = changes.filter((c) => c.runId === run.id);
        const applied = mine.some((c) => c.status === "applied");
        return (
          <li key={run.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b line py-2.5 text-[13.5px] last:border-0">
            <Link prefetch={false} href={`/app/runs/${encodeURIComponent(run.id)}`} className="min-w-0 break-all font-medium hover:text-brand-500">{name}</Link>
            <span className="muted">{about ? `${about} · ` : ""}{timeAgo(run.createdAt)}</span>
            <span className="ml-auto">{run.status !== "done" ? <StatusPill status={run.status} /> : applied ? <span className="text-low">Applied · see result</span> : mine.length ? <span className="font-medium">Waiting for your review</span> : <span className="muted">No change needed</span>}</span>
          </li>
        );
      })}</ul>
    </Card>
  );
}

/** Before and after, on the page of an applied Search Console fix. Only the owner's own Google access is used. */
export async function FixResult({ run, focus, isOwner }: { run: Run; focus: GscFocus; isOwner: boolean }) {
  const note = (text: React.ReactNode) => <Card title="Result on Google"><p className="text-[14px]">{text}</p></Card>;
  const applied = (await db().select().from(schema.fixChanges).where(and(eq(schema.fixChanges.runId, run.id), eq(schema.fixChanges.status, "applied")))).filter((c) => c.appliedAt);
  if (!applied.length || !run.projectId) return null;
  if (!isOwner) return note("Only the owner of this website can see its Search Console result.");
  const link = await gscLink(run.projectId);
  if (!link) return note("Connect Search Console again to see whether this change worked.");

  let since = new Date(Math.max(...applied.map((c) => c.appliedAt!.getTime())));
  try {
    const summary = parseJson<{ pr_url?: string; merged_at?: string }>(run.summary, {});
    if (summary.pr_url) {
      // A pull request changes nothing until it is merged.
      let merged = summary.merged_at ?? null;
      if (!merged) {
        const [conn] = await db().select().from(schema.connectors).where(eq(schema.connectors.id, applied[0].connectorId ?? 0)).limit(1);
        if (!conn) return note("The GitHub connection was removed, so we cannot tell when the pull request was merged.");
        const { cfg, secret } = connectorCreds(conn);
        merged = await pullRequestMergedAt(cfg, secret, summary.pr_url);
        if (!merged) return note("Merge the pull request on GitHub first. The result is measured from that day.");
        await db().update(schema.runs).set({ summary: JSON.stringify({ ...summary, merged_at: merged }) }).where(eq(schema.runs.id, run.id));
      }
      since = new Date(merged);
    }
    const r = await fixOutcome(link, focus, run.id, since);
    if ("readyOn" in r) return note(<>The change went live on {fmtDayYear(since.toISOString().slice(0, 10))}. The first result appears here around <b>{fmtDayYear(r.readyOn)}</b>: it needs 7 full days of Google data after the change.</>);
    return (
      <Card title="Result on Google">
        <p className="muted mb-4 text-[13.5px]">The {r.days} days after the change ({fmtDayYear(r.from)} to {fmtDayYear(r.to)}) compared with the {r.days} days before it.</p>
        <Compare title={pagePath(focus.page)} now={r.page[0]} before={r.page[1]} />
        {r.keyword && <div className="mt-5 border-t line pt-4"><Compare title={`“${focus.query}” on this page`} now={r.keyword[0]} before={r.keyword[1]} /></div>}
        <p className="muted mt-4 text-[12.5px]">Seasons, competitors and Google updates move these numbers too, and Google can take weeks to react to a change. Treat small differences as no change.</p>
      </Card>
    );
  } catch (e) {
    return note(`The result could not be read. ${(e as Error).message}`);
  }
}

function Compare({ title, now, before }: { title: string; now: Metrics; before: Metrics }) {
  const cell = (label: string, value: string, was: string, diff?: React.ReactNode) => <div><dt className="muted text-[12.5px]">{label}</dt><dd className="text-[20px] font-semibold">{value} {diff}</dd><dd className="muted text-[12.5px]">was {was}</dd></div>;
  return (
    <><h4 className="mb-2 break-words text-[14px] font-medium">{title}</h4>
      <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {cell("Clicks", num(now.clicks), num(before.clicks), <ClickChange now={now.clicks} before={before.clicks} />)}
        {cell("Impressions", num(now.impressions), num(before.impressions), <ClickChange now={now.impressions} before={before.impressions} />)}
        {cell("Click-through rate", now.impressions ? pct(now.ctr) : "–", before.impressions ? pct(before.ctr) : "–")}
        {cell("Average position", now.position?.toFixed(1) ?? "–", before.position?.toFixed(1) ?? "–", <PosChange now={now.position} before={before.position} />)}
      </dl></>
  );
}
