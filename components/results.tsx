import Link from "next/link";
import { and, asc, desc, eq, inArray, min } from "drizzle-orm";
import { db, parseJson, schema } from "@/lib/db";
import type { Project, Run } from "@/lib/db/schema";
import { addDays, daysBetween, insights, totals, type Insights, type Metrics, type Range, type Report, type Row } from "@/lib/gsc/insights";
import { getReport, gscDaily, gscLink } from "@/lib/gsc/sync";
import { projectConnectors } from "@/lib/connectors";
import { projectKeywords, scoreHistory } from "@/lib/queries";
import { PrintButton } from "@/components/client";
import { Icon } from "@/components/icons";
import { Card, Delta, KIND_LABEL, Position, ScoreChart } from "@/components/ui";
import { ClickChange, fmtDayYear, num, pagePath, PosChange } from "@/components/gsc/format";

/** "Results" tab: the website before SEOKaroAI, now, what was changed, and what to do next. */

const MIN_DAYS = 7, MAX_DAYS = 28;
interface Summary { categories?: { label: string; score: number | null }[]; top_issues?: { severity: string; title: string }[]; counts?: Record<string, number> }

/** The latest days against the same number of days before the website was added. Null until a full week has passed. */
export function resultRange(start: string, last: string): Range | null {
  const days = Math.min(MAX_DAYS, daysBetween(start, last));
  if (days < MIN_DAYS) return null;
  return { from: addDays(last, 1 - days), to: last, prevFrom: addDays(start, -days), prevTo: addDays(start, -1), days, preset: "custom", compare: "prev" };
}

