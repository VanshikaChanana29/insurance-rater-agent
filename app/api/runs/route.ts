import { NextResponse } from "next/server";
import { createRun, processRun, resumeStale } from "../../../src/lib/pipeline";
import { getStore } from "../../../src/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** List previous runs (newest first). Also resumes runs interrupted by a restart. */
export async function GET() {
  try {
    const store = getStore();
    const runs = await store.list(200);
    resumeStale(store, runs);
    return NextResponse.json(runs.map((r) => ({
      id: r.id, created_at: r.created_at, file_name: r.file_name, file_size: r.file_size, status: r.status, error: r.error,
      insurer: r.facts?.insurer.value ?? null, policyType: r.facts?.policyType.value ?? null,
      result: r.result ? { status: r.result.status, od: r.result.rates.od, tp: r.result.rates.tp, confidence: r.result.confidence.level } : null,
    })));
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}

/** Upload one or more policy PDFs (multipart field "file"). Analysis continues in the background. */
export async function POST(req: Request) {
  try {
    const store = getStore();
    const form = await req.formData();
    const files = form.getAll("file").filter((f): f is File => typeof f !== "string");
    if (!files.length) return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
    const created = [];
    for (const file of files) {
      const run = await createRun(store, file.name, Buffer.from(await file.arrayBuffer()));
      void processRun(store, run.id);
      created.push({ id: run.id, file_name: run.file_name });
    }
    return NextResponse.json(created, { status: 201 });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}
