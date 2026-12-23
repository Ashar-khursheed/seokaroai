import Link from "next/link";
import { Suspense } from "react";
import { eq } from "drizzle-orm";
import { db, parseJson, schema } from "@/lib/db";
import type { GscLink, Project } from "@/lib/db/schema";
import { googleOauth } from "@/lib/integrations";
import { projectKeywords } from "@/lib/queries";
import { listSites, matchSites, siteLabel, type GscSitemap } from "@/lib/gsc/google";
import { getReport, gscDaily, gscLink, startSync } from "@/lib/gsc/sync";
import { addDays, BUCKET_LABELS, change, HISTORY_DAYS, insights, mainCause, resolveRange, series, totals, type DayRow, type Pair, type Range, type Report, type Row } from "@/lib/gsc/insights";
import { AutoRefresh, ConfirmButton, SubmitButton } from "@/components/client";
import { Icon } from "@/components/icons";
import { Card, timeAgo } from "@/components/ui";
import { addKeywords } from "@/app/(app)/app/actions";
import { disconnectGsc, inspectUrl, linkSite, syncGsc } from "@/app/(app)/app/gsc-actions";
import { buildFocus, type Problem } from "@/lib/gsc/fix";
import { FixHistory, FixPanel } from "./fix";
import { InspectForm, RowsTable, TrendCard } from "./client";
import { ClickChange, fmtDayYear, num, pagePath, PosChange } from "./format";

type Params = Record<string, string | undefined>;
const VIEWS = [["overview", "Overview"], ["queries", "Keywords"], ["pages", "Pages"], ["opportunities", "Opportunities"], ["audience", "Countries & devices"], ["indexing", "Indexing"]] as const;
const pct = (n: number) => `${(n * 100).toFixed(1)}%`;

/** Search Console tab of a website: connect, then clicks, keywords, pages and changes between two periods. */
export async function SearchConsoleTab({ p, sp, isOwner }: { p: Project; sp: Params; isOwner: boolean }) {
  const link = await gscLink(p.id);
  // The nightly sync is missed when the server sleeps: catch up as soon as someone looks.
  if (link && isOwner && link.nextSyncAt && link.nextSyncAt.getTime() <= Date.now()) startSync(p.id);
  if (!link) return isOwner ? <Connect p={p} /> : <Card title="Google Search Console"><p className="muted text-[14px]">The owner of this website has not connected Search Console.</p></Card>;

  const daily = await gscDaily(p.id);
  const last = daily[daily.length - 1]?.day;
  const syncing = link.status === "syncing" || link.status === "new";
  const range = last ? resolveRange(sp, last) : null;
  const view = VIEWS.some(([v]) => v === sp.view) ? sp.view! : "overview";
  const base: Params = { tab: "search", view, range: sp.range, from: sp.from, to: sp.to, compare: sp.compare };
  const href = (patch: Params) => `/app/projects/${p.id}?${new URLSearchParams(Object.entries({ ...base, ...patch }).filter(([, v]) => v) as [string, string][])}`;

  return (
    <div className="space-y-4">
      <AutoRefresh active={syncing} ms={4000} />
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-[13px]">
        <span className="inline-flex min-w-0 items-center gap-2 font-medium"><Icon name="SearchCheck" size={16} className="shrink-0 text-brand-500" /><span className="break-all">{siteLabel(link.siteUrl)}</span></span>
        <span className="muted">{syncing ? "Syncing with Google…" : `Synced ${timeAgo(link.lastSyncedAt)}`}{last ? ` · data up to ${fmtDayYear(last)}` : ""}</span>
        {isOwner && <span className="ml-auto flex gap-2">
          <form action={syncGsc}><input type="hidden" name="projectId" value={p.id} /><SubmitButton className="btn !py-1.5 text-[12.5px]" pendingText="Starting…"><Icon name="RefreshCw" size={13} />Sync now</SubmitButton></form>
          <form action={disconnectGsc}><input type="hidden" name="projectId" value={p.id} /><ConfirmButton className="btn btn-ghost !py-1.5 text-[12.5px]" message="Disconnect Search Console? The synced history for this website is deleted from SEOKaroAI. Your data at Google is not affected.">Disconnect</ConfirmButton></form>
        </span>}
      </div>
      {link.status === "reauth" || link.status === "error" ? (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-high/30 bg-high/10 px-4 py-3 text-[14px]">
          <Icon name="TriangleAlert" size={16} className="shrink-0 text-high" /><span className="min-w-0 flex-1 break-words">The last sync failed. {link.lastError}</span>
          {isOwner && link.status === "reauth" && <a href={`/api/google/connect?project=${p.id}`} className="btn btn-primary !py-1.5 text-[13px]">Connect again</a>}
        </div>
      ) : null}

      {!range || !last ? (
        !syncing && link.status === "ok" ? <Card><p className="text-[14px]">Google has no search data for this property yet. New sites usually get their first numbers within a few days of being indexed. We check again every day.</p></Card>
          : syncing ? <Loading text="Copying up to 16 months of data from Google. This takes less than a minute for most sites." /> : null
      ) : (
        <>
          <Filters p={p} range={range} view={view} last={last} href={href} />
          <nav className="no-scrollbar flex gap-1 overflow-x-auto whitespace-nowrap" aria-label="Search Console views">
            {VIEWS.map(([v, l]) => <Link prefetch={false} key={v} href={href({ view: v })} aria-current={view === v ? "page" : undefined} className={`shrink-0 rounded-full px-3.5 py-1.5 text-[13px] ${view === v ? "bg-brand-500/10 font-medium text-brand-600" : "muted hover:bg-[var(--panel2)] hover:text-[var(--ink)]"}`}>{l}</Link>)}
          </nav>
          <Suspense key={`${view}${range.from}${range.to}${range.prevFrom}`} fallback={<Loading text="Reading this period from Google…" />}>
            <View p={p} link={link} range={range} daily={daily} view={view} sp={sp} href={href} isOwner={isOwner} />
          </Suspense>
        </>
      )}
    </div>
  );
}

