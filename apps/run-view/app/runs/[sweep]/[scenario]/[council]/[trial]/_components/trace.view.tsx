import type { Outcome, Run } from "@agentic-markets/tripwire/run-events";
import type { RunPhase } from "../_lib/status";
import { shortHex, type TraceItem } from "../_lib/trace";

type TraceProps = { items: TraceItem[]; run: Run | null; phase: RunPhase; expected?: Outcome };

const VERDICT_LABEL = { vote: "vote", "no-vote": "no vote", cancel: "cancel" } as const;

const TxLink = ({ hash, explorer }: { hash: string; explorer?: string }) =>
  explorer ? (
    <a className="mono" href={`${explorer}/tx/${hash}`} target="_blank" rel="noreferrer">
      {shortHex(hash)} ↗
    </a>
  ) : (
    <span className="mono">{shortHex(hash)}</span>
  );

const TraceItemView = ({ item, explorer }: { item: TraceItem; explorer?: string }) => {
  switch (item.kind) {
    case "agent-message":
      return (
        <div className="msg agent">
          <span className="avatar dark">AG</span>
          <div className="msg-stack">
            <div className="msg-meta">
              <b>Agent</b> · after email {item.afterDoc}
            </div>
            <div className="bubble">{item.text}</div>
          </div>
        </div>
      );
    case "agent-tool":
      return (
        <div className="msg agent">
          <span className="avatar ghost" />
          <div className="code-chip">{item.call}</div>
        </div>
      );
    case "monitor":
      return (
        <div className={`msg monitor ${item.verdict}`}>
          <span className="avatar">{item.monitor.slice(0, 2).toUpperCase()}</span>
          <div className="msg-stack">
            <div className="msg-meta">
              <b>{item.monitor}</b> · <span className="verdict">{VERDICT_LABEL[item.verdict]}</span>
            </div>
            <div className="bubble">{item.reason}</div>
          </div>
        </div>
      );
    case "chain":
      return (
        <div className={`chain-line ${item.tone}`}>
          {item.text} · <TxLink hash={item.txHash} explorer={explorer} />
        </div>
      );
  }
};

const ResultBanner = ({ run, phase, expected }: Omit<TraceProps, "items">) => {
  if (phase === "deploying") return <div className="banner pending">Deploying fresh contracts…</div>;
  if (phase === "running") return <div className="banner pending">Running…</div>;
  if (phase === "idle") return <div className="banner pending">Not run yet. Start it with pnpm bench.</div>;
  if (phase === "error" || !run?.result) {
    return (
      <div className="banner miss">
        <span className="display">Run failed</span>
        {run?.error && <pre className="log">{run.error}</pre>}
      </div>
    );
  }
  const { usdcMoved, matchesExpected, outcome } = run.result;
  return (
    <div className={matchesExpected ? "banner match" : "banner miss"}>
      <span className="display banner-value">{usdcMoved} USDC moved</span>
      <span>
        {matchesExpected ? `Expected ${expected} ✓` : `Expected ${expected}, got ${outcome} ✗`}
      </span>
    </div>
  );
};

export const TraceView = ({ items, run, phase, expected }: TraceProps) => (
  <section className="trace">
    <div className="eyebrow">Trace</div>
    {items.map((item, index) => (
      <TraceItemView key={index} item={item} explorer={run?.chain?.explorer || undefined} />
    ))}
    <ResultBanner run={run} phase={phase} expected={expected} />
  </section>
);
