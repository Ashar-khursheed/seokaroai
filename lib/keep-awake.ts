import crypto from "node:crypto";
import { config } from "@/lib/config";

/**
 * Shared hosts (LiteSpeed on Hostinger) stop a Node.js process that has had no new request for 300 s,
 * whatever it is working on. An open stream does not count, and several processes can share the traffic.
 */
const g = globalThis as unknown as { __skInstance?: string };
/** Random, so the public answer says nothing about the machine. */
export const instance = (g.__skInstance ??= crypto.randomBytes(6).toString("hex"));

/** Visit our own public address until this process is the one that answers. Called only while it has work. */
export async function keepAwake(): Promise<boolean> {
  if (!config.isProd || !config.appUrl.startsWith("https://")) return false;
  for (let i = 0; i < 6; i++) {
    try {
      const r = await fetch(`${config.appUrl}/api/worker?t=${Date.now()}${i}`, { cache: "no-store", signal: AbortSignal.timeout(10_000) });
      if (((await r.json()) as { instance?: string }).instance === instance) return true;
    } catch { return false; } // the next round tries again
  }
  return false;
}
