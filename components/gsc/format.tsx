/** Small display helpers shared by the server and client parts of the Search Console tab. */

export const num = (n: number) => n.toLocaleString("en-US");
export const fmtDay = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
export const fmtDayYear = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export function pagePath(url: string): string {
  try { const u = new URL(url); return (u.hostname.startsWith("www.") ? "www · " : "") + decodeURI(u.pathname + u.search + u.hash); } catch { return url; }
}

const cls = (good: boolean) => (good ? "text-emerald-700" : "text-rose-700");

export function ClickChange({ now, before }: { now: number; before: number }) {
  const d = now - before;
  if (!d) return <span className="muted text-[12px]">0</span>;
  return <span className={`text-[12px] font-medium tabular-nums ${cls(d > 0)}`}>{d > 0 ? "↑" : "↓"}{num(Math.abs(d))}</span>;
}

/** A smaller position is better, so moving from 9 to 5 shows as up 4. */
export function PosChange({ now, before }: { now: number | null; before: number | null }) {
  if (now == null && before == null) return <span className="muted text-[12px]">–</span>;
  if (before == null) return <span className={`text-[12px] font-medium ${cls(true)}`}>New</span>;
  if (now == null) return <span className={`text-[12px] font-medium ${cls(false)}`}>Lost</span>;
  const d = Math.round((before - now) * 10) / 10;
  if (!d) return <span className="muted text-[12px]">0</span>;
  return <span className={`text-[12px] font-medium tabular-nums ${cls(d > 0)}`}>{d > 0 ? "↑" : "↓"}{Math.abs(d).toFixed(1)}</span>;
}
