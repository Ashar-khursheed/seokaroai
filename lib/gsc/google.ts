import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { config } from "@/lib/config";
import { decrypt, encrypt } from "@/lib/crypto";
import { googleOauth } from "@/lib/integrations";

/** Google OAuth and the read-only Search Console API. Nothing here can change a customer's property. */

export const GSC_SCOPE = "https://www.googleapis.com/auth/webmasters.readonly";
export const redirectUri = () => `${config.appUrl}/api/google/callback`;

/** reauth: the customer must connect again. forbidden: no access to the property. rate: try later. */
export class GscError extends Error {
  constructor(message: string, readonly code: "reauth" | "forbidden" | "rate" | "other" = "other") { super(message); }
}

/**
 * `retryEmail`: second try for a customer who left the Search Console box unticked. Asking for that one
 * permission alone makes Google show a plain Allow screen, without a box to miss.
 */
export async function authUrl(state: string, retryEmail?: string): Promise<string | null> {
  const o = await googleOauth();
  if (!o) return null;
  return `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
    client_id: o.clientId, redirect_uri: redirectUri(), response_type: "code", scope: retryEmail ? GSC_SCOPE : `openid email ${GSC_SCOPE}`,
    access_type: "offline", prompt: "consent", state, ...(retryEmail ? { login_hint: retryEmail } : {}),
  })}`;
}

interface TokenReply { access_token?: string; refresh_token?: string; expires_in?: number; scope?: string; id_token?: string; error?: string; error_description?: string }

async function tokenRequest(params: Record<string, string>): Promise<TokenReply> {
  const o = await googleOauth();
  if (!o) throw new GscError("Google sign-in is not set up on this server.");
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", signal: AbortSignal.timeout(20_000), cache: "no-store",
    body: new URLSearchParams({ client_id: o.clientId, client_secret: o.clientSecret, ...params }),
  });
  const data = (await res.json().catch(() => ({}))) as TokenReply;
  if (!res.ok) throw new GscError(data.error_description || data.error || `Google sign-in failed (${res.status}).`, data.error === "invalid_grant" ? "reauth" : "other");
  return data;
}

/** Finish the OAuth flow: store (or refresh) the Google account. `retryEmail` in the answer means the Search Console box was left unticked. */
export async function connectAccount(userId: number, code: string, knownEmail = ""): Promise<{ id: number } | { retryEmail: string }> {
  const t = await tokenRequest({ grant_type: "authorization_code", code, redirect_uri: redirectUri() });
  // Received directly from Google over TLS, so the signature does not need checking.
  let email = knownEmail;
  if (!email) try { email = String(JSON.parse(Buffer.from(t.id_token!.split(".")[1], "base64url").toString("utf8")).email ?? "").toLowerCase(); } catch { /* handled below */ }
  if (!t.scope?.split(" ").includes(GSC_SCOPE)) {
    if (email && !knownEmail) return { retryEmail: email };
    throw new GscError("Search Console access was not allowed. Connect again and tick the Search Console box on Google's screen.");
  }
  if (!t.refresh_token) throw new GscError("Google did not return a long-term token. Please connect again.");
  if (!email) throw new GscError("Google did not share the account's email address. Please connect again.");
  const now = new Date();
  const refreshToken = encrypt(t.refresh_token);
  await db().insert(schema.googleAccounts).values({ userId, email: email.slice(0, 255), refreshToken, status: "ok", createdAt: now, updatedAt: now })
    .onDuplicateKeyUpdate({ set: { refreshToken, status: "ok", updatedAt: now } });
  const rows = await db().select().from(schema.googleAccounts).where(eq(schema.googleAccounts.userId, userId));
  const id = rows.find((r) => r.email.toLowerCase() === email)!.id;
  tokens.delete(id);
  return { id };
}

const g = globalThis as unknown as { __skGscTokens?: Map<number, { token: string; exp: number }> };
const tokens = (g.__skGscTokens ??= new Map());

async function accessToken(accountId: number): Promise<string> {
  const hit = tokens.get(accountId);
  if (hit && hit.exp > Date.now()) return hit.token;
  const [acc] = await db().select().from(schema.googleAccounts).where(eq(schema.googleAccounts.id, accountId)).limit(1);
  if (!acc) throw new GscError("The Google account is no longer connected.", "reauth");
  try {
    const t = await tokenRequest({ grant_type: "refresh_token", refresh_token: decrypt(acc.refreshToken) });
    tokens.set(accountId, { token: t.access_token!, exp: Date.now() + ((t.expires_in ?? 3600) - 120) * 1000 });
    return t.access_token!;
  } catch (e) {
    if (e instanceof GscError && e.code === "reauth") {
      await db().update(schema.googleAccounts).set({ status: "revoked", updatedAt: new Date() }).where(eq(schema.googleAccounts.id, accountId));
      throw new GscError("Google access has expired or was removed. Connect Search Console again.", "reauth");
    }
    throw e;
  }
}

