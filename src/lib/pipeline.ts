/**
 * Upload → store PDF → create run → (background) extract facts with the LLM → rate deterministically → save.
 * Every state change is written to the store first, so a crash or redeploy leaves a run
 * that is either finished or visibly "processing", and stale ones are resumed.
 */
import crypto from "crypto";
import { rate } from "./engine";
import { extractFacts } from "./extract/gemini";
import type { RunRecord, RunStore } from "./store";
import type { PolicyFacts } from "./types";

export type Extractor = (pdf: Buffer, fileName: string) => Promise<{ facts: PolicyFacts; model: string }>;

const inFlight = new Set<string>();
const STALE_MS = 5 * 60 * 1000;
export const MAX_BYTES = 20 * 1024 * 1024;

export async function createRun(store: RunStore, fileName: string, data: Buffer): Promise<RunRecord> {
  if (data.length > MAX_BYTES) throw new Error("PDF is larger than 20 MB");
  if (data.subarray(0, 5).toString("latin1") !== "%PDF-") throw new Error("File is not a PDF");
  const id = crypto.randomUUID();
  const sha256 = crypto.createHash("sha256").update(data).digest("hex");
  const safe = fileName.replace(/[^\w.\-]+/g, "_").slice(-120) || "policy.pdf";
  const storage_path = `${new Date().toISOString().slice(0, 10)}/${id}/${safe}`;
  await store.putPdf(storage_path, data);
  return store.create({ id, file_name: fileName, file_size: data.length, sha256, storage_path });
}

/** Run extraction (unless facts are already saved) and rating for one run. */
export async function processRun(store: RunStore, id: string, opts: { extractor?: Extractor; reExtract?: boolean } = {}) {
  if (inFlight.has(id)) return;
  inFlight.add(id);
  const t0 = Date.now();
  try {
    const run = await store.get(id);
    if (!run) return;
    await store.update(id, { status: "processing", error: null });
    let facts = opts.reExtract ? null : run.facts;
    let model = run.model;
    if (!facts) {
      const pdf = await store.getPdf(run.storage_path);
      const out = await (opts.extractor ?? extractFacts)(pdf, run.file_name);
      facts = out.facts;
      model = out.model;
      await store.update(id, { facts, model });
    }
    const result = await rate(facts, run.file_name);
    await store.update(id, { status: "done", result, duration_ms: Date.now() - t0 });
  } catch (e) {
    await store.update(id, { status: "error", error: (e as Error).message?.slice(0, 1000) ?? String(e), duration_ms: Date.now() - t0 }).catch(() => {});
  } finally {
    inFlight.delete(id);
  }
}

/** Resume runs left "processing" by a restart. */
export function resumeStale(store: RunStore, runs: RunRecord[]) {
  for (const r of runs) {
    if (r.status === "processing" && !inFlight.has(r.id) && Date.now() - Date.parse(r.updated_at) > STALE_MS) {
      void processRun(store, r.id);
    }
  }
}
