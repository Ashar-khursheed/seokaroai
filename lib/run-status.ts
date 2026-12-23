import fs from "node:fs";
import path from "node:path";
import { and, desc, eq, gte } from "drizzle-orm";
import { db, parseJson, schema } from "@/lib/db";
import { runFolder } from "@/lib/files";
import type { Run } from "@/lib/db/schema";
import type { RunEvent } from "@/lib/runs";

/** What a customer sees of a run: steps, time left and plain messages. Cost, models and raw logs stay with admins. */

const INTERNAL = /\$\s?\d|spend cap|openai|anthropic|claude|api[_ -]?key|error_|audit-data|stopped after|failed query|ECONN|ETIMEDOUT|ENOENT|EPERM|quota/i;

export function publicError(error: string | null): string | null {
  return error && INTERNAL.test(error) ? "This stopped before it was finished. It does not count towards your monthly limit. Please try again, and contact support if it happens twice." : error;
}

/** Only what the agent board needs: who is active and which report files exist. */
export function publicEvent(e: RunEvent): RunEvent {
  return { t: e.t, kind: e.kind, agent: e.agent, text: /^(Wrote |Agent finished)/.test(e.text) ? e.text : "" };
}

export interface RunProgress { status: string; elapsed: number; estimate: number; steps: string[]; current: number; detail: string; resumed: boolean }

const isCmsFix = (r: { kind: string; summary: string | null }) => r.kind === "fix" && /"connector":"(wordpress|shopify)"/.test(r.summary ?? "");

const g = globalThis as unknown as { __skEta?: Map<string, { at: number; sec: number }> };
const cache = (g.__skEta ??= new Map());

/** Median time of recent finished runs of the same kind, or a sensible start value while there are too few. */
async function estimateSeconds(kind: string, cms: boolean): Promise<number> {
  const key = `${kind}:${cms}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < 600_000) return hit.sec;
  const rows = await db().select({ kind: schema.runs.kind, summary: schema.runs.summary, a: schema.runs.startedAt, b: schema.runs.finishedAt }).from(schema.runs)
    .where(and(eq(schema.runs.kind, kind), eq(schema.runs.status, "done"), gte(schema.runs.createdAt, new Date(Date.now() - 90 * 864e5)))).orderBy(desc(schema.runs.createdAt)).limit(30);
  const secs = rows.filter((r) => r.a && r.b && isCmsFix(r) === cms).map((r) => (r.b!.getTime() - r.a!.getTime()) / 1000).sort((x, y) => x - y);
  const start = { quick: 90, deep: 720, keyword: 360, fix: cms ? 45 : 360 }[kind] ?? 180;
  const sec = Math.round(Math.max(20, secs.length >= 3 ? secs[Math.floor(secs.length / 2)] : start));
  cache.set(key, { at: Date.now(), sec });
  return sec;
}

export async function runProgress(run: Run): Promise<RunProgress> {
  const dir = runFolder(run.id);
  const has = (f: string) => fs.existsSync(path.join(dir, f));
  let cms = false;
  let texts: string[] = [];
  if (run.kind === "fix") {
    const [c] = await db().select({ kind: schema.connectors.kind }).from(schema.connectors).where(eq(schema.connectors.id, parseJson<{ connectorId?: number }>(run.input, {}).connectorId ?? 0)).limit(1);
    cms = c?.kind === "wordpress" || c?.kind === "shopify";
  }
  if (run.kind === "quick" || run.kind === "fix") {
    try { texts = fs.readFileSync(path.join(dir, "events.jsonl"), "utf8").split("\n").filter(Boolean).map((l) => (JSON.parse(l) as RunEvent).text); } catch { /* not started */ }
  }
  const said = (re: RegExp) => texts.some((t) => re.test(t));
  const pages = texts.map((t) => /^Checked (\d+)\/(\d+) pages/.exec(t)).filter(Boolean).pop();
  // [step, whether it has been reached]
  const steps: [string, boolean][] =
    run.kind === "quick" ? [["Checking security, sitemaps and speed", true], ["Checking your pages one by one", said(/^Running \d+ on-page/)], ["Working out your score", !!pages && pages[1] === pages[2]]]
    : run.kind === "keyword" ? [["Finding who ranks for this keyword", true], ["Reading the top pages and yours", has("serp.json")], ["Writing your recommendations", has("comparison.json")], ["Finishing your report", has("REPORT.md")]]
    : run.kind === "deep" ? [["Getting to know your business", true], ["Specialists are checking your website", has("CONTEXT.md") || has("findings")], ["Studying your competitors", has("findings/competitors.md") || has("flows")], ["Writing your report and action plan", has("audit-data.json")]]
    : cms ? [["Reading your page content", true], ["Writing better titles and descriptions", said(/^AI is drafting/)], ["Getting the changes ready for you", said(/ready for (your )?review/)]]
    : [["Reading your website's code", true], ["Improving your pages", said(/^Code ready/)], ["Getting the changes ready for you", has("FIX-SUMMARY.md")]];
  let current = 0;
  steps.forEach(([, reached], i) => { if (reached) current = i; });
  return {
    resumed: !!parseJson<{ resume?: { n: number } }>(run.summary, {}).resume?.n,
    status: run.status, estimate: await estimateSeconds(run.kind, cms), steps: steps.map(([s]) => s), current,
    elapsed: run.status === "running" && run.startedAt ? Math.max(0, Math.round((Date.now() - run.startedAt.getTime()) / 1000)) : 0,
    detail: pages && current === 1 ? `${pages[1]} of ${pages[2]} pages checked` : "",
  };
}
