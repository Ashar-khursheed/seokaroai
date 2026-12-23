"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { RunProgress } from "@/lib/run-status";
import { Icon } from "./icons";

const KIND: Record<string, { icon: string; title: string; notes: string[] }> = {
  quick: { icon: "ScanSearch", title: "Checking your website", notes: ["We look at your site the way Google does.", "Titles, descriptions and headings are checked on every page.", "We also check how fast your site feels on a phone.", "You will get a score and a list of what to fix first."] },
  deep: { icon: "BrainCircuit", title: "Your SEO team is at work", notes: ["Each specialist looks at one part of your website.", "Your competitors are studied too, so you see what they do better.", "Findings are sorted, so you know what to fix first.", "A clear action plan is on its way."] },
  keyword: { icon: "Swords", title: "Comparing you with the top results", notes: ["We read the pages that rank for your keyword.", "Then we look for what they cover and your page does not.", "You will get clear steps to beat them."] },
  fix: { icon: "WandSparkles", title: "Preparing your improvements", notes: ["Nothing on your website changes until you approve it.", "You will see the old and the new version side by side.", "Every change comes with the reason for it."] },
};

function timeLeft(p: RunProgress, elapsed: number) {
  const left = p.estimate - elapsed;
  if (left < -p.estimate * 0.1) return "Almost there. This one is taking a little longer than usual.";
  if (left < 50) return "Less than a minute left";
  const m = Math.round(left / 60);
  return `About ${Math.max(1, m)} minute${m > 1 ? "s" : ""} left`;
}

/** Shown while a run is queued or running. */
export function Processing({ id, kind, name, initial, email, children }: { id: string; kind: string; name: string; initial: RunProgress; email: boolean; children?: React.ReactNode }) {
  const [p, setP] = useState(initial);
  const [elapsed, setElapsed] = useState(initial.elapsed);
  const [note, setNote] = useState(0);
  const router = useRouter();
  const k = KIND[kind] ?? KIND.quick;

  useEffect(() => {
    let last = initial.elapsed, at = Date.now(), done = false;
    const poll = async () => {
      if (document.hidden || done) return;
      try {
        const r = await fetch(`/api/runs/${encodeURIComponent(id)}/progress`);
        if (!r.ok) return;
        const n = (await r.json()) as RunProgress;
        last = n.elapsed; at = Date.now(); setP(n);
        if (n.status !== "queued" && n.status !== "running") { done = true; router.refresh(); window.dispatchEvent(new Event("sk:notify")); }
      } catch { /* offline: the next poll tries again */ }
    };
    const a = setInterval(poll, 4000);
    const b = setInterval(() => setElapsed(last ? last + (Date.now() - at) / 1000 : 0), 1000);
    const c = setInterval(() => setNote((n) => n + 1), 7000);
    document.addEventListener("visibilitychange", poll);
    return () => { clearInterval(a); clearInterval(b); clearInterval(c); document.removeEventListener("visibilitychange", poll); };
  }, [id, router, initial.elapsed]);

  const queued = p.status === "queued";
  const t = elapsed / p.estimate;
  // Time-based, and never full before the work is.
  const pct = queued ? 0 : Math.round(t < 1 ? t * 90 : 90 + 8 * (1 - Math.exp(1 - t)));
  return (
    <section className="panel overflow-hidden px-4 py-8 sm:px-8 sm:py-10">
      <div className="mx-auto flex max-w-[560px] flex-col items-center text-center">
        <div className="proc-orbit" style={{ "--pct": `${Math.max(pct, 2)}%` } as React.CSSProperties} role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={k.title}>
          <span className="proc-ring" /><span className="proc-dot" /><span className="proc-dot proc-dot-2" />
          <span className="proc-core"><Icon name={k.icon} size={30} /></span>
        </div>
        <h1 className="mt-6 text-[22px] font-semibold tracking-[-0.02em]">{queued ? (p.resumed ? "Picking up where it stopped" : "You are next in line") : k.title}</h1>
        <p className="muted mt-1 max-w-full truncate text-[14px]">{name}</p>
        <p className="mt-4 text-[15px] font-medium">{queued ? "It starts by itself in a moment." : timeLeft(p, elapsed)}</p>
        <p key={note} className="muted animate-fade-in mt-1 min-h-[2.6em] text-[13.5px]">{k.notes[note % k.notes.length]}</p>
        <ol className="mt-5 w-full space-y-2.5 text-left text-[14px]">{p.steps.map((s, i) => {
          const state = queued || i > p.current ? "wait" : i < p.current ? "done" : "now";
          return (
            <li key={s} className={`flex items-center gap-3 ${state === "wait" ? "muted" : ""}`} aria-current={state === "now" ? "step" : undefined}>
              <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border line ${state === "done" ? "bg-low/10 text-low" : "text-brand-500"}`}>
                {state === "done" ? <Icon name="Check" size={13} /> : state === "now" ? <span className="live-dot h-2 w-2 rounded-full bg-current" /> : null}
              </span>
              <span className={state === "now" ? "font-medium" : ""}>{s}{state === "now" && p.detail && <span className="muted font-normal"> · {p.detail}</span>}</span>
              {state === "done" && <span className="sr-only">done</span>}
            </li>
          );
        })}</ol>
        <div className="mt-7 w-full border-t line pt-4 text-[13px]">
          <p>You can close this page. {email ? "We will email you when it is ready, and it" : "It"} will show under the bell.</p>
          {children && <div className="mt-3">{children}</div>}
        </div>
      </div>
    </section>
  );
}
