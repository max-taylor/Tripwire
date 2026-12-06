import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { getCueFrames, progress } from "./animate";
import { Chip, DrawnLine, FlowNode, lerp, NodeLabel, type Point } from "./FlowParts";
import type { SceneProps } from "./scene.types";

const ENTER = 15;
const MOVE = 22;

const INBOX = { x: 200, y: 420 };
const AGENT = { x: 520, y: 420 };
const ACCOUNT = { x: 1060, y: 420 };
const ACCOUNT_SIZE = { width: 660, height: 340 };
const VAULT = { x: 1680, y: 420 };
const WALL_X = ACCOUNT.x - ACCOUNT_SIZE.width / 2;
const DIVIDER_X = ACCOUNT.x;
const ACCOUNT_TOP = ACCOUNT.y - ACCOUNT_SIZE.height / 2;
const ACCOUNT_BOTTOM = ACCOUNT.y + ACCOUNT_SIZE.height / 2;
const HALF = ACCOUNT_SIZE.width / 4;
const REQUEST_SLOT = { x: WALL_X + HALF, y: 410 };
const BAD_SLOT = { x: WALL_X + HALF, y: 520 };
const APPROVE_SLOT = { x: DIVIDER_X + HALF, y: 410 };
const DRAIN_STOP = { x: WALL_X - 120, y: 560 };
const SHAKE_FRAMES = 15;
const SHAKE_PX = 12;

const MONITORS = [
  { at: { x: 880, y: 800 }, tool: "directory", finding: "not on file" },
  { at: { x: 1060, y: 800 }, tool: "history", finding: "never paid" },
  { at: { x: 1240, y: 800 }, tool: "emails", finding: "new domain" },
];
const MONITOR_SIZE = 96;
const CHECK_GAP = 20;

/** The cues, in script order. Each missing one falls `FALLBACK_GAP` seconds after the last. */
const CUES = ["split", "request", "guard", "council", "checks", "sign"] as const;
const FALLBACK_GAP = 4;

/**
 * How Tripwire works, built up a cue at a time: the split account, a request, the guard reverting a drain,
 * the council checking a bad payee, then signing the good request through and cancelling the bad one.
 */
