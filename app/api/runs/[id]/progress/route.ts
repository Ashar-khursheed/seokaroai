import { ownedRun } from "@/lib/access";
import { runProgress } from "@/lib/run-status";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_: Request, ctx: { params: Promise<{ id: string }> }) {
  const found = await ownedRun((await ctx.params).id);
  if (!found) return new Response("Not found", { status: 404 });
  return Response.json(await runProgress(found.run), { headers: { "Cache-Control": "private, no-store" } });
}
