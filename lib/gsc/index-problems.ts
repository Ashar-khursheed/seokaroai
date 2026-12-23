import type { IndexStatus } from "./google";

/** What Google's index status means, whether AI can fix it, and what to do by hand when it cannot. No I/O. */

export interface Live { status: number | null; to?: string; noindex: boolean; blocked: boolean; canonical?: string; title?: string; words: number; builder: boolean; error?: string; at: string }
export interface IndexPage { u: string; s: IndexStatus; at: string; map: boolean; p: IndexProblem | null; live?: Live }

export const INDEX_PROBLEMS = {
  server: ["Server errors", "Google got an error or was refused when it opened these pages, so it cannot show them."],
  noindex: ["Hidden by a noindex tag", "These pages tell Google not to show them. That is right for carts, logins and thank-you pages, and a mistake for pages customers should find."],
  robots: ["Blocked by robots.txt", "Your robots.txt file stops Google from reading these pages."],
  notfound: ["Page not found (404)", "Google still looks for these addresses, but the page is gone. A redirect to the closest page keeps their value."],
  soft404: ["Looks empty to Google (soft 404)", "The page opens, but Google thinks it has no real content."],
  redirect: ["Redirects in your sitemap", "Your sitemap lists addresses that send visitors somewhere else, or the redirect does not work. List the final address instead."],
  duplicate: ["Duplicate pages", "Google sees these as copies of another page and shows that one instead."],
  crawled: ["Read by Google, but not shown", "Google read these pages and decided not to show them. They usually need more useful, original content and links from your other pages."],
  discovered: ["Known to Google, but not read yet", "Google has not opened these pages. Links from your other pages and a correct sitemap help it find and value them."],
  sitemap: ["Sitemap problem", "Google cannot use your sitemap to find your pages."],
} as const satisfies Record<string, readonly [string, string]>;
export type IndexProblem = keyof typeof INDEX_PROBLEMS;
export const isIndexProblem = (s: string): s is IndexProblem => Object.hasOwn(INDEX_PROBLEMS, s);

/** Null = nothing to fix. Redirects, copies and old addresses are normal unless the sitemap offers them to Google. */
export function classify(s: IndexStatus, inSitemap: boolean): IndexProblem | null {
  if (s.verdict === "PASS") return null;
  const c = (s.coverageState ?? "").toLowerCase(), f = s.pageFetchState ?? "";
  if (s.robotsTxtState === "DISALLOWED" || s.indexingState === "BLOCKED_BY_ROBOTS_TXT" || f === "BLOCKED_ROBOTS_TXT" || c.includes("robots.txt")) return "robots";
  if (/^BLOCKED_BY_(META_TAG|HTTP_HEADER)$/.test(s.indexingState ?? "") || c.includes("noindex")) return "noindex";
  if (f === "SOFT_404" || c.includes("soft 404")) return "soft404";
  if (f === "NOT_FOUND" || c.includes("not found")) return "notfound";
  if (f === "REDIRECT_ERROR" || c.includes("redirect error")) return "redirect";
  if (/^(SERVER_ERROR|ACCESS_DENIED|ACCESS_FORBIDDEN|BLOCKED_4XX|INTERNAL_CRAWL_ERROR)$/.test(f) || /server error|unauthorized|forbidden|4xx/.test(c)) return "server";
  if (c.includes("redirect")) return inSitemap ? "redirect" : null;
  if (c.includes("alternate page")) return inSitemap ? "duplicate" : null;
  if (c.includes("duplicate")) return "duplicate";
  if (c.includes("crawled")) return "crawled";
  if (c.includes("discovered") || c.includes("unknown to google")) return "discovered";
  return null;
}

/** The page works again on the live site, so only Google's next visit is missing. */
export function healed(p: IndexPage): boolean {
  const l = p.live;
  if (!l || l.status !== 200 || l.blocked || l.noindex) return false;
  if (p.p === "redirect") return !l.to;
  return p.p === "noindex" || p.p === "robots" || p.p === "server" || (p.p === "notfound" && !l.to);
}

/** Pages one fix works on. A CMS fix writes text for each page, so it takes fewer. */
export const MAX_PAGES = { code: 10, cms: 4 };
const TEXT_PROBLEMS: IndexProblem[] = ["crawled", "discovered", "soft404", "duplicate"];

