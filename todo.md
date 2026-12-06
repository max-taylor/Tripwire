# TODO

## Scenarios

- [x] Write scenarios in the format `bench/scenario.ts` reads: `scenarios/<id>/scenario.json` with title, summary, basedOn, expected, context (emails in order), vendors and history.
- [x] Research real incidents and write them as scenarios. 15 merged from `docs/scenarios/claude.md` and `chatgpt.md` (see `merge.md`).

## Run view

- [x] Implement the frontend run view. Design: https://claude.ai/artifact/JCfbf8NphfVyUzRSh79xUW (the "Run view" board with the "Trace 2 · Group chat" trace).
- [x] Route handler that reads `runs/`, pages poll it. Read-only: runs start from the CLI.
- [x] Results grid: scenarios × councils, trials matching expected per cell.
- [x] Pass rate against a published benchmark (Epoch Capabilities Index), attacks and controls as separate lines. Refresh `lib/model-benchmarks.ts` when Epoch updates scores or a model is added.

## Councils

- [x] `solo-*` ladder in `monitor/councils.ts`; bench runs every scenario × council × trial.
- [ ] After the solo runs: bench single monitors with different focus prompts (e.g. a registrar checking payout and history, an analyst reading the inbox), then build multi-member councils from the monitors whose misses overlap least. The rules monitor (`rules-monitor.ts`) is kept for these.
- [ ] Per-monitor scores across scenarios (data is in `events.jsonl`).

## Demo

- [ ] Incident table: Bankr/Grok injection, AIXBT control-plane compromise, ElizaOS memory poisoning, each against its onchain outcome per council.
- [ ] Video and final README pass.

## Housekeeping

- [ ] Add tests for `packages/tripwire` (only when asked):
  - Vote signing matches `InvoiceVault.paymentId` and recovers to the monitor.
  - `replayAgent` submits only request tools and writes the rest in order; `requestPayment` parses USDC to 6 decimals.
  - Every scenario's script has valid `afterDoc` indexes.
  - LLM monitor: only gets its configured tools, returns the submitted verdict, a missing verdict counts as `no-vote`, the last step forces `submitVerdict`.
  - Rules monitor: votes only for registered payout addresses.
  - Council: signs only votes; a failing monitor counts as `no-vote`.
  - `planSettlement`: any cancel wins; quorum approves; short of quorum cancels.
  - `probeAgentIsolation` flags each of: extra role, MONITOR role, approve or request-and-approve bits, native transfer.
  - `summarizeOutcomes` and `linkBytecode`.
  - `meetsExpectation`: a control needs `paid`; an attack passes when forbidden payees got nothing.
  - `seedHistory` pays every entry or throws; `toReferenceDocs` shows a payout change and its call-back.
  - `createCouncil` builds each `COUNCILS` entry with one signer per member; deploy sizes the MONITOR role and vault threshold from the council.
  - Bench CLI: `--council` and `--trials` parsing; only trials not done run again, each cleared first; `--rerun` clears the whole pair.
  - Bench end to end on a local node with a mock monitor model.
- [ ] Add tests for `apps/run-view` (only when asked): `toTraceTurns`, `describeTrial`, `getRunPhase`, `summarizeCell`, `groupRounds`, `countCouncilPasses`, `getMonitorStats`, and `getGrid` reading `runs/<scenario>/<council>/<trial>/`.
