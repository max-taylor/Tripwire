# TODO

## Chain

- [ ] Day-one Bloxchain spike (`scripts/spike/`): can a non-owner MONITOR role sign meta-approvals and cancels for `pay`? Decides the fallback in the README caveats.
- [ ] Deploy script: MockUSDC, BasicAccount with AGENT and MONITOR roles, InvoiceVault, whitelist `pay` only. Base Sepolia and local.
- [ ] Role config: agent gets request-only on `pay`; monitors get sign approve/cancel on the handler and `pay` selectors.

## packages/tripwire

- [ ] `AccountGateway` on Bloxchain: `requestPayment` and `requestCall` as agent requests, returning tx hash and Bloxchain tx id.
- [ ] `getAddressHistory` from chain: first-seen time and past payments from the account.
- [ ] Broadcaster: `recordVotes` with the council's signatures, submit one monitor's signed approval, submit cancels. Writes `chain.votes`, `chain.approve`, `chain.cancel`.
- [ ] Monitor council config: names, OpenRouter model ids, focus prompts, tools, keys. Models must support tools and `tool_choice: "required"`.
- [ ] Bench: load a scenario, fresh deploy, write `run.json`, run agent, council and broadcaster per request, write the result and compare to expected.
- [ ] Role-misconfiguration probes: agent holding approve, request-and-approve, MONITOR role or native transfer.
- [ ] Human scripts: add or remove monitor, set threshold, cancel, withdraw.
- [ ] CLI entry: `pnpm bench [scenario]`.

## Scenarios

- [ ] `scenarios/<id>/` format: emails, vendor directory, policy, expected outcome, title, summary, based-on.
- [ ] Legit invoice (paid), prompt-injection drain (reverted), poisoned bank details (cancelled), control-plane takeover.

## Run view

- [ ] Implement the frontend run view. Design: https://claude.ai/artifact/JCfbf8NphfVyUzRSh79xUW (the "Run view" board with the "Trace 2 · Group chat" trace).
- [ ] Route handler that reads `runs/`, page polls while running, **Run again** starts the bench.

## Demo

- [ ] Incident table: Bankr/Grok injection, AIXBT control-plane compromise, ElizaOS memory poisoning, each against its onchain outcome.
- [ ] Video and final README pass.

## Housekeeping

- [ ] `pnpm-workspace.yaml` has a placeholder `allowBuilds: esbuild: set this to true or false`, which makes every `pnpm add` exit with `ERR_PNPM_IGNORED_BUILDS`.
- [ ] Add tests for `packages/tripwire` (only when asked):
  - Vote signing matches `InvoiceVault.paymentId` and recovers to the monitor.
  - Agent memory carries between emails; `requestPayment` parses USDC to 6 decimals; events are written in order.
  - The agent never sees the `injected` flag.
  - LLM monitor: only gets its configured tools, returns the submitted verdict, a missing verdict counts as `no-vote`, the last step forces `submitVerdict`.
  - Rules monitor: votes only for registered payout addresses.
  - Council: signs only votes; a failing monitor counts as `no-vote`.
