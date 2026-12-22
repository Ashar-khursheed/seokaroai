/** Pure calculations on Search Console data: date ranges, period comparison and findings. No I/O. */

export interface Metrics { clicks: number; impressions: number; ctr: number; position: number | null }
export interface DayRow { day: string; clicks: number; impressions: number; position: number }

/** One keyword, page, country or device in both periods. c/i/p = now, pc/pi/pp = the period before; p is null when it did not appear. */
export interface Row { k: string; c: number; i: number; p: number | null; pc: number; pi: number; pp: number | null }
export interface Pair { q: string; u: string; c: number; i: number; p: number }
export interface Buckets { now: number[]; before: number[] }
export interface Report { queries: Row[]; pages: Row[]; pairs: Pair[]; countries: Row[]; devices: Row[]; buckets: Buckets; queryCount: [number, number] }

export interface Range { from: string; to: string; prevFrom: string; prevTo: string; days: number; preset: string; compare: "prev" | "year" }

/** Google keeps 16 months. */
export const HISTORY_DAYS = 486;
export const PRESETS = ["7", "28", "90", "180"];
export const BUCKET_LABELS = ["1–3", "4–10", "11–20", "21–50", "51+"];

export const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
export const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 864e5);
const validDay = (s?: string): s is string => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`)) && addDays(s, 0) === s;

/** Turn the page's filters into two date ranges. `last` is the newest day Google has final data for. */
export function resolveRange(o: { range?: string; from?: string; to?: string; compare?: string }, last: string): Range {
  const oldest = addDays(last, -(HISTORY_DAYS - 4));
  let to = last, from = addDays(last, -27), preset = "28";
  if (o.range === "custom" && validDay(o.from) && validDay(o.to) && o.from <= o.to && o.from <= last && o.to >= oldest) {
    preset = "custom";
    to = o.to > last ? last : o.to;
    from = o.from < oldest ? oldest : o.from;
  } else if (PRESETS.includes(o.range ?? "")) {
    preset = o.range!;
    from = addDays(last, 1 - Number(preset));
  }
  const days = daysBetween(from, to) + 1;
  // 364 days keeps the weekdays aligned. Only offered while Google still has that data.
  if (o.compare === "year" && addDays(from, -364) >= oldest) return { from, to, prevFrom: addDays(from, -364), prevTo: addDays(to, -364), days, preset, compare: "year" };
  return { from, to, prevFrom: addDays(from, -days), prevTo: addDays(from, -1), days, preset, compare: "prev" };
}

export function totals(rows: DayRow[], from: string, to: string): Metrics {
  let clicks = 0, impressions = 0, weighted = 0;
  for (const r of rows) if (r.day >= from && r.day <= to) { clicks += r.clicks; impressions += r.impressions; weighted += r.position * r.impressions; }
  return { clicks, impressions, ctr: impressions ? clicks / impressions : 0, position: impressions ? weighted / impressions : null };
}

/** One entry per day; days Google returned nothing for are zeros (position null). */
export function series(rows: DayRow[], from: string, to: string): (Metrics & { day: string })[] {
  const by = new Map(rows.map((r) => [r.day, r]));
  return Array.from({ length: daysBetween(from, to) + 1 }, (_, n) => {
    const day = addDays(from, n);
    const r = by.get(day);
    return { day, clicks: r?.clicks ?? 0, impressions: r?.impressions ?? 0, ctr: r?.impressions ? r.clicks / r.impressions : 0, position: r?.impressions ? r.position : null };
  });
}

type ApiRow = { keys: string[]; clicks: number; impressions: number; position: number };
const r1 = (n: number) => Math.round(n * 10) / 10;

/** Join both periods by key, biggest first. */
export function merge(now: ApiRow[], before: ApiRow[], max: number): Row[] {
  const m = new Map<string, Row>();
  for (const r of now) m.set(r.keys[0], { k: r.keys[0], c: r.clicks, i: r.impressions, p: r1(r.position), pc: 0, pi: 0, pp: null });
  for (const r of before) {
    const x = m.get(r.keys[0]) ?? { k: r.keys[0], c: 0, i: 0, p: null, pc: 0, pi: 0, pp: null };
    x.pc = r.clicks; x.pi = r.impressions; x.pp = r1(r.position);
    m.set(r.keys[0], x);
  }
  return [...m.values()].sort((a, b) => Math.max(b.c, b.pc) - Math.max(a.c, a.pc) || Math.max(b.i, b.pi) - Math.max(a.i, a.pi)).slice(0, max);
}

export function positionBuckets(rows: ApiRow[]): number[] {
  const out = [0, 0, 0, 0, 0];
  for (const { position: p } of rows) out[p < 3.5 ? 0 : p < 10.5 ? 1 : p < 20.5 ? 2 : p < 50.5 ? 3 : 4]++;
  return out;
}

/** Percentage change, or null when there is nothing to compare with. */
export const change = (now: number, before: number): number | null => (before ? ((now - before) / before) * 100 : null);

const byImpact = (a: Row, b: Row) => Math.abs(b.c - b.pc) - Math.abs(a.c - a.pc) || Math.abs(b.i - b.pi) - Math.abs(a.i - a.pi);
const moved = (r: Row) => Math.sign(r.c - r.pc) || Math.sign(r.i - r.pi);

export interface Conflict { query: string; impressions: number; pages: Pair[] }

export interface Insights {
  winners: Row[]; losers: Row[]; pageWinners: Row[]; pageLosers: Row[];
  strikingDistance: Row[]; lowCtr: Row[]; pageOneCtr: number;
  conflicts: Conflict[]; decliningPages: Row[];
}

export function insights(r: Report): Insights {
  const { queries, pages } = r;
  const up = (rows: Row[]) => rows.filter((x) => moved(x) > 0).sort(byImpact).slice(0, 10);
  const down = (rows: Row[]) => rows.filter((x) => moved(x) < 0).sort(byImpact).slice(0, 10);

  const pageOne = queries.filter((q) => q.p != null && q.p < 10.5);
  const imp = pageOne.reduce((s, q) => s + q.i, 0);
  const pageOneCtr = imp ? pageOne.reduce((s, q) => s + q.c, 0) / imp : 0;

  // Several pages sharing one keyword: each must hold a real share of the impressions, or it is noise.
  const byQuery = new Map<string, Pair[]>();
  for (const p of r.pairs) byQuery.set(p.q, [...(byQuery.get(p.q) ?? []), p]);
  const conflicts: Conflict[] = [];
  for (const [query, list] of byQuery) {
    const total = list.reduce((s, p) => s + p.i, 0);
    // The same page with a #fragment is not a second page.
    const urls = new Map<string, Pair>();
    for (const p of list) {
      const u = p.u.split("#")[0], x = urls.get(u);
      if (!x || p.i > x.i) urls.set(u, { ...p, u });
    }
    const strong = [...urls.values()].filter((p) => p.i >= 10 && p.i >= total * 0.15).sort((a, b) => b.i - a.i);
    if (strong.length > 1) conflicts.push({ query, impressions: total, pages: strong.slice(0, 5) });
  }

  return {
    winners: up(queries), losers: down(queries), pageWinners: up(pages), pageLosers: down(pages),
    strikingDistance: queries.filter((q) => q.p != null && q.p >= 3.5 && q.p < 20.5 && q.i >= 10).sort((a, b) => b.i - a.i).slice(0, 25),
    lowCtr: pageOne.filter((q) => q.i >= 50 && q.c / q.i < pageOneCtr / 2).sort((a, b) => b.i - a.i).slice(0, 25),
    pageOneCtr,
    conflicts: conflicts.sort((a, b) => b.impressions - a.impressions).slice(0, 25),
    decliningPages: pages.filter((p) => (p.pc - p.c >= 5 && p.c < p.pc * 0.8) || (p.pi - p.i >= 50 && p.i < p.pi * 0.7)).sort(byImpact).slice(0, 25),
  };
}

/** The page that explains most of a rise or fall, when one page explains at least a quarter of it. */
export function mainCause(pages: Row[], metric: "clicks" | "impressions", diff: number): { page: string; diff: number } | null {
  const d = (r: Row) => (metric === "clicks" ? r.c - r.pc : r.i - r.pi);
  const top = pages.filter((p) => Math.sign(d(p)) === Math.sign(diff)).sort((a, b) => Math.abs(d(b)) - Math.abs(d(a)))[0];
  return top && diff && Math.abs(d(top)) >= Math.abs(diff) * 0.25 ? { page: top.k, diff: d(top) } : null;
}