export async function ResultsTab({ p, isOwner }: { p: Project; isOwner: boolean }) {
  const start = p.createdAt.toISOString().slice(0, 10);
  const audits = (kind: string) => db().select().from(schema.runs).where(and(eq(schema.runs.projectId, p.id), eq(schema.runs.kind, kind), eq(schema.runs.status, "done"))).orderBy(asc(schema.runs.finishedAt));
  const [quick, deep, history, kws, conns, link, changes] = await Promise.all([
    audits("quick"), audits("deep"), scoreHistory(p.id, 60), projectKeywords(p.id), projectConnectors(p.id), gscLink(p.id),
    db().select({ c: schema.fixChanges, title: schema.runs.title }).from(schema.fixChanges).innerJoin(schema.runs, eq(schema.runs.id, schema.fixChanges.runId))
      .where(eq(schema.runs.projectId, p.id)).orderBy(desc(schema.fixChanges.appliedAt)),
  ]);

  // Only audits of the same kind are comparable.
  const pair = [quick, deep].map((l) => l.filter((r) => r.score != null)).find((l) => l.length > 1);
  const first = pair?.[0], latest = pair?.[pair.length - 1];
  const lastAudit = [...quick, ...deep].sort((a, b) => (b.finishedAt?.getTime() ?? 0) - (a.finishedAt?.getTime() ?? 0))[0];

  const firstChecks = kws.length ? await db().select({ k: schema.rankChecks.keywordId, id: min(schema.rankChecks.id) }).from(schema.rankChecks).where(inArray(schema.rankChecks.keywordId, kws.map((k) => k.id))).groupBy(schema.rankChecks.keywordId) : [];
  const ids = firstChecks.map((x) => Number(x.id));
  const firstPos = new Map((ids.length ? await db().select({ k: schema.rankChecks.keywordId, position: schema.rankChecks.position }).from(schema.rankChecks).where(inArray(schema.rankChecks.id, ids)) : []).map((x) => [x.k, x.position]));
  const tracked = kws.filter((k) => k.lastCheckedAt && firstPos.has(k.id)).map((k) => ({ keyword: k.keyword, from: firstPos.get(k.id) ?? null, to: k.position }))
    .sort((a, b) => ((b.from ?? 101) - (b.to ?? 101)) - ((a.from ?? 101) - (a.to ?? 101)));

  const daily = link ? await gscDaily(p.id) : [];
  const last = daily.at(-1)?.day;
  const range = last ? resultRange(start, last) : null;
  let report: Report | null = null, googleError = "";
  if (link && range && isOwner) {
    try { report = await getReport(link, range); } catch (e) { googleError = (e as Error).message; }
  }
  const google = range ? { now: totals(daily, range.from, range.to), before: totals(daily, range.prevFrom, range.prevTo) } : null;
  // One or two impressions say nothing about a position.
  const seen = (report?.queries ?? []).filter((r) => r.p != null && r.pp != null && r.i >= 5 && r.pi >= 5);
  const better = seen.filter((r) => r.pp! - r.p! >= 1).sort((a, b) => b.i - a.i);
  const worse = seen.filter((r) => r.p! - r.pp! >= 1).sort((a, b) => b.i - a.i);
  const fresh = (report?.queries ?? []).filter((r) => r.pp == null && r.i >= 5).sort((a, b) => b.i - a.i);

  const applied = changes.filter((x) => x.c.status === "applied");
  const waiting = changes.filter((x) => x.c.status === "proposed");
  const trackedUp = tracked.filter((t) => (t.to ?? 101) < (t.from ?? 101)).length;
  // Search Console and our own rank checks can both show the same keyword: count it once.
  const upCount = new Set([...better.map((r) => r.k), ...tracked.slice(0, trackedUp).map((t) => t.keyword)]).size;

  const tiles: { label: string; before: string; now: string; diff?: React.ReactNode }[] = [];
  if (first && latest) tiles.push({ label: "SEO score", before: String(first.score), now: String(latest.score), diff: <ClickChange now={latest.score!} before={first.score!} /> });
  if (google) {
    tiles.push({ label: "Clicks from Google", before: num(google.before.clicks), now: num(google.now.clicks), diff: <ClickChange now={google.now.clicks} before={google.before.clicks} /> });
    tiles.push({ label: "Times shown on Google", before: num(google.before.impressions), now: num(google.now.impressions), diff: <ClickChange now={google.now.impressions} before={google.before.impressions} /> });
    tiles.push({ label: "Average position", before: pos(google.before), now: pos(google.now), diff: <PosChange now={google.now.position} before={google.before.position} /> });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1"><h2 className="text-[19px] font-semibold tracking-[-0.02em]">Your results with SEOKaroAI</h2>
          <p className="muted mt-1 text-[13.5px]">{p.name} · website added on {fmtDayYear(start)}</p></div>
        <PrintButton />
      </div>

      <section className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border line bg-[var(--line)] lg:grid-cols-4">
        {([[applied.length, "changes made with AI"], [upCount, `keyword${upCount === 1 ? "" : "s"} moved up`], [quick.length + deep.length, `audit${quick.length + deep.length === 1 ? "" : "s"} done`], [kws.length, `keyword${kws.length === 1 ? "" : "s"} tracked`]] as const).map(([v, l]) => (
          <div key={l} className="bg-[var(--panel)] p-4"><div className="text-2xl font-semibold tabular-nums">{num(v)}</div><div className="muted text-[12.5px]">{l}</div></div>
        ))}
      </section>

      <Card title="Before and now">
        {tiles.length > 0 && <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{tiles.map((t) => (
          <div key={t.label} className="panel2 rounded-xl p-4"><dt className="muted text-[12.5px]">{t.label}</dt>
            <dd className="mt-1 flex flex-wrap items-baseline gap-x-2 text-[22px] font-semibold tabular-nums"><span className="muted text-[16px] font-normal">{t.before}</span><span className="muted text-[14px] font-normal" aria-label="to">→</span>{t.now}{t.diff}</dd></div>
        ))}</dl>}
        <div className="muted mt-3 space-y-1 text-[12.5px]">
          {first && latest ? <p>SEO score: first {KIND_LABEL[first.kind].toLowerCase()} on {day(first)} compared with the latest on {day(latest)}.</p> : <p>SEO score: run a second audit to compare it with the first one.</p>}
          {google && range ? <p>Google: {fmtDayYear(range.prevFrom)} to {fmtDayYear(range.prevTo)}, before you added this website, compared with {fmtDayYear(range.from)} to {fmtDayYear(range.to)}.</p>
            : link && !last ? <p>Google: your Search Console data is being read. Come back in a few minutes.</p>
            : link ? <p>Google: the comparison needs 7 full days of data after {fmtDayYear(start)}. Expect it around {fmtDayYear(addDays(start, MIN_DAYS + 3))}.</p>
            : <p>Google: <Link href={`/app/projects/${p.id}?tab=search`} className="text-brand-500">connect Search Console</Link> to see clicks and keywords from before and after you started.</p>}
          {tiles.length > 0 && <p>Seasons, competitors and Google updates move these numbers too, so not every rise or fall comes from the changes below.</p>}
        </div>
      </Card>

      {first && latest && <Categories first={first} latest={latest} />}
      {history.length > 1 && <Card title="SEO score over time"><ScoreChart points={history} /></Card>}

      {report && <div className="grid gap-4 xl:grid-cols-2">
        <Keywords title={`Keywords that improved · ${better.length}`} rows={better} empty="No keyword has clearly moved up yet. Changes often take a few weeks to show." />
        <Keywords title={`Keywords that slipped · ${worse.length}`} rows={worse} empty="No keyword has clearly dropped." />
        {fresh.length > 0 && <Keywords title={`New keywords · ${fresh.length}`} rows={fresh} empty="" />}
      </div>}
      {googleError && <Card title="Keywords on Google"><p className="text-[14px]">They could not be read. {googleError}</p></Card>}
      {!isOwner && link && <Card title="Keywords on Google"><p className="text-[14px]">Only the owner of this website can see its Search Console keywords.</p></Card>}

      {tracked.length > 0 && <Card title={`Tracked keywords · ${trackedUp} of ${tracked.length} moved up`}>
        <div className="table-wrap"><table className="w-full text-[13.5px]"><thead><tr className="muted border-b line text-left text-[12px]"><th className="py-2 pr-3 font-medium">Keyword</th><th className="pr-3 font-medium">First check</th><th className="pr-3 font-medium">Now</th><th className="font-medium">Change</th></tr></thead>
          <tbody>{tracked.slice(0, 25).map((t) => <tr key={t.keyword} className="border-b line last:border-0"><td className="wrap py-2 pr-3">{t.keyword}</td><td className="pr-3"><Position value={t.from} /></td><td className="pr-3"><Position value={t.to} /></td><td><Delta from={t.from} to={t.to} /></td></tr>)}</tbody></table></div>
        {tracked.length > 25 && <p className="muted mt-3 text-[12.5px]">The 25 biggest gains are shown. <Link href={`/app/projects/${p.id}?tab=rankings`} className="text-brand-500">See all keywords</Link></p>}
      </Card>}

      <Card title={`What was changed · ${applied.length}`}>
        {applied.length === 0 ? <p className="muted text-[14px]">No AI change has been applied to this website yet.</p> : (
          <ul className="-my-2">{applied.slice(0, 12).map(({ c }) => (
            <li key={c.id} className="border-b line py-2.5 text-[13.5px] last:border-0">
              <div className="flex flex-wrap items-center gap-x-3"><Link href={`/app/runs/${encodeURIComponent(c.runId)}`} className="min-w-0 break-words font-medium hover:text-brand-500">{c.resourceLabel || c.resourceId}</Link><span className="muted">{c.resourceType === "file" ? "code" : c.field.replaceAll("_", " ")}</span><span className="muted ml-auto text-[12.5px]">{c.appliedAt && fmtDayYear(c.appliedAt.toISOString().slice(0, 10))}</span></div>
              {c.resourceType !== "file" && <p className="mt-1 break-words"><span className="muted line-through">{(c.oldValue || "(empty)").slice(0, 160)}</span> <span aria-label="changed to">→</span> {(c.newValue ?? "").slice(0, 160)}</p>}
              {c.reason && <p className="muted mt-0.5 break-words text-[12.5px]">{c.reason.slice(0, 220)}</p>}
            </li>
          ))}</ul>
        )}
        {applied.length > 12 && <p className="muted mt-3 text-[12.5px]">The latest 12 are shown. The rest are in your reports.</p>}
      </Card>

      <NextSteps p={p} ins={report && insights(report)} waiting={waiting.length ? { n: waiting.length, run: waiting[0].c.runId } : null} audit={lastAudit} connected={conns.some((c) => c.status === "ok")} gsc={!!link} tracked={kws.length} />
    </div>
  );
}