function Loading({ text }: { text: string }) {
  return <div className="panel flex items-center justify-center gap-3 px-4 py-14 text-[14px]" role="status"><Icon name="RefreshCw" size={16} className="animate-spin text-brand-500" /><span className="muted">{text}</span></div>;
}

// ------------------------------------------------------------------ connect
async function Connect({ p }: { p: Project }) {
  const ready = !!(await googleOauth());
  const accounts = await db().select().from(schema.googleAccounts).where(eq(schema.googleAccounts.userId, p.userId));
  const options: { id: number; email: string; site: string }[] = [];
  const checked: string[] = [];
  if (ready) await Promise.all(accounts.filter((a) => a.status === "ok").map(async (a) => {
    try { for (const site of matchSites(await listSites(a.id), p.domain)) options.push({ id: a.id, email: a.email, site }); checked.push(a.email); } catch { /* that account needs connecting again: the button below does it */ }
  }));
  return (
    <Card>
      <div className="mx-auto max-w-2xl py-4 text-center sm:py-8">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-xl border line text-brand-500"><Icon name="SearchCheck" size={22} /></span>
        <h2 className="mt-4 text-[20px] font-semibold tracking-[-0.02em]">See your real Google clicks and rankings here</h2>
        <p className="muted mt-2 text-[14.5px] leading-relaxed">Connect Google Search Console to see clicks, impressions, keywords and page rankings for {p.domain}, compare any two periods, and find out which pages caused a rise or a drop. It syncs every day.</p>
        {options.length > 0 ? (
          <form action={linkSite} className="mx-auto mt-6 max-w-md space-y-3 text-left">
            <input type="hidden" name="projectId" value={p.id} />
            <label className="block"><span className="mb-1.5 block text-[13px] font-medium">Search Console property</span>
              <select name="site" className="input">{options.map((o) => <option key={`${o.id}|${o.site}`} value={`${o.id}|${o.site}`}>{o.site.startsWith("sc-domain:") ? `${siteLabel(o.site)} (whole domain)` : o.site} · {o.email}</option>)}</select></label>
            <SubmitButton className="btn btn-brand w-full" pendingText="Connecting…">Use this property</SubmitButton>
            <a href={`/api/google/connect?project=${p.id}`} className="muted block text-center text-[13px] hover:text-[var(--ink)]">Use another Google account</a>
          </form>
        ) : ready ? (
          <>
            {checked.length > 0 && <p className="mx-auto mt-5 max-w-md rounded-xl border border-high/30 bg-high/10 px-4 py-3 text-left text-[13.5px]">{checked.join(", ")} has no verified property for {p.domain}. Add the site at <a className="underline" href="https://search.google.com/search-console" target="_blank" rel="noopener noreferrer">Search Console</a>, or connect the Google account that owns it.</p>}
            <a href={`/api/google/connect?project=${p.id}`} className="btn btn-brand mt-6 px-5 py-3 text-[15px]"><Icon name="Plug" size={16} />{checked.length ? "Connect another account" : "Connect Search Console"}</a>
          </>
        ) : <p className="muted mt-6 rounded-xl bg-[var(--panel2)] px-4 py-3 text-[13.5px]">Search Console is not set up on this server yet. An admin can turn it on in Admin → Integrations.</p>}
        {ready && !options.length && <p className="mt-3 text-[13px]">On Google&apos;s screen, tick the box for Search Console, then press Continue.</p>}
        <p className="muted mt-4 flex items-center justify-center gap-1.5 text-[12.5px]"><Icon name="Lock" size={12} className="shrink-0" />Read-only access. We cannot change anything in your Google account, and you can disconnect at any time.</p>
      </div>
    </Card>
  );
}

