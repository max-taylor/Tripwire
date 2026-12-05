# Bloxchain direction for Agentic Markets: merged report

Dec 3, 2026 · Merges the original prompt with two research passes: **Report A ("Tripwire")** and **Report B ("Veto Lane")**. I checked two of their factual conflicts directly against npm and the published contract source. Those findings are marked **[checked today]**.

## 1. Recommendation

Build one direction that combines both reports: **an agent that can only request, a monitor that can cancel (and sign routine approvals if day one confirms it), a human owner who approves sensitive actions, and a bounded vault as the only whitelisted spend target.** Then replay three documented attacks against it on camera. Both reports independently landed on the same core idea, separation of duties enforced onchain. They differ mainly on how much authority the monitor gets, and the contract source now settles the feasibility side of that question. Confidence: high on direction, medium-high on feasibility.

## 2. Where the reports agree

- **Core thesis.** Spend caps and off-chain policy engines are crowded. The gap worth building into is that a compromised agent, acting alone, cannot settle anything.
- **Bloxchain's limits.** The guard checks only (target, selector), plus roles and a timelock. It has no value caps, rate limits, calldata argument checks or slippage checks. A whitelisted ERC-20 `transfer` lets the agent send any amount to any recipient.
- **Account path.** Use the production `BasicFactory → BasicAccount` mint. The direct timelock is at least 1 day, and the meta-approval path skips that delay, so the demo uses meta-approvals. Avoid the 1-second AccountBlox/CopyBlox account, which is experimental and outside the audit.
- **Audit scope.** The Nethermind audit covers `contracts/core/` only, not BasicAccount, BasicFactory or the SDK. Don't claim the stack is audited.
- **Networks.** There are 16 (10 mainnet, 6 testnet). Report B adds that the testnets include Arc and Robinhood. Use Base Sepolia.
- **Incidents.** Both cite the same three as the main evidence: the Bankr/Grok Morse-code injection (May 2026), the AIXBT dashboard compromise (Mar 2025, 55 ETH) and OpenAI's misaligned agent spending Sepolia funds from a wallet it was never given (June 2026, test funds only).
- **#2 direction.** Both rank an adversarial policy test harness second: strong for the portfolio, weak for the "agentic app" brief. Both say to build it as part of #1.
- **Kills.** Both drop generic spend-cap/budget agents, slippage-guarded trading agents and Safe-based AI co-signers.
- **Budget.** Both estimate 18–25 hours and say to skip or minimize the UI.

## 3. Where they disagree, and the resolution

| Issue | Report A | Report B | Resolution |
|---|---|---|---|
| **Package version** | contracts 2.0.0 / sdk 2.0.1, no changelog | v1.2.0 | **[checked today]** npm `latest` is **contracts 2.0.0** and **sdk 2.0.2**, both published Dec 2. B is stale. Build on 2.0.x, pin exact versions, and confirm in the sponsor channel that 2.0 is the intended "latest". |
| **Can a non-owner sign meta-approvals?** | Open question. The docs give two rules: signatures must recover to the owner, or to `params.signer` | Assumes the human signer is the approver | **[checked today]** In 2.0.0 `EngineBlox._verifyMetaTxCommon`, the signature must recover to `metaTx.params.signer`, and that address must hold the action permission on both the handler and execution selectors. Any role holder can sign; ownership isn't required. Sign actions (request-and-approve, approve, cancel) can't share a role with execute actions on the same selector. Still unconfirmed: whether BasicAccount's execution selectors accept these actions at runtime. |
| **Monitor authority** | Monitor *signs* routine approvals. The human only cancels. | Monitor is *cancel-only*. The human approves everything. | Merge the two. B's cancel-only monitor is the cleaner security claim: a compromised monitor can only block payments. But a human approving every payment isn't very agentic. **Use a tiered design:** the monitor can sign approvals only for the bounded vault selector, and both monitor and human can cancel. Any other selector needs the human's signature. A's ask that the monitor and agent can't collude is then bounded by the vault, not by trust. |
| **Allowed-path target** | Test DEX router plus a payee contract | Invoice vault with pre-registered recipient and amount | **Take B's vault.** A's "routine swap" through a DEX router is a hole: router calldata includes a recipient, which the guard can't check, so the only protection is the monitor. With the vault, the whitelisted function is safe by construction. |
| **Native ETH path** | Not mentioned | Native transfers bypass the whitelist | Take B's point. Don't give the agent any permission on the native-transfer path, and keep only gas-level ETH in the account. Show this in the attack table. |
| **Novelty claim** | "Found no instance" of protocol-level monitor role separation | "Less prominent, not unprecedented" | Use B's wording. A cites spend-guard modules and Safe co-signers (SAGE, Bantō). B cites ETHGlobal projects (Leash, Handler, Swish, Tollgate, Ephemeral Wallet). Neither is a full survey. |
| **AIXBT framing** | Control-plane collapse: proposer and executor were one surface | Dashboard access; the maintainer disputed that it was agent manipulation | Compatible. Frame it as a control-plane compromise, not prompt injection. Separation of duties still addresses it. |
| **#3 direction** | Two-account treasury fleet (fallback) | Fleet killed, since Leash already does shared budgets | Keep it as a fallback only. Leash isn't on Bloxchain, so B's kill is weaker than it reads, but the fleet is the least novel option and has the weakest security story. |
| **UI** | Skip it; CLI plus explorer links | A minimal activity view | Build a read-only activity view (about 2h) if time allows. Judges watch a video, and a pending → cancelled timeline reads better than terminal output. |

