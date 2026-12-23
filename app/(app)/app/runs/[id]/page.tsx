import fs from "node:fs";
import { notFound } from "next/navigation";
import { and, desc, eq, lt } from "drizzle-orm";
import { ownedRun } from "@/lib/access";
import { db, parseJson, schema } from "@/lib/db";
import { runFolder } from "@/lib/files";
import { ensureRunFiles } from "@/lib/run-files";
import { runProgress } from "@/lib/run-status";
import { Processing } from "@/components/processing";
import { canRetry } from "@/lib/runs";
import { retryRun } from "../../actions";
import { AutoRefresh, CancelRunButton, SubmitButton } from "@/components/client";
import { AuditView, type PrevAudit } from "@/components/report/audit-view";
import { KeywordView } from "@/components/report/keyword-view";
import { QuickView } from "@/components/report/quick-view";
import { FixView } from "@/components/report/fix-view";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const found = await ownedRun(decodeURIComponent((await params).id));
  return { title: found?.run.title ?? "Report" };
}

export default async function RunPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ view?: string; file?: string; error?: string }> }) {
  const id = decodeURIComponent((await params).id);
  const found = await ownedRun(id);
  if (!found) notFound();
  const { view, file, error } = await searchParams;
  const dir = runFolder(id);
  fs.mkdirSync(dir, { recursive: true });
  const running = found.run.status === "running" || found.run.status === "queued";
  if (!running) await ensureRunFiles(id);
  let prevAudit: PrevAudit | null = null;
  if (found.run.kind === "deep" && found.run.projectId) {
    const [prev] = await db()
      .select({ id: schema.runs.id, score: schema.runs.score, summary: schema.runs.summary, finishedAt: schema.runs.finishedAt, createdAt: schema.runs.createdAt })
      .from(schema.runs)
      .where(and(eq(schema.runs.projectId, found.run.projectId), eq(schema.runs.kind, "deep"), eq(schema.runs.status, "done"), lt(schema.runs.createdAt, found.run.createdAt)))
      .orderBy(desc(schema.runs.createdAt))
      .limit(1);
    if (prev) {
      const s = parseJson<{ categories?: { label: string; score: number | null }[] }>(prev.summary, {});
      prevAudit = { id: prev.id, score: prev.score, at: prev.finishedAt ?? prev.createdAt, categories: s.categories ?? [] };
    }
  }
  const { run, user } = found;
  const waiting = running ? (
    <Processing id={id} kind={run.kind} name={run.title} initial={await runProgress(run)} email={!!user.emailRuns && user.id === run.userId}><CancelRunButton id={id} /></Processing>
  ) : null;
  const props = { run, dir, view, file, waiting, admin: user.role === "admin" };
  return (
    <>
      <AutoRefresh active={running} ms={20000} />
      {error && <div role="alert" className="mb-5 rounded-xl border border-crit/30 bg-crit/10 px-4 py-3 text-[14px]">{error}</div>}
      {canRetry(run) && (
        <form action={retryRun} className="panel mb-5 flex flex-wrap items-center gap-3 p-4">
          <input type="hidden" name="runId" value={id} />
          <p className="min-w-[220px] flex-1 text-[14px]"><b>This report did not finish.</b> {run.kind === "quick" ? "Start it again. It does not count twice." : "Continue it: finished steps are kept, and it does not count twice."}</p>
          <SubmitButton className="btn btn-brand" pendingText="Starting…">{run.kind === "quick" ? "Try again" : "Continue"}</SubmitButton>
        </form>
      )}
      {found.run.kind === "keyword" ? <KeywordView {...props} /> : found.run.kind === "deep" ? <AuditView {...props} prev={prevAudit} /> : found.run.kind === "fix" ? <FixView {...props} /> : <QuickView {...props} />}
    </>
  );
}
