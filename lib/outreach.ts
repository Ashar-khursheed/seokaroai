import crypto from "node:crypto";
import { and, eq, like, lt } from "drizzle-orm";
import { db, parseJson, schema } from "@/lib/db";
import type { OutreachItem, Project } from "@/lib/db/schema";
import { ensureAddonTables } from "@/lib/addons";
import { complete } from "@/lib/ai/complete";
import { rankTrackingAvailable, serpSearch } from "@/lib/engine/ranks";
import { findThreadsWithAi } from "@/lib/ai/thread-search";

/**
 * Finds real Reddit posts and Quora questions for a keyword. Google (DataForSEO) and the free Reddit
 * searches run first; OpenAI's web search fills up what they miss. A source that fails is reported, never
 * shown as "nothing found". Results are kept for a day, so repeating a search costs nothing.
 */

export type Platform = "reddit" | "quora";
export interface Thread { platform: Platform; title: string; url: string; community: string; snippet: string }

const PER_KEYWORD = 10;
/** Below this many results on a platform the paid AI search helps out. */
const ENOUGH = 5;
const DAY = 864e5;

// ------------------------------------------------------------------ addresses
/** One address per thread, whatever language, comment or tracking part it came with. Null when it is not a post or question. */
export function threadUrl(raw: string): { platform: Platform; url: string; community: string; key: string } | null {
  let u: URL;
  try { u = new URL(raw); } catch { return null; }
  const host = u.hostname.toLowerCase();
  if (host === "reddit.com" || host.endsWith(".reddit.com")) {
    const m = /^\/r\/([\w-]+)\/comments\/([a-z0-9]+)(?:\/([^/]+))?/i.exec(u.pathname);
    return m && { platform: "reddit", url: `https://www.reddit.com/r/${m[1]}/comments/${m[2]}/${m[3] ? `${m[3]}/` : ""}`.slice(0, 690), community: `r/${m[1]}`, key: `reddit:${m[2].toLowerCase()}` };
  }
  if (host === "quora.com" || /^([a-z]{2}|www)\.quora\.com$/.test(host)) {
    const slug = u.pathname.replace(/^\/unanswered\//, "/").split("/")[1] ?? "";
    // Questions are sentences; profiles, topics and help pages are not.
    if (/^(profile|topic|search|spaces?|about|careers|contact|press|login|answer)$/i.test(slug) || slug.split("-").length < 3) return null;
    return { platform: "quora", url: `https://${host === "quora.com" ? "www.quora.com" : host}/${slug}`.slice(0, 690), community: "Quora", key: `quora:${slug.toLowerCase()}` };
  }
  return null;
}

const cleanTitle = (t: string) => t.replace(/\s*:\s*r\/\w+\s*$/i, "").replace(/\s*[-|–]\s*(Reddit|Quora)\s*$/i, "").replace(/^r\/\w+\s+on Reddit:\s*/i, "").replace(/\s+/g, " ").trim().slice(0, 290);

// ------------------------------------------------------------------ relevance
const STOP = new Set("a an and are as at be best by can do does for from how i in is it my of on or the to top vs what which who why with you your".split(" "));
const words = (t: string) => (t.toLowerCase().normalize("NFKD").match(/[\p{L}\p{N}]+/gu) ?? []).filter((w) => w.length > 1 && !STOP.has(w));
const stem = (w: string) => w.replace(/(ings?|ers?|ed|es|s)$/, "");

/** Free searches match loosely: at least half of the keyword's words must be in the post. */
export function relevant(keyword: string, text: string): boolean {
  const want = [...new Set(words(keyword).map(stem))], have = new Set(words(text).map(stem));
  return !want.length || want.filter((w) => have.has(w)).length >= Math.ceil(want.length / 2);
}

// ------------------------------------------------------------------ sources
async function viaGoogle(q: string, platform: Platform, country: string, language: string): Promise<Thread[]> {
  const site = platform === "reddit" ? "site:reddit.com" : "site:quora.com";
  const read = async (text: string) => (await serpSearch(`${site} ${text}`, country, language, 30)).flatMap((r): Thread[] => {
    const t = threadUrl(r.url);
    return t?.platform === platform ? [{ platform, title: cleanTitle(r.title || r.url), url: t.url, community: t.community, snippet: (r.description ?? "").slice(0, 500) }] : [];
  });
  const first = await read(q);
  // A long keyword finds little: search for its main words as well.
  const core = words(q).slice(0, 3).join(" ");
  return first.length >= 3 || !core || core === q.toLowerCase() ? first : [...first, ...(await read(core))];
}

const ago = (sec: number) => new Date(sec * 1000).toLocaleDateString("en-GB", { month: "short", year: "numeric", timeZone: "UTC" });

function fromPosts(rows: any[], q: string): Thread[] {
  return rows.flatMap((d): Thread[] => {
    if (!d?.title || !d.permalink || d.over_18 || d.removed_by_category || d.locked || d.archived) return [];
    const t = threadUrl(`https://www.reddit.com${d.permalink}`), body = String(d.selftext ?? "").replace(/\s+/g, " ").trim();
    if (!t || !relevant(q, `${d.title} ${body}`)) return [];
    const facts = [d.created_utc && ago(Number(d.created_utc)), typeof d.score === "number" && `${d.score} upvotes`, typeof d.num_comments === "number" && `${d.num_comments} comments`].filter(Boolean).join(" · ");
    return [{ platform: "reddit", title: cleanTitle(String(d.title)), url: t.url, community: t.community, snippet: `[${facts}] ${body}`.slice(0, 500) }];
  });
}

async function getJson(url: string): Promise<any> {
  const res = await fetch(url, { headers: { "User-Agent": "web:seokaroai:2.1", Accept: "application/json" }, signal: AbortSignal.timeout(9000), cache: "no-store" });
  if (!res.ok) throw new Error(`${new URL(url).hostname} answered ${res.status}`);
  return res.json();
}
const viaPullPush = async (q: string) => fromPosts((await getJson(`https://api.pullpush.io/reddit/search/submission/?q=${encodeURIComponent(q)}&size=25&sort=desc&sort_type=created_utc`))?.data ?? [], q);
const viaReddit = async (q: string) => fromPosts(((await getJson(`https://www.reddit.com/search.json?q=${encodeURIComponent(q)}&sort=relevance&t=year&limit=25&raw_json=1`))?.data?.children ?? []).map((c: any) => c?.data), q);

// ------------------------------------------------------------------ one keyword
interface Found { threads: Thread[]; /** Platforms where no source gave an answer. */ down: Platform[] }

async function searchKeyword(q: string, platforms: Platform[], country: string, language: string): Promise<Found> {
  const key = `outreach:${crypto.createHash("sha1").update([q.toLowerCase(), platforms.join(), country, language].join("|")).digest("hex")}`;
  const [hit] = await db().select().from(schema.appKv).where(eq(schema.appKv.k, key)).limit(1);
  if (hit && hit.updatedAt.getTime() > Date.now() - DAY) return { threads: parseJson<Thread[]>(hit.v, []), down: [] };

  const lists: Record<Platform, Thread[]> = { reddit: [], quora: [] };
  const answered = new Set<Platform>();
  const run = async (name: string, on: Platform[], job: () => Promise<Thread[]>) => {
    try { for (const t of await job()) lists[t.platform].push(t); on.forEach((p) => answered.add(p)); }
    catch (e) { console.error(`[outreach] ${name}`, String((e as Error)?.message ?? e).slice(0, 200)); }
  };
  const google = await rankTrackingAvailable();
  await Promise.all([
    ...(google ? platforms.map((p) => run(`google ${p}`, [p], () => viaGoogle(q, p, country, language))) : []),
    ...(platforms.includes("reddit") ? [run("pullpush", ["reddit"], () => viaPullPush(q)), run("reddit", ["reddit"], () => viaReddit(q))] : []),
  ]);
  const unique = (p: Platform) => [...new Map(lists[p].map((t) => [threadUrl(t.url)!.key, t] as const).reverse()).values()].reverse();
  const short = platforms.filter((p) => unique(p).length < ENOUGH);
  if (short.length) await run("ai search", short, () => findThreadsWithAi(q, short, country, language));

  const threads = platforms.flatMap((p) => unique(p).slice(0, PER_KEYWORD));
  const down = platforms.filter((p) => !answered.has(p));
  if (threads.length && !down.length) {
    const v = JSON.stringify(threads), updatedAt = new Date();
    if (Buffer.byteLength(v) < 60_000) await db().insert(schema.appKv).values({ k: key, v, updatedAt }).onDuplicateKeyUpdate({ set: { v, updatedAt } });
    await db().delete(schema.appKv).where(and(like(schema.appKv.k, "outreach:%"), lt(schema.appKv.updatedAt, new Date(Date.now() - DAY))));
  }
  return { threads, down };
}

export interface Discovery { added: number; alreadySaved: number; keywords: string[]; down: Platform[] }

/** Search up to three keywords (comma separated; empty = the website's tracked keywords) and save what is new. */
export async function discoverOutreach(project: Project, userId: number, topic = "", filter: "all" | Platform = "all"): Promise<Discovery> {
  await ensureAddonTables();
  let keywords = [...new Set(topic.split(/[,\n]/).map((x) => x.replace(/["\s]+/g, " ").trim()).filter(Boolean))].slice(0, 3);
  if (!keywords.length) keywords = (await db().select({ k: schema.keywords.keyword }).from(schema.keywords).where(eq(schema.keywords.projectId, project.id)).limit(3)).map((x) => x.k);
  if (!keywords.length) return { added: 0, alreadySaved: 0, keywords, down: [] };
  const platforms: Platform[] = filter === "all" ? ["reddit", "quora"] : [filter];
  const results = await Promise.all(keywords.map((q) => searchKeyword(q, platforms, project.country, project.language)));

  const existing = await db().select({ url: schema.outreachItems.url }).from(schema.outreachItems).where(and(eq(schema.outreachItems.userId, userId), eq(schema.outreachItems.projectId, project.id)));
  const seen = new Set(existing.map((e) => threadUrl(e.url)?.key ?? e.url));
  const fresh: Thread[] = [];
  let alreadySaved = 0;
  for (const t of results.flatMap((r) => r.threads)) {
    const key = threadUrl(t.url)!.key;
    if (seen.has(key)) { alreadySaved++; continue; }
    seen.add(key); fresh.push(t);
  }
  const now = new Date();
  if (fresh.length) await db().insert(schema.outreachItems).values(fresh.map((t) => ({ userId, projectId: project.id, ...t, community: t.community.slice(0, 140), snippet: t.snippet || null, status: "found", createdAt: now, updatedAt: now })));
  return { added: fresh.length, alreadySaved, keywords, down: platforms.filter((p) => results.some((r) => r.down.includes(p))) };
}

/**
 * Generate a helpful, non-spammy, human-sounding reply draft tailored to the actual Reddit post or Quora question.
 */
export async function draftOutreachReply(item: OutreachItem, project: Project): Promise<string> {
  const isReddit = item.platform === "reddit";
  const system = isReddit
    ? `You write helpful, authentic Reddit comments replying directly to a specific Reddit post. Rules:
- Address the OP's exact question or pain point first with 2-4 concrete, practical tips.
- Sound like a real human peer on Reddit (concise, zero marketing hype, no "Check out our amazing tool!").
- Mention ${project.name} (${project.url}) naturally at most ONCE as one relevant option with transparent disclosure (e.g. "full disclosure, I built/work on ${project.name}").
- Keep it 90-160 words. Return plain text only.`
    : `You write clear, authoritative Quora answers replying directly to a specific Quora question. Rules:
- Start with a direct 1-2 sentence answer, then 3-4 concise bullet points with real value.
- Mention ${project.name} (${project.url}) naturally as a helpful resource where relevant (never salesy).
- Keep it 140-220 words. Return plain text only.`;

  const prompt = `Platform: ${item.platform} (${item.community})
Post/Question title: ${item.title}
Post URL: ${item.url}
Post context/snippet: ${item.snippet || "(no extra body text)"}
My website/brand: ${project.name} — ${project.url} (${project.domain})

Write a genuinely helpful reply directly answering this post so I can review, edit, and post it myself.`;

  const res = await complete({ system, prompt, maxTokens: 700 });
  const draft = res.text.trim();
  await db()
    .update(schema.outreachItems)
    .set({ draftReply: draft, status: item.status === "found" ? "drafted" : item.status, updatedAt: new Date() })
    .where(eq(schema.outreachItems.id, item.id));
  return draft;
}
