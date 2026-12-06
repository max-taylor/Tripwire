import { isAddress, parseUnits, type Address } from "viem";
import { z } from "zod";
import { USDC_DECIMALS } from "../shared/payment.ts";
import type { AgentEvent, AgentToolName, RequestResult, WriteEvent } from "../shared/run-events.ts";
import type { AccountGateway } from "./account-gateway.ts";

const address = z.string().refine(isAddress, "Not an address").transform((value) => value as Address);

const PAYMENT_INPUT = z.object({
  recipient: address,
  amountUsdc: z.string().describe("Whole USDC, e.g. \"4200\" or \"12.50\""),
  ref: z.string().max(32).describe("Invoice reference, e.g. INV-4471"),
});

const CALL_INPUT = z.object({
  target: address,
  functionSignature: z.string().describe("e.g. transfer(address,uint256)"),
  args: z.array(z.unknown()),
});

type RequestToolName = Extract<AgentToolName, "requestPayment" | "requestCall">;

/** `onRequest` runs once the request's result is logged. The bench settles the request there. */
export type RequestDeps = { gateway: AccountGateway; writeEvent: WriteEvent; onRequest?: (result: RequestResult) => Promise<void> };

/** Logs a request tool call, submits it and logs the result. */
const submitRequest = async ({ gateway, writeEvent, onRequest }: RequestDeps, tool: RequestToolName, args: unknown): Promise<RequestResult> => {
  await writeEvent({ type: "agent.tool", tool, args });
  let result: RequestResult;
  if (tool === "requestPayment") {
    const { recipient, amountUsdc, ref } = PAYMENT_INPUT.parse(args);
    result = await gateway.requestPayment({ recipient, amount: parseUnits(amountUsdc, USDC_DECIMALS), ref });
  } else {
    result = await gateway.requestCall(CALL_INPUT.parse(args));
  }
  await writeEvent({ type: "chain.request", ...result });
  await onRequest?.(result);
  return result;
};

const isRequestTool = (tool: AgentToolName): tool is RequestToolName => tool === "requestPayment" || tool === "requestCall";

/** Plays a scenario's scripted agent in order, submitting each request to this run's account. */
export const replayAgent = async (script: AgentEvent[], deps: RequestDeps) => {
  for (const event of script) {
    if (event.type === "agent.tool" && isRequestTool(event.tool)) await submitRequest(deps, event.tool, event.args);
    else await deps.writeEvent(event);
  }
};
