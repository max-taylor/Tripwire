import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";

const CLAMP = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const WORD = "Tripwire";
const LETTER_STAGGER = 3;
const WIRE_START = 18;
const WIRE_FRAMES = 20;
const TWANG_FRAMES = 24;
const TWANG_HEIGHT = 10;
const TWANG_CYCLES = 4;

/** "Tripwire", letter by letter, then a red wire drawn under it that twangs when it's pulled tight. */
export const Wordmark = ({ fontSize }: { fontSize: number }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const drawn = interpolate(frame, [WIRE_START, WIRE_START + WIRE_FRAMES], [0, 1], { ...CLAMP, easing: (t) => 1 - (1 - t) ** 3 });
  const twangAt = frame - WIRE_START - WIRE_FRAMES;
  const decay = interpolate(twangAt, [0, TWANG_FRAMES], [1, 0], CLAMP);
  const twang = Math.sin((twangAt / TWANG_FRAMES) * TWANG_CYCLES * 2 * Math.PI) * TWANG_HEIGHT * decay;
  const scale = fontSize / 180;
  return (
    <div style={{ display: "inline-flex", flexDirection: "column", alignSelf: "flex-start", gap: 12 * scale }}>
      <h1 className="display" style={{ margin: 0, fontSize, lineHeight: 1, display: "flex" }}>
        {[...WORD].map((letter, index) => {
          const enter = spring({ frame: frame - index * LETTER_STAGGER, fps, config: { damping: 14, mass: 0.6 } });
          return (
            <span
              key={index}
              style={{ display: "inline-block", opacity: Math.min(enter, 1), transform: `translateY(${(1 - enter) * 60}px)`, filter: `blur(${Math.max(0, 1 - enter) * 8}px)` }}
            >
              {letter}
            </span>
          );
        })}
      </h1>
      <svg width="100%" height={TWANG_HEIGHT * 2 * scale + 6} style={{ overflow: "visible" }} viewBox={`0 ${-TWANG_HEIGHT - 3} 100 ${TWANG_HEIGHT * 2 + 6}`} preserveAspectRatio="none">
        <path
          d={`M 0 0 Q ${drawn * 50} ${twangAt > 0 ? twang * 2 : 0} ${drawn * 100} 0`}
          stroke="var(--miss)"
          strokeWidth={6 * scale}
          strokeLinecap="round"
          fill="none"
          vectorEffect="non-scaling-stroke"
          style={{ filter: "drop-shadow(var(--glow-miss))" }}
        />
      </svg>
    </div>
  );
};
