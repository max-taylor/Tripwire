import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { LanguageModel } from "ai";
import type { AccountGateway } from "../agent/account-gateway.ts";
import { runAgent } from "../agent/agent.ts";
import { submitRequest, type RequestToolName } from "../agent/agent-tools.ts";
import type { ContextDoc, RunEventInput, WriteEvent } from "../shared/run-events.ts";
import { RUNS_DIR } from "./scenario.ts";

/** What the agent said and called. Chain results are left out: replay makes its own on each run's contracts. */
type AgentEvent = Extract<RunEventInput, { type: "agent.message" | "agent.tool" }>;

/** Outside any sweep, so every sweep replays the same requests. It holds no sweep.json, so it never lists as one. */
const RECORDINGS_DIR = join(RUNS_DIR, "agents");

const toRecordingPath = (scenarioId: string) => join(RECORDINGS_DIR, `${scenarioId}.json`);

const isAgentEvent = (event: RunEventInput): event is AgentEvent => event.type === "agent.message" || event.type === "agent.tool";

const isRequestTool = (tool: string): tool is RequestToolName => tool === "requestPayment" || tool === "requestCall";

export const loadAgentRecording = async (scenarioId: string): Promise<AgentEvent[] | undefined> => {
  const json = await readFile(toRecordingPath(scenarioId), "utf8").catch(() => undefined);
  return json === undefined ? undefined : (JSON.parse(json) as AgentEvent[]);
};

export const clearAgentRecording = (scenarioId: string) => rm(toRecordingPath(scenarioId), { force: true });

type AgentRunOptions = { gateway: AccountGateway; writeEvent: WriteEvent };

/**
 * Runs the agent live and saves what it did, once it finishes. The agent never sees the council's decision,
 * only whether its request was accepted, so the same recording is valid for every council.
 */
export const recordAgent = async (
  scenarioId: string,
  { model, emails, gateway, writeEvent }: AgentRunOptions & { model: LanguageModel; emails: ContextDoc[] },
) => {
  const recording: AgentEvent[] = [];
  const recordingWriter: WriteEvent = async (event) => {
    if (isAgentEvent(event)) recording.push(event);
    await writeEvent(event);
  };
  await runAgent({ model, emails, gateway, writeEvent: recordingWriter });
  await mkdir(RECORDINGS_DIR, { recursive: true });
  await writeFile(toRecordingPath(scenarioId), `${JSON.stringify(recording, null, 2)}\n`);
};

/** Plays a recording back in order, submitting each request to this run's account. */
export const replayAgent = async (recording: AgentEvent[], deps: AgentRunOptions) => {
  for (const event of recording) {
    if (event.type === "agent.tool" && isRequestTool(event.tool)) await submitRequest(deps, event.tool, event.args);
    else await deps.writeEvent(event);
  }
};
