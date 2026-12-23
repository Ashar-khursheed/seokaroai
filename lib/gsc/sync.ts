import { and, asc, eq, isNull, lt, lte, ne, or, sql } from "drizzle-orm";
import { db, parseJson, schema } from "@/lib/db";
import type { GscLink } from "@/lib/db/schema";
import { GscError, hostFilter, listSitemaps, removeAccount, searchAnalytics } from "./google";
import { addDays, HISTORY_DAYS, merge, positionBuckets, resolveRange, type DayRow, type Range, type Report } from "./insights";

/** Copies Search Console data into the database: daily totals for good, keyword and page reports as a cache. */

const DAY = 864e5;

export async function gscLink(projectId: number): Promise<GscLink | null> {
  const [l] = await db().select().from(schema.gscLinks).where(eq(schema.gscLinks.projectId, projectId)).limit(1);
  return l ?? null;
}

export async function gscDaily(projectId: number): Promise<DayRow[]> {
  return db().select({ day: schema.gscDaily.day, clicks: schema.gscDaily.clicks, impressions: schema.gscDaily.impressions, position: schema.gscDaily.position })
    .from(schema.gscDaily).where(eq(schema.gscDaily.projectId, projectId)).orderBy(asc(schema.gscDaily.day));
}

async function dropData(projectId: number) {
  await db().delete(schema.gscDaily).where(eq(schema.gscDaily.projectId, projectId));
  await db().delete(schema.gscReports).where(eq(schema.gscReports.projectId, projectId));
}

/** Remove the Google account when no website uses it any more, so no unused token stays behind. */
async function dropUnusedAccount(accountId: number) {
  const [used] = await db().select({ id: schema.gscLinks.projectId }).from(schema.gscLinks).where(eq(schema.gscLinks.accountId, accountId)).limit(1);
  if (!used) await removeAccount(accountId);
}

export async function linkProject(projectId: number, accountId: number, siteUrl: string) {
  const old = await gscLink(projectId);
  if (old && old.siteUrl !== siteUrl) await dropData(projectId);
  const set = { accountId, siteUrl, status: "new", lastError: null, nextSyncAt: null };
  await db().insert(schema.gscLinks).values({ projectId, ...set, createdAt: new Date() }).onDuplicateKeyUpdate({ set });
  if (old && old.accountId !== accountId) await dropUnusedAccount(old.accountId);
}

export async function unlinkProject(projectId: number) {
  const link = await gscLink(projectId);
  if (!link) return;
  await db().delete(schema.gscLinks).where(eq(schema.gscLinks.projectId, projectId));
  await dropData(projectId);
  await dropUnusedAccount(link.accountId);
}

const hostOf = async (link: GscLink) => {
  const [p] = await db().select({ domain: schema.projects.domain }).from(schema.projects).where(eq(schema.projects.id, link.projectId)).limit(1);
  return hostFilter(link.siteUrl, p?.domain ?? "");
};

/** Sync one website now. Returns false when another sync of it is already running. */
export async function syncProject(projectId: number): Promise<boolean> {
  const now = new Date();
  // Claim it: a second click or another server process finds it taken. A crashed sync frees itself after 10 minutes.
  const [res] = await db().update(schema.gscLinks).set({ status: "syncing", nextSyncAt: new Date(now.getTime() + 10 * 60_000) })
    .where(and(eq(schema.gscLinks.projectId, projectId), or(sql`${schema.gscLinks.status} <> 'syncing'`, isNull(schema.gscLinks.nextSyncAt), lte(schema.gscLinks.nextSyncAt, now))));
  if ((res as { affectedRows?: number }).affectedRows !== 1) return false;
  const link = (await gscLink(projectId))!;
  const finish = (set: Partial<GscLink>) => db().update(schema.gscLinks).set(set).where(and(eq(schema.gscLinks.projectId, projectId), eq(schema.gscLinks.siteUrl, link.siteUrl)));
  try {
    const host = await hostOf(link);
    const have = await gscDaily(projectId);
    const today = now.toISOString().slice(0, 10);
    const from = have.length ? addDays(have[have.length - 1].day, -10) : addDays(today, -HISTORY_DAYS);
    const rows = await searchAnalytics(link.accountId, link.siteUrl, { from, to: today, dims: ["date"], limit: 1000, host });
    if (rows.length) {
      await db().insert(schema.gscDaily)
        .values(rows.map((r) => ({ projectId, day: r.keys[0], clicks: r.clicks, impressions: r.impressions, position: Math.round(r.position * 100) / 100 })))
        .onDuplicateKeyUpdate({ set: { clicks: sql`values(clicks)`, impressions: sql`values(impressions)`, position: sql`values(position)` } });
    }
    const sitemaps = await listSitemaps(link.accountId, link.siteUrl);
    const last = rows.map((r) => r.keys[0]).sort().pop() ?? have[have.length - 1]?.day;
    if (last) await getReport(link, resolveRange({}, last));
    await db().delete(schema.gscReports).where(and(eq(schema.gscReports.projectId, projectId), ne(schema.gscReports.rangeKey, "index"), lt(schema.gscReports.createdAt, new Date(now.getTime() - 3 * DAY))));
    await finish({ status: "ok", lastError: null, sitemaps: JSON.stringify(sitemaps.slice(0, 50)), lastSyncedAt: new Date(), nextSyncAt: new Date(Date.now() + DAY) });
  } catch (e) {
    const code = e instanceof GscError ? e.code : "other";
    // Lost access needs the customer: look again once a day, not every few minutes.
    const wait = code === "reauth" || code === "forbidden" ? DAY : 3600_000;
    if (code === "other") console.error("[gsc] sync", projectId, (e as Error).message);
    await finish({ status: code === "reauth" ? "reauth" : "error", lastError: String((e as Error)?.message ?? e).slice(0, 400), nextSyncAt: new Date(Date.now() + wait) });
  }
  return true;
}