// ------------------------------------------------------------------ filters
function Filters({ p, range, view, last, href }: { p: Project; range: Range; view: string; last: string; href: (x: Params) => string }) {
  const chip = (on: boolean) => `rounded-full px-3 py-1.5 text-[12.5px] ${on ? "bg-[var(--ink)] text-white" : "muted bg-[var(--panel2)] hover:text-[var(--ink)]"}`;
  return (
    <div className="panel flex flex-wrap items-center gap-x-5 gap-y-3 p-3 sm:px-4">
      <div className="flex flex-wrap gap-1" role="group" aria-label="Period">
        {[["7", "7 days"], ["28", "28 days"], ["90", "3 months"], ["180", "6 months"]].map(([v, l]) => <Link prefetch={false} key={v} href={href({ range: v, from: undefined, to: undefined })} aria-current={range.preset === v || undefined} className={chip(range.preset === v)}>{l}</Link>)}
      </div>
      <div className="flex flex-wrap gap-1" role="group" aria-label="Compare with">
        <Link prefetch={false} href={href({ compare: undefined })} className={chip(range.compare === "prev")}>vs period before</Link>
        {addDays(range.from, -364) >= addDays(last, 4 - HISTORY_DAYS)
          ? <Link prefetch={false} href={href({ compare: "year" })} className={chip(range.compare === "year")}>vs last year</Link>
          : <span className="muted cursor-not-allowed rounded-full px-3 py-1.5 text-[12.5px] opacity-60" title="Google keeps 16 months of data, so this period has no matching one a year earlier.">vs last year</span>}
      </div>
      <form action={`/app/projects/${p.id}`} className="flex flex-wrap items-center gap-2 text-[12.5px]">
        <input type="hidden" name="tab" value="search" /><input type="hidden" name="view" value={view} /><input type="hidden" name="range" value="custom" />
        {range.compare === "year" && <input type="hidden" name="compare" value="year" />}
        <input key={`f${range.from}`} type="date" name="from" required defaultValue={range.from} max={last} aria-label="From" className="input !w-auto !py-1" />
        <span className="muted">to</span>
        <input key={`t${range.to}`} type="date" name="to" required defaultValue={range.to} max={last} aria-label="To" className="input !w-auto !py-1" />
        <button className="btn !py-1 text-[12.5px]">Apply</button>
      </form>
    </div>
  );
}

// ------------------------------------------------------------------ views
interface ViewProps { p: Project; link: GscLink; range: Range; daily: DayRow[]; view: string; sp: Params; href: (x: Params) => string; isOwner: boolean }

async function View(v: ViewProps) {
  const { p, link, range, view, sp, href } = v;
  if (view === "indexing") return <Indexing {...v} />;
  let report: Report;
  try { report = await getReport(link, range); }
  catch (e) { return <Card><p className="text-[14px]">This period could not be read from Google. {(e as Error).message}</p></Card>; }

  if (view === "overview") return <Overview {...v} report={report} />;
  if (view === "opportunities") {
    if (sp.fix && sp.page && v.isOwner) return <FixPanel p={p} focus={buildFocus(report, range, sp.fix, sp.page, sp.q)} back={href({})} period={{ range: sp.range, from: sp.from, to: sp.to, compare: sp.compare }} />;
    return <Opportunities report={report} href={href} p={p} isOwner={v.isOwner} />;
  }
  if (view === "audience") {
    const names = new Intl.DisplayNames(["en"], { type: "region" });
    return (
      <div className="grid gap-4 xl:grid-cols-2">
        <Card title="Countries"><MiniTable head="Country" rows={report.countries.slice(0, 20).map((r) => ({ ...r, k: countryName(r.k, names) }))} /></Card>
        <Card title="Devices"><MiniTable head="Device" rows={report.devices.map((r) => ({ ...r, k: r.k.charAt(0) + r.k.slice(1).toLowerCase() }))} /></Card>
      </div>
    );
  }
  const file = `${p.domain}-${view}-${range.from}-to-${range.to}`;
  if (view === "queries") {
    if (sp.q) {
      const row = report.queries.find((r) => r.k === sp.q);
      return <Drill title={sp.q} back={href({ view: "queries" })} backLabel="All keywords" row={row} head="Pages that ranked for this keyword" pairs={report.pairs.filter((x) => x.q === sp.q)} show="u" href={(x) => href({ view: "pages", page: x.u })} />;
    }
    const tracked = (await projectKeywords(p.id)).map((k) => k.keyword.toLowerCase());
    return <Card><RowsTable key={file} rows={report.queries} kind="query" drill={`${href({ view: "queries" })}&q=`} tracked={tracked} track={v.isOwner ? addKeywords : undefined} projectId={p.id} fileName={file} />
      <p className="muted mt-3 text-[12.5px]">Google hides very rare searches for privacy, so keyword numbers add up to less than the totals.</p></Card>;
  }
  if (sp.page) {
    const row = report.pages.find((r) => r.k === sp.page);
    return <Drill title={pagePath(sp.page)} back={href({ view: "pages" })} backLabel="All pages" row={row} head="Keywords this page ranks for" pairs={report.pairs.filter((x) => x.u === sp.page)} show="q" href={(x) => href({ view: "queries", q: x.q })} />;
  }
  return <Card><RowsTable key={file} rows={report.pages} kind="page" drill={`${href({ view: "pages" })}&page=`} projectId={p.id} fileName={file} /></Card>;
}

