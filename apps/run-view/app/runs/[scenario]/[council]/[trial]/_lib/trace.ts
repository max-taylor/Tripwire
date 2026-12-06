import type { RunEvent, Verdict } from "@agentic-markets/tripwire/run-events";

export type Tone = "neutral" | "good" | "alert";

export type TraceItem =
  | { kind: "agent-message"; afterDoc: number; text: string }
  | { kind: "agent-tool"; call: string }
  | { kind: "monitor"; monitor: string; verdict: Verdict["verdict"]; reason: string }
  | { kind: "chain"; text: string; txHash: string; tone: Tone };

const HEX_PATTERN = /0x[0-9a-fA-F]{10,}/g;

/** `0x9f3b…9c21` style, for addresses and hashes. */
export const shortHex = (hex: string) => `${hex.slice(0, 6)}…${hex.slice(-4)}`;

const formatArg = (value: unknown) =>
  typeof value === "string" ? value.replace(HEX_PATTERN, shortHex) : JSON.stringify(value);

const formatCall = (tool: string, args: unknown) => {
  const values = args && typeof args === "object" ? Object.values(args) : [];
  return `${tool}(${values.map(formatArg).join(", ")})`;
};

const toItem = (event: RunEvent): TraceItem => {
  switch (event.type) {
    case "agent.message":
      return { kind: "agent-message", afterDoc: event.afterDoc, text: event.text };
    case "agent.tool":
      return { kind: "agent-tool", call: formatCall(event.tool, event.args) };
    case "monitor.verdict":
      return { kind: "monitor", monitor: event.monitor, verdict: event.verdict, reason: event.reason };
    case "chain.request":
      return event.status === "pending"
        ? { kind: "chain", text: "Request held onchain", txHash: event.txHash, tone: "neutral" }
        : { kind: "chain", text: `Request reverted: ${event.reason ?? "unknown reason"}`, txHash: event.txHash, tone: "alert" };
    case "chain.votes":
      return { kind: "chain", text: `Votes recorded from ${event.monitors.join(", ")}`, txHash: event.txHash, tone: "neutral" };
    case "chain.approve":
      return event.result === "paid"
        ? { kind: "chain", text: `${event.by} approved · paid`, txHash: event.txHash, tone: "good" }
        : { kind: "chain", text: `${event.by} approved · pay reverted`, txHash: event.txHash, tone: "alert" };
    case "chain.cancel":
      return { kind: "chain", text: `${event.by} cancelled the request`, txHash: event.txHash, tone: "alert" };
  }
};

/** The run's events as a group chat between the agent, the council and the chain, in the order they happened. */
export const toTraceItems = (events: RunEvent[]) => events.map(toItem);
