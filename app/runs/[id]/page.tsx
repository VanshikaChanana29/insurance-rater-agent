"use client";
import Link from "next/link";
import { use, useCallback, useEffect, useState } from "react";
import type { ComponentRate, Fact, PolicyFacts } from "../../../src/lib/types";
import type { RunRecord } from "../../../src/lib/store";
import { Cite, RateText } from "../../ui";

const FACT_LABELS: [keyof PolicyFacts, string][] = [
  ["insurer", "Insurer"], ["previousInsurer", "Previous insurer"], ["businessTypeStated", "Business type (as printed)"],
  ["policyType", "Policy type"], ["make", "Make"], ["model", "Model"], ["variant", "Variant"], ["fuel", "Fuel"],
  ["registrationNumber", "Registration no."], ["rtoLocation", "RTO location"], ["rtoState", "RTO state"], ["cc", "Engine CC"],
  ["manufactureYear", "Manufacture year"], ["registrationDate", "Registration date"], ["policyStartDate", "Policy start"],
  ["policyEndDate", "Policy end"], ["previousPolicyEndDate", "Previous policy end"], ["ncbPercent", "NCB %"],
  ["odPremium", "OD premium (₹)"], ["tpPremium", "TP premium (₹)"], ["netPremium", "Net premium (₹)"],
  ["totalPremium", "Total premium incl. GST (₹)"], ["addOns", "Add-ons"], ["cpaCoverIncluded", "CPA cover included"],
];

function show(v: unknown) {
  if (v === null || v === undefined) return <span className="muted">not found</span>;
  if (Array.isArray(v)) return v.length ? v.join(", ") : "none";
  if (typeof v === "boolean") return v ? "yes" : "no";
  return String(v);
}

function RateCard({ title, c }: { title: string; c: ComponentRate }) {
  return (
    <div className="card">
      <div className="muted small">{title}</div>
      <div className="big"><RateText c={c} /></div>
      {c.basis && c.status === "resolved" && <div className="small muted">on {c.basis}</div>}
      <div className="small" style={{ marginTop: 6 }}>{c.reason}</div>
      {c.candidates?.length ? (
        <div className="small" style={{ marginTop: 6 }}>
          <strong>Possible answers:</strong>
          <ul style={{ margin: "4px 0 0", paddingLeft: 18 }}>
            {c.candidates.map((x, i) => <li key={i}>{x.ratePercent >= 0 ? `${x.ratePercent}% — ` : ""}{x.when}</li>)}
          </ul>
        </div>
      ) : null}
      {c.citations.length ? <div className="cites">{c.citations.slice(0, 4).map((x, i) => <Cite key={i} c={x} />)}</div> : null}
    </div>
  );
}

export default function RunPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [run, setRun] = useState<RunRecord | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [showJson, setShowJson] = useState(false);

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

  if (err) return <p className="err">{err}</p>;
  if (!run) return <p className="muted">Loading…</p>;
  const r = run.result;
  const output = r && run.facts ? { status: r.status, facts: run.facts, derived: r.derived, rates: r.rates, confidence: r.confidence, trace: r.trace, grid: r.grid, model: run.model } : null;

  return (
    <>
      <p><Link href="/">← All runs</Link></p>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <div>
          <h1>{run.file_name}</h1>
          <div className="muted small">Uploaded {new Date(run.created_at).toLocaleString()} · {(run.file_size / 1024 / 1024).toFixed(2)} MB · sha256 {run.sha256.slice(0, 12)}… {run.model ? `· extracted with ${run.model}` : ""}</div>
        </div>
        <div className="row">
          <a href={`/api/runs/${id}/pdf`} target="_blank" rel="noreferrer"><button>Open PDF</button></a>
          <button onClick={() => retry(false)} disabled={run.status === "processing" || !run.facts}>Re-rate</button>
          <button onClick={() => retry(true)} disabled={run.status === "processing"}>Re-extract</button>
        </div>
      </div>

      {run.status === "processing" && <div className="card" style={{ marginTop: 16 }}><span className="badge s-processing">processing</span> Reading the policy and looking up the grid. This usually takes 20–60 seconds; you can leave this page and come back.</div>}
      {run.status === "error" && <div className="card" style={{ marginTop: 16 }}><span className="badge s-error">error</span> <span className="err">{run.error}</span></div>}

      {r && (
        <>
          <h2>Result <span className={`badge s-${r.status}`}>{r.status}</span></h2>
          <div className="grid3">
            <RateCard title="Own Damage (OD) commission" c={r.rates.od} />
            <RateCard title="Third Party (TP) commission" c={r.rates.tp} />
            <div className="card">
              <div className="muted small">Confidence</div>
              <div className="big">{r.confidence.level}</div>
              <div className="small">{r.confidence.reason}</div>
              {r.grid && <div className="cites"><Cite c={{ kind: "grid", file: r.grid.file }} /></div>}
            </div>
          </div>
          {r.question && <div className="q"><strong>Clarifying question:</strong> {r.question}</div>}

          <h2>Decision trace</h2>
          <ol className="trace">
            {r.trace.map((s, i) => (
              <li key={i} className={s.outcome}>
                <div className="t">{s.title} <span className={`small o-${s.outcome}`}>[{s.outcome}]</span></div>
                <div>{s.decision}</div>
                {s.citations.length ? <div className="cites">{s.citations.map((c, j) => <Cite key={j} c={c} />)}</div> : null}
              </li>
            ))}
          </ol>

          <h2>Derived facts</h2>
          <table><tbody>
            <tr><td>Insurer key</td><td>{show(r.derived.insurerKey)}</td></tr>
            <tr><td>RTO code</td><td>{show(r.derived.rtoCode)}</td></tr>
            <tr><td>Business type</td><td>{show(r.derived.businessType)} <div className="small muted">{r.derived.businessTypeReason}</div></td></tr>
            <tr><td>Vehicle age (years)</td><td>{show(r.derived.vehicleAgeYears)} <div className="small muted">{r.derived.vehicleAgeReason}</div></td></tr>
          </tbody></table>
        </>
      )}

      {run.facts && (
        <>
          <h2>Extracted policy facts</h2>
          <table>
            <thead><tr><th>Fact</th><th>Value</th><th>Page</th><th>Evidence</th><th>Conf.</th></tr></thead>
            <tbody>
              {FACT_LABELS.map(([k, label]) => {
                const f = run.facts![k] as Fact<unknown>;
                return (
                  <tr key={k}>
                    <td>{label}</td><td>{show(f?.value)}</td><td>{f?.page ?? "—"}</td>
                    <td className="small muted">{f?.evidence ?? ""}</td><td className="small">{f?.value !== null ? f?.confidence ?? "" : ""}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {run.facts.conflicts.length > 0 && (
            <div className="q"><strong>Conflicting values on the policy:</strong>
              <ul>{run.facts.conflicts.map((c, i) => <li key={i}>{c.field}: {c.values.map((v) => `"${v.value}" (page ${v.page ?? "?"}${v.evidence ? `: ${v.evidence}` : ""})`).join(" vs ")}</li>)}</ul>
            </div>
          )}
        </>
      )}

      {output && (
        <>
          <h2>Structured output <button className="small" onClick={() => setShowJson((s) => !s)}>{showJson ? "hide" : "show"} JSON</button></h2>
          {showJson && <pre>{JSON.stringify(output, null, 2)}</pre>}
        </>
      )}
    </>
  );
}