const pos = (m: Metrics) => m.position?.toFixed(1) ?? "–";
const day = (r: Run) => (r.finishedAt ? fmtDayYear(r.finishedAt.toISOString().slice(0, 10)) : "–");

function Categories({ first, latest }: { first: Run; latest: Run }) {
  const a = parseJson<Summary>(first.summary, {}), b = parseJson<Summary>(latest.summary, {});
  const rows = (b.categories ?? []).map((c) => ({ label: c.label, now: c.score, before: a.categories?.find((x) => x.label === c.label)?.score ?? null })).filter((r) => r.now != null && r.before != null);
  const open = (s: Summary) => (s.counts ? (s.counts.Critical ?? 0) + (s.counts.High ?? 0) : null);
  const oa = open(a), ob = open(b);
  if (!rows.length) return null;
  return (
    <Card title="Score by area">
      <ul className="space-y-3">{rows.map((r) => (
        <li key={r.label} className="text-[13.5px]"><div className="flex items-baseline justify-between gap-3"><span>{r.label}</span><span className="tabular-nums"><span className="muted">{r.before} →</span> <b>{r.now}</b> <ClickChange now={r.now!} before={r.before!} /></span></div>
          <div className="relative mt-1.5 h-2 rounded-full bg-[var(--panel2)]"><div className="h-full rounded-full bg-brand-500" style={{ width: `${r.now}%` }} /><span className="absolute -top-0.5 h-3 w-0.5 bg-[var(--ink)]" style={{ left: `${r.before}%` }} title={`First audit: ${r.before}`} /></div></li>
      ))}</ul>
      <p className="muted mt-3 text-[12.5px]">The bar is today, the line marks your first audit.{oa != null && ob != null && ` Serious problems found: ${oa} then, ${ob} now.`}</p>
    </Card>
  );
}