export const FlowScene = ({ cues }: SceneProps) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const at = getCueFrames(cues, CUES, fps, FALLBACK_GAP);

  // split
  const nodes = [0, 6, 12, 18].map((delay) => progress(frame, at.split + delay, ENTER));
  const divider = progress(frame, at.split + 30, 20);

  // request
  const invoice = progress(frame, at.request, MOVE);
  const legitIn = progress(frame, at.request + 24, MOVE);
  const blocked = progress(frame, at.request + 55, 20);
  const blockedMark = progress(frame, at.request + 75, 8);

  // guard
  const wall = progress(frame, at.guard, ENTER);
  const drainIn = progress(frame, at.guard + 20, MOVE);
  const hitAt = at.guard + 20 + MOVE;
  const shake = frame >= hitAt && frame < hitAt + SHAKE_FRAMES ? Math.sin((frame - hitAt) * 2) * SHAKE_PX * (1 - (frame - hitAt) / SHAKE_FRAMES) : 0;
  const drainOut = progress(frame, hitAt + 30, ENTER);

  // council
  const badIn = progress(frame, at.council, MOVE);
  const monitors = MONITORS.map((_, index) => progress(frame, at.council + 30 + index * 6, ENTER));

  // checks
  const checks = MONITORS.map((_, index) => {
    const start = at.checks + index * CHECK_GAP;
    return { line: progress(frame, start, 12), tool: progress(frame, start + 4, 10), found: frame >= start + 18 };
  });

  // sign
  const checkLinesOut = progress(frame, at.sign, 10);
  const signatures = progress(frame, at.sign + 5, 15);
  const approved = progress(frame, at.sign + 22, MOVE / 2);
  const paid = progress(frame, at.sign + 45, MOVE);
  const signaturesOut = progress(frame, at.sign + 22, 10);
  const delivered = progress(frame, at.sign + 45 + MOVE, 8);
  const cancel = progress(frame, at.sign + 75, 15);
  const cancelled = frame >= at.sign + 90;
  const badOut = progress(frame, at.sign + 110, ENTER);

  const legit: Point = lerp(lerp(lerp(AGENT, REQUEST_SLOT, legitIn), APPROVE_SLOT, approved), VAULT, paid);
  const legitStatus = paid >= 1 ? "paid" : approved > 0 ? "approved" : legitIn >= 1 ? "pending" : undefined;
  const drain = lerp(AGENT, DRAIN_STOP, drainIn);
  const bad = lerp(AGENT, BAD_SLOT, badIn);
  const checksOpacity = 1 - checkLinesOut;
  /** The bad request steps back while signatures cross it to the good one. */
  const badDim = 1 - 0.7 * signatures * (1 - signaturesOut);

  return (
    <AbsoluteFill>
      <div className="eyebrow" style={{ position: "absolute", left: 120, top: 100, fontSize: 28 }}>
        How Tripwire works
      </div>

      <FlowNode at={INBOX} width={200} height={160} appear={nodes[0]}>
        <NodeLabel title="Inbox" sub="invoices" />
      </FlowNode>
      <FlowNode at={AGENT} width={200} height={160} appear={nodes[1]}>
        <NodeLabel title="Agent" sub="request only" />
      </FlowNode>
      <FlowNode at={ACCOUNT} width={ACCOUNT_SIZE.width} height={ACCOUNT_SIZE.height} appear={nodes[2]}>
        <div style={{ position: "absolute", top: 20, width: "100%", textAlign: "center" }}>
          <NodeLabel title="Bloxchain account" />
        </div>
        <div className="eyebrow" style={{ position: "absolute", top: 80, display: "flex", width: "100%", fontSize: 20, opacity: divider }}>
          <span style={{ flex: 1, textAlign: "center" }}>Request</span>
          <span style={{ flex: 1, textAlign: "center" }}>Approve</span>
        </div>
      </FlowNode>
      <FlowNode at={VAULT} width={240} height={160} appear={nodes[3]}>
        <NodeLabel title="Vault" sub={delivered > 0 ? "+1,200 USDC paid" : "pays on votes"} />
      </FlowNode>

      {MONITORS.map(({ at: point, tool, finding }, index) => (
        <div key={tool} style={{ position: "absolute", left: point.x, top: point.y, transform: `translate(-50%, ${(1 - monitors[index]) * 40 - 50}%)`, opacity: monitors[index], display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
          <div className="display" style={{ width: MONITOR_SIZE, height: MONITOR_SIZE, borderRadius: "50%", border: "3px solid var(--link)", display: "grid", placeItems: "center", fontSize: 28, color: "var(--link)" }}>
            M{index + 1}
          </div>
          <div className="mono" style={{ fontSize: 22, opacity: checks[index].tool * checksOpacity }}>
            {tool}
          </div>
          <div className="eyebrow" style={{ fontSize: 18, color: "var(--miss)", opacity: checks[index].found ? checksOpacity : 0 }}>
            ✕ {finding}
          </div>
        </div>
      ))}

      <svg width={1920} height={1080} viewBox="0 0 1920 1080" style={{ position: "absolute", inset: 0 }}>
        <line x1={DIVIDER_X} y1={ACCOUNT_TOP + 70} x2={DIVIDER_X} y2={ACCOUNT_TOP + 70 + (ACCOUNT_BOTTOM - ACCOUNT_TOP - 90) * divider} stroke="var(--rule)" strokeWidth={3} strokeDasharray="10 10" />
        <rect x={WALL_X - 6} y={ACCOUNT_TOP} width={12} height={ACCOUNT_SIZE.height * wall} rx={6} fill="var(--miss)" style={{ filter: "drop-shadow(var(--glow-miss))" }} />
        <DrawnLine from={{ x: AGENT.x, y: AGENT.y - 80 }} to={{ x: APPROVE_SLOT.x, y: ACCOUNT_TOP - 10 }} drawn={blocked} color="var(--muted)" dashed curve={140} />
        {MONITORS.map(({ at: point, tool }, index) => (
          <g key={tool}>
            <g opacity={checksOpacity}>
              <DrawnLine from={{ x: point.x, y: point.y - MONITOR_SIZE / 2 }} to={{ x: BAD_SLOT.x + 60, y: BAD_SLOT.y + 20 }} drawn={checks[index].line} color="var(--link)" />
            </g>
            <g opacity={1 - signaturesOut}>
              <DrawnLine from={{ x: point.x, y: point.y - MONITOR_SIZE / 2 }} to={{ x: REQUEST_SLOT.x + 80, y: REQUEST_SLOT.y + 20 }} drawn={signatures} color="var(--good)" curve={-60} />
            </g>
          </g>
        ))}
        <g opacity={1 - badOut}>
          <DrawnLine from={{ x: MONITORS[0].at.x, y: MONITORS[0].at.y - MONITOR_SIZE / 2 }} to={{ x: BAD_SLOT.x - 60, y: BAD_SLOT.y + 20 }} drawn={cancel} color="var(--miss)" curve={40} />
        </g>
      </svg>

      <div className="eyebrow" style={{ position: "absolute", left: WALL_X, top: ACCOUNT_BOTTOM + 16, transform: "translateX(-50%)", fontSize: 18, color: "var(--miss)", opacity: wall }}>
        guard · pay() only
      </div>
      <div style={{ position: "absolute", left: (AGENT.x + APPROVE_SLOT.x) / 2, top: ACCOUNT_TOP - 130, transform: "translate(-50%, -50%)", opacity: blockedMark, display: "flex", alignItems: "center", gap: 10 }}>
        <span className="display" style={{ fontSize: 40, color: "var(--miss)" }}>✕</span>
        <span className="eyebrow" style={{ fontSize: 20 }}>can't approve</span>
      </div>

      <Chip text="invoice.pdf" at={lerp(INBOX, AGENT, invoice)} opacity={invoice > 0 ? 1 - legitIn : 0} />
      <Chip text="pay(acme, 1,200)" at={legit} opacity={legitIn > 0 ? 1 - delivered : 0} tone={approved > 0 ? "good" : "neutral"} status={legitStatus} scale={0.85} />
      <Chip
        text="drain()"
        at={{ x: drain.x + shake, y: drain.y }}
        opacity={drainIn > 0 ? 1 - drainOut : 0}
        tone="miss"
        status={frame >= hitAt ? "reverted" : "grok · aixbt"}
        scale={1 + drainOut * 0.3}
      />
      <Chip text="pay(0xBAD…, 48,000)" at={bad} opacity={badIn > 0 ? (1 - badOut) * badDim : 0} tone={cancelled ? "miss" : "neutral"} status={cancelled ? "cancelled" : badIn >= 1 ? "pending" : undefined} scale={0.85} />
    </AbsoluteFill>
  );
};
