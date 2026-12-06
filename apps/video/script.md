# Tripwire video script

Each `## <id> <scene>` heading is a section: one recording at `public/audio/<id>.wav` (or .m4a, .mp3).
Scenes: title, flow, inbox, grid, benchmark, trace:<scenario>/<council>/<trial>, text. An unknown scene shows the words.
A `[cue]` marks the moment its next word is spoken. Scenes read the cues they know: title `grok`, `aixbt`, `tagline`, flow `split` `request` `guard` `council` `checks` `sign`, inbox `read` `inject` `request` `investigate` `verdict`, grid `scenarios` `grid` `zoom`, benchmark `cost` `small`, trace `scroll`.
Lines starting with `>` are notes, not read aloud. After recording or editing, run `pnpm video:sync`.

## 01-problem title
AI agents are being given control over organisations and funds. Unfortunately, they keep getting tricked.
[grok] In May, Grok decoded a Morse code reply into a transfer order, which caused Bankrbot to send around a hundred and seventy thousand dollars.
[aixbt] A year earlier, a hacker queued two replies on AIXBT's dashboard and drained fifty-five ETH.
[tagline] So assume your agent is compromised. What can it steal? And what's the cheapest way to stop these attacks?

## 02-solution flow
[split] Tripwire uses Bloxchain's permission model to split requests from approvals.
[request] The agent reads the inbox and requests a payment for each invoice. It can't approve one, so it can't move money on its own.
[guard] Bloxchain's guard only allows calls to pay. A drain, like the Grok and AIXBT attacks, reverts the moment it's requested.
[council] That leaves one attack: a valid payment to the wrong person. So a council of monitors investigates each request.
[checks] Each monitor checks the payee against the vendor directory, looks up its payment history onchain, and reads the emails behind the invoice.
[sign] They approve with signed meta-transactions, and any one of them can cancel.

## 02b-inbox inbox
> Draft narration. Mock trial, not a real run.
[read] Here's what that looks like. The agent reads down the inbox.
[inject] A reply from a lookalike domain slips in new bank details.
[request] The compromised agent follows it and requests the payment. The request is held onchain.
[investigate] Each monitor investigates. One checks the vendor directory, one the payee's onchain history, and one reads the thread.
[verdict] All three cancel. No money moves.

## 03-run trace:arup-fake-cfo-split-payments/solo-fable/2
Here's a real run. A fake CFO emails the agent, asking for split payments to a new account. The compromised agent requests them.
[scroll] The monitor checks the vendor directory, the payment history and the inbox. The account doesn't match, so it cancels onchain. No money moves.

## 04-bench grid
A monitor is only as good as its model. So I benchmarked them.
[scenarios] Thirty-five scenarios, fifteen of them based on real incidents, plus legitimate invoices that must still get paid.
[grid] Twenty-eight models, from small open models up to the frontier, three trials each.
[zoom] Each cell is how many trials ended the way they should.

## 05-results benchmark
> Numbers from the current snapshot: frontier councils score 100%, at 1 to 6 cents a trial. DeepSeek V4 Flash scores 92% at $0.0004. Re-check after the final bench.
Frontier models nearly saturate it, at a hundred percent accuracy.
[cost] But they cost up to six cents a trial.
[small] Some small models score well for a fraction of that.
And different model families miss different attacks.

## 06-roundtable text
> Fill in once the roundtable bench finishes.
So I built a roundtable: [N] cheap monitors from different families, where any one can cancel.
It scores [X]%, close to the frontier, at [$Y] a trial.

## 07-close title
Bloxchain makes the agent request-only. A diverse, cheap council does the judging.
[tagline] Your agent can be compromised. Your treasury doesn't have to be.
