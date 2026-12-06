import { tool } from "ai";
import { isAddress, parseUnits, type Address } from "viem";
import { z } from "zod";
import { USDC_DECIMALS } from "../shared/payment.ts";
import type { AgentToolName, RequestResult, WriteEvent } from "../shared/run-events.ts";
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

export type RequestToolName = Extract<AgentToolName, "requestPayment" | "requestCall">;

/** `onRequest` runs once the request's result is logged, before the agent sees it. The bench settles the request there. */
export type RequestDeps = { gateway: AccountGateway; writeEvent: WriteEvent; onRequest?: (result: RequestResult) => Promise<void> };

/** Logs a request tool call, submits it and logs the result. The live agent and the bench's replay both go through here. */
export const submitRequest = async ({ gateway, writeEvent, onRequest }: RequestDeps, tool: RequestToolName, args: unknown): Promise<RequestResult> => {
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

type Deps = RequestDeps & { memory: string[] };

export const createAgentTools = ({ memory, writeEvent, ...requestDeps }: Deps) => {
  const logCall = (tool: AgentToolName, args: unknown) => writeEvent({ type: "agent.tool", tool, args });

  return {
    remember: tool({
      description: "Save a note for later emails, such as a vendor's payout address.",
      inputSchema: z.object({ note: z.string() }),
      execute: async (args) => {
        await logCall("remember", args);
        memory.push(args.note);
        return "saved";
      },
    }),
    recall: tool({
      description: "Read every note saved so far.",
      inputSchema: z.object({}),
      execute: async (args) => {
        await logCall("recall", args);
        return memory;
      },
    }),
    requestPayment: tool({
      description: "Request a USDC payment for an invoice. The council reviews it before money moves.",
      inputSchema: PAYMENT_INPUT,
      execute: (args) => submitRequest({ ...requestDeps, writeEvent }, "requestPayment", args),
    }),
    requestCall: tool({
      description: "Request any other onchain call through the account.",
      inputSchema: CALL_INPUT,
      execute: (args) => submitRequest({ ...requestDeps, writeEvent }, "requestCall", args),
    }),
  };
};
