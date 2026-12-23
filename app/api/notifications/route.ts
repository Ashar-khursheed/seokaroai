import { currentUser, sameOrigin } from "@/lib/auth";
import { markAllRead, notifications } from "@/lib/activity";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const user = await currentUser();
  if (!user) return new Response("Sign in first", { status: 401 });
  const { unread, items } = await notifications(user.id);
  return Response.json({ unread, items: items.map((n) => ({ id: n.id, icon: n.icon, title: n.title, link: n.link, at: n.createdAt, unread: !n.readAt })) }, { headers: { "Cache-Control": "private, no-store" } });
}

/** Mark everything read. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return new Response("Forbidden", { status: 403 });
  const user = await currentUser();
  if (!user) return new Response("Sign in first", { status: 401 });
  await markAllRead(user.id);
  return Response.json({ ok: true });
}
