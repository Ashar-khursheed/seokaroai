"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { rateLimit, requireUser } from "@/lib/auth";
import { ownedProject } from "@/lib/queries";
import { inspectIndex, listSites, matchSites, type IndexStatus } from "@/lib/gsc/google";
import { logActivity } from "@/lib/activity";
import { buildFocus } from "@/lib/gsc/fix";
import { resolveRange } from "@/lib/gsc/insights";
import { getReport, gscDaily, gscLink, linkProject, startSync, unlinkProject } from "@/lib/gsc/sync";
import { ownedConnector } from "@/lib/connectors";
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
