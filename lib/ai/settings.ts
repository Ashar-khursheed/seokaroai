import { eq } from "drizzle-orm";
import { db, parseJson, schema } from "@/lib/db";

export type Provider = "claude" | "openai";

export interface AiSettings {
  provider: Provider;
  claudeModel: string;
  openaiModel: string;
  /** Hybrid: this stronger model writes the strategy and reports after openaiModel collects data. Empty = one model. */
  openaiStrategyModel?: string;
  /** Optional USD-per-1M-token prices for the OpenAI model, overriding lib/ai/pricing.ts. */
  openaiPrice?: { input?: number; cachedInput?: number; output?: number } | null;
}

export const CLAUDE_MODELS = ["claude-sonnet-5-5", "claude-opus-5-5", "claude-haiku-5-5"];

export function defaults(): AiSettings {
  return {
    provider: process.env.AI_PROVIDER === "openai" ? "openai" : "claude",
    claudeModel: process.env.SEO_MODEL || "claude-sonnet-5-5",
    openaiModel: process.env.OPENAI_MODEL || "gpt-6.1-terra",
    openaiStrategyModel: process.env.OPENAI_STRATEGY_MODEL ?? "gpt-6.2-sol",
  };
}

/**
 * OpenAI models that have been shut down, mapped to the replacement OpenAI lists on its deprecations
 * page. A saved setting or env value naming one of these would fail every run, so it is swapped on read.
 */
const RETIRED_OPENAI: Record<string, string> = {
  "gpt-5": "gpt-6.2-sol", "gpt-5-2025-08-07": "gpt-6.2-sol",
  "gpt-5-mini": "gpt-6.1-terra", "gpt-5-mini-2025-08-07": "gpt-6.1-terra",
  "gpt-5-nano": "gpt-6-luna", "gpt-5-nano-2025-08-07": "gpt-6-luna",
};

function replaceRetired(s: AiSettings): AiSettings {
  const swap = (m?: string) => (m ? RETIRED_OPENAI[m.trim()] ?? m : m);
  const openaiModel = swap(s.openaiModel)!;
  // A custom price was set for the old model; it would under-meter the replacement.
  const openaiPrice = openaiModel === s.openaiModel ? s.openaiPrice : null;
  return { ...s, openaiModel, openaiStrategyModel: swap(s.openaiStrategyModel), openaiPrice };
}

export async function providerReady(p: Provider): Promise<boolean> {
  const { anthropicKey, openaiKey } = await import("@/lib/integrations");
  return p === "claude" ? !!(await anthropicKey()) : !!(await openaiKey());
}

/** Platform AI settings (admin-editable, stored in app_kv), falling back to env defaults. */
export async function getAiSettings(): Promise<AiSettings> {
  try {
    const [row] = await db().select().from(schema.appKv).where(eq(schema.appKv.k, "ai")).limit(1);
    return replaceRetired({ ...defaults(), ...parseJson<Partial<AiSettings>>(row?.v, {}) });
  } catch {
    return replaceRetired(defaults());
  }
}

export async function saveAiSettings(s: AiSettings) {
  const v = JSON.stringify(s);
  await db().insert(schema.appKv).values({ k: "ai", v, updatedAt: new Date() }).onDuplicateKeyUpdate({ set: { v, updatedAt: new Date() } });
}
