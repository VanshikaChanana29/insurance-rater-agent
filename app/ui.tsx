import type { Citation } from "../src/lib/types";

export function RateText({ c }: { c: { status: string; ratePercent: number | null } }) {
  if (c.status === "resolved") return <strong>{c.ratePercent}%</strong>;
  if (c.status === "not_applicable") return <span className="muted">N/A</span>;
  return <span className={`s-${c.status}`}>{c.status}</span>;
}

export function Cite({ c }: { c: Citation }) {
  const parts: string[] = [];
  if (c.kind === "grid") parts.push(`raters/${c.file}`);
  else parts.push(c.file);
  if (c.sheet) parts.push(`'${c.sheet}'!${c.range ?? ""}`);
  else if (c.range) parts.push(c.range);
  if (c.page) parts.push(`page ${c.page}`);
  if (c.row) parts.push(c.row);
  return (
    <div className={`cite ${c.kind}`}>
      {c.kind === "policy" ? "📄 " : c.kind === "grid" ? "▦ " : ""}{parts.join(" · ")}
      {c.quote ? <span className="muted"> — “{c.quote}”</span> : null}
    </div>
  );
}