/** Sync in the background, for requests that should not wait for Google. */
export function startSync(projectId: number) {
  void syncProject(projectId).catch((e) => console.error("[gsc] sync", projectId, e));
}

export async function syncDue(limit = 10) {
  const due = await db().select({ id: schema.gscLinks.projectId }).from(schema.gscLinks)
    .innerJoin(schema.projects, eq(schema.projects.id, schema.gscLinks.projectId))
    .innerJoin(schema.users, eq(schema.users.id, schema.projects.userId))
    .where(and(or(isNull(schema.gscLinks.nextSyncAt), lte(schema.gscLinks.nextSyncAt, new Date())), isNull(schema.users.suspendedAt)))
    .orderBy(asc(schema.gscLinks.nextSyncAt)).limit(limit);
  for (const { id } of due) await syncProject(id);
}

const rangeKey = (r: Range) => `${r.from}_${r.to}_${r.prevFrom}`;

/** Report for one pair of date ranges, from the cache only. */
export async function cachedReport(projectId: number, r: Range): Promise<Report | null> {
  const [hit] = await db().select({ data: schema.gscReports.data }).from(schema.gscReports)
    .where(and(eq(schema.gscReports.projectId, projectId), eq(schema.gscReports.rangeKey, rangeKey(r)))).limit(1);
  return hit ? parseJson<Report | null>(hit.data, null) : null;
}

/** Report for one pair of date ranges, fetched from Google when it is not cached yet. */
export async function getReport(link: GscLink, r: Range): Promise<Report> {
  const hit = await cachedReport(link.projectId, r);
  if (hit) return hit;
  const host = await hostOf(link);
  const q = (dims: string[], limit: number, before = false) =>
    searchAnalytics(link.accountId, link.siteUrl, { from: before ? r.prevFrom : r.from, to: before ? r.prevTo : r.to, dims, limit, host });
  const [qn, qb, pn, pb, pairs, cn, cb, dn, dbf] = await Promise.all([
    q(["query"], 10_000), q(["query"], 10_000, true), q(["page"], 5000), q(["page"], 5000, true), q(["query", "page"], 10_000),
    q(["country"], 250), q(["country"], 250, true), q(["device"], 10), q(["device"], 10, true),
  ]);
  const report: Report = {
    queries: merge(qn, qb, 2000), pages: merge(pn, pb, 1000),
    pairs: pairs.sort((a, b) => b.clicks - a.clicks || b.impressions - a.impressions).slice(0, 4000).map((x) => ({ q: x.keys[0], u: x.keys[1], c: x.clicks, i: x.impressions, p: Math.round(x.position * 10) / 10 })),
    countries: merge(cn, cb, 50), devices: merge(dn, dbf, 10),
    buckets: { now: positionBuckets(qn), before: positionBuckets(qb) }, queryCount: [qn.length, qb.length],
  };
  const data = JSON.stringify(report), createdAt = new Date();
  await db().insert(schema.gscReports).values({ projectId: link.projectId, rangeKey: rangeKey(r), data, createdAt }).onDuplicateKeyUpdate({ set: { data, createdAt } });
  return report;
}
