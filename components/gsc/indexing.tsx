import Link from "next/link";
import { eq } from "drizzle-orm";
import { db, parseJson, schema } from "@/lib/db";
import type { GscLink, Project, Run } from "@/lib/db/schema";
import { projectConnectors } from "@/lib/connectors";
import { gscLink } from "@/lib/gsc/sync";
import type { GscSitemap } from "@/lib/gsc/google";
import { canFix, healed, INDEX_PROBLEMS, inspectLink, isIndexProblem, MANUAL, MAX_PAGES, type IndexPage, type IndexProblem } from "@/lib/gsc/index-problems";
import { indexReport, startIndexCheck, toFix, unfinished, type IndexFocus, type IndexReport } from "@/lib/gsc/indexing";
import { ActionForm, AutoRefresh, SubmitButton } from "@/components/client";
import { Icon } from "@/components/icons";
import { Card, Field, timeAgo } from "@/components/ui";
import { checkIndexing, inspectUrl, recheckFix, startIndexFix } from "@/app/(app)/app/gsc-actions";
import { InspectForm } from "./client";
import { FixHistory } from "./fix";
import { fmtDayYear, num, pagePath } from "./format";

type Href = (x: Record<string, string | undefined>) => string;
const ORDER = Object.keys(INDEX_PROBLEMS) as IndexProblem[];
const SHOWN = 8;

const AskGoogle = ({ site, url }: { site: string; url: string }) => <a href={inspectLink(site, url)} target="_blank" rel="noopener noreferrer" className="btn shrink-0 !px-2 !py-1 text-[12px]"><Icon name="ArrowUpRight" size={13} />Ask Google</a>;

