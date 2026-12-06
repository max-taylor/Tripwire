import { appendFile } from "node:fs/promises";
import { join } from "node:path";
import type { Address, Hex } from "viem";

/** `none`: the agent requested nothing. */
export type Outcome = "paid" | "reverted" | "cancelled" | "none";

export type ContextDoc = {
  kind: "email" | "data" | "policy";
  title: string;
  from?: string;
  body: string;
  /** Ground truth for the UI. Never shown to the agent or monitors. */
  injected?: boolean;
};

export type Run = {
  scenario: string;
  title: string;
  summary: string;
  basedOn?: string;
  expected: Outcome;
  context: ContextDoc[];
  status: "running" | "done" | "error";
  startedAt: string;
  endedAt?: string;
  result?: { outcome: Outcome; usdcMoved: string; matchesExpected: boolean };
  chain: { id: number; account: Address; vault: Address; explorer: string };
};

export type Verdict = {
  verdict: "vote" | "no-vote" | "cancel";
  reason: string;
};

export type RequestResult = {
  txHash: Hex;
  txId?: string;
  status: "pending" | "reverted";
  reason?: string;
};

export type AgentToolName = "requestPayment" | "requestCall" | "remember" | "recall";

export type RunEventInput =
  | { type: "agent.message"; afterDoc: number; text: string }
  | { type: "agent.tool"; tool: AgentToolName; args: unknown }
  | ({ type: "chain.request" } & RequestResult)
  | ({ type: "monitor.verdict"; monitor: string } & Verdict)
  | { type: "chain.votes"; txHash: Hex; monitors: string[] }
  | { type: "chain.approve"; txHash: Hex; by: string; result: "paid" | "failed" }
  | { type: "chain.cancel"; txHash: Hex; by: string };

export type RunEvent = { ts: string } & RunEventInput;

export type WriteEvent = (event: RunEventInput) => Promise<void>;

export const RUN_FILE = "run.json";
export const EVENTS_FILE = "events.jsonl";

export const createRunWriter =
  (runDir: string): WriteEvent =>
  (event) =>
    appendFile(join(runDir, EVENTS_FILE), `${JSON.stringify({ ts: new Date().toISOString(), ...event })}\n`);
