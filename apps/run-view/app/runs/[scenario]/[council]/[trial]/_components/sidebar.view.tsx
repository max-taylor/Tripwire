import Link from "next/link";

type SidebarTrial = { path: string; title: string; label: string; isActive: boolean };
type SidebarGroup = { label: string; trials: SidebarTrial[] };

export const SidebarView = ({ groups }: { groups: SidebarGroup[] }) => (
  <nav className="sidebar">
    <Link href="/" className="display brand">
      Tripwire
    </Link>
    <Link href="/" className="back-link">
      ← All runs
    </Link>
    {groups.map(({ label, trials }) => (
      <div key={label} className="sidebar-group">
        <div className="eyebrow">{label} council</div>
        {trials.length === 0 && <span className="run-link-label sidebar-empty">Not run yet</span>}
        {trials.map(({ path, title, label: status, isActive }) => (
          <Link key={path} href={`/runs/${path}`} className={isActive ? "run-link active" : "run-link"}>
            <span className="run-link-title">{title}</span>
            <span className="run-link-label">{status}</span>
          </Link>
        ))}
      </div>
    ))}
  </nav>
);
