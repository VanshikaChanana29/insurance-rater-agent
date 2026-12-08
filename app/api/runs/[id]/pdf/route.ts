import { NextResponse } from "next/server";
import { getStore } from "../../../../../src/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Redirect to a short-lived signed URL for the stored PDF. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const store = getStore();
  const run = await store.get(id);
  if (!run) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.redirect(await store.pdfUrl(run.storage_path));
}
