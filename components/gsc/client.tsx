"use client";

import Link from "next/link";
import { useActionState, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { SubmitButton, type FormState } from "@/components/client";
import type { Row } from "@/lib/gsc/insights";
import type { InspectState } from "@/app/(app)/app/gsc-actions";
import { ClickChange, fmtDay, num, pagePath, PosChange } from "./format";

// ------------------------------------------------------------------ trend card
export interface TrendPoint { day: string; value: number | null }

/** Round the top of the axis up so its halfway line is a clean number too. */
function niceMax(v: number): number {
  const p = 10 ** Math.floor(Math.log10(v));
  return [1, 2, 4, 6, 8, 10].map((m) => m * p).find((m) => m >= v - 1e-9) ?? 10 * p;
}

/** Headline number plus its daily line; the dashed grey line is the comparison period. */
export function TrendCard({ label, kind, value, before, changeText, good, now, prev, showPrev }: {
  label: string; kind: "count" | "percent" | "position"; value: string; before: string; changeText: string; good: boolean | null;
  now: TrendPoint[]; prev: TrendPoint[]; showPrev: boolean;
}) {
  const [at, setAt] = useState<number | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const W = 520, H = 150, L = 38, R = 8, T = 10, B = 20;
  const fmt = (v: number | null) => (v == null ? "–" : kind === "percent" ? `${(v * 100).toFixed(1)}%` : kind === "position" ? v.toFixed(1) : num(v));
  const all = [...now, ...(showPrev ? prev : [])].map((p) => p.value).filter((v): v is number => v != null);
  const invert = kind === "position";
  const max = niceMax(Math.max(...all, kind === "percent" ? 0.01 : kind === "position" ? 10 : 4));
  const min = invert ? 1 : 0;
  const n = Math.max(now.length, 2);
  const x = (i: number) => L + (i / (n - 1)) * (W - L - R);
  const y = (v: number) => { const t = (v - min) / (max - min || 1); return T + (invert ? t : 1 - t) * (H - T - B); };
  const path = (pts: TrendPoint[]) => {
    let d = "", pen = false;
    pts.forEach((p, i) => { if (p.value == null) { pen = false; return; } d += `${pen ? "L" : "M"}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`; pen = true; });
    return d;
  };
  const move = (clientX: number) => {
    const r = box.current!.getBoundingClientRect();
    const i = Math.round((((clientX - r.left) / r.width) * W - L) / ((W - L - R) / (n - 1)));
    setAt(Math.max(0, Math.min(now.length - 1, i)));
  };
  const hover = at == null ? null : now[at];
  return (
    <section className="panel min-w-0 p-4 sm:p-5">
      <div className="muted text-[13px] font-medium">{label}</div>
      <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
        <span className="text-[26px] font-semibold tracking-[-0.03em]">{value}</span>
        <span className={`text-[13px] font-medium ${good == null ? "muted" : good ? "text-emerald-700" : "text-rose-700"}`}>{changeText}</span>
        <span className="muted text-[12.5px]">was {before}</span>
      </div>
      <div ref={box} className="relative mt-3 outline-offset-4" tabIndex={0} role="img" aria-label={`${label} per day. Now ${value}, before ${before}. Use the arrow keys to read each day.`}
        onPointerMove={(e) => move(e.clientX)} onPointerLeave={() => setAt(null)} onBlur={() => setAt(null)}
        onKeyDown={(e) => { if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); setAt((a) => Math.max(0, Math.min(now.length - 1, (a ?? (e.key === "ArrowRight" ? -1 : now.length)) + (e.key === "ArrowRight" ? 1 : -1)))); } }}>
        <svg viewBox={`0 0 ${W} ${H}`} className="block w-full" aria-hidden>
          {[min, (min + max) / 2, max].map((g) => (
            <g key={g}><line x1={L} x2={W - R} y1={y(g)} y2={y(g)} stroke="var(--line)" /><text x={L - 6} y={y(g) + 3.5} fontSize="10.5" textAnchor="end" fill="var(--muted)">{kind === "percent" ? `${(g * 100).toFixed(max < 0.1 ? 1 : 0)}%` : num(Math.round(g))}</text></g>
          ))}
          {showPrev && <path d={path(prev)} fill="none" stroke="#8b91a3" strokeWidth="1.6" strokeDasharray="4 4" strokeLinejoin="round" />}
          <path d={path(now)} fill="none" stroke="#1f86ff" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
          {now.length > 0 && <><text x={L} y={H - 4} fontSize="10.5" fill="var(--muted)">{fmtDay(now[0].day)}</text><text x={W - R} y={H - 4} fontSize="10.5" textAnchor="end" fill="var(--muted)">{fmtDay(now[now.length - 1].day)}</text></>}
          {at != null && <line x1={x(at)} x2={x(at)} y1={T} y2={H - B} stroke="var(--line-strong)" />}
          {at != null && showPrev && prev[at]?.value != null && <circle cx={x(at)} cy={y(prev[at].value!)} r="4" fill="#8b91a3" stroke="var(--panel)" strokeWidth="2" />}
          {at != null && hover?.value != null && <circle cx={x(at)} cy={y(hover.value)} r="4.5" fill="#1f86ff" stroke="var(--panel)" strokeWidth="2" />}
        </svg>
        {hover && at != null && (
          <div className="pointer-events-none absolute top-0 z-10 rounded-lg border line bg-[var(--panel)] px-2.5 py-1.5 text-[12px] shadow-lg" aria-live="polite"
            style={at < now.length / 2 ? { left: `${(x(at) / W) * 100 + 2}%` } : { right: `${100 - (x(at) / W) * 100 + 2}%` }}>
            <div className="whitespace-nowrap"><b className="tabular-nums">{fmt(hover.value)}</b> <span className="muted">{fmtDay(hover.day)}</span></div>
            {showPrev && prev[at] && <div className="muted whitespace-nowrap"><span className="tabular-nums">{fmt(prev[at].value)}</span> {fmtDay(prev[at].day)}</div>}
          </div>
        )}
      </div>
    </section>
  );
}