async function api<T>(accountId: number, url: string, body?: unknown): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, {
      method: body ? "POST" : "GET", cache: "no-store", signal: AbortSignal.timeout(45_000),
      headers: { Authorization: `Bearer ${await accessToken(accountId)}`, ...(body ? { "Content-Type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (res.ok) return (await res.json()) as T;
    if (res.status === 401 && attempt === 0) { tokens.delete(accountId); continue; }
    const err = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
    const msg = (err?.error?.message ?? `Google answered ${res.status}.`).slice(0, 300);
    if (res.status === 429 || /quota|rate limit/i.test(msg)) throw new GscError("Google's request limit was reached. Try again in a few minutes.", "rate");
    if (res.status >= 500 && attempt === 0) { await new Promise((r) => setTimeout(r, 1500)); continue; }
    throw new GscError(msg, res.status === 401 ? "reauth" : res.status === 403 ? "forbidden" : "other");
  }
}

const V3 = "https://www.googleapis.com/webmasters/v3/sites";

export async function listSites(accountId: number): Promise<string[]> {
  const r = await api<{ siteEntry?: { siteUrl: string; permissionLevel: string }[] }>(accountId, V3);
  return (r.siteEntry ?? []).filter((s) => s.permissionLevel !== "siteUnverifiedUser").map((s) => s.siteUrl);
}

export interface GscRow { keys: string[]; clicks: number; impressions: number; position: number }

export async function searchAnalytics(accountId: number, siteUrl: string, q: { from: string; to: string; dims: string[]; limit: number; host?: string | null; page?: string; query?: string }): Promise<GscRow[]> {
  const filters = [
    ...(q.host ? [{ dimension: "page", operator: "includingRegex", expression: `^https?://(www\\.)?${q.host.replace(/[.]/g, "\\.")}(:[0-9]+)?/` }] : []),
    ...(q.page ? [{ dimension: "page", operator: "equals", expression: q.page }] : []),
    ...(q.query ? [{ dimension: "query", operator: "equals", expression: q.query }] : []),
  ];
  const r = await api<{ rows?: GscRow[] }>(accountId, `${V3}/${encodeURIComponent(siteUrl)}/searchAnalytics/query`, {
    startDate: q.from, endDate: q.to, dimensions: q.dims, rowLimit: q.limit, type: "web",
    ...(filters.length ? { dimensionFilterGroups: [{ filters }] } : {}),
  });
  return r.rows ?? [];
}

export interface GscSitemap { path: string; lastSubmitted?: string; lastDownloaded?: string; isPending?: boolean; warnings?: string; errors?: string; contents?: { type: string; submitted?: string }[] }

export async function listSitemaps(accountId: number, siteUrl: string): Promise<GscSitemap[]> {
  return (await api<{ sitemap?: GscSitemap[] }>(accountId, `${V3}/${encodeURIComponent(siteUrl)}/sitemaps`)).sitemap ?? [];
}

export interface IndexStatus { verdict?: string; coverageState?: string; robotsTxtState?: string; indexingState?: string; pageFetchState?: string; lastCrawlTime?: string; googleCanonical?: string; userCanonical?: string }

export async function inspectIndex(accountId: number, siteUrl: string, url: string): Promise<IndexStatus> {
  const r = await api<{ inspectionResult?: { indexStatusResult?: IndexStatus } }>(accountId, "https://searchconsole.googleapis.com/v1/urlInspection/index:inspect", { inspectionUrl: url, siteUrl, languageCode: "en-US" });
  return r.inspectionResult?.indexStatusResult ?? {};
}

/** Delete a stored account and withdraw its access at Google (best effort). */
export async function removeAccount(accountId: number) {
  const [acc] = await db().select().from(schema.googleAccounts).where(eq(schema.googleAccounts.id, accountId)).limit(1);
  if (!acc) return;
  try {
    await fetch("https://oauth2.googleapis.com/revoke", { method: "POST", body: new URLSearchParams({ token: decrypt(acc.refreshToken) }), signal: AbortSignal.timeout(8000) });
  } catch { /* the local copy is deleted either way */ }
  tokens.delete(accountId);
  await db().delete(schema.googleAccounts).where(eq(schema.googleAccounts.id, accountId));
}

/** Properties that cover `domain`, best first. Others are never offered, so a website cannot show another site's data. */
export function matchSites(sites: string[], domain: string): string[] {
  const rank = (s: string): number => {
    if (s.startsWith("sc-domain:")) {
      const d = s.slice(10).toLowerCase();
      return d === domain ? 0 : domain.endsWith(`.${d}`) ? 3 : -1;
    }
    try {
      const u = new URL(s);
      if (u.hostname.toLowerCase().replace(/^www\./, "") !== domain) return -1;
      return u.pathname !== "/" ? 5 : u.protocol === "https:" ? 1 : 4;
    } catch { return -1; }
  };
  return sites.map((s) => ({ s, r: rank(s) })).filter((x) => x.r >= 0).sort((a, b) => a.r - b.r).map((x) => x.s);
}

/** A domain property also covers other subdomains: the host to filter on when the website is one of them. */
export function hostFilter(siteUrl: string, domain: string): string | null {
  return siteUrl.startsWith("sc-domain:") && siteUrl.slice(10).toLowerCase() !== domain ? domain : null;
}

export const siteLabel = (s: string) => s.replace(/^sc-domain:/, "").replace(/^https?:\/\//, "").replace(/\/$/, "");
