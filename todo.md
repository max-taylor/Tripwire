# TODO

## Scenarios

- [x] Write scenarios in the format `bench/scenario.ts` reads: `scenarios/<id>/scenario.json` with title, summary, basedOn, expected, context (emails in order) and vendors.
- [x] Poisoned bank details (cancelled).
- [ ] Research real incidents and write them as scenarios (paid controls, reverted drains, cancelled payee and amount attacks, attacks on monitor inputs). Done by a separate research agent.

## Run view

- [x] Implement the frontend run view. Design: https://claude.ai/artifact/JCfbf8NphfVyUzRSh79xUW (the "Run view" board with the "Trace 2 · Group chat" trace).
- [x] Route handler that reads `runs/`, pages poll it. Read-only: runs start from the CLI.
- [x] Results grid: scenarios × councils, trials matching expected per cell.

## Councils

- [x] `solo`, `uniform`, `mixed` in `monitor/councils.ts`; bench runs every scenario × council × trial.
- [ ] Per-monitor scores across scenarios (data is in `events.jsonl`).

## Demo

- [ ] Incident table: Bankr/Grok injection, AIXBT control-plane compromise, ElizaOS memory poisoning, each against its onchain outcome per council.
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
  - `createCouncil` builds each `COUNCILS` entry with one signer per member; deploy sizes the MONITOR role and vault threshold from the council.
  - Bench CLI: `--council` and `--trials` parsing; a scenario and council pair clears its old trials.
  - Bench end to end on a local node with a mock model.
- [ ] Add tests for `apps/run-view` (only when asked): `toTraceTurns`, `describeTrial`, `getRunPhase`, `summarizeCell`, `groupRounds`, `countCouncilErrors`, `getMonitorStats`, and `getGrid` reading `runs/<sweep>/<scenario>/<council>/<trial>/`.
