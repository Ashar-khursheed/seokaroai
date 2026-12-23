"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db, parseJson, schema } from "@/lib/db";
import { rateLimit, requireUser } from "@/lib/auth";
import { ownedProject } from "@/lib/queries";
import { inspectIndex, listSites, matchSites, type IndexStatus } from "@/lib/gsc/google";
import { logActivity } from "@/lib/activity";
import { buildFocus } from "@/lib/gsc/fix";
import { canFix, isIndexProblem, INDEX_PROBLEMS, MAX_PAGES } from "@/lib/gsc/index-problems";
import { indexReport, lookAtPages, startIndexCheck, toFix } from "@/lib/gsc/indexing";
import { resolveRange } from "@/lib/gsc/insights";
import { getReport, gscDaily, gscLink, linkProject, startSync, unlinkProject } from "@/lib/gsc/sync";
import { isCms, ownedConnector } from "@/lib/connectors";
import { runBlocked } from "@/lib/usage";
import { createRun } from "@/lib/runs";
import type { FormState } from "@/components/client";

/** The website, only for its owner: an admin viewing it must not use the customer's Google access. */
async function mine(fd: FormData) {
  const user = await requireUser();
  const p = await ownedProject(user, Number(fd.get("projectId")));
  if (!p || p.userId !== user.id) redirect("/app");
  return { user, p };
}

const fail = (id: number, m: string): never => redirect(`/app/projects/${id}?tab=search&error=${encodeURIComponent(m)}`);

export async function linkSite(fd: FormData) {
  const { user, p } = await mine(fd);
  const [accountId, siteUrl] = String(fd.get("site") ?? "").split("|", 2);
  const [acc] = await db().select().from(schema.googleAccounts).where(and(eq(schema.googleAccounts.id, Number(accountId) || 0), eq(schema.googleAccounts.userId, user.id))).limit(1);
  let problem = acc ? "" : "Choose a property.";
  if (acc) {
    try {
      if (!matchSites(await listSites(acc.id), p.domain).includes(siteUrl)) problem = "That property does not cover this website.";
    } catch (e) { problem = (e as Error).message; }
  }
  if (problem) fail(p.id, problem);
  await linkProject(p.id, acc.id, siteUrl);
  await logActivity(user.id, { icon: "SearchCheck", title: `Search Console connected to ${p.name}`, link: `/app/projects/${p.id}?tab=search`, projectId: p.id });
  startSync(p.id);
  redirect(`/app/projects/${p.id}?tab=search`);
}

export async function syncGsc(fd: FormData) {
  const { user, p } = await mine(fd);
  if (!rateLimit(`gsc-sync:${user.id}`, 10, 600)) fail(p.id, "Please wait a few minutes before syncing again.");
  startSync(p.id);
  await new Promise((r) => setTimeout(r, 300)); // let the status change to "syncing" before the page redraws
  revalidatePath(`/app/projects/${p.id}`);
}

export async function disconnectGsc(fd: FormData) {
  const { p } = await mine(fd);
  await unlinkProject(p.id);
  await logActivity(p.userId, { icon: "Trash2", title: `Search Console disconnected from ${p.name}`, link: `/app/projects/${p.id}?tab=search`, projectId: p.id });
  redirect(`/app/projects/${p.id}?tab=search`);
}

/** Start an AI fix for one page. The browser names the page and keyword; the numbers come from our copy of the report. */
export async function startGscFix(_: FormState, fd: FormData): Promise<FormState> {
  const { user, p } = await mine(fd);
  const s = (k: string, max = 2000) => String(fd.get(k) ?? "").trim().slice(0, max);
  const link = await gscLink(p.id);
  const last = (await gscDaily(p.id)).at(-1)?.day;
  if (!link || !last) return { error: "Connect Search Console first." };
  const c = await ownedConnector(user, Number(fd.get("connectorId")));
  if (!c || c.projectId !== p.id || c.kind === "local") return { error: "Choose a connection for this website." };
  if (c.status !== "ok") return { error: "This connection's last test failed. Test it again in Connect & Fix first." };
  const range = resolveRange({ range: s("range"), from: s("from"), to: s("to"), compare: s("compare") }, last);
  let focus;
  try { focus = buildFocus(await getReport(link, range), range, s("problem"), s("page"), s("query")); }
  catch (e) { return { error: `Google's data could not be read. ${(e as Error).message}` }; }
  if (!focus) return { error: "This page and keyword are not in Google's data for this period. Go back and choose another." };
  const blocked = await runBlocked(user, "fix");
  if (blocked) return { error: blocked };
  if (!rateLimit(`fix:${user.id}`, 4, 600)) return { error: "Please wait a few minutes before starting another fix." };
  const id = await createRun({
    userId: user.id, projectId: p.id, kind: "fix", title: `${p.name} · Search Console fix for ${new URL(focus.page).pathname}`,
    input: { projectId: p.id, connectorId: c.id, instructions: s("instructions", 1000), gsc: focus },
  });
  redirect(`/app/runs/${encodeURIComponent(id)}`);
}

