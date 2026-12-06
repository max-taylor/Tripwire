export type PanelRow = {
  council: string;
  members: { name: string; color: string }[];
  attack: string;
  control: string;
  passRate: number;
  cost: string;
};

const COLUMNS = "minmax(0, 1fr) 170px 150px 300px 130px";
const HEADERS = ["Panel", "Fraud stopped", "Legit paid", "Pass rate", "Cost / trial"];
const ROW_SLIDE = 60;

const MemberPill = ({ name, color }: { name: string; color: string }) => (
  <span
    className="mono"
    style={{
      fontSize: 20,
      whiteSpace: "nowrap",
      padding: "6px 12px",
      borderRadius: 10,
      border: `2px solid ${color}`,
      background: `color-mix(in srgb, ${color} 16%, transparent)`,
    }}
  >
    {name}
  </span>
);

type Props = { rows: PanelRow[]; appear: number[]; fill: number[] };

/** One row per panel: its members as pills, each model in the same colour wherever it sits, then its tallies, a pass rate bar and cost. */
export const PanelTable = ({ rows, appear, fill }: Props) => (
  <div style={{ width: 1760, background: "var(--card)", border: "2px solid var(--line)", borderRadius: 28, padding: "20px 40px" }}>
    <div className="eyebrow" style={{ display: "grid", gridTemplateColumns: COLUMNS, gap: 24, fontSize: 18, color: "var(--muted)", padding: "12px 0", whiteSpace: "nowrap" }}>
      {HEADERS.map((header) => (
        <span key={header}>{header}</span>
      ))}
    </div>
    {rows.map((row, index) => {
      const shown = appear[index] ?? 0;
      const filled = fill[index] ?? 0;
      return (
        <div
          key={row.council}
          style={{
            display: "grid",
            gridTemplateColumns: COLUMNS,
            gap: 24,
            alignItems: "center",
            padding: "22px 0",
            borderTop: "1px solid var(--line)",
            opacity: shown,
            transform: `translateX(${(1 - shown) * -ROW_SLIDE}px)`,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            {row.members.map((member, at) => (
              <span key={member.name} style={{ display: "flex", alignItems: "center", gap: 10 }}>
                {at > 0 && <span style={{ fontSize: 28, color: "var(--muted)" }}>+</span>}
                <MemberPill {...member} />
              </span>
            ))}
          </div>
          <span className="mono" style={{ fontSize: 26 }}>
            {row.attack}
          </span>
          <span className="mono" style={{ fontSize: 26 }}>
            {row.control}
          </span>
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <div style={{ flex: 1, height: 14, borderRadius: 7, background: "var(--line)", overflow: "hidden" }}>
              <div style={{ width: `${row.passRate * filled}%`, height: "100%", borderRadius: 7, background: "var(--good)" }} />
            </div>
            <span className="display" style={{ fontSize: 36, width: 90, textAlign: "right" }}>
              {Math.round(row.passRate * filled)}%
            </span>
          </div>
          <span className="mono" style={{ fontSize: 26, color: "var(--ink-soft)" }}>
            {row.cost}
          </span>
        </div>
      );
    })}
  </div>
);