// ------------------------------------------------------------------ keyword / page table
type SortKey = "k" | "c" | "i" | "ctr" | "p" | "dc" | "di" | "dp";
const STATES = [["all", "All"], ["up", "Improved"], ["down", "Dropped"], ["new", "New"], ["lost", "Lost"]] as const;
const PER_PAGE = 50;

const isNew = (r: Row) => r.p != null && r.pp == null;
const isLost = (r: Row) => r.p == null && r.pp != null;

export function RowsTable({ rows, kind, drill, tracked = [], track, projectId, fileName }: {
  rows: Row[]; kind: "query" | "page"; drill: string; tracked?: string[]; projectId: number; fileName: string;
  track?: (prev: FormState, fd: FormData) => Promise<FormState>;
}) {
  const [search, setSearch] = useState("");
  const [state, setState] = useState<(typeof STATES)[number][0]>("all");
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: "c", desc: true });
  const [page, setPage] = useState(0);
  const isTracked = useMemo(() => new Set(tracked), [tracked]);

  const shown = useMemo(() => {
    const s = search.trim().toLowerCase();
    const val = (r: Row): number | string | null => {
      switch (sort.key) {
        case "k": return r.k;
        case "c": return r.c;
        case "i": return r.i;
        case "ctr": return r.i ? r.c / r.i : null;
        case "p": return r.p;
        case "dc": return r.c - r.pc;
        case "di": return r.i - r.pi;
        case "dp": return r.p != null && r.pp != null ? r.pp - r.p : null;
      }
    };
    return rows
      .filter((r) => (!s || r.k.toLowerCase().includes(s)) && (state === "all" || (state === "new" ? isNew(r) : state === "lost" ? isLost(r)
        : r.p != null && r.pp != null && (state === "up" ? r.p < r.pp : r.p > r.pp))))
      .sort((a, b) => {
        const x = val(a), y = val(b);
        if (x == null || y == null) return x === y ? 0 : x == null ? 1 : -1; // no value: always last
        const d = typeof x === "string" ? x.localeCompare(y as string) : x - (y as number);
        return (sort.desc ? -d : d) || b.i - a.i;
      });
  }, [rows, search, state, sort]);

  const pages = Math.max(1, Math.ceil(shown.length / PER_PAGE));
  const cur = Math.min(page, pages - 1);

  const csv = () => {
    // A leading = + - @ would run as a formula in Excel.
    const cell = (v: string | number | null) => (typeof v === "number" ? String(v) : `"${String(v ?? "").replace(/^([=+\-@\t\r])/, "'$1").replace(/"/g, '""')}"`);
    const head = [kind === "query" ? "Keyword" : "Page", "Clicks", "Clicks before", "Impressions", "Impressions before", "CTR", "Position", "Position before"];
    const body = shown.map((r) => [r.k, r.c, r.pc, r.i, r.pi, r.i ? Number((r.c / r.i).toFixed(4)) : null, r.p, r.pp]);
    const url = URL.createObjectURL(new Blob(["\ufeff" + [head, ...body].map((l) => l.map(cell).join(",")).join("\r\n")], { type: "text/csv" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: `${fileName}.csv` });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const th = (key: SortKey, label: string, left = false) => (
    <th className={`py-2 font-medium ${left ? "" : "text-right"}`} aria-sort={sort.key === key ? (sort.desc ? "descending" : "ascending") : "none"}>
      <button type="button" className="whitespace-nowrap hover:text-[var(--ink)]" onClick={() => { setSort((s) => ({ key, desc: s.key === key ? !s.desc : key !== "p" && key !== "k" })); setPage(0); }}>
        {label}{sort.key === key ? (sort.desc ? " ↓" : " ↑") : ""}
      </button>
    </th>
  );

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} placeholder={kind === "query" ? "Search keywords" : "Search pages"} aria-label={kind === "query" ? "Search keywords" : "Search pages"} className="input !w-full sm:!w-56" />
        <div className="flex flex-wrap gap-1" role="group" aria-label="Show">
          {STATES.map(([v, l]) => (
            <button key={v} type="button" aria-pressed={state === v} onClick={() => { setState(v); setPage(0); }} className={`rounded-full px-3 py-1.5 text-[12.5px] ${state === v ? "bg-[var(--ink)] text-white" : "muted bg-[var(--panel2)] hover:text-[var(--ink)]"}`}>{l}</button>
          ))}
        </div>
        <button type="button" onClick={csv} disabled={!shown.length} className="btn ml-auto !py-1.5 text-[12.5px]"><Icon name="Download" size={14} />CSV</button>
      </div>
      {shown.length === 0 ? <p className="muted py-6 text-center text-[14px]">Nothing matches.</p> : (
        <div className="table-wrap">
          <table className="w-full min-w-[820px] text-[13.5px]">
            <thead><tr className="muted border-b line text-left text-[12px]">{th("k", kind === "query" ? "Keyword" : "Page", true)}{th("c", "Clicks")}{th("dc", "Change")}{th("i", "Impressions")}{th("di", "Change")}{th("ctr", "CTR")}{th("p", "Position")}{th("dp", "Change")}{track && <th />}</tr></thead>
            <tbody>
              {shown.slice(cur * PER_PAGE, (cur + 1) * PER_PAGE).map((r) => (
                <tr key={r.k} className="border-b line last:border-0">
                  <td className="max-w-[320px] py-2.5 pr-3"><Link prefetch={false} href={`${drill}${encodeURIComponent(r.k)}`} className="block truncate font-medium hover:text-brand-500" title={r.k}>{kind === "page" ? pagePath(r.k) : r.k}</Link></td>
                  <td className="text-right tabular-nums">{num(r.c)}</td>
                  <td className="text-right"><ClickChange now={r.c} before={r.pc} /></td>
                  <td className="text-right tabular-nums">{num(r.i)}</td>
                  <td className="text-right"><ClickChange now={r.i} before={r.pi} /></td>
                  <td className="text-right tabular-nums">{r.i ? `${((r.c / r.i) * 100).toFixed(1)}%` : "–"}</td>
                  <td className="text-right tabular-nums">{r.p?.toFixed(1) ?? "–"}</td>
                  <td className="text-right"><PosChange now={r.p} before={r.pp} /></td>
                  {track && <td className="whitespace-nowrap pl-3 text-right">{isTracked.has(r.k.toLowerCase()) ? <span className="muted text-[12px]">Tracked</span> : <TrackButton action={track} projectId={projectId} keyword={r.k} />}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="muted mt-3 flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
        <span>{num(shown.length)} {kind === "query" ? (shown.length === 1 ? "keyword" : "keywords") : shown.length === 1 ? "page" : "pages"}</span>
        {pages > 1 && <span className="flex items-center gap-2">
          <button type="button" className="btn !py-1 text-[12.5px]" disabled={cur === 0} onClick={() => setPage(cur - 1)}>Previous</button>{cur + 1} of {pages}
          <button type="button" className="btn !py-1 text-[12.5px]" disabled={cur >= pages - 1} onClick={() => setPage(cur + 1)}>Next</button>
        </span>}
      </div>
    </div>
  );
}

function TrackButton({ action, projectId, keyword }: { action: (prev: FormState, fd: FormData) => Promise<FormState>; projectId: number; keyword: string }) {
  const [state, run] = useActionState(action, {});
  if (state.ok) return <span className="text-[12px] text-emerald-700">Added</span>;
  return (
    <form action={run} className="inline-flex items-center gap-2">
      {state.error && <span role="alert" className="max-w-[180px] whitespace-normal text-left text-[11.5px] text-rose-700">{state.error}</span>}
      <input type="hidden" name="projectId" value={projectId} /><input type="hidden" name="keywords" value={keyword} />
      <SubmitButton className="btn !px-2 !py-1 text-[12px]" pendingText="Adding…"><Icon name="Plus" size={13} />Track</SubmitButton>
    </form>
  );
}

// ------------------------------------------------------------------ URL inspection
const words = (s?: string) => (s ? s.replace(/^(PAGE_FETCH_STATE|ROBOTS_TXT_STATE|INDEXING_STATE)_/, "").replace(/_/g, " ").toLowerCase().replace(/^./, (c) => c.toUpperCase()) : "–");

export function InspectForm({ action, projectId, placeholder }: { action: (prev: InspectState, fd: FormData) => Promise<InspectState>; projectId: number; placeholder: string }) {
  const [state, run] = useActionState(action, {});
  const r = state.result;
  const ok = r?.verdict === "PASS";
  return (
    <div>
      <form action={run} className="flex flex-col gap-3 sm:flex-row">
        <input type="hidden" name="projectId" value={projectId} />
        <input name="url" required defaultValue={state.url} key={state.url} placeholder={placeholder} aria-label="Page address" className="input flex-1" />
        <SubmitButton className="btn btn-primary" pendingText="Asking Google…"><Icon name="SearchCheck" size={15} />Check page</SubmitButton>
      </form>
      {state.error && <p role="alert" className="mt-3 text-[13.5px] text-rose-700">{state.error}</p>}
      {r && (
        <div className="mt-4 rounded-xl border line p-4" role="status">
          <div className="flex items-start gap-2 font-medium"><Icon name={ok ? "CircleCheck" : "TriangleAlert"} size={17} className={`mt-0.5 shrink-0 ${ok ? "text-low" : "text-high"}`} /><span>{ok ? "On Google" : "Not on Google"}: {r.coverageState ?? "no details"}</span></div>
          <p className="muted mt-1 break-all text-[12.5px]">{state.url}</p>
          <dl className="mt-3 grid gap-x-6 gap-y-2 text-[13px] sm:grid-cols-2">
            {[["Last crawled", r.lastCrawlTime ? new Date(r.lastCrawlTime).toLocaleString() : "–"], ["Page fetch", words(r.pageFetchState)], ["robots.txt", words(r.robotsTxtState)], ["Indexing", words(r.indexingState)], ["Google's chosen address", r.googleCanonical ?? "–"], ["Your canonical", r.userCanonical ?? "–"]].map(([k, v]) => (
              <div key={k} className="min-w-0"><dt className="muted text-[12px]">{k}</dt><dd className="break-all">{v}</dd></div>
            ))}
          </dl>
        </div>
      )}
    </div>
  );
}
