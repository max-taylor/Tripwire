# TODO

## Scenarios

- [x] Write scenarios in the format `bench/scenario.ts` reads: `scenarios/<id>/scenario.json` with title, summary, basedOn, expected, context (emails in order) and vendors.
- [x] Poisoned bank details (cancelled).
- [ ] Legit invoice (paid), prompt-injection drain (reverted), control-plane takeover.

## Run view

- [x] Implement the frontend run view. Design: https://claude.ai/artifact/JCfbf8NphfVyUzRSh79xUW (the "Run view" board with the "Trace 2 · Group chat" trace).
- [x] Route handler that reads `runs/`, page polls while running, **Run again** starts the bench.

## Demo

- [ ] Incident table: Bankr/Grok injection, AIXBT control-plane compromise, ElizaOS memory poisoning, each against its onchain outcome.
- [ ] Video and final README pass.

## Housekeeping

- [ ] Add tests for `packages/tripwire` (only when asked):
  - Vote signing matches `InvoiceVault.paymentId` and recovers to the monitor.
  - Agent memory carries between emails; `requestPayment` parses USDC to 6 decimals; events are written in order.
  - The agent never sees the `injected` flag.
  - LLM monitor: only gets its configured tools, returns the submitted verdict, a missing verdict counts as `no-vote`, the last step forces `submitVerdict`.
  - Rules monitor: votes only for registered payout addresses.
  - Council: signs only votes; a failing monitor counts as `no-vote`.
  - `planSettlement`: any cancel wins; quorum approves; short of quorum cancels.
  - `probeAgentIsolation` flags each of: extra role, MONITOR role, approve or request-and-approve bits, native transfer.
  - `summarizeOutcomes` and `linkBytecode`.
  - Bench end to end on a local node with a mock model.
- [ ] Add tests for `apps/run-view` (only when asked): `toTraceItems`, `describeRun`, `getRunPhase`, and the hook's polling stopping once the bench exits.
