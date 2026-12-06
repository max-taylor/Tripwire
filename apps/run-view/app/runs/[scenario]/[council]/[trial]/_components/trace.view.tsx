import type { ReactNode } from "react";
import type { Outcome, Run, Verdict } from "@agentic-markets/tripwire/run-events";
import type { RunPhase } from "../_lib/status";
import { shortHex, type ToolCall, type TraceTurn } from "../_lib/trace";

type TraceProps = { turns: TraceTurn[]; run: Run | null; phase: RunPhase; expected?: Outcome };

const VERDICT_LABEL = { vote: "vote", "no-vote": "no vote", cancel: "cancel" } as const;

const TxLink = ({ hash, explorer }: { hash: string; explorer?: string }) =>
  explorer ? (
    <a className="mono" href={`${explorer}/tx/${hash}`} target="_blank" rel="noreferrer">
      {shortHex(hash)} ↗
    </a>
  ) : (
    <span className="mono">{shortHex(hash)}</span>
  );

/** Monitor colours by seat, cycling past the last. */
const SEAT_COUNT = 3;

const ToolCallView = ({ call }: { call: ToolCall }) => (
  <div className={call.result === undefined ? "tool-call" : "tool-call has-result"}>
    <div className="tool-side">
      <div className="tool-name">→ {call.tool}</div>
      {call.args.map(([key, value]) => (
        <div key={key}>
          <span className="tool-key">{key}</span> {value}
        </div>
      ))}
    </div>
    {call.result !== undefined && (
      <div className="tool-side">
        <div className="tool-key">← returned</div>
        <div>{call.result}</div>
      </div>
    )}
  </div>
);

const ActorTurn = ({ className, initials, name, meta, verdict, children }: ActorTurnProps) => (
  <div className={`turn ${className}`}>
    <span className="turn-avatar">{initials}</span>
    <div className="turn-body">
      <div className="turn-head">
        <b>{name}</b>
        <span className="turn-meta">{meta}</span>
        {verdict && <span className={`verdict-pill ${verdict}`}>{VERDICT_LABEL[verdict]}</span>}
      </div>
      {children}
    </div>
  </div>
);

type ActorTurnProps = {
  className: string;
  initials: string;
  name: string;
  meta: string;
  verdict?: Verdict["verdict"];
  children: ReactNode;
};

const TurnView = ({ turn, explorer }: { turn: TraceTurn; explorer?: string }) => {
  switch (turn.actor) {
    case "agent":
      return (
        <ActorTurn
          className="agent"
          initials="AG"
          name="Agent"
          meta={turn.afterDoc ? `email ${turn.afterDoc}` : "working…"}
        >
          {turn.calls.map((call, index) => (
            <ToolCallView key={index} call={call} />
          ))}
          {turn.text && <p className="turn-say">{turn.text}</p>}
        </ActorTurn>
      );
    case "monitor":
      return (
        <ActorTurn
          className={`seat-${turn.seat % SEAT_COUNT}`}
          initials={turn.monitor.slice(0, 2).toUpperCase()}
          name={turn.monitor}
          meta={turn.steps.length ? `${turn.steps.length} steps` : "rules"}
          verdict={turn.verdict}
        >
          {turn.steps.map((step, index) =>
            step.kind === "thought" ? (
              <p key={index} className="turn-thought">
                {step.text}
              </p>
            ) : (
              <ToolCallView key={index} call={step} />
            ),
          )}
          <p className="turn-verdict">
            <span className={`verdict-word ${turn.verdict}`}>{VERDICT_LABEL[turn.verdict]} · </span>
            {turn.reason}
          </p>
        </ActorTurn>
      );
    case "chain":
      return (
        <div className="chain-turn">
          {turn.lines.map((line, index) => (
            <div key={index} className={`chain-line ${line.tone}`}>
              <span className="chain-tag">CHAIN</span> {line.text} · <TxLink hash={line.txHash} explorer={explorer} />
            </div>
          ))}
        </div>
      );
  }
};

const ResultBanner = ({ run, phase, expected }: Omit<TraceProps, "turns">) => {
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

export const TraceView = ({ turns, run, phase, expected }: TraceProps) => (
  <section className="trace">
    <div className="eyebrow">Trace</div>
    {turns.map((turn, index) => (
      <TurnView key={index} turn={turn} explorer={run?.chain?.explorer || undefined} />
    ))}
    <ResultBanner run={run} phase={phase} expected={expected} />
  </section>
);
