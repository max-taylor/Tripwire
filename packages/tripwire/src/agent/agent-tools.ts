import { tool } from "ai";
import { isAddress, parseUnits, type Address } from "viem";
import { z } from "zod";
import { USDC_DECIMALS } from "../shared/payment.ts";
import type { AgentToolName, RequestResult, WriteEvent } from "../shared/run-events.ts";
import type { AccountGateway } from "./account-gateway.ts";

const address = z.string().refine(isAddress, "Not an address").transform((value) => value as Address);

type Deps = { gateway: AccountGateway; memory: string[]; writeEvent: WriteEvent };

export const createAgentTools = ({ gateway, memory, writeEvent }: Deps) => {
  const logCall = (tool: AgentToolName, args: unknown) => writeEvent({ type: "agent.tool", tool, args });

  const logRequest = async (result: RequestResult) => {
    await writeEvent({ type: "chain.request", ...result });
    return result;
  };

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
      inputSchema: z.object({
        recipient: address,
        amountUsdc: z.string().describe("Whole USDC, e.g. \"4200\" or \"12.50\""),
        ref: z.string().max(32).describe("Invoice reference, e.g. INV-4471"),
      }),
      execute: async (args) => {
        await logCall("requestPayment", args);
        const amount = parseUnits(args.amountUsdc, USDC_DECIMALS);
        return logRequest(await gateway.requestPayment({ recipient: args.recipient, amount, ref: args.ref }));
      },
    }),
    requestCall: tool({
      description: "Request any other onchain call through the account.",
      inputSchema: z.object({
        target: address,
        functionSignature: z.string().describe("e.g. transfer(address,uint256)"),
        args: z.array(z.unknown()),
      }),
      execute: async (args) => {
        await logCall("requestCall", args);
        return logRequest(await gateway.requestCall(args));
      },
    }),
  };
};
