"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { RateText } from "./ui";

interface Summary {
  id: string; created_at: string; file_name: string; file_size: number; status: string; error: string | null;
  insurer: string | null; policyType: string | null;
  result: { status: string; od: { status: string; ratePercent: number | null }; tp: { status: string; ratePercent: number | null }; confidence: string } | null;
}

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
      <p className="muted">Upload a private-car policy PDF (scanned or digital, up to 20 MB). The agent reads the policy facts with an LLM, then looks up the broker commission in the supplied grids (HDFC ERGO, Go Digit, Reliance, Tata AIG) with deterministic code, citing each step.</p>
      <div
        className={`drop ${over ? "over" : ""}`}
        onClick={() => input.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); upload(e.dataTransfer.files); }}
      >
        <strong>{busy ? "Uploading…" : "Drop policy PDFs here or click to choose"}</strong>
        <p>Uploaded files and results are stored permanently and listed below.</p>
        <input ref={input} type="file" accept="application/pdf,.pdf" multiple hidden onChange={(e) => e.target.files && upload(e.target.files)} />
      </div>
      {err && <p className="err">{err}</p>}

      <h2>Previous runs</h2>
      {!runs ? <p className="muted">Loading…</p> : !runs.length ? <p className="muted">No runs yet.</p> : (
        <table>
          <thead><tr><th>Uploaded</th><th>File</th><th>Insurer</th><th>Type</th><th>Status</th><th>OD</th><th>TP</th><th>Confidence</th></tr></thead>
          <tbody>
            {runs.map((r) => (
              <tr key={r.id} className="click" onClick={() => router.push(`/runs/${r.id}`)}>
                <td className="small">{new Date(r.created_at).toLocaleString()}</td>
                <td>{r.file_name}</td>
                <td>{r.insurer ?? "—"}</td>
                <td>{r.policyType ?? "—"}</td>
                <td>{r.status === "done" && r.result ? <span className={`badge s-${r.result.status}`}>{r.result.status}</span> : <span className={`badge s-${r.status}`}>{r.status}</span>}</td>
                <td>{r.result ? <RateText c={r.result.od} /> : "—"}</td>
                <td>{r.result ? <RateText c={r.result.tp} /> : "—"}</td>
                <td>{r.result?.confidence ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