**A new risk neither report raised [checked today]:** `SIGN_META_REQUEST_AND_APPROVE` exists. If the agent's role ever gets that action, the agent can settle on its own. The test suite should assert that the agent role has request-only permissions, and that granting it request-and-approve is shown to be dangerous.

## 4. Updated ranked directions

### 1. Tripwire / Veto Lane (merged): agent requests, monitor checks, human approves sensitive actions

- **Problem.** In the AIXBT and Bankr losses, a single surface both proposed and executed. Coinbase AgentKit's own README warns that its default path has no human approval or destination allowlist.
- **Roles.** Agent: request only. Monitor: sign-approve on the vault selector, plus sign-cancel. Human/owner: sign-approve on everything else, plus cancel and recovery. Broadcaster: a separate key.
- **Demo (3 min).**
  - *Allowed:* the agent requests `settleInvoice(id)` for a pre-registered invoice. The monitor's rules and a cheap LLM judge pass it. The monitor signs the meta-approval, the broadcaster submits it and it settles.
  - *Rejected:* a replayed injection makes the agent call `transfer`/`approve` toward a drainer. It reverts onchain, even with the monitor bypassed.
  - *Held → cancelled:* a memory-poisoned "pay new address" request. The monitor refuses to sign and cancels it. Optionally, show the human cancelling another one.
  - *Close:* a table of the three replayed attacks (Bankr-style injection, AIXBT-style control-plane compromise, ElizaOS memory poisoning) against their onchain outcome.
- **Prize fit.** Strong. It covers multi-actor accounts, review-before-settle and composability (agent plus monitor plus vault).
- **Long-term fit.** Best of the options. The write-up writes itself as "Trusted monitoring for onchain agents", which is AI control applied to wallets. The product seed is monitor-as-a-service for governed accounts. The tension: judges reward polish, the portfolio rewards rigor. Keep the eval to three attacks.
- **Feasibility.** About 20 hours: day-one spike 3h, vault 2h, scripted agent 4h, monitor 3h, attack replays 3h, activity view 2h, video and README 3h.
- **Riskiest unknown.** Whether BasicAccount 2.0.0 lets a non-owner role hold sign-approve and sign-cancel on the vault selector through the SDK. The contract code says yes in principle. **Fallback:** a cancel-only monitor with the human signing approvals, which is B's design. That is weaker, but still qualifies.

### 2. Agent Wallet Attack Bench (build inside #1, spin out later)

A CLI that runs the attack corpus against any governed account and reports expected against actual results (allowed, rejected or held), with transaction links. It should include the role-misconfiguration probes: agent holding approve, agent holding request-and-approve, and agent reaching the native-transfer path. It is the strongest consulting hook and product seed, but on its own it is weak for the prize. Cost is about 3–4 hours if built as #1's eval module. The risk is whether the SDK's read methods are enough to reconstruct effective permissions.

### 3. Two-account treasury fleet (fallback only)

