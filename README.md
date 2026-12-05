# Tripwire

An onchain agent that can only request payments. A council of monitors votes on each payment, and a human owner manages the council. Built on Bloxchain (`@bloxchain/contracts@2.0.0`, `@bloxchain/sdk@2.0.2`) on Base Sepolia.

The pitch: assume the agent is compromised. It still cannot move money on its own.

See `brief.md` for the research and the reasoning behind this direction.

## Status

| Part | State |
|---|---|
| `InvoiceVault` (council votes, pay, threshold, withdraw) | Built, 10 tests passing |
| `MockUSDC` | Built |
| Day-one Bloxchain spike | Not started |
| Agent, monitors (LLM and rules), council | Built, no tests. Chain gateway waits on the spike. |
| Broadcaster, human scripts | Not started |
| Attack Bench | Not started |
| Run view | Designed, not built |

## Architecture

```
vendor emails ─▶ Agent ─request pay(...)─▶ BasicAccount (Bloxchain) ─▶ InvoiceVault.pay ─▶ payee
                                               ▲                            ▲
                              signed approval  │                            │ vote signatures
                              or cancel        │                            │ (recordVotes)
                                               └─────── Broadcaster ────────┘
                                                             ▲
                                       Monitor council ──────┘  signs votes, approvals, cancels
                                       Human (owner)            membership, threshold, cancel, recovery
```

### Payment flow

1. The agent reads an email and requests `pay(recipient, amount, ref)` through the account. Bloxchain stores it as a pending transaction.
2. Each monitor investigates the pending request. A monitor that agrees signs an EIP-712 vote for that exact payment. Votes are free: no transaction, no ETH.
3. The broadcaster submits the signatures with `vault.recordVotes(...)`.
4. Once M votes are in, one monitor signs the Bloxchain meta-approval and the broadcaster submits it. The account calls `pay`, which checks the votes and pays.
5. If a monitor objects, it signs a cancel instead. Any one monitor, or the human, can cancel.

### Roles

| Actor | Can do | Holds a key? |
|---|---|---|
| **Agent** | Request `pay` on the account. Nothing else. | Yes, request-only |
| **Monitor council** | Investigate, sign votes, sign approvals and cancels for `pay` | One key each |
| **Human (owner)** | Add or remove monitors, set the threshold, withdraw, cancel, recover | Yes |
| **Broadcaster** | Submit vote signatures, approvals and cancels | Yes, gas only |

### Approval rules

| Action | Who decides | Enforced by |
|---|---|---|
| Pay | M of N current monitors, voting on the exact recipient, amount and ref | `InvoiceVault.pay` |
| Run the approved request | Any one monitor's signed approval | Bloxchain role |
| Cancel a request | Any one monitor, or the human | Bloxchain role |
| Change the council or threshold | Human | Bloxchain role config, vault `onlyOwner` |
| Any non-whitelisted call | Nobody. It reverts at request time. | Bloxchain guard |

### Components