/** Indexing view: which pages Google shows, what keeps the others out, and a fix for each problem. */
export async function Indexing({ p, link, isOwner, sp, href }: { p: Project; link: GscLink; isOwner: boolean; sp: Record<string, string | undefined>; href: Href }) {
  let { report, checking } = await indexReport(p.id);
  if (isOwner && !checking && link.status === "ok" && (!report || unfinished(report))) { startIndexCheck(p.id); checking = true; }
  if (sp.fix && isOwner && report && isIndexProblem(sp.fix)) return <IndexFixPanel p={p} report={report} problem={sp.fix} back={href({})} />;

  const pages = report?.pages ?? [];
  const shown = pages.filter((x) => x.s.verdict === "PASS").length;
  const waiting = pages.filter((x) => x.p && healed(x));
  const groups = ORDER.map((k) => ({ k, list: report ? toFix(report, k) : [] })).filter((g) => g.list.length || (g.k === "sitemap" && report?.sitemap.problem));
  const broken = groups.reduce((n, g) => n + g.list.length, 0);
  const maps = parseJson<GscSitemap[]>(link.sitemaps, []);
  return (
    <div className="space-y-4">
      <AutoRefresh active={checking} ms={5000} />
      <Card title="Your pages on Google" action={isOwner && !checking && report ? <form action={checkIndexing}><input type="hidden" name="projectId" value={p.id} /><SubmitButton className="btn !py-1.5 text-[12.5px]" pendingText="Starting…"><Icon name="RefreshCw" size={13} />Check again</SubmitButton></form> : undefined}>
        {!report && !checking ? <p className="text-[14px]">{isOwner ? "Your pages are checked as soon as Search Console is synced." : "The owner of this website has not checked its pages yet."}</p> : (
          <>
            <dl className="grid grid-cols-3 gap-4">
              {([["On Google", shown, "text-low"], ["Need a fix", broken, broken ? "text-rose-700" : ""], ["Checked", pages.length, ""]] as const).map(([l, n, c]) => <div key={l}><dt className="muted text-[12.5px]">{l}</dt><dd className={`text-[24px] font-semibold tabular-nums ${c}`}>{num(n)}</dd></div>)}
            </dl>
            {checking && <p className="mt-3 flex items-center gap-2 text-[13.5px]" role="status"><Icon name="RefreshCw" size={14} className="shrink-0 animate-spin text-brand-500" />{report?.queue.length ? `Asking Google about your pages: ${num(report.total - report.queue.length)} of ${num(report.total)} done.` : "Asking Google about your pages…"} You can leave this page.</p>}
            {report?.error && !checking && <p className="mt-3 text-[13.5px] text-rose-700">{report.error}</p>}
            {report && <p className="muted mt-3 text-[12.5px]">{report.finishedAt && !checking ? `Checked ${timeAgo(new Date(report.finishedAt))}. ` : ""}We ask Google about up to 200 pages at a time, problem pages first, and check again every week.{report.known > pages.length && !checking ? ` ${num(report.known - pages.length)} more pages follow in the next checks.` : ""}</p>}
          </>
        )}
      </Card>

      {report && !checking && !groups.length && pages.length > 0 && <Card><p className="flex items-center gap-2 text-[14px]"><Icon name="CircleCheck" size={17} className="shrink-0 text-low" />No indexing problem found on the pages we checked.</p></Card>}

      {groups.map(({ k, list }) => (
        <Card key={k}>
          <div className="flex flex-wrap items-start gap-3">
            <div className="min-w-0 flex-1 basis-[260px]"><h3 className="font-semibold">{INDEX_PROBLEMS[k][0]}{list.length > 0 && <span className="muted font-normal"> · {num(list.length)}</span>}</h3><p className="muted mt-1 max-w-3xl text-[13.5px]">{INDEX_PROBLEMS[k][1]}{k === "sitemap" && ` ${report!.sitemap.problem}`}</p></div>
            {isOwner && <Link prefetch={false} href={href({ fix: k })} className="btn btn-brand shrink-0 !py-1.5 text-[13px]"><Icon name="WandSparkles" size={14} />Fix with AI</Link>}
          </div>
          {list.length > 0 && <PageList list={list} site={link.siteUrl} />}
        </Card>
      ))}

      {waiting.length > 0 && (
        <Card title={`Working on your site, waiting for Google · ${num(waiting.length)}`}>
          <p className="muted -mt-1 max-w-3xl text-[13.5px]">These pages are fine now, but Google last saw them with the problem. It comes back by itself. To speed it up, press Ask Google and then “Request indexing” on Google&apos;s screen.</p>
          <PageList list={waiting} site={link.siteUrl} ask={isOwner} />
        </Card>
      )}

      {isOwner && <FixHistory projectId={p.id} kind="index" />}
      {isOwner && <Card title="Check one page"><InspectForm action={inspectUrl} projectId={p.id} placeholder={`${p.url.replace(/\/$/, "")}/your-page`} /></Card>}
      <Card title="Sitemaps">
        {maps.length === 0 ? <p className="muted text-[14px]">No sitemap is submitted in Search Console. Submit yours there under Sitemaps, so Google finds new pages sooner.{report?.sitemap.found[0] && <> We found it at <span className="break-all">{report.sitemap.found[0]}</span></>}</p> : (
          <div className="table-wrap"><table className="w-full min-w-[620px] text-[13.5px]">
            <thead><tr className="muted border-b line text-left text-[12px]"><th className="py-2 font-medium">Sitemap</th><th className="font-medium">Last read by Google</th><th className="text-right font-medium">URLs</th><th className="text-right font-medium">Errors</th><th className="text-right font-medium">Warnings</th></tr></thead>
            <tbody>{maps.map((m) => (
              <tr key={m.path} className="border-b line last:border-0"><td className="max-w-[320px] truncate py-2.5 pr-3 font-medium" title={m.path}>{m.path.replace(/^https?:\/\//, "")}</td>
                <td className="muted">{m.isPending ? "Waiting for Google" : m.lastDownloaded ? fmtDayYear(m.lastDownloaded.slice(0, 10)) : "Not yet"}</td>
                <td className="text-right tabular-nums">{num((m.contents ?? []).reduce((s, c) => s + Number(c.submitted ?? 0), 0))}</td>
                <td className={`text-right tabular-nums ${Number(m.errors) ? "font-semibold text-rose-700" : ""}`}>{num(Number(m.errors ?? 0))}</td><td className="text-right tabular-nums">{num(Number(m.warnings ?? 0))}</td></tr>
            ))}</tbody></table></div>
        )}
      </Card>
    </div>
  );
}

function PageList({ list, site, ask }: { list: IndexPage[]; site: string; ask?: boolean }) {
  const item = (x: IndexPage) => (
    <li key={x.u} className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b line py-2 last:border-0">
      <a href={x.u} target="_blank" rel="noopener noreferrer" className="min-w-0 break-all font-medium hover:text-brand-500">{pagePath(x.u)}</a>
      <span className="muted ml-auto text-right text-[12.5px]">{x.s.lastCrawlTime ? `Google's last visit: ${fmtDayYear(x.s.lastCrawlTime.slice(0, 10))}` : "Never visited by Google"}</span>
      {ask && <AskGoogle site={site} url={x.u} />}
    </li>
  );
  return (
    <div className="mt-3 text-[13.5px]"><ul>{list.slice(0, SHOWN).map(item)}</ul>
      {list.length > SHOWN && <details><summary className="cursor-pointer pt-2 text-brand-600">Show {num(list.length - SHOWN)} more</summary><ul>{list.slice(SHOWN, 200).map(item)}</ul></details>}</div>
  );
}

/** Confirm step: what will be worked on, through which connection, or how to do it by hand. */
async function IndexFixPanel({ p, report, problem, back }: { p: Project; report: IndexReport; problem: IndexProblem; back: string }) {
  const link = <Link prefetch={false} href={back} className="muted text-[13px] hover:text-[var(--ink)]">← Indexing</Link>;
  const list = toFix(report, problem);
  if (problem === "sitemap" ? !report.sitemap.problem : !list.length) return <div className="space-y-4">{link}<Card><p className="text-[14px]">This problem is no longer there.</p></Card></div>;
  const all = (await projectConnectors(p.id)).filter((c) => c.status === "ok" && c.kind !== "local");
  const conns = all.filter((c) => canFix(c.kind, problem, list.map((x) => x.u)));
  const kinds = new Set(all.map((c) => c.kind as string));
  const manual = kinds.has("wordpress") ? 0 : kinds.has("shopify") ? 1 : 2;
  const cms = conns.length > 0 && conns.every((c) => c.kind === "wordpress" || c.kind === "shopify");
  const max = cms ? MAX_PAGES.cms : MAX_PAGES.code;
  return (
    <div className="space-y-4">
      <div>{link}<h2 className="mt-1 text-[19px] font-semibold tracking-[-0.02em]">Fix with AI: {INDEX_PROBLEMS[problem][0]}</h2><p className="muted mt-1 max-w-3xl text-[13.5px]">{INDEX_PROBLEMS[problem][1]}</p></div>
      {conns.length > 0 && (
        <Card title="Prepare changes">
          <ActionForm action={startIndexFix} className="space-y-4" keepValues>
            <input type="hidden" name="projectId" value={p.id} /><input type="hidden" name="problem" value={problem} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Change it through"><select name="connectorId" className="input">{conns.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
              <Field label="Instructions (optional)"><input name="instructions" maxLength={1000} className="input" placeholder="e.g. keep /thank-you hidden" /></Field>
            </div>
            {list.length > 0 && <ul className="max-h-[220px] space-y-1 overflow-y-auto text-[13.5px]">{list.slice(0, max).map((x) => <li key={x.u} className="break-all">{pagePath(x.u)}</li>)}</ul>}
            <ul className="muted list-disc space-y-1 pl-5 text-[13px]">
              <li>Nothing changes on your site until you approve it. This uses 1 auto-fix from your plan.</li>
              {list.length > max && <li>One fix works on up to {max} pages. Start another one for the rest.</li>}
              {cms && <li>AI can change the title and short description, add text to the end of a page{conns.some((c) => c.kind === "wordpress") ? " and add links from related pages" : ""}. Pages made with a page builder such as Elementor only get a new title and description.</li>}
              <li>We send the addresses of these pages, what Google says about them and their content to our AI provider.</li>
            </ul>
            <SubmitButton className="btn btn-brand" pendingText="Starting…"><Icon name="WandSparkles" size={15} />Prepare changes</SubmitButton>
          </ActionForm>
        </Card>
      )}
      {!cms && conns.length === 0 && (
        <Card title={all.length ? "This one needs a change in your settings or code" : "Connect your website first"}>
          <p className="text-[14px]">{all.length ? `${all.map((c) => c.name).join(", ")} can only change titles and texts, not this setting. If your website's code is on GitHub, connect it and AI prepares the fix. Otherwise it takes a few minutes by hand:` : "Connect GitHub, WordPress or Shopify and AI prepares the fix. To do it by hand:"}</p>
          <p className="mt-3 rounded-xl bg-[var(--panel2)] px-4 py-3 text-[14px]">{MANUAL[problem][manual]}</p>
          <Link href={`/app/projects/${p.id}?tab=fix`} className="btn mt-4"><Icon name="Plug" size={15} />Open Connect &amp; Fix</Link>
        </Card>
      )}
    </div>
  );
}

/** On the page of an indexing fix: what Google said about each page then, and what it says now. */
export async function IndexResult({ run, focus, isOwner }: { run: Run; focus: IndexFocus; isOwner: boolean }) {
  if (!run.projectId || !isOwner || run.status !== "done" || !focus.pages.length) return null;
  const changes = await db().select({ status: schema.fixChanges.status }).from(schema.fixChanges).where(eq(schema.fixChanges.runId, run.id));
  if (!changes.some((c) => c.status === "applied")) return null;
  const link = await gscLink(run.projectId);
  if (!link) return <Card title="Result on Google"><p className="text-[14px]">Connect Search Console again to see whether this change worked.</p></Card>;
  const { report, checking } = await indexReport(run.projectId);
  const now = new Map((report?.pages ?? []).map((x) => [x.u, x]));
  return (
    <Card title="Result on Google" action={checking ? undefined : <form action={recheckFix}><input type="hidden" name="projectId" value={run.projectId} /><input type="hidden" name="runId" value={run.id} /><SubmitButton className="btn !py-1.5 text-[12.5px]" pendingText="Asking Google…"><Icon name="RefreshCw" size={13} />Check again</SubmitButton></form>}>
      <AutoRefresh active={checking} ms={5000} />
      <p className="muted mb-2 text-[13.5px]">Google must visit a page again before anything changes, which can take days or weeks. To speed it up, press Ask Google and then “Request indexing” once the change is live. We check every week and tell you when a page appears.</p>
      <ul className="text-[13.5px]">{focus.pages.map((x) => {
        const n = now.get(x.u), ok = n?.s.verdict === "PASS";
        return (
          <li key={x.u} className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b line py-2.5 last:border-0">
            <Icon name={ok ? "CircleCheck" : "Clock"} size={16} className={`shrink-0 ${ok ? "text-low" : "muted"}`} />
            <span className="min-w-0 flex-1 basis-[200px] break-all font-medium">{pagePath(x.u)}</span>
            <span className={ok ? "text-low" : "muted"}>{ok ? "On Google" : n ? n.s.coverageState ?? "Not on Google yet" : "No longer in your sitemap"}{n ? ` · checked ${timeAgo(new Date(n.at))}` : ""}</span>
            {!ok && <AskGoogle site={link.siteUrl} url={x.u} />}
          </li>
        );
      })}</ul>
    </Card>
  );
}
