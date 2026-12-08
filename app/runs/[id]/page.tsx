"use client";
import Link from "next/link";
import { use, useCallback, useEffect, useState } from "react";
import type { ComponentRate, Fact, PolicyFacts } from "../../../src/lib/types";
import type { RunRecord } from "../../../src/lib/store";
import { Cite, CiteList, ConfidencePill, RateText, StatusPill, insurerShort } from "../../ui";

const FACT_LABELS: [keyof PolicyFacts, string][] = [
  ["insurer", "Insurer"], ["previousInsurer", "Previous insurer"], ["businessTypeStated", "Business type (as printed)"],
  ["policyType", "Policy type"], ["make", "Make"], ["model", "Model"], ["variant", "Variant"], ["fuel", "Fuel"],
  ["registrationNumber", "Registration no."], ["rtoLocation", "RTO location"], ["rtoState", "RTO state"], ["cc", "Engine CC"],
  ["manufactureYear", "Manufacture year"], ["registrationDate", "Registration date"], ["policyStartDate", "Policy start"],
  ["policyEndDate", "Policy end"], ["previousPolicyEndDate", "Previous policy end"], ["ncbPercent", "NCB %"],
  ["odPremium", "OD premium (₹)"], ["tpPremium", "TP premium (₹)"], ["netPremium", "Net premium (₹)"],
  ["totalPremium", "Total premium incl. GST (₹)"], ["addOns", "Add-ons"], ["cpaCoverIncluded", "CPA cover included"],
];

const BANNER: Record<string, string> = {
  resolved: "Commission rate found in the grid",
  unsupported: "The evidence does not support a rate",
  ambiguous: "More than one rate is possible",
};

function show(v: unknown) {
  if (v === null || v === undefined) return <span className="muted">not found</span>;
  if (Array.isArray(v)) return v.length ? v.join(", ") : "none";
  if (typeof v === "boolean") return v ? "yes" : "no";
  return String(v);
}

function rateLine(c: ComponentRate) {
  if (c.status === "resolved") return `${c.ratePercent}%`;
  if (c.status === "not_applicable") return "not applicable";
  return c.status;
}

function RateCard({ title, c }: { title: string; c: ComponentRate }) {
  return (
    <div className={`card rate st-${c.status}`}>
      <div className="row spread"><span className="label">{title}</span><StatusPill status={c.status} /></div>
      <div className={`big ${c.status === "resolved" ? "" : "word"}`}><RateText c={c} /></div>
      {c.basis && c.status === "resolved" && <div className="small muted">on {c.basis}</div>}
      <div className="reason">{c.reason}</div>
      {c.candidates?.length ? (
        <div className="cands small">
          <strong>Possible answers</strong>
          <ul style={{ margin: "4px 0 0", paddingLeft: 16 }}>
            {c.candidates.map((x, i) => <li key={i}>{x.ratePercent >= 0 ? <b>{x.ratePercent}% — </b> : null}{x.when}</li>)}
          </ul>
        </div>
      ) : null}
      <CiteList cites={c.citations} initial={3} />
    </div>
  );
}