function countryName(code: string, names: Intl.DisplayNames): string {
  // Google sends ISO alpha-3 codes; DisplayNames needs alpha-2. Unlisted ones show their code.
  const a2: Record<string, string> = { usa: "US", gbr: "GB", can: "CA", aus: "AU", ind: "IN", pak: "PK", are: "AE", sau: "SA", qat: "QA", deu: "DE", fra: "FR", esp: "ES", ita: "IT", nld: "NL", sgp: "SG", mys: "MY", zaf: "ZA", nga: "NG", bra: "BR", mex: "MX", tur: "TR", egy: "EG", bgd: "BD", idn: "ID", phl: "PH", nzl: "NZ", irl: "IE", bel: "BE", che: "CH", aut: "AT", swe: "SE", nor: "NO", dnk: "DK", fin: "FI", pol: "PL", prt: "PT", grc: "GR", rou: "RO", cze: "CZ", hun: "HU", ukr: "UA", rus: "RU", chn: "CN", hkg: "HK", twn: "TW", jpn: "JP", kor: "KR", tha: "TH", vnm: "VN", lka: "LK", npl: "NP", ken: "KE", gha: "GH", mar: "MA", dza: "DZ", tun: "TN", jor: "JO", lbn: "LB", kwt: "KW", omn: "OM", bhr: "BH", irq: "IQ", irn: "IR", isr: "IL", arg: "AR", chl: "CL", col: "CO", per: "PE", ven: "VE", ecu: "EC", bgr: "BG", srb: "RS", hrv: "HR", svk: "SK", svn: "SI", ltu: "LT", lva: "LV", est: "EE", tza: "TZ", uga: "UG", eth: "ET", kaz: "KZ", uzb: "UZ", khm: "KH", mmr: "MM" };
  return a2[code] ? names.of(a2[code])! : code === "zzz" ? "Unknown" : code.toUpperCase();
}

