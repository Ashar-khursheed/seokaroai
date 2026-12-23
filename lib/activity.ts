import { and, count, desc, eq, isNull, lt } from "drizzle-orm";
import { db, schema } from "@/lib/db";

/** Account activity log and the notifications under the bell (rows with notify = 1). */

export const KEEP_DAYS = 180;

export interface NewActivity { icon: string; title: string; link?: string; projectId?: number | null; notify?: boolean }

/** Never throws: the log must not break the action it describes. */
export async function logActivity(userId: number, a: NewActivity): Promise<void> {
  try {
    await db().insert(schema.activity).values({
      userId, projectId: a.projectId ?? null, icon: a.icon, title: a.title.slice(0, 300), link: a.link?.slice(0, 300) ?? null, notify: a.notify ? 1 : 0, createdAt: new Date(),
    });
  } catch (e) { warn(e); }
}

export async function notifications(userId: number) {
  try {
    const mine = and(eq(schema.activity.userId, userId), eq(schema.activity.notify, 1));
    const [items, [{ n }]] = await Promise.all([
      db().select().from(schema.activity).where(mine).orderBy(desc(schema.activity.id)).limit(10),
      db().select({ n: count() }).from(schema.activity).where(and(mine, isNull(schema.activity.readAt))),
    ]);
    return { unread: Number(n), items };
  } catch (e) { warn(e); return { unread: 0, items: [] }; }
}

export async function markAllRead(userId: number) {
  await db().update(schema.activity).set({ readAt: new Date() }).where(and(eq(schema.activity.userId, userId), eq(schema.activity.notify, 1), isNull(schema.activity.readAt)));
}

/** Newest first; `before` is the last id of the previous page. */
export async function activityPage(userId: number, before: number, limit: number) {
  try {
    return await db().select().from(schema.activity)
      .where(and(eq(schema.activity.userId, userId), before ? lt(schema.activity.id, before) : undefined)).orderBy(desc(schema.activity.id)).limit(limit);
  } catch (e) { warn(e); return []; }
}

export async function pruneActivity() {
  await db().delete(schema.activity).where(lt(schema.activity.createdAt, new Date(Date.now() - KEEP_DAYS * 864e5))).catch(warn);
}

/** Until migration 0006 has been applied the app works without a log. */
function warn(e: unknown) { console.error("[activity]", (e as Error)?.message ?? e); }
