import { instance } from "@/lib/keep-awake";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Wakes the server and does nothing else: the background worker starts with the process and picks up due
 * work by itself. Call it from a cron job every 5 minutes so schedules run without visitors.
 */
export function GET() {
  return Response.json({ ok: true, instance }, { headers: { "Cache-Control": "no-store" } });
}