function Overview({ p, range, daily, report, href }: ViewProps & { report: Report }) {
  const now = totals(daily, range.from, range.to), before = totals(daily, range.prevFrom, range.prevTo);
  const sNow = series(daily, range.from, range.to), sPrev = series(daily, range.prevFrom, range.prevTo);
  const first = daily[0].day;
  // Days before the site had any data are gaps in the line, not zeros.
  const pts = (rows: typeof sNow, pick: (d: (typeof sNow)[number]) => number | null) => rows.map((d) => ({ day: d.day, value: d.day < first ? null : pick(d) }));
  const partial = first > range.prevFrom;
  const none = first > range.prevTo;
  const ins = insights(report);
  const delta = (a: number, b: number) => { const c = change(a, b); return none ? "" : c == null ? (a ? "New" : "No change") : `${c > 0 ? "↑" : c < 0 ? "↓" : ""}${Math.abs(c).toFixed(Math.abs(c) < 10 ? 1 : 0)}%`; };
  const good = (d: number) => (none || !d ? null : d > 0);
  const pos = now.position != null && before.position != null ? before.position - now.position : null;

  const diffs = (["clicks", "impressions"] as const).map((m) => ({ m, d: now[m] - before[m], cause: mainCause(report.pages, m, now[m] - before[m]) }));

  return (
    <div className="space-y-4">
      <p className="muted text-[13px]">
        <span className="mr-3 inline-flex items-center gap-1.5"><svg width="18" height="4" aria-hidden><line x1="0" x2="18" y1="2" y2="2" stroke="#1f86ff" strokeWidth="2.5" /></svg>{fmtDayYear(range.from)} to {fmtDayYear(range.to)}</span>
        {!none && <span className="inline-flex items-center gap-1.5"><svg width="18" height="4" aria-hidden><line x1="0" x2="18" y1="2" y2="2" stroke="#8b91a3" strokeWidth="2" strokeDasharray="4 3" /></svg>{fmtDayYear(range.prevFrom)} to {fmtDayYear(range.prevTo)}</span>}
      </p>
      {partial && <p className="rounded-xl border border-high/30 bg-high/10 px-4 py-3 text-[13.5px]">Google&apos;s data for this site starts on {fmtDayYear(first)}, {none ? "so there is no earlier period to compare with yet." : "part-way through the earlier period, so the changes below look bigger than they are."} A shorter period gives a fairer comparison.</p>}

      <div className="grid gap-4 lg:grid-cols-2">
        <TrendCard label="Clicks" kind="count" value={num(now.clicks)} before={none ? "–" : num(before.clicks)} changeText={delta(now.clicks, before.clicks)} good={good(now.clicks - before.clicks)} now={pts(sNow, (d) => d.clicks)} prev={pts(sPrev, (d) => d.clicks)} showPrev={!none} />
        <TrendCard label="Impressions" kind="count" value={num(now.impressions)} before={none ? "–" : num(before.impressions)} changeText={delta(now.impressions, before.impressions)} good={good(now.impressions - before.impressions)} now={pts(sNow, (d) => d.impressions)} prev={pts(sPrev, (d) => d.impressions)} showPrev={!none} />
        <TrendCard label="Click-through rate" kind="percent" value={pct(now.ctr)} before={none ? "–" : pct(before.ctr)} changeText={none ? "" : `${now.ctr >= before.ctr ? "+" : "−"}${Math.abs((now.ctr - before.ctr) * 100).toFixed(1)} points`} good={good(Math.round((now.ctr - before.ctr) * 1000))} now={pts(sNow, (d) => d.impressions ? d.ctr : null)} prev={pts(sPrev, (d) => d.impressions ? d.ctr : null)} showPrev={!none} />
        <TrendCard label="Average position (1 is the top)" kind="position" value={now.position?.toFixed(1) ?? "–"} before={before.position?.toFixed(1) ?? "–"} changeText={pos == null ? "" : `${pos >= 0 ? "↑" : "↓"}${Math.abs(pos).toFixed(1)}`} good={pos == null ? null : good(Math.round(pos * 10))} now={pts(sNow, (d) => d.position)} prev={pts(sPrev, (d) => d.position)} showPrev={!none} />
      </div>

      {!none && (
        <Card title="What changed">
          <ul className="space-y-2.5 text-[14.5px]">
            {diffs.map(({ m, d, cause }) => (
              <li key={m} className="flex items-start gap-2.5"><Icon name={d === 0 ? "ArrowRight" : "TrendingUp"} size={16} className={`mt-0.5 shrink-0 ${d > 0 ? "text-low" : d < 0 ? "-scale-y-100 text-crit" : "muted"}`} />
                <span className="min-w-0 break-words">{d === 0 ? `${m === "clicks" ? "Clicks" : "Impressions"} did not change.` : <>{m === "clicks" ? "Clicks" : "Impressions"} {d > 0 ? "rose" : "fell"} by {num(Math.abs(d))}.{cause && <> The biggest part is <Link prefetch={false} className="font-medium text-brand-600 hover:underline" href={href({ view: "pages", page: cause.page })}>{pagePath(cause.page)}</Link>, {cause.diff > 0 ? "up" : "down"} {num(Math.abs(cause.diff))}.</>}</>}</span></li>
            ))}
            <li className="flex items-start gap-2.5"><Icon name="SearchCheck" size={16} className="muted mt-0.5 shrink-0" /><span>{p.domain} appeared for {num(report.queryCount[0])} keywords, compared with {num(report.queryCount[1])} before.</span></li>
          </ul>
        </Card>
      )}

      <Card title="Where your keywords rank">
        <table className="w-full text-[13.5px]">
          <thead><tr className="muted border-b line text-left text-[12px]"><th className="py-2 font-medium">Position</th><th className="w-1/2 font-medium"><span className="sr-only">Share</span></th><th className="text-right font-medium">Keywords</th><th className="text-right font-medium">{none ? "" : "Before"}</th></tr></thead>
          <tbody>{BUCKET_LABELS.map((l, i) => (
            <tr key={l} className="border-b line last:border-0"><td className="whitespace-nowrap py-2.5 pr-3 font-medium">{l}</td>
              <td><span className="block h-2.5 rounded-r bg-brand-500" style={{ width: `${(report.buckets.now[i] / Math.max(1, ...report.buckets.now)) * 100}%`, minWidth: report.buckets.now[i] ? 3 : 0 }} /></td>
              <td className="text-right tabular-nums">{num(report.buckets.now[i])}</td><td className="muted text-right tabular-nums">{none ? "" : num(report.buckets.before[i])}</td></tr>
          ))}</tbody>
        </table>
      </Card>

      {!none && (
        <div className="grid gap-4 xl:grid-cols-2">
          <Card title="Keywords that gained most"><MiniTable head="Keyword" rows={ins.winners} href={(r) => href({ view: "queries", q: r.k })} empty="No keyword gained clicks or impressions." /></Card>
          <Card title="Keywords that lost most"><MiniTable head="Keyword" rows={ins.losers} href={(r) => href({ view: "queries", q: r.k })} empty="No keyword lost clicks or impressions." /></Card>
          <Card title="Pages that gained most"><MiniTable head="Page" page rows={ins.pageWinners} href={(r) => href({ view: "pages", page: r.k })} empty="No page gained clicks or impressions." /></Card>
          <Card title="Pages that lost most"><MiniTable head="Page" page rows={ins.pageLosers} href={(r) => href({ view: "pages", page: r.k })} empty="No page lost clicks or impressions." /></Card>
        </div>
      )}
    </div>
  );
}

