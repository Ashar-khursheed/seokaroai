"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "./icons";

interface Item { id: number; icon: string; title: string; link: string | null; at: string; unread: boolean }

const ago = (at: string) => {
  const m = Math.floor((Date.now() - Date.parse(at)) / 60_000);
  return m < 1 ? "just now" : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.floor(m / 60)} h ago` : `${Math.floor(m / 1440)} d ago`;
};

/** Notification bell. Asks for news when the page changes, when the tab comes back, and once a minute. */
export function Bell({ align = "right" }: { align?: "left" | "right" }) {
  const [data, setData] = useState<{ unread: number; items: Item[] } | null>(null);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const path = usePathname();

  const load = useCallback(async () => {
    // The layout holds one bell for phones and one for desktops: only the visible one asks.
    if (document.hidden || !box.current?.offsetParent) return;
    try { const r = await fetch("/api/notifications"); if (r.ok) setData(await r.json()); } catch { /* offline: try again later */ }
  }, []);
  useEffect(() => { setOpen(false); void load(); }, [path, load]);
  useEffect(() => {
    const t = setInterval(load, 60_000);
    document.addEventListener("visibilitychange", load);
    window.addEventListener("sk:notify", load);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", load); window.removeEventListener("sk:notify", load); };
  }, [load]);
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", esc); };
  }, [open]);

  const unread = data?.unread ?? 0;
  const toggle = async () => {
    setOpen(!open);
    if (open) return;
    await load();
    // New items keep their dot while the list is open; the count clears at once.
    setData((d) => d && { ...d, unread: 0 });
    await fetch("/api/notifications", { method: "POST" }).catch(() => {});
  };

  return (
    <div ref={box} className="relative">
      <button type="button" onClick={toggle} aria-expanded={open} aria-label={unread ? `Notifications, ${unread} new` : "Notifications"} className="btn btn-ghost relative !px-2.5">
        <Icon name="Bell" size={17} />
        {unread > 0 && <span className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-crit px-1 text-[10px] font-semibold leading-none text-white">{unread > 9 ? "9+" : unread}</span>}
      </button>
      {open && (
        <div className={`panel z-50 overflow-hidden shadow-2xl max-lg:fixed max-lg:inset-x-4 max-lg:top-14 lg:absolute lg:top-full lg:mt-2 lg:w-[340px] ${align === "left" ? "left-0" : "right-0"}`}>
          <div className="flex items-center justify-between border-b line px-4 py-2.5 text-[13px]"><b>Notifications</b><Link href="/app/activity" className="text-brand-500">All activity</Link></div>
          {!data?.items.length ? <p className="muted px-4 py-6 text-center text-[13px]">{data ? "Nothing yet. We tell you here when a report is ready." : "Loading…"}</p> : (
            <ul className="max-h-[60vh] overflow-y-auto">{data.items.map((n) => {
              const body = <><Icon name={n.icon} size={16} className="mt-0.5 shrink-0 text-brand-500" /><span className="min-w-0 flex-1"><span className="block break-words">{n.title}</span><span className="muted text-[12px]">{ago(n.at)}</span></span>{n.unread && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand-500" title="New" />}</>;
              const cls = "flex items-start gap-3 border-b line px-4 py-3 text-[13px] last:border-0";
              return <li key={n.id}>{n.link ? <Link href={n.link} onClick={() => setOpen(false)} className={`${cls} hover:bg-[var(--panel2)]`}>{body}</Link> : <div className={cls}>{body}</div>}</li>;
            })}</ul>
          )}
        </div>
      )}
    </div>
  );
}
