import type { ReactNode } from "react";

type Props = { title: string; defaultOpen?: boolean; className?: string; children: ReactNode };

export const AccordionView = ({ title, defaultOpen = false, className = "metrics-section accordion", children }: Props) => (
  <details className={className} open={defaultOpen}>
    <summary className="display section-title">{title}</summary>
    {children}
  </details>
);