function MiniTable({ rows, head, href, page = false, empty = "No data for this period.", action }: { rows: Row[]; head: string; href?: (r: Row) => string; page?: boolean; empty?: string; action?: (r: Row) => React.ReactNode }) {
  if (!rows.length) return <p className="muted text-[14px]">{empty}</p>;
  return (
    <div className="table-wrap"><table className="w-full min-w-[460px] text-[13.5px]">
      <thead><tr className="muted border-b line text-left text-[12px]"><th className="py-2 font-medium">{head}</th><th className="text-right font-medium" colSpan={2}>Clicks</th><th className="text-right font-medium" colSpan={2}>Impressions</th><th className="text-right font-medium" colSpan={2}>Position</th>{action && <th />}</tr></thead>
      <tbody>{rows.map((r) => {
        const name = page ? pagePath(r.k) : r.k;
        return (
          <tr key={r.k} className="border-b line last:border-0">
            <td className="max-w-[200px] truncate py-2.5 pr-3" title={r.k}>{href ? <Link prefetch={false} href={href(r)} className="font-medium hover:text-brand-500">{name}</Link> : name}</td>
            <td className="text-right tabular-nums">{num(r.c)}</td><td className="pl-1.5 text-right"><ClickChange now={r.c} before={r.pc} /></td>
            <td className="pl-3 text-right tabular-nums">{num(r.i)}</td><td className="pl-1.5 text-right"><ClickChange now={r.i} before={r.pi} /></td>
            <td className="pl-3 text-right tabular-nums">{r.p?.toFixed(1) ?? "–"}</td><td className="pl-1.5 text-right"><PosChange now={r.p} before={r.pp} /></td>
            {action && <td className="py-1.5 pl-3 text-right">{action(r)}</td>}
          </tr>
        );
      })}</tbody>
    </table></div>
  );
}

