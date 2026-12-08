"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { RateText, StatusPill, insurerShort, timeAgo } from "./ui";

interface Summary {
  id: string; created_at: string; file_name: string; file_size: number; status: string; error: string | null;
  insurer: string | null; policyType: string | null;
  result: { status: string; od: { status: string; ratePercent: number | null }; tp: { status: string; ratePercent: number | null }; confidence: string } | null;
}

const POLICY_TYPE: Record<string, string> = { comprehensive: "Comprehensive", satp: "Stand-alone TP", saod: "Stand-alone OD" };

export default function Home() {
  const router = useRouter();
  const [runs, setRuns] = useState<Summary[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/runs", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setRuns(json);
      setErr(null);
    } catch (e) { setErr((e as Error).message); }
  }, []);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (!runs?.some((r) => r.status === "processing")) return;
    const t = setInterval(load, 3000);
    return () => clearInterval(t);
  }, [runs, load]);

  async function upload(files: FileList | File[]) {
    if (busy) return;
    const list = [...files].filter((f) => f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf"));
    if (!list.length) { setErr("Please choose a PDF file."); return; }
    setBusy(true); setErr(null);
    try {
      const fd = new FormData();
      list.forEach((f) => fd.append("file", f));
      const res = await fetch("/api/runs", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      if (json.length === 1) router.push(`/runs/${json[0].id}`);
      else await load();
    } catch (e) { setErr((e as Error).message); }
    finally { setBusy(false); if (input.current) input.current.value = ""; }
  }

  return (
    <>
      <h1>Analyse a motor policy</h1>
      <p className="lead">Upload an Indian private-car policy PDF. The agent finds the broker commission rate for the Own Damage (OD) and Third Party (TP) components, and shows the evidence for every step.</p>

      <div className="grid2">
        <div
          className={`drop ${over ? "over" : ""} ${busy ? "busy" : ""}`}
          onClick={() => !busy && input.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setOver(true); }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => { e.preventDefault(); setOver(false); upload(e.dataTransfer.files); }}
        >
          <div className="drop-icon">{busy ? <span className="spin" /> : "↑"}</div>
          <strong>{busy ? "Uploading…" : "Drop policy PDFs here, or click to choose"}</strong>
          <p>Scanned or digital PDF, up to 20 MB. You can select several files at once.</p>
          <p className="small">Files and results are stored permanently and listed below.</p>
          <input ref={input} type="file" accept="application/pdf,.pdf" multiple hidden onChange={(e) => e.target.files && upload(e.target.files)} />
        </div>

        <div className="card">
          <div className="label" style={{ marginBottom: 12 }}>How it works</div>
          <ol className="steps">
            <li><span className="n">1</span><div><b>Read the policy</b><span className="muted">An LLM extracts the rating facts, each with its page number and a verbatim quote.</span></div></li>
            <li><span className="n">2</span><div><b>Look up the grid</b><span className="muted">Deterministic code maps RTO, fuel, CC, NCB and premium onto the insurer&apos;s grid. No LLM is involved.</span></div></li>
            <li><span className="n">3</span><div><b>Explain or refuse</b><span className="muted">Returns OD and TP rates with cell-level citations, or a clear unsupported / ambiguous result.</span></div></li>
          </ol>
          <div className="chips">
            <span className="small muted" style={{ alignSelf: "center" }}>Grids:</span>
            {["HDFC ERGO", "Go Digit", "Reliance General", "Tata AIG"].map((x) => <span key={x} className="chip">{x}</span>)}
          </div>
        </div>
      </div>
      {err && <p className="err">{err}</p>}

      <h2>Previous runs {runs?.length ? <span className="chip">{runs.length}</span> : null}</h2>
      <div className="table-wrap">
        <table>
          <thead><tr><th>File</th><th>Insurer</th><th>Policy type</th><th>Result</th><th>OD</th><th>TP</th><th>Confidence</th><th>Uploaded</th></tr></thead>
          <tbody>
            {!runs ? (
              <tr><td colSpan={8} className="empty">Loading…</td></tr>
            ) : !runs.length ? (
              <tr><td colSpan={8} className="empty">No runs yet. Upload a policy PDF above to start.</td></tr>
            ) : runs.map((r) => (
              <tr key={r.id} className="click" onClick={() => router.push(`/runs/${r.id}`)}>
                <td><div className="file">{r.file_name}</div><div className="small muted">{(r.file_size / 1024 / 1024).toFixed(2)} MB</div></td>
                <td>{insurerShort(r.insurer)}</td>
                <td>{r.policyType ? POLICY_TYPE[r.policyType] ?? r.policyType : "—"}</td>
                <td>{r.status === "done" && r.result ? <StatusPill status={r.result.status} /> : <StatusPill status={r.status} />}</td>
                <td className="num">{r.result ? <RateText c={r.result.od} /> : "—"}</td>
                <td className="num">{r.result ? <RateText c={r.result.tp} /> : "—"}</td>
                <td style={{ textTransform: "capitalize" }}>{r.result?.confidence ?? "—"}</td>
                <td className="small muted" title={new Date(r.created_at).toLocaleString()}>{timeAgo(r.created_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
