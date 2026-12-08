import { NextResponse } from "next/server";
import { processRun } from "../../../../../src/lib/pipeline";
import { getStore } from "../../../../../src/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Re-run a stored analysis. ?reextract=1 also re-reads the PDF with the LLM; otherwise saved facts are re-rated. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const store = getStore();
  if (!(await store.get(id))) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const reExtract = new URL(req.url).searchParams.get("reextract") === "1";
  void processRun(store, id, { reExtract });
  return NextResponse.json({ ok: true });
}