function Drill({ title, back, backLabel, row, head, pairs, show, href }: { title: string; back: string; backLabel: string; row?: Row; head: string; pairs: Pair[]; show: "q" | "u"; href: (x: Pair) => string }) {
  return (
    <div className="space-y-4">
      <div><Link prefetch={false} href={back} className="muted text-[13px] hover:text-[var(--ink)]">← {backLabel}</Link><h2 className="mt-1 break-words text-[19px] font-semibold tracking-[-0.02em]">{title}</h2></div>
      {row && (
        <Card title="Now compared with before"><dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div><dt className="muted text-[12.5px]">Clicks</dt><dd className="text-[20px] font-semibold">{num(row.c)} <ClickChange now={row.c} before={row.pc} /></dd></div>
          <div><dt className="muted text-[12.5px]">Impressions</dt><dd className="text-[20px] font-semibold">{num(row.i)} <ClickChange now={row.i} before={row.pi} /></dd></div>
          <div><dt className="muted text-[12.5px]">Click-through rate</dt><dd className="text-[20px] font-semibold">{row.i ? pct(row.c / row.i) : "–"}</dd></div>
          <div><dt className="muted text-[12.5px]">Average position</dt><dd className="text-[20px] font-semibold">{row.p?.toFixed(1) ?? "–"} <PosChange now={row.p} before={row.pp} /></dd></div>
        </dl></Card>
      )}
      <Card title={head}>
        {pairs.length === 0 ? <p className="muted text-[14px]">Google shares no details for this one in the selected period.</p> : (
          <div className="table-wrap"><table className="w-full min-w-[480px] text-[13.5px]">
            <thead><tr className="muted border-b line text-left text-[12px]"><th className="py-2 font-medium">{show === "q" ? "Keyword" : "Page"}</th><th className="text-right font-medium">Clicks</th><th className="text-right font-medium">Impressions</th><th className="text-right font-medium">CTR</th><th className="text-right font-medium">Position</th></tr></thead>
            <tbody>{pairs.slice(0, 100).map((x) => (
              <tr key={x.q + x.u} className="border-b line last:border-0"><td className="max-w-[320px] truncate py-2.5 pr-3"><Link prefetch={false} href={href(x)} className="font-medium hover:text-brand-500" title={x[show]}>{show === "u" ? pagePath(x.u) : x.q}</Link></td>
                <td className="text-right tabular-nums">{num(x.c)}</td><td className="text-right tabular-nums">{num(x.i)}</td><td className="text-right tabular-nums">{pct(x.i ? x.c / x.i : 0)}</td><td className="text-right tabular-nums">{x.p.toFixed(1)}</td></tr>
            ))}</tbody></table></div>
        )}
      </Card>
    </div>
  );
}

/** The page to keep when several rank for one keyword: most clicks first, then the better position. */
const strongest = (pages: Pair[]) => [...pages].sort((a, b) => b.c - a.c || a.p - b.p)[0];

function Opportunities({ report, href, p, isOwner }: { report: Report; href: (x: Params) => string; p: Project; isOwner: boolean }) {
  const ins = insights(report);
  const best = new Map<string, string>();
  for (const x of report.pairs) if (!best.has(x.q)) best.set(x.q, x.u);
  const battle = (r: Row) => `/app/battles/new?projectId=${p.id}&keyword=${encodeURIComponent(r.k)}&targetUrl=${encodeURIComponent(best.get(r.k) ?? p.url)}`;
  const fix = (problem: Problem, page?: string, q?: string) => isOwner && page
    ? <Link prefetch={false} href={href({ fix: problem, page, q })} className="btn btn-brand !px-2 !py-1 text-[12px]"><Icon name="WandSparkles" size={13} />Fix with AI</Link> : null;
  const list = (rows: Row[], problem: Problem) => (
    <div className="table-wrap"><table className="w-full min-w-[760px] text-[13.5px]">
      <thead><tr className="muted border-b line text-left text-[12px]"><th className="py-2 font-medium">Keyword</th><th className="font-medium">Page</th><th className="text-right font-medium">Impressions</th><th className="text-right font-medium">CTR</th><th className="text-right font-medium">Position</th><th /></tr></thead>
      <tbody>{rows.map((r) => (
        <tr key={r.k} className="border-b line last:border-0"><td className="max-w-[220px] truncate py-2.5 pr-3 font-medium" title={r.k}>{r.k}</td>
          <td className="muted max-w-[200px] truncate pr-3">{best.has(r.k) ? <Link prefetch={false} href={href({ view: "pages", page: best.get(r.k) })} className="hover:text-brand-500">{pagePath(best.get(r.k)!)}</Link> : "–"}</td>
          <td className="text-right tabular-nums">{num(r.i)}</td><td className="text-right tabular-nums">{pct(r.c / r.i)}</td><td className="text-right tabular-nums">{r.p!.toFixed(1)}</td>
          <td className="pl-3"><div className="flex justify-end gap-1.5"><Link prefetch={false} href={battle(r)} className="btn !px-2 !py-1 text-[12px]"><Icon name="Swords" size={13} />Battle</Link>{fix(problem, best.get(r.k), r.k)}</div></td></tr>
      ))}</tbody></table></div>
  );
  const block = (title: string, text: string, n: number, empty: string, body: React.ReactNode) => (
    <Card><h3 className="font-semibold">{title}{n > 0 && <span className="muted font-normal"> · {n}</span>}</h3><p className="muted mb-4 mt-1 max-w-3xl text-[13.5px]">{n ? text : empty}</p>{n > 0 && body}</Card>
  );
  return (
    <div className="space-y-4">
      <FixHistory projectId={p.id} />
      {block("Close to the top", "These keywords rank between 4 and 20, so a small improvement can bring real clicks. Improve the page's answer to the search, and link to it from your stronger pages.", ins.strikingDistance.length, "No keyword ranks between 4 and 20 with at least 10 impressions in this period.", list(ins.strikingDistance, "close"))}
      {block("Seen but not clicked", `On page one, but clicked less than half as often as your other page-one keywords (${pct(ins.pageOneCtr)}). Rewrite the title and description so they match the search.`, ins.lowCtr.length, "No page-one keyword with at least 50 impressions gets unusually few clicks.", list(ins.lowCtr, "ctr"))}
      {block("Pages competing with each other", "Google shows more than one of your pages for the same keyword. If they cover the same topic, merge them or point one at the other, so one strong page ranks.", ins.conflicts.length, "No keyword has two of your pages sharing its impressions.", (
        <ul className="space-y-4">{ins.conflicts.map((c) => (
          <li key={c.query}><div className="text-[14px] font-medium">{c.query}</div>
            <ul className="mt-1 space-y-1 text-[13px]">{c.pages.map((x) => <li key={x.u} className="flex flex-wrap gap-x-3"><Link prefetch={false} href={href({ view: "pages", page: x.u })} className="min-w-0 break-all text-brand-600 hover:underline">{pagePath(x.u)}</Link><span className="muted tabular-nums">{num(x.i)} impressions · position {x.p.toFixed(1)}</span></li>)}</ul>
            <p className="mt-1.5 text-[13px]"><b>Suggested page to keep:</b> {pagePath(strongest(c.pages).u)}. It {strongest(c.pages).c ? "gets the most clicks" : "ranks best"} for this keyword. If the pages answer different questions, keep them all and make their titles clearly different.</p></li>
        ))}</ul>
      ))}
      {block("Pages losing ground", "These pages lost a good part of their clicks or impressions compared with the earlier period. Check whether the content is out of date, and look for changes made to them recently.", ins.decliningPages.length, "No page lost a large share of its clicks or impressions.", <MiniTable head="Page" page rows={ins.decliningPages} href={(r) => href({ view: "pages", page: r.k })} action={isOwner ? (r) => fix("drop", r.k) : undefined} />)}
    </div>
  );
}

