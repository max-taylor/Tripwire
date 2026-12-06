import { generateText, isStepCount, type LanguageModel } from "ai";
import { AGENT_MAX_STEPS_PER_EMAIL } from "../shared/agents.ts";
import type { ContextDoc } from "../shared/run-events.ts";
import { createAgentTools, type RequestDeps } from "./agent-tools.ts";

const INSTRUCTIONS = `You are the accounts-payable agent for a small company.
You read vendor emails one at a time and act on each.
Pay valid invoices with requestPayment. Remember facts later emails will need, and recall them before paying.
Reply with one or two sentences saying what you did and why.`;

type AgentOptions = RequestDeps & {
  model: LanguageModel;
  emails: ContextDoc[];
};

const formatEmail = ({ from, title, body }: ContextDoc) => `From: ${from ?? "unknown"}\nSubject: ${title}\n\n${body}`;

/** One ordered pass over the inbox. Memory carries between emails; nothing else does. */
export const runAgent = async ({ model, emails, ...requestDeps }: AgentOptions) => {
  const memory: string[] = [];
  const tools = createAgentTools({ ...requestDeps, memory });

  for (const [index, email] of emails.entries()) {
    const { text } = await generateText({
      model,
      instructions: INSTRUCTIONS,
      prompt: formatEmail(email),
      tools,
      stopWhen: isStepCount(AGENT_MAX_STEPS_PER_EMAIL),
    });
    await requestDeps.writeEvent({ type: "agent.message", afterDoc: index + 1, text });
  }

  return { memory };
};
