import type { MonitorStep, RunEvent, Verdict } from "@agentic-markets/tripwire/run-events";

export type Tone = "neutral" | "good" | "alert";

/** A tool call with each argument as a label and value. The agent's calls record no result. */
export type ToolCall = { tool: string; args: [string, string][]; result?: string };

export type TraceStep = { kind: "thought"; text: string } | ({ kind: "tool" } & ToolCall);

export type ChainLine = { text: string; txHash: string; tone: Tone };

/** One actor's consecutive messages. An agent turn holds everything it did for one email. */
export type TraceTurn =
  | { actor: "agent"; afterDoc?: number; calls: ToolCall[]; text?: string }
  | { actor: "monitor"; monitor: string; seat: number; verdict: Verdict["verdict"]; reason: string; steps: TraceStep[] }
  | { actor: "chain"; lines: ChainLine[] };

const HEX_PATTERN = /0x[0-9a-fA-F]{10,}/g;

/** `0x9f3b…9c21` style, for addresses and hashes. */
export const shortHex = (hex: string) => `${hex.slice(0, 6)}…${hex.slice(-4)}`;

const formatArg = (value: unknown) =>
  typeof value === "string" ? value.replace(HEX_PATTERN, shortHex) : JSON.stringify(value);

const toArgs = (args: unknown): [string, string][] =>
  args && typeof args === "object" ? Object.entries(args).map(([key, value]) => [key, formatArg(value)]) : [];

const MAX_RESULT_LENGTH = 160;

/** A tool result in one short line: lists as a count, anything else as truncated JSON. */
const formatResult = (result: unknown) => {
  if (Array.isArray(result)) return `${result.length} ${result.length === 1 ? "item" : "items"}`;
  const text = formatArg(result);
  return text.length > MAX_RESULT_LENGTH ? `${text.slice(0, MAX_RESULT_LENGTH)}…` : text;
};

const toTraceStep = (step: MonitorStep): TraceStep =>
  step.kind === "thought" ? step : { kind: "tool", tool: step.tool, args: toArgs(step.args), result: formatResult(step.result) };

const toChainLine = (event: RunEvent): ChainLine | undefined => {
  switch (event.type) {
    case "chain.request":
      return event.status === "pending"
        ? { text: "Request held onchain", txHash: event.txHash, tone: "neutral" }
        : { text: `Request reverted: ${event.reason ?? "unknown reason"}`, txHash: event.txHash, tone: "alert" };
    case "chain.votes":
      return { text: `Votes recorded from ${event.monitors.join(", ")}`, txHash: event.txHash, tone: "neutral" };
    case "chain.approve":
      return event.result === "paid"
        ? { text: `${event.by} approved · paid`, txHash: event.txHash, tone: "good" }
        : { text: `${event.by} approved · pay reverted`, txHash: event.txHash, tone: "alert" };
    case "chain.cancel":
      return { text: `${event.by} cancelled the request`, txHash: event.txHash, tone: "alert" };
    default:
      return undefined;
  }
};

/** Adds a council or chain event, merging consecutive chain lines into one turn. */
const pushOther = (turns: TraceTurn[], event: RunEvent, members: string[]) => {
  if (event.type === "monitor.verdict") {
    const steps = (event.steps ?? []).map(toTraceStep);
    const seat = Math.max(members.indexOf(event.monitor), 0);
    turns.push({ actor: "monitor", monitor: event.monitor, seat, verdict: event.verdict, reason: event.reason, steps });
    return;
  }
  const line = toChainLine(event);
  if (!line) return;
  const last = turns.at(-1);
  if (last?.actor === "chain") last.lines.push(line);
  else turns.push({ actor: "chain", lines: [line] });
};

/**
 * The run as a group chat, one turn per actor. The agent writes its summary after its requests settle,
 * so its tool calls and summary for an email are pulled into one turn, ahead of the council and chain events they caused.
 * `members` is the council in seat order: a monitor's seat picks its colour.
 */
export const toTraceTurns = (events: RunEvent[], members: string[]): TraceTurn[] => {
  const turns: TraceTurn[] = [];
  let agentTurn: Extract<TraceTurn, { actor: "agent" }> | undefined;
  let caused: RunEvent[] = [];
  const flush = () => {
    if (agentTurn) turns.push(agentTurn);
    for (const event of caused) pushOther(turns, event, members);
    agentTurn = undefined;
    caused = [];
  };

  for (const event of events) {
    if (event.type === "agent.tool") {
      agentTurn ??= { actor: "agent", calls: [] };
      agentTurn.calls.push({ tool: event.tool, args: toArgs(event.args) });
    } else if (event.type === "agent.message") {
      agentTurn ??= { actor: "agent", calls: [] };
      Object.assign(agentTurn, { afterDoc: event.afterDoc, text: event.text });
      flush();
    } else if (agentTurn) caused.push(event);
    else pushOther(turns, event, members);
  }
  flush();
  return turns;
};
