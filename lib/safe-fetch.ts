import dns from "node:dns";
import http from "node:http";
import https from "node:https";
import net from "node:net";
import zlib from "node:zlib";
import { privateIp } from "@/lib/url-safety";

/** Reads a customer's public page or sitemap. The address is checked at connect time, so a name cannot switch to a private address in between. */

export interface Fetched { status: number; headers: http.IncomingHttpHeaders; body: string; /** Addresses visited, the last one answered. */ chain: string[] }

const AGENT = "Mozilla/5.0 (compatible; SEOKaroAI/1.0)";

const lookup: net.LookupFunction = (host, opts, cb) => dns.lookup(host, { ...opts, all: true }, (err, list) => {
  const addrs = (list ?? []) as dns.LookupAddress[];
  const bad = err ?? (!addrs.length || addrs.some((a) => privateIp(a.address)) ? Object.assign(new Error("That domain points to a private or local address."), { code: "EBLOCKED" }) : null);
  if (bad) return cb(bad, "", 4);
  if (opts.all) (cb as unknown as (e: null, a: dns.LookupAddress[]) => void)(null, addrs);
  else cb(null, addrs[0].address, addrs[0].family);
});

function once(url: string, maxBytes: number, timeoutMs: number): Promise<Omit<Fetched, "chain">> {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const host = u.hostname.replace(/^\[|\]$/g, "");
    if (!/^https?:$/.test(u.protocol) || u.username || u.password || (net.isIP(host) && privateIp(host))) return reject(new Error("This address cannot be read."));
    const req = (u.protocol === "https:" ? https : http).request(u, { lookup, headers: { "User-Agent": AGENT, Accept: "text/html,application/xml,text/plain,*/*", "Accept-Encoding": "identity" } }, (res) => {
      const parts: Buffer[] = [];
      let size = 0;
      const done = () => {
        clearTimeout(timer);
        let buf = Buffer.concat(parts);
        if (buf[0] === 0x1f && buf[1] === 0x8b) { try { buf = zlib.gunzipSync(buf, { maxOutputLength: 30_000_000 }); } catch { buf = Buffer.alloc(0); } }
        resolve({ status: res.statusCode ?? 0, headers: res.headers, body: buf.toString("utf8") });
      };
      res.on("data", (d: Buffer) => { parts.push(d); size += d.length; if (size > maxBytes) { done(); req.destroy(); } });
      res.on("end", done);
      res.on("error", reject);
    });
    const timer = setTimeout(() => req.destroy(new Error("The page took too long to answer.")), timeoutMs);
    req.on("error", (e) => { clearTimeout(timer); reject(e); });
    req.end();
  });
}

export async function safeGet(url: string, { maxBytes = 2_000_000, timeoutMs = 15_000 } = {}): Promise<Fetched> {
  const chain = [url];
  for (;;) {
    const at = chain[chain.length - 1];
    const r = await once(at, maxBytes, timeoutMs);
    const to = r.status >= 300 && r.status < 400 ? r.headers.location : undefined;
    if (!to) return { ...r, chain };
    const next = new URL(to, at).toString();
    if (chain.includes(next) || chain.length > 6) throw new Error("The address redirects in a loop.");
    chain.push(next);
  }
}
