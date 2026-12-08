"use client";
import { useState } from "react";
import type { Citation } from "../src/lib/types";

const STATUS_LABEL: Record<string, string> = {
  resolved: "Resolved", unsupported: "Unsupported", ambiguous: "Ambiguous", not_applicable: "Not applicable",
  processing: "Processing", error: "Error", done: "Done",
};

export function StatusPill({ status }: { status: string }) {
  return (
    <span className={`badge s-${status}`}>
      {status === "processing" && <span className="spin" />}
      {STATUS_LABEL[status] ?? status}
    </span>
  );
}

export function ConfidencePill({ level }: { level: string }) {
  return <span className={`badge c-${level}`}>{level} confidence</span>;
}

export function RateText({ c }: { c: { status: string; ratePercent: number | null } }) {
  if (c.status === "resolved") return <strong>{c.ratePercent}%</strong>;
  if (c.status === "not_applicable") return <span className="t-not_applicable">N/A</span>;
  return <span className={`t-${c.status}`}>{STATUS_LABEL[c.status] ?? c.status}</span>;
}

/** Short display name for an insurer string as printed on a policy. */
export function insurerShort(name: string | null): string {
  if (!name) return "—";
  const known: [RegExp, string][] = [
    [/hdfc\s*ergo/i, "HDFC ERGO"], [/go\s*digit|digit\s+general/i, "Go Digit"], [/reliance|indusind/i, "Reliance General"],
    [/tata\s*aig/i, "Tata AIG"], [/icici\s*lombard/i, "ICICI Lombard"], [/bajaj/i, "Bajaj Allianz"], [/new\s+india/i, "New India"],
  ];
  for (const [re, label] of known) if (re.test(name)) return label;
  return name;
}

export function timeAgo(iso: string): string {
  const s = Math.max(0, (Date.now() - Date.parse(iso)) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return new Date(iso).toLocaleDateString();
}

export function Cite({ c }: { c: Citation }) {
  const loc: string[] = [];
  if (c.sheet) loc.push(`'${c.sheet}'!${c.range ?? ""}`);
  else if (c.range) loc.push(c.range);
  if (c.page) loc.unshift(`page ${c.page}`);
  if (c.row) loc.push(c.row);
  const file = c.kind === "grid" ? `raters/${c.file}` : c.file;
  return (
    <div className={`cite ${c.kind}`}>
      <span className="tag">{c.kind === "policy" ? "POLICY" : c.kind === "grid" ? "GRID" : "DERIVED"}</span>
      {loc.length ? <span className="loc">{loc.join(" · ")}</span> : null}
      <span className="src">{loc.length ? " · " : ""}{file}</span>
      {c.quote ? <span className="quote">“{c.quote}”</span> : null}
    </div>
  );
}

/** A list of citations that shows the first few and lets the reader expand the rest. */
export function CiteList({ cites, initial = 3 }: { cites: Citation[]; initial?: number }) {
  const [all, setAll] = useState(false);
  if (!cites.length) return null;
  const shown = all ? cites : cites.slice(0, initial);
  return (
    <div className="cites">
      {shown.map((c, i) => <Cite key={i} c={c} />)}
      {cites.length > initial && (
        <button className="link" onClick={() => setAll((a) => !a)}>
          {all ? "Show fewer citations" : `+ ${cites.length - initial} more citation${cites.length - initial > 1 ? "s" : ""}`}
        </button>
      )}
    </div>
  );
}
