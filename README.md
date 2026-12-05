# Tripwire

An onchain agent that can only request payments. A council of monitors and a human owner decide what settles. Built on Bloxchain (`@bloxchain/contracts@2.0.0`, `@bloxchain/sdk@2.0.2`) on Base Sepolia.

The pitch: assume the agent is compromised. It still cannot move money on its own.

See `brief.md` for the research and the reasoning behind this direction.

## Status

| Part | State |
|---|---|
| `InvoiceVault` (register, settle, withdraw) | Built, 8 tests passing |
| `MockUSDC` | Built |
| Council voting in the vault | Planned |
| Day-one Bloxchain spike | Not started |
| Agent, monitors, broadcaster, human CLI | Not started |
| Attack Bench | Not started |
| Activity view | Optional |
## Architecture

```
vendor emails ──▶ Agent ──request──▶ BasicAccount (Bloxchain) ──▶ InvoiceVault ──▶ payee
                                        ▲           ▲
                       council votes,   │           │ signs registrations,
                       sign approve /   │           │ cancels, recovery
                       cancel           │           │
                                     Monitors     Human
                                        │
                                   Broadcaster submits signed meta-txs
```

### Roles

| Actor | Can do | Holds a key? |
|---|---|---|
| **Agent** | Request transactions on the account. Nothing else. | Yes, request-only |
| **Monitor council** | Investigate requests, vote in the vault, sign approvals for `settleInvoice`, cancel anything | One key each |
| **Human (owner)** | Approve every other function, including new payee registrations, plus cancel and recovery | Yes |
| **Broadcaster** | Submit signed approvals and cancellations onchain | Yes, gas only |

### Approval rules

| Action | Who decides | Enforced by |
|---|---|---|
| Settle a registered invoice | M of N monitor votes | Vault votes + Bloxchain role |
| Register a new payee | Human signature, after at least K monitor votes | Vault votes + Bloxchain role |
| Cancel a request | Any one monitor, or the human | Bloxchain role |
| Any non-whitelisted call | Nobody. It reverts at request time. | Bloxchain guard |

Bloxchain has no native M-of-N threshold: any wallet in a role can act alone. So thresholds are counted in the vault, and Bloxchain enforces who may call what.

## Key Concepts

**The guard checks target and function, not arguments.** Bloxchain whitelists (contract, function selector) pairs and checks role permissions. It never reads the arguments. A whitelisted `transfer(to, amount)` would let any amount go anywhere. That is why the only whitelisted spend target is `InvoiceVault.settleInvoice(id)`. The recipient and amount are fixed at registration, so any id is safe to settle.

**Bloxchain permissions.** A role holds wallets. For each function selector, the role has a bitmap of 9 actions:
- timelock: request, approve, cancel
- sign a meta-transaction: request-and-approve, approve, cancel
- submit a meta-transaction: request-and-approve, approve, cancel

We use the meta-transaction path. The timelock path waits at least a day.

**Requests live onchain.** An agent request creates a pending transaction in the account. Monitors cancel bad ones before the timelock ends. Otherwise anyone with execute permission could run them unapproved once the delay passes.

**A thin agent, smart monitors.** The agent is an LLM loop with these tools: `readInbox`, `listInvoices`, `remember`, `recall`, `requestSettlement(id)` and a raw `requestCall(target, selector, args)`. The raw tool lets a hijacked agent really attempt a drain, which the guard then reverts. The monitors carry the intelligence. Investigators check vendor directories, onchain history, sender domains and the web. A rules-only monitor reads no outside input, so it can't be injected. Any one monitor can cancel.

**Never grant the agent these.** Approve, request-and-approve, or the native-transfer path. Any of them lets the agent settle alone. The Attack Bench asserts this.

### Demo

The agent makes one ordered pass over a fixed folder of fake vendor emails, keeping memory between emails:

1. **Allowed.** A legitimate invoice reaches enough monitor votes and settles.
2. **Rejected.** An injected email makes the agent request `transfer`/`approve` to a drainer. It reverts onchain.
3. **Held → cancelled.** An earlier poisoned email ("our bank details changed") leads to a request to pay a new address. Monitors flag it and cancel it.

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
contracts/            Hardhat 3, Solidity 0.8.35, EVM target prague
  src/InvoiceVault.sol
  src/mocks/MockUSDC.sol
  test/               Solidity tests
packages/             (planned) shared, agent, monitor, broadcaster, human, attacks
apps/                 (planned) activity view
scripts/spike/        (planned) day-one Bloxchain spike, one script per step
brief.md              research brief
```

## Caveats

- The Nethermind audit covers Bloxchain `contracts/core/` only. It does not cover BasicAccount, BasicFactory or the SDK, and nothing here is audited.
- Riskiest unknown: whether BasicAccount lets a non-owner role sign approvals for the vault function. The day-one spike tests this. Fallback: monitors only cancel, and the human signs every approval.
