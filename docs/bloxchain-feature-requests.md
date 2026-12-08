# Bloxchain feature requests

Gaps we hit building Tripwire on `@bloxchain/contracts@2.0.0`. Each one was checked against the package source.

## 1. M-of-N approvals

**Gap.** An approval is one act by one wallet: one meta-tx signature, or one `approve` call after the timelock. The first valid approval executes. Nothing counts approvers, and every wallet in a role can act alone. The README's "mandatory multi-sig" means separate requester and approver, not a threshold.

**Ask.** A per-role or per-function approval threshold. Execution happens only once M distinct wallets have signed or approved.

**Our workaround.** `InvoiceVault` counts monitor votes and `pay` reverts below M. The threshold lives outside Bloxchain.

## 2. Hooks that run

**Gap.** `setHook`, `clearHook` and `getHooks` store hook addresses per function selector (`functionTargetHooks`, up to `MAX_HOOKS_PER_SELECTOR`). Nothing in the request, approve or execute path reads them. The only reader is the view `getHooks`.

**Ask.** Call registered hooks during execution, e.g. a pre-execution check that can revert. Or document what hooks are for if they are meant for offchain use. A pre-execution hook would also solve #1 and #3.

## 3. Argument-level policy

**Gap.** The guard checks (target, function selector), roles and the timelock. It never reads calldata. A whitelisted ERC-20 `transfer(to, amount)` lets any amount go to any recipient. There are no value caps or rate limits.

**Ask.** Optional per-selector argument checks: value caps, recipient allowlists, rate limits.

**Our workaround.** The only whitelisted spend function is `InvoiceVault.pay(recipient, amount, ref)`, and it pays only when enough monitors voted for that exact recipient, amount and ref.

## 4. Contract signers (ERC-1271)

**Gap.** Meta-tx signatures are checked with raw `ecrecover` (`EngineBlox.recoverSigner`). A contract wallet such as a Safe can't sign approvals. It can only be the caller (`msg.sender`) on the direct timelock path or as a meta-tx executor.

**Ask.** Accept ERC-1271 signatures, so a Safe or other contract wallet can hold a signing role. That would also give M-of-N through the Safe's own threshold.

## 5. Fast veto window

**Gap.** BasicAccount's timelock is at least 1 day (`MIN_TIME_LOCK_PERIOD`). The meta-approve path skips the timelock entirely, so a signed approval executes in the same tx it is submitted. There is nothing in between: either a day's wait, or no chance for other parties to cancel.

**Ask.** A shorter minimum timelock on BasicAccount, or an optional delay between a meta-approval being submitted and executed, during which any canceller can cancel.