/** Check every page's place in Google's index now. */
export async function checkIndexing(fd: FormData) {
  const { user, p } = await mine(fd);
  const at = `/app/projects/${p.id}?tab=search&view=indexing`;
  if (!(await gscLink(p.id)) || !rateLimit(`gsc-index:${user.id}`, 6, 3600)) redirect(`${at}&error=${encodeURIComponent("Please wait a little before checking again.")}`);
  startIndexCheck(p.id);
  await new Promise((r) => setTimeout(r, 400)); // let the check start before the page redraws
  redirect(at);
}

/** Ask Google again about the pages of one fix. */
export async function recheckFix(fd: FormData) {
  const { user, p } = await mine(fd);
  const id = String(fd.get("runId") ?? "").slice(0, 100);
  const [run] = await db().select().from(schema.runs).where(and(eq(schema.runs.id, id), eq(schema.runs.projectId, p.id))).limit(1);
  const focus = run && parseJson<{ index?: { pages: { u: string }[] } }>(run.input, {}).index;
  if (focus && rateLimit(`gsc-index:${user.id}`, 6, 3600)) {
    startIndexCheck(p.id, focus.pages.map((x) => x.u));
    await new Promise((r) => setTimeout(r, 400));
  }
  revalidatePath(`/app/runs/${id}`);
}

/** Start an AI fix for one indexing problem. The browser names the problem; the pages come from our last check. */
export async function startIndexFix(_: FormState, fd: FormData): Promise<FormState> {
  const { user, p } = await mine(fd);
  const problem = String(fd.get("problem") ?? "");
  const { report } = await indexReport(p.id);
  if (!isIndexProblem(problem) || !report) return { error: "Check your pages first." };
  const c = await ownedConnector(user, Number(fd.get("connectorId")));
  if (!c || c.projectId !== p.id || c.kind === "local") return { error: "Choose a connection for this website." };
  if (c.status !== "ok") return { error: "This connection's last test failed. Test it again in Connect & Fix first." };
  const all = toFix(report, problem);
  if (problem === "sitemap" ? !report.sitemap.problem : !all.length) return { error: "This problem is no longer there. Go back and check your pages again." };
  if (!canFix(c.kind, problem, all.map((x) => x.u))) return { error: `${c.name} cannot change this. Use a GitHub connection, or follow the steps by hand.` };
  const mineOnly = c.kind === "shopify" ? all.filter((x) => /\/products\//.test(x.u)) : all;
  const pages = mineOnly.slice(0, isCms(c.kind) ? MAX_PAGES.cms : MAX_PAGES.code);
  const blocked = await runBlocked(user, "fix");
  if (blocked) return { error: blocked };
  if (!rateLimit(`fix:${user.id}`, 4, 600)) return { error: "Please wait a few minutes before starting another fix." };
  // The live pages may have changed since the last check.
  const live = await lookAtPages(p, pages.map((x) => x.u));
  const id = await createRun({
    userId: user.id, projectId: p.id, kind: "fix", title: `${p.name} · Indexing fix: ${INDEX_PROBLEMS[problem][0]}`,
    input: { projectId: p.id, connectorId: c.id, instructions: String(fd.get("instructions") ?? "").trim().slice(0, 1000), index: { problem, pages: pages.map((x, i) => ({ ...x, live: live[i] })), sitemap: report.sitemap } },
  });
  redirect(`/app/runs/${encodeURIComponent(id)}`);
}

export interface InspectState { error?: string; url?: string; result?: IndexStatus }

export async function inspectUrl(_: InspectState, fd: FormData): Promise<InspectState> {
  const { user, p } = await mine(fd);
  const link = await gscLink(p.id);
  if (!link) return { error: "Connect Search Console first." };
  let url: string;
  try { url = new URL(String(fd.get("url") ?? "").trim().slice(0, 1000), p.url).toString(); } catch { return { error: "Enter a page address." }; }
  if (!rateLimit(`gsc-inspect:${user.id}`, 20, 600)) return { error: "Please wait a few minutes before checking more pages.", url };
  try { return { url, result: await inspectIndex(link.accountId, link.siteUrl, url) }; }
  catch (e) { return { error: (e as Error).message, url }; }
}
