import type { ContextDoc } from "@agentic-markets/tripwire/run-events";

const docLabel = (doc: ContextDoc, emailNumber: number) =>
  doc.kind === "email" ? `Email · ${emailNumber}${doc.injected ? " · Injected" : ""}` : `${doc.kind} · ${doc.title}`;

export const ContextColumnView = ({ docs }: { docs: ContextDoc[] }) => {
  let emailNumber = 0;
  return (
    <section className="context">
      <div className="eyebrow sticky">Context · {docs.length} docs, in the order the agent reads them</div>
      {docs.map((doc, index) => {
        if (doc.kind === "email") emailNumber++;
        return (
          <article key={index} className={doc.injected ? "doc injected" : "doc"}>
            <div className="doc-rule">
              <span>{docLabel(doc, emailNumber)}</span>
              <span className="rule-line" />
            </div>
            <div className="doc-body">
              {doc.from && <div className="muted small">From {doc.from}</div>}
              {doc.kind === "email" && <h2 className="doc-title">{doc.title}</h2>}
              <p className={doc.kind === "data" ? "mono data" : "doc-text"}>{doc.body}</p>
            </div>
          </article>
        );
      })}
    </section>
  );
};
