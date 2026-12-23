import crypto from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { config } from "@/lib/config";
import { ownedProject } from "@/lib/queries";
import { authUrl, connectAccount, listSites, matchSites } from "@/lib/gsc/google";
import { logActivity } from "@/lib/activity";
import { linkProject, startSync } from "@/lib/gsc/sync";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Google sends the customer back here with a one-time code. */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const user = await currentUser();
  if (!user) return NextResponse.redirect(`${config.appUrl}/login`);
  const [nonce, projectId, userId, retry] = ((await cookies()).get("sk_gsc")?.value ?? "").split(".");
  const p = await ownedProject(user, Number(projectId));
  const back = (params: string) => {
    const res = NextResponse.redirect(`${config.appUrl}/app${p ? `/projects/${p.id}?tab=search${params}` : ""}`);
    res.cookies.set("sk_gsc", "", { path: "/api/google", maxAge: 0 });
    return res;
  };
  const err = (m: string) => back(`&error=${encodeURIComponent(m)}`);
  const state = Buffer.from(q.get("state") ?? "");
  const expected = Buffer.from(nonce ?? "");
  if (!nonce || !p || p.userId !== user.id || userId !== String(user.id) || state.length !== expected.length || !crypto.timingSafeEqual(state, expected)) {
    return err("The Google sign-in expired. Please connect again.");
  }
  if (q.get("error")) return err(q.get("error") === "access_denied" ? "Google access was not allowed, so nothing was connected." : "Google sign-in failed. Please try again.");
  try {
    const account = await connectAccount(user.id, q.get("code") ?? "", retry ? Buffer.from(retry, "base64url").toString("utf8") : "");
    if ("retryEmail" in account) {
      const next = crypto.randomBytes(24).toString("base64url");
      const res = NextResponse.redirect((await authUrl(next, account.retryEmail))!);
      res.cookies.set("sk_gsc", `${next}.${p.id}.${user.id}.${Buffer.from(account.retryEmail).toString("base64url")}`, { httpOnly: true, sameSite: "lax", secure: config.isProd, path: "/api/google", maxAge: 900 });
      return res;
    }
    const accountId = account.id;
    const matches = matchSites(await listSites(accountId), p.domain);
    // One clear choice: link it. Otherwise the tab lists the options (or explains that none match).
    if (matches.length === 1 || matches[0] === `sc-domain:${p.domain}`) {
      await linkProject(p.id, accountId, matches[0]);
      await logActivity(user.id, { icon: "SearchCheck", title: `Search Console connected to ${p.name}`, link: `/app/projects/${p.id}?tab=search`, projectId: p.id });
      startSync(p.id);
    }
    return back("");
  } catch (e) {
    return err(String((e as Error)?.message ?? e).slice(0, 250));
  }
}