function Keywords({ title, rows, empty }: { title: string; rows: Row[]; empty: string }) {
  return (
    <Card title={title}>{rows.length === 0 ? <p className="muted text-[14px]">{empty}</p> : (
      <div className="table-wrap"><table className="w-full text-[13.5px]"><thead><tr className="muted border-b line text-left text-[12px]"><th className="py-2 pr-3 font-medium">Keyword</th><th className="pr-3 text-right font-medium">Clicks</th><th className="text-right font-medium">Position</th></tr></thead>
        <tbody>{rows.slice(0, 10).map((r) => (
          <tr key={r.k} className="border-b line last:border-0"><td className="wrap py-2 pr-3">{r.k}</td><td className="whitespace-nowrap pr-3 text-right tabular-nums"><span className="muted">{num(r.pc)} →</span> {num(r.c)}</td>
            <td className="whitespace-nowrap text-right tabular-nums">{r.pp != null && <span className="muted">{r.pp.toFixed(1)} → </span>}{r.p!.toFixed(1)} {r.pp != null && <PosChange now={r.p} before={r.pp} />}</td></tr>
        ))}</tbody></table></div>
    )}</Card>
  );
}

function NextSteps({ p, ins, waiting, audit, connected, gsc, tracked }: { p: Project; ins: Insights | null; waiting: { n: number; run: string } | null; audit?: Run; connected: boolean; gsc: boolean; tracked: number }) {
  const at = (q: string) => `/app/projects/${p.id}?${q}`;
  const steps: { text: string; why: string; href: string; label: string }[] = [];
  if (waiting) steps.push({ text: `Review ${waiting.n} prepared change${waiting.n === 1 ? "" : "s"}`, why: "They are ready, but not live until you approve them.", href: `/app/runs/${encodeURIComponent(waiting.run)}`, label: "Review" });
  if (ins?.strikingDistance.length) steps.push({ text: `Push “${ins.strikingDistance[0].k}” higher`, why: `You are at position ${ins.strikingDistance[0].p!.toFixed(1)} with ${num(ins.strikingDistance[0].i)} impressions. ${ins.strikingDistance.length - 1 ? `${ins.strikingDistance.length - 1} more keywords are this close.` : ""}`, href: at("tab=search&view=opportunities"), label: "Fix with AI" });
  if (ins?.lowCtr.length) steps.push({ text: `Get more clicks for “${ins.lowCtr[0].k}”`, why: "People see you on page one but rarely click. A better title and description helps.", href: at("tab=search&view=opportunities"), label: "Fix with AI" });
  if (ins?.decliningPages.length) steps.push({ text: `Look at ${pagePath(ins.decliningPages[0].k)}`, why: "This page is getting less attention on Google than before.", href: at("tab=search&view=opportunities"), label: "Open" });
  const issue = parseJson<Summary>(audit?.summary, {}).top_issues?.[0];
  if (issue && audit) steps.push({ text: issue.title, why: `The most important problem in your latest ${KIND_LABEL[audit.kind].toLowerCase()}.`, href: `/app/runs/${encodeURIComponent(audit.id)}`, label: "Open report" });
  if (!gsc) steps.push({ text: "Connect Google Search Console", why: "It shows which keywords bring people to you, also from before you joined.", href: at("tab=search"), label: "Connect" });
  if (!connected) steps.push({ text: "Connect your website", why: "Then AI can prepare fixes and apply them after your approval.", href: at("tab=fix"), label: "Connect" });
  if (!tracked) steps.push({ text: "Track your most important keywords", why: "We check their position for you and tell you when they move.", href: at("tab=rankings"), label: "Add keywords" });
  if (!steps.length) return null;
  return (
    <Card title="What to do next">
      <ol className="-my-2">{steps.slice(0, 5).map((s, i) => (
        <li key={s.text + s.href} className="flex flex-wrap items-center gap-3 border-b line py-3 last:border-0">
          <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full border line text-[12px] font-semibold">{i + 1}</span>
          <div className="min-w-[200px] flex-1"><div className="break-words text-[14px] font-medium">{s.text}</div><div className="muted text-[13px]">{s.why}</div></div>
          <Link href={s.href} className="btn !py-1.5 text-[13px] print:hidden">{s.label}<Icon name="ArrowRight" size={13} /></Link>
        </li>
      ))}</ol>
    </Card>
  );
}