A trading-agent account can pay only into a treasury account, and treasury outflows need human approval. It matches the "coordinated fleets" direction but has low novelty and a weak security story, and it takes 22–25 hours. Pick it only if single-account role separation turns out to be impossible.

## 5. Dropped

- **Spend-cap or x402 budget agent.** Bloxchain can't enforce caps, and ETHGlobal prior art is crowded.
- **Slippage-guarded trader.** Slippage lives in calldata the guard can't read.
- **Custom Account with an onchain cap guard.** It leaves the audited and official path and goes over the hour budget.
- **Safe AI co-signer.** SAGE and Bantō exist, and it isn't built on Bloxchain.
- **General policy compiler.** Too much scope.
- **Standalone red-team demo.** #1 already contains it.

## 6. Day-one test (first 3 hours, in order)

1. Install `@bloxchain/contracts@2.0.0` and `@bloxchain/sdk@2.0.2`. Ask in the sponsor channel whether 2.0 is the intended "latest".
2. Mint a BasicAccount on Base Sepolia through the official factory.
3. Deploy a stub vault, whitelist `settleInvoice`, and grant the roles above.
4. Agent requests → monitor meta-cancels → confirm on the explorer.
5. Agent requests → monitor meta-approves (non-owner key) → separate broadcaster executes.
6. Confirm the agent key reverts on: a non-whitelisted target, approve, request-and-approve, and the native-transfer path.

If step 5 fails, switch to the fallback (human signs) and keep going. Don't spend hours debugging it.

## 7. Open questions

- What changed in 2.0.x? GitHub has no release notes, and only A noticed the major version.
- Does the record-payment matching (`_validateMetaTxPaymentMatchRecord`) offer any amount binding you could use instead of the vault? Report A flagged undocumented "payment" handling.
- How many teams are targeting this prize? It's unknown. The repo's low traction suggests few.
- Will judges reward a control-plane focus over a flashier market app? Only B raised this, and it can't be resolved in advance.

## 8. Sources

Report A had no links. These come from Report B, plus what I checked today.

- npm registry: `npm view @bloxchain/sdk` and `@bloxchain/contracts` (dist-tags and publish times, checked Dec 3)
- `@bloxchain/contracts@2.0.0` tarball: `core/lib/EngineBlox.sol` (`_verifyMetaTxCommon`, `_validateMetaTxPermissions`)
- [Bloxchain Protocol repo](https://github.com/PracticalParticle/Bloxchain-Protocol) · [GuardController docs](https://github.com/PracticalParticle/Bloxchain-Protocol/blob/main/docs/guard-controller.md) · [RuntimeRBAC docs](https://github.com/PracticalParticle/Bloxchain-Protocol/blob/main/docs/runtime-rbac.md) · [Audit scope](https://github.com/PracticalParticle/Bloxchain-Protocol/blob/main/contracts/core/AUDIT.md)
- [SlowMist: Bankr/Grok](https://slowmist.medium.com/behind-the-grok-exploitation-an-analysis-of-ai-agent-permission-chain-abuse-4d832d1bfc73) · [The Block: AIXBT](https://www.theblock.co/news/regulation/2025-03-18-ai-crypto-bot-aixbt-lost-eth-unauthorized-dashboard-access-346911) · [OpenAI misalignment report](https://openai.com/safety-alignment/misalignment-reports/using-a-funded-test-cryptocurrency-wallet-without-authorization/) · [Coinbase AgentKit README](https://github.com/coinbase/agentkit/blob/main/README.md)
- Prior art: [Leash](https://ethglobal.com/showcase/leash-q21er) · [Handler](https://ethglobal.com/showcase/handler-jn2b4) · [Swish](https://ethglobal.com/showcase/swish-0vft8) · [Tollgate Agent](https://ethglobal.com/showcase/tollgate-agent-r092k) · [Ephemeral Wallet](https://ethglobal.com/showcase/ephemeral-wallet-wcfbo) · [MetaMask caveats](https://docs.metamask.com/smart-accounts-kit/reference/delegation/caveats/) · [Safe spending limits](https://help.safe.global/articles/3961440620-set-up-and-use-spending-limits)
- Cited by Report A without links (not re-checked): arXiv 2503.16248 (fake memories / CrAIBench), arXiv 2604.08407 ("Your Agent Is Mine"), AI Incident Database #1003, CoinDesk Apr 13 2026, CryptoSlate May 4 2026.
