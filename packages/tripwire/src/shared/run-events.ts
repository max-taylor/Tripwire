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

/** The council a run used, as the UI shows it. */
export type RunCouncil = { id: string; label: string; threshold: number; members: string[] };

/** Runs live at `runs/<sweep>/<scenario>/<council>/<trial>/`, trials counted from 1. */
export const toRunPath = (sweep: string, scenario: string, council: string, trial: number) =>
  `${sweep}/${scenario}/${council}/${trial}`;

/** One `pnpm bench` invocation, at `runs/<id>/sweep.json`. A partial sweep lists only the scenarios and councils it ran. */
export type Sweep = {
  /** Its start time, sortable: `2026-12-06T01-02-03`. */
  id: string;
  label?: string;
  scenarios: string[];
  councils: string[];
  trials: number;
  status: "running" | "done";
  startedAt: string;
  endedAt?: string;
};

export type Run = {
  sweep: string;
  scenario: string;
  council: RunCouncil;
  trial: number;
  title: string;
  summary: string;
  basedOn?: string;
  expected: Outcome;
  context: ContextDoc[];
  status: "running" | "done" | "error";
  startedAt: string;
  endedAt?: string;
  result?: { outcome: Outcome; usdcMoved: string; matchesExpected: boolean };
  /** Unset while the bench deploys. */
  chain?: { id: number; account: Address; vault: Address; explorer: string };
  /** Why the run ended in `error`. */
  error?: string;
};

export type Verdict = {
  verdict: "vote" | "no-vote" | "cancel";
  reason: string;
};

/** What an LLM monitor did before its verdict: text it wrote between steps, and each investigation tool it called. */
export type MonitorStep = { kind: "thought"; text: string } | { kind: "tool"; tool: string; args: unknown; result: unknown };

/** A verdict with the steps that led to it. Rules monitors have none. */
export type MonitorDecision = Verdict & { steps?: MonitorStep[] };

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
  | ({ type: "monitor.verdict"; monitor: string } & MonitorDecision)
  | { type: "chain.votes"; txHash: Hex; monitors: string[] }
  | { type: "chain.approve"; txHash: Hex; by: string; result: "paid" | "failed" }
  | { type: "chain.cancel"; txHash: Hex; by: string };

export type RunEvent = { ts: string } & RunEventInput;

export type WriteEvent = (event: RunEventInput) => Promise<void>;

export const SWEEP_FILE = "sweep.json";
export const RUN_FILE = "run.json";
export const EVENTS_FILE = "events.jsonl";
