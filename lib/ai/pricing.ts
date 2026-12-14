/**
 * Token prices in USD per 1M tokens, used to meter OpenAI runs (Claude runs are metered by the
 * Agent SDK itself). These are defaults for budgeting only: check openai.com/api/pricing and set
 * exact numbers in Admin → Settings, which override this table.
 */
export interface Price { input: number; cachedInput: number; output: number }

export const OPENAI_PRICES: Record<string, Price> = {
  // Standard tier, from developers.openai.com/api/docs/pricing (checked 14 Dec 2026).
  "gpt-6.2-sol": { input: 2, cachedInput: 0.1, output: 10 },
  "gpt-6.1-terra": { input: 1, cachedInput: 0.05, output: 5 },
};

export function priceFor(model: string, override?: Partial<Price> | null): Price {
  const base = OPENAI_PRICES[model] ?? Object.entries(OPENAI_PRICES).find(([k]) => model.startsWith(k))?.[1] ?? OPENAI_PRICES["gpt-6.2-sol"];
  return { ...base, ...Object.fromEntries(Object.entries(override ?? {}).filter(([, v]) => typeof v === "number" && v > 0)) } as Price;
}

export interface Usage { input: number; cached: number; output: number }

export function costOf(u: Usage, p: Price): number {
  const fresh = Math.max(0, u.input - u.cached);
  return (fresh * p.input + u.cached * p.cachedInput + u.output * p.output) / 1_000_000;
}