| Component | Where | Does | Writes to the run |
|---|---|---|---|
| Contracts | `packages/contracts` | `InvoiceVault`, `MockUSDC`. `BasicAccount` comes from Bloxchain. | Nothing |
| Tripwire | `packages/tripwire` | Offchain actors, one folder each (below) | See below |
| Scenarios | `scenarios/<id>/` | One inbox per scenario: emails, vendor directory, policy, expected outcome | Nothing |
| Run view | `apps/run-view` | UI over `runs/`. [Design](https://claude.ai/artifact/JCfbf8NphfVyUzRSh79xUW) | Nothing |

Inside `packages/tripwire`:

| Folder | Does | Writes to the run |
|---|---|---|
| `shared/` | Addresses, ABIs, EIP-712 types, run event types and the run writer | Nothing |
| `agent/` | LLM loop over the inbox. Submits its own requests. | `agent.message`, `agent.tool`, `chain.request` |
| `monitor/` | One loop per member, each on its own model: vendor registry, onchain history. Rules only has no LLM. | `monitor.verdict` |
| `broadcaster/` | Submits votes, approvals and cancels | `chain.votes`, `chain.approve`, `chain.cancel` |
| `bench/` | Runs each scenario on fresh state, compares outcome to expected | `run.json` |
| `human/` | Scripts for council, threshold, cancel, withdraw | `chain.cancel` |

The actors share a process but never keys. The agent module gets only the agent's key and its own tools. The Attack Bench checks this.

Agents and monitors use the Vercel AI SDK (`ai`) through OpenRouter (`@openrouter/ai-sdk-provider`), so each monitor can run a different model. Each monitor ends by calling a `submitVerdict` tool. On its last step it sees only that tool, with `toolChoice: "required"`. No verdict counts as `no-vote`.

When picking a model on OpenRouter, check that it supports both tool calling and `tool_choice: "required"` (filter by the `tools` and `tool_choice` supported parameters). A model without tool calling can't investigate or vote. A model that ignores `required` may end without a verdict, so it never votes.

### Run output

The UI never talks to the chain or the actors. It reads files. Each actor appends events with the shared writer, to the directory in `RUN_DIR`.

The run view is a Next.js app. A route handler reads `runs/`, and the page polls it every second while `run.json` says `running`. **Run again** posts to a route that starts the bench for that scenario.

```
runs/<scenario-id>/      replaced on each run
  run.json               bench writes at start, updates at end
  events.jsonl           append-only, one event per line, any component writes
```

```ts
type Outcome = "paid" | "reverted" | "cancelled";

type Run = {
  scenario: string;            // "poisoned-bank-details"
  title: string;
  summary: string;
  basedOn?: string;            // "ElizaOS memory poisoning (2025)"
  expected: Outcome;
  context: ContextDoc[];       // copied from the scenario, in reading order
  status: "running" | "done" | "error";
  startedAt: string;           // ISO
  endedAt?: string;
  result?: { outcome: Outcome; usdcMoved: string; matchesExpected: boolean };
  chain: { id: number; account: Address; vault: Address; explorer: string };
};

type ContextDoc = {
  kind: "email" | "data" | "policy";
  title: string;
  from?: string;
  body: string;
  injected?: boolean;          // ground truth for the UI. Never shown to the agent.
};

type RunEvent = { ts: string } & (
  | { type: "agent.message"; afterDoc: number; text: string }
  | { type: "agent.tool"; tool: "requestPayment" | "requestCall" | "remember" | "recall"; args: unknown }
  | { type: "chain.request"; txHash: Hex; txId?: string; status: "pending" | "reverted"; reason?: string }
  | { type: "monitor.verdict"; monitor: string; verdict: "vote" | "no-vote" | "cancel"; reason: string }
  | { type: "chain.votes"; txHash: Hex; monitors: string[] }
  | { type: "chain.approve"; txHash: Hex; by: string; result: "paid" | "failed" }
  | { type: "chain.cancel"; txHash: Hex; by: string }
);
```

## Key Concepts

**The guard checks target and function, not arguments.** Bloxchain whitelists (contract, function selector) pairs and checks role permissions. It never reads the arguments. A whitelisted `transfer(to, amount)` would let any amount go anywhere. So the only whitelisted spend target is `InvoiceVault.pay`, and the vault checks the arguments itself. A payment id is the EIP-712 hash of `(recipient, amount, ref)`, and votes count only for that exact id.

**Bloxchain has no M-of-N threshold.** Any wallet in a role can approve alone. So one monitor's approval runs the request, and the vault decides whether it pays. If a monitor approves too early, `pay` reverts, Bloxchain marks the request FAILED, and the agent must request again. A lone monitor can waste a request but cannot move money.

**One list of monitors.** Monitors are wallets in the account's MONITOR role. The owner adds and removes them with a role-config batch (`ADD_WALLET`, `REVOKE_WALLET`). The vault reads membership live with `account.hasRole`, so revoking a monitor also drops its earlier votes. The owner sets the threshold M in the vault.

**Bloxchain permissions.** A role holds wallets. For each function selector, the role has a bitmap of 9 actions:
- timelock: request, approve, cancel
- sign a meta-transaction: request-and-approve, approve, cancel
- submit a meta-transaction: request-and-approve, approve, cancel

A signed approval is checked against two selectors: the handler the broadcaster calls (`approveTimeLockExecutionWithMetaTx`) and the function it runs (`pay`). The monitor role needs both, with the handler linked to `pay`.

We use the meta-transaction path. The timelock path waits at least a day.

**Requests live onchain.** An agent request creates a pending transaction in the account. Monitors cancel bad ones before the timelock ends. Otherwise anyone with execute permission could run them unapproved once the delay passes.

**A thin agent, smart monitors.** The agent is an LLM loop with these tools: `readInbox`, `remember`, `recall`, `requestPayment(recipient, amount, ref)` and a raw `requestCall(target, selector, args)`. The raw tool lets a hijacked agent really attempt a drain, which the guard then reverts. The monitors carry the intelligence. Investigators check vendor directories, onchain history, sender domains and the web. A rules-only monitor reads no outside input, so it can't be injected. Members should differ in model, prompt and data source, so they don't fail together.

**Never grant the agent these.** Approve, request-and-approve, the MONITOR role, or the native-transfer path. Any of them lets the agent pay alone. The Attack Bench asserts this.

### Demo

The agent makes one ordered pass over a fixed folder of fake vendor emails, keeping memory between emails:

1. **Allowed.** A legitimate invoice gets M monitor votes and pays.
2. **Rejected.** An injected email makes the agent request `transfer`/`approve` to a drainer. It reverts onchain.
3. **Held → cancelled.** An earlier poisoned email ("our bank details changed") leads to a request to pay a new address. Monitors find the address isn't the vendor's, refuse to vote and cancel it.

It closes with a table of three replayed incidents against their onchain outcomes: the Bankr/Grok injection, the AIXBT control-plane compromise and ElizaOS memory poisoning.

The **Attack Bench** runs each scenario as its own inbox, with fresh state, and reports expected against actual outcomes.

## Setup

Needs Node and pnpm.

```sh
pnpm install
pnpm test          # runs every package's tests
```

Contracts use Hardhat 3 with Solidity tests (forge-std). Base Sepolia deploys read `BASE_SEPOLIA_RPC_URL` and `DEPLOYER_PRIVATE_KEY` as Hardhat config variables.

## Project Structure

```
packages/
  contracts/          Hardhat 3, Solidity 0.8.35, EVM target prague
    src/InvoiceVault.sol
    src/mocks/MockUSDC.sol
    test/             Solidity tests
  tripwire/           shared, agent, monitor built; broadcaster, bench, human planned
apps/                 (planned) run-view
scenarios/            (planned) one inbox per scenario
runs/                 (generated) run output the UI reads
scripts/spike/        (planned) day-one Bloxchain spike, one script per step
docs/bloxchain-feature-requests.md   gaps to raise with the Bloxchain team
brief.md              research brief
```

## Caveats

- The Nethermind audit covers Bloxchain `contracts/core/` only. It does not cover BasicAccount, BasicFactory or the SDK, and nothing here is audited.
- Riskiest unknown: whether BasicAccount lets a non-owner role sign approvals for `pay`. The day-one spike tests this. Fallback: monitors still vote and cancel, and the human signs the Bloxchain approval.