/** Can this kind of connection fix the problem? WordPress and Shopify can only change texts, not robots.txt, redirects or SEO plugin settings. */
export function canFix(kind: string, problem: IndexProblem, urls: string[]): boolean {
  if (kind === "github" || kind === "folder") return true;
  if (!TEXT_PROBLEMS.includes(problem)) return false;
  return kind === "wordpress" || (kind === "shopify" && problem !== "discovered" && urls.some((u) => /\/products\//.test(u)));
}

/** By hand: [WordPress, Shopify, any other site]. */
export const MANUAL: Record<IndexProblem, [string, string, string]> = {
  server: ["Open the page yourself. If it works, a security plugin or your host may be blocking Google: allow Googlebot there. If it fails, ask your host for the error log.", "Open the page yourself. Password-protected stores refuse Google: check Online Store → Preferences.", "Open the page yourself. If it works, check that your firewall or host does not block Googlebot. If it fails, look at the server's error log."],
  noindex: ["Check Settings → Reading: “Discourage search engines” must be off. Then open the page, and in your SEO plugin's advanced settings allow search engines to show it.", "An SEO app or the theme file theme.liquid adds the noindex tag. Turn it off there for these pages.", "Remove the noindex robots tag (or the X-Robots-Tag header) from these pages."],
  robots: ["Open the robots.txt editor of your SEO plugin and remove the Disallow line that covers these pages.", "Edit robots.txt.liquid under Online Store → Themes → Edit code and remove the rule that covers these pages.", "Remove the Disallow line that covers these pages from robots.txt."],
  notfound: ["Add a redirect from each old address to the closest page, with your SEO plugin or a redirect plugin.", "Go to Content → Menus → URL redirects and send each old address to the closest page.", "Redirect each old address (301) to the closest page, and remove it from your sitemap."],
  soft404: ["Add real content to the page, or delete it and redirect its address.", "Add products or a description to the page, or delete it and redirect its address.", "Add real content to the page, or answer with a 404 or a redirect."],
  redirect: ["Delete and recreate the sitemap in your SEO plugin, so it lists only final addresses.", "Shopify writes the sitemap itself and drops redirected addresses after a while. Nothing to do unless the redirect itself fails.", "List only final addresses in your sitemap."],
  duplicate: ["Make the page clearly different, or set the main page as its canonical address in your SEO plugin.", "Make the page clearly different, or remove the copy and redirect its address.", "Make the page clearly different, or point its canonical tag at the main page."],
  crawled: ["Add useful, original content and link to the page from related pages.", "Add a useful, original description and link to the page from related pages and menus.", "Add useful, original content and link to the page from related pages."],
  discovered: ["Link to the page from related pages and your menu.", "Link to the page from related pages, collections and your menu.", "Link to the page from related pages and your menu, and list it in your sitemap."],
  sitemap: ["WordPress makes one at /wp-sitemap.xml, SEO plugins at /sitemap_index.xml. Submit that address in Search Console under Sitemaps.", "Shopify makes one at /sitemap.xml. Submit that address in Search Console under Sitemaps.", "Create a sitemap.xml with your pages, name it in robots.txt, and submit it in Search Console under Sitemaps."],
};

/** Google has no way to ask for a visit from outside: this opens its own screen with the “Request indexing” button. */
export const inspectLink = (siteUrl: string, url: string) => `https://search.google.com/search-console/inspect?${new URLSearchParams({ resource_id: siteUrl, id: url })}`;

// ------------------------------------------------------------------ reading a live page
export function readPage(url: string, r: { status: number; headers: Record<string, unknown>; body: string; chain: string[] }, robots: string): Omit<Live, "at"> {
  const html = r.body;
  const tag = (re: RegExp) => html.match(re) ?? [];
  const attr = (t: string, n: string) => new RegExp(`\\b${n}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i").exec(t)?.slice(1).find((x) => x != null) ?? "";
  const metas = tag(/<meta\b[^>]*>/gi).filter((t) => /^(robots|googlebot)$/i.test(attr(t, "name"))).map((t) => attr(t, "content"));
  const header = String(r.headers["x-robots-tag"] ?? "").replace(/\b(?!googlebot)[a-z-]*bot\w*\s*:[^,]*/gi, "");
  const canonical = attr(tag(/<link\b[^>]*>/gi).find((t) => /\bcanonical\b/i.test(attr(t, "rel"))) ?? "", "href");
  const text = html.replace(/<(script|style|noscript|nav|header|footer|svg)\b[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " ");
  const to = r.chain.length > 1 ? r.chain[r.chain.length - 1] : undefined;
  return {
    status: r.status, ...(to ? { to } : {}), noindex: /\b(noindex|none)\b/i.test([...metas, header].join(",")), blocked: robotsBlocks(robots, url),
    ...(canonical ? { canonical: canonical.slice(0, 500) } : {}), title: (/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? "").trim().slice(0, 200),
    words: (text.match(/[\p{L}\p{N}]+/gu) ?? []).length, builder: /data-elementor-type=["']wp-(page|post)|id=["']brx-content/i.test(html),
  };
}

/** Google's robots.txt rules: its own group if there is one, the longest matching rule wins, and Allow wins a tie. */
export function robotsBlocks(txt: string, url: string): boolean {
  const groups: { agents: string[]; rules: { allow: boolean; path: string }[] }[] = [];
  let open = false;
  for (const line of txt.split(/\r?\n/)) {
    const m = /^\s*(user-agent|allow|disallow)\s*:\s*([^#]*)/i.exec(line);
    if (!m) continue;
    const k = m[1].toLowerCase(), v = m[2].trim();
    if (k === "user-agent") { if (!open) groups.push({ agents: [], rules: [] }); groups[groups.length - 1].agents.push(v.toLowerCase()); open = true; }
    else { open = false; if (v && groups.length) groups[groups.length - 1].rules.push({ allow: k === "allow", path: v }); }
  }
  const own = groups.filter((g) => g.agents.includes("googlebot"));
  const rules = (own.length ? own : groups.filter((g) => g.agents.includes("*"))).flatMap((g) => g.rules);
  const u = new URL(url), path = u.pathname + u.search;
  // Matched piece by piece instead of as a regular expression, so a hostile file cannot make it slow.
  const hits = (rule: string) => {
    const end = rule.endsWith("$"), parts = (end ? rule.slice(0, -1) : rule).split("*");
    if (!path.startsWith(parts[0])) return false;
    let at = parts[0].length;
    for (const [i, part] of parts.slice(1).entries()) {
      const last = i === parts.length - 2;
      const f = end && last ? path.length - part.length : path.indexOf(part, at);
      if (f < at || !path.startsWith(part, f)) return false;
      at = f + part.length;
    }
    return !end || at === path.length;
  };
  const best = rules.filter((r) => hits(r.path)).sort((a, b) => b.path.length - a.path.length || Number(b.allow) - Number(a.allow))[0];
  return !!best && !best.allow;
}