function Indexing({ p, link, isOwner }: ViewProps) {
  const maps = parseJson<GscSitemap[]>(link.sitemaps, []);
  return (
    <div className="space-y-4">
      {isOwner && <Card title="Is a page on Google?"><InspectForm action={inspectUrl} projectId={p.id} placeholder={`${p.url.replace(/\/$/, "")}/your-page`} /></Card>}
      <Card title="Sitemaps">
        {maps.length === 0 ? <p className="muted text-[14px]">No sitemap is submitted in Search Console. Submit yours there under Sitemaps, so Google finds new pages sooner.</p> : (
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

/** Small Search Console summary for the website's Overview tab. Reads the database only. */
export async function SearchSummary({ projectId }: { projectId: number }) {
  const link = await gscLink(projectId);
  const daily = link ? await gscDaily(projectId) : [];
  const last = daily[daily.length - 1]?.day;
  const open = `/app/projects/${projectId}?tab=search`;
  if (!last) return (
    <div className="panel flex flex-wrap items-center gap-3 p-4 sm:px-5">
      <Icon name="SearchCheck" size={18} className="shrink-0 text-brand-500" /><span className="min-w-0 flex-1 text-[14px]">{link ? "Search Console is connected. Clicks and rankings appear here once Google has data." : "Connect Google Search Console to see your real clicks, keywords and page rankings."}</span>
      <Link href={open} className="btn !py-1.5 text-[13px]">{link ? "Open" : "Connect"}</Link>
    </div>
  );
  const r = resolveRange({}, last), now = totals(daily, r.from, r.to), before = totals(daily, r.prevFrom, r.prevTo);
  const some = daily[0].day <= r.prevFrom;
  return (
    <Card title="Google search, last 28 days" action={<Link href={open} className="muted text-[12.5px] hover:text-[var(--ink)]">Open</Link>}>
      <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div><dt className="muted text-[12.5px]">Clicks</dt><dd className="text-[22px] font-semibold">{num(now.clicks)} {some && <ClickChange now={now.clicks} before={before.clicks} />}</dd></div>
        <div><dt className="muted text-[12.5px]">Impressions</dt><dd className="text-[22px] font-semibold">{num(now.impressions)} {some && <ClickChange now={now.impressions} before={before.impressions} />}</dd></div>
        <div><dt className="muted text-[12.5px]">Click-through rate</dt><dd className="text-[22px] font-semibold">{pct(now.ctr)}</dd></div>
        <div><dt className="muted text-[12.5px]">Average position</dt><dd className="text-[22px] font-semibold">{now.position?.toFixed(1) ?? "–"} {some && <PosChange now={now.position} before={before.position} />}</dd></div>
      </dl>
    </Card>
  );
}
