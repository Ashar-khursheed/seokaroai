import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { currentUser, rateLimit } from "@/lib/auth";
import { config } from "@/lib/config";
import { ownedProject } from "@/lib/queries";
import { authUrl } from "@/lib/gsc/google";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Start the Google consent flow for one website. */
export async function GET(req: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.redirect(`${config.appUrl}/login`);
  const p = await ownedProject(user, Number(new URL(req.url).searchParams.get("project")));
  if (!p || p.userId !== user.id) return NextResponse.redirect(`${config.appUrl}/app`);
  const back = (m: string) => NextResponse.redirect(`${config.appUrl}/app/projects/${p.id}?tab=search&error=${encodeURIComponent(m)}`);
  if (!rateLimit(`gsc-connect:${user.id}`, 15, 600)) return back("Too many attempts. Wait a few minutes.");
  const nonce = crypto.randomBytes(24).toString("base64url");
  const url = await authUrl(nonce);
  if (!url) return back("Search Console is not set up on this server yet.");
  const res = NextResponse.redirect(url);
  res.cookies.set("sk_gsc", `${nonce}.${p.id}.${user.id}`, { httpOnly: true, sameSite: "lax", secure: config.isProd, path: "/api/google", maxAge: 900 });
  return res;
}
