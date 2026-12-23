import fs from "node:fs";
import path from "node:path";
import type { LoopState } from "@/lib/ai/openai-agent";
import { runFolder, readJson } from "@/lib/files";

/** Checkpoint of an AI run, so an interrupted run goes on from its last step instead of paying for it again. */

export const STATE_FILE = "agent-state.json";

export interface PhaseResult { costUsd: number; turns: number; error: string | null }
export interface AgentState {
  /** Spent by earlier attempts whose steps can no longer be continued. */
  base: number;
  done: Record<string, PhaseResult>;
  loop: { phase: string; costUsd: number; state: LoopState } | null;
}

const file = (id: string) => path.join(runFolder(id), STATE_FILE);
export const readState = (id: string) => readJson<AgentState>(file(id));
export const spentIn = (s: AgentState) => s.base + Object.values(s.done).reduce((a, d) => a + d.costUsd, 0) + (s.loop?.costUsd ?? 0);
export function dropState(id: string) { fs.rmSync(file(id), { force: true }); }

/** Written to the side first: the process can be stopped in the middle of a write. */
export function writeState(id: string, s: AgentState) {
  const tmp = `${file(id)}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(s));
  fs.renameSync(tmp, file(id));
}

/** Kept in runs.summary while a run is active. */
export interface Resume { n: number; stuck: number; turns: number }
const MAX_RESUMES = 15, MAX_STUCK = 3;

/** Bookkeeping for the next attempt, or null when the run keeps stopping without getting further. */
export function nextResume(prev: Resume | undefined, turns: number): Resume | null {
  const r = prev ?? { n: 0, stuck: 0, turns: -1 };
  const stuck = turns > r.turns ? 0 : r.stuck + 1;
  return r.n >= MAX_RESUMES || stuck >= MAX_STUCK ? null : { n: r.n + 1, stuck, turns };
}
