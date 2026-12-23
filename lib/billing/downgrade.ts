import { eq, like } from "drizzle-orm";
import { db, parseJson, schema } from "@/lib/db";
import type { PlanCode } from "@/lib/plans";

/** A downgrade waits for the end of the paid period. Kept in app_kv until then. */
export interface Downgrade { from: PlanCode; to: PlanCode; until: string }

const key = (userId: number) => `downgrade:${userId}`;

export async function pendingDowngrade(userId: number): Promise<Downgrade | null> {
  const [r] = await db().select().from(schema.appKv).where(eq(schema.appKv.k, key(userId))).limit(1);
  return r ? parseJson<Downgrade | null>(r.v, null) : null;
}

export async function saveDowngrade(userId: number, d: Downgrade) {
  const v = JSON.stringify(d), updatedAt = new Date();
  await db().insert(schema.appKv).values({ k: key(userId), v, updatedAt }).onDuplicateKeyUpdate({ set: { v, updatedAt } });
}

export const dropDowngrade = (userId: number) => db().delete(schema.appKv).where(eq(schema.appKv.k, key(userId)));

/** Paddle's renewal event normally does this. This is the safety net when that event is late. */
export async function applyDueDowngrades() {
  for (const r of await db().select().from(schema.appKv).where(like(schema.appKv.k, "downgrade:%"))) {
    const d = parseJson<Downgrade | null>(r.v, null), userId = Number(r.k.split(":")[1]);
    if (!d || Date.parse(d.until) > Date.now()) continue;
    const [u] = await db().select({ plan: schema.users.plan }).from(schema.users).where(eq(schema.users.id, userId)).limit(1);
    if (u?.plan === d.from) await db().update(schema.users).set({ plan: d.to }).where(eq(schema.users.id, userId));
    await dropDowngrade(userId);
  }
}