export default function RunPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [run, setRun] = useState<RunRecord | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [showJson, setShowJson] = useState(false);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch(`/api/runs/${id}`, { cache: "no-store" });
    const json = await res.json();
    if (!res.ok) setErr(json.error); else { setRun(json); setErr(null); }
  }, [id]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (run?.status !== "processing") return;
    const t = setInterval(load, 2500);
    return () => clearInterval(t);
  }, [run?.status, load]);

  async function retry(reextract: boolean) {
    await fetch(`/api/runs/${id}/retry${reextract ? "?reextract=1" : ""}`, { method: "POST" });
    setRun((r) => (r ? { ...r, status: "processing" } : r));
  }

  if (err) return <><Link href="/" className="back">← All runs</Link><p className="err">{err}</p></>;
  if (!run) return <p className="muted">Loading…</p>;
  const r = run.result;
  const output = r && run.facts ? { status: r.status, facts: run.facts, derived: r.derived, rates: r.rates, confidence: r.confidence, trace: r.trace, grid: r.grid, model: run.model } : null;
  const jsonText = output ? JSON.stringify(output, null, 2) : "";
  const found = run.facts ? FACT_LABELS.filter(([k]) => (run.facts![k] as Fact<unknown>)?.value != null).length : 0;
  const counts = r ? r.trace.reduce<Record<string, number>>((a, s) => ({ ...a, [s.outcome]: (a[s.outcome] ?? 0) + 1 }), {}) : {};

  function download() {
    const url = URL.createObjectURL(new Blob([jsonText], { type: "application/json" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: run!.file_name.replace(/\.pdf$/i, "") + ".result.json" });
    a.click();
    URL.revokeObjectURL(url);
  }
  async function copy() {
    await navigator.clipboard.writeText(jsonText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <>
      <Link href="/" className="back">← All runs</Link>
      <div className="row spread" style={{ alignItems: "flex-start" }}>
        <div style={{ minWidth: 0, flex: 1 }}>
          <h1>{run.file_name}</h1>
          <div className="meta">
            {run.facts?.insurer.value && <span><b>{insurerShort(run.facts.insurer.value)}</b></span>}
            <span>Uploaded {new Date(run.created_at).toLocaleString()}</span>
            <span>{(run.file_size / 1024 / 1024).toFixed(2)} MB</span>
            <span title={run.sha256}>sha256 {run.sha256.slice(0, 12)}…</span>
            {run.model && <span>extracted with {run.model}</span>}
            {run.duration_ms ? <span>{(run.duration_ms / 1000).toFixed(1)} s</span> : null}
          </div>
        </div>
        <div className="row">
          <a className="btn" href={`/api/runs/${id}/pdf`} target="_blank" rel="noreferrer">Open PDF</a>
          <button onClick={() => retry(false)} disabled={run.status === "processing" || !run.facts} title="Run the grid lookup again on the saved facts">Re-rate</button>
          <button onClick={() => retry(true)} disabled={run.status === "processing"} title="Read the PDF again with the LLM, then rate">Re-extract</button>
        </div>
      </div>

      {run.status === "processing" && (
        <div className="banner s-processing">
          <span className="spin" style={{ marginTop: 4 }} />
          <div><div className="ttl">Analysing the policy…</div><div className="txt">Reading the PDF and looking up the grid. This usually takes 15–60 seconds. You can leave this page and come back; the run is saved.</div></div>
        </div>
      )}
      {run.status === "error" && (
        <div className="banner s-error">
          <div><div className="ttl">The analysis failed</div><div className="txt">{run.error}</div><div className="small muted" style={{ marginTop: 4 }}>Try “Re-extract” to read the PDF again.</div></div>
        </div>
      )}

      {r && (
        <>
          <div className={`banner s-${r.status}`}>
            <div style={{ flex: 1 }}>
              <div className="row"><span className="ttl">{BANNER[r.status] ?? r.status}</span><StatusPill status={r.status} /><ConfidencePill level={r.confidence.level} /></div>
              <div className="txt" style={{ marginTop: 4 }}>OD: <b>{rateLine(r.rates.od)}</b> · TP: <b>{rateLine(r.rates.tp)}</b>{r.grid ? <> · grid: {r.grid.insurer}</> : null}</div>
            </div>
          </div>

          <nav className="tabs">
            <a href="#result">Result</a><a href="#trace">Decision trace ({r.trace.length})</a><a href="#facts">Policy facts</a><a href="#json">Structured output</a>
          </nav>

          <h2 id="result">Result</h2>
          <div className="grid3">
            <RateCard title="Own Damage (OD)" c={r.rates.od} />
            <RateCard title="Third Party (TP)" c={r.rates.tp} />
            <div className="card rate conf">
              <span className="label">Confidence</span>
              <div className="big word">{r.confidence.level}</div>
              <div className="reason">{r.confidence.reason}</div>
              {r.grid && <div className="cites"><Cite c={{ kind: "grid", file: r.grid.file }} /></div>}
            </div>
          </div>
          {r.question && <div className="q"><strong>Clarifying question:</strong> {r.question}</div>}

          <h2 id="trace">
            Decision trace
            <span className="legend">
              {(["ok", "assumption", "blocker", "info"] as const).filter((o) => counts[o]).map((o) => <span key={o} className={`oc ${o}`}>{counts[o]} {o}</span>)}
            </span>
          </h2>
          <ol className="trace">
            {r.trace.map((s, i) => (
              <li key={i} className={s.outcome}>
                <span className="dot">{i + 1}</span>
                <div className="body">
                  <div className="t">{s.title} <span className={`oc ${s.outcome}`}>{s.outcome}</span></div>
                  <div className="d">{s.decision}</div>
                  <CiteList cites={s.citations} initial={4} />
                </div>
              </li>
            ))}
          </ol>

          <h2>Derived facts</h2>
          <div className="table-wrap"><table><tbody>
            <tr><td style={{ width: 220 }}>Insurer key</td><td>{show(r.derived.insurerKey)}</td></tr>
            <tr><td>RTO code</td><td>{show(r.derived.rtoCode)}</td></tr>
            <tr><td>Business type</td><td>{show(r.derived.businessType)} <div className="small muted">{r.derived.businessTypeReason}</div></td></tr>
            <tr><td>Vehicle age (years)</td><td>{show(r.derived.vehicleAgeYears)} <div className="small muted">{r.derived.vehicleAgeReason}</div></td></tr>
          </tbody></table></div>
        </>
      )}

      {run.facts && (
        <>
          <h2 id="facts">Extracted policy facts <span className="chip">{found} of {FACT_LABELS.length} found</span></h2>
          {run.facts.conflicts.length > 0 && (
            <div className="q" style={{ marginTop: 0, marginBottom: 12 }}><strong>Conflicting values on the policy</strong>
              <ul style={{ margin: "6px 0 0" }}>{run.facts.conflicts.map((c, i) => <li key={i}><b>{c.field}</b>: {c.values.map((v) => `"${v.value}" (page ${v.page ?? "?"}${v.evidence ? `: ${v.evidence}` : ""})`).join(" vs ")}</li>)}</ul>
            </div>
          )}
          <div className="table-wrap">
            <table>
              <thead><tr><th>Fact</th><th>Value</th><th>Page</th><th>Evidence (verbatim)</th><th>Conf.</th></tr></thead>
              <tbody>
                {FACT_LABELS.map(([k, label]) => {
                  const f = run.facts![k] as Fact<unknown>;
                  const missing = f?.value == null;
                  return (
                    <tr key={k} className={missing ? "missing" : ""}>
                      <td style={{ fontWeight: 500 }}>{label}</td><td>{show(f?.value)}</td><td className="num">{f?.page ?? "—"}</td>
                      <td className="small muted" style={{ fontStyle: f?.evidence ? "italic" : undefined }}>{f?.evidence ? `“${f.evidence}”` : ""}</td>
                      <td>{!missing && f?.confidence ? <span className={`badge c-${f.confidence}`}>{f.confidence}</span> : null}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      {output && (
        <>
          <h2 id="json">Structured output</h2>
          <div className="row" style={{ marginBottom: 10 }}>
            <button onClick={() => setShowJson((s) => !s)}>{showJson ? "Hide" : "Show"} JSON</button>
            <button onClick={copy}>{copied ? "Copied ✓" : "Copy JSON"}</button>
            <button onClick={download}>Download JSON</button>
          </div>
          {showJson && <pre>{jsonText}</pre>}
        </>
      )}
    </>
  );
}
