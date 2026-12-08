/**
 * Persistence boundary. Uploaded PDFs go to Supabase Storage (private bucket);
 * run records (facts, result, trace) go to the Supabase Postgres table `runs`.
 * Nothing is kept on the app server's disk, so restarts/redeploys lose nothing.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { PolicyFacts, RatingResult } from "./types";

export type RunState = "processing" | "done" | "error";

export interface RunRecord {
  id: string;
  created_at: string;
  updated_at: string;
  file_name: string;
  file_size: number;
  sha256: string;
  storage_path: string;
  status: RunState;
  error: string | null;
  model: string | null;
  facts: PolicyFacts | null;
  result: RatingResult | null;
  duration_ms: number | null;
}

export type NewRun = Pick<RunRecord, "id" | "file_name" | "file_size" | "sha256" | "storage_path">;

export interface RunStore {
  putPdf(path: string, data: Buffer): Promise<void>;
  getPdf(path: string): Promise<Buffer>;
  pdfUrl(path: string): Promise<string>;
  create(run: NewRun): Promise<RunRecord>;
  update(id: string, patch: Partial<Omit<RunRecord, "id" | "created_at">>): Promise<void>;
  get(id: string): Promise<RunRecord | null>;
  list(limit?: number): Promise<RunRecord[]>;
}

export class SupabaseRunStore implements RunStore {
  constructor(private db: SupabaseClient, private bucket = process.env.SUPABASE_BUCKET || "policies") {}

  async putPdf(path: string, data: Buffer) {
    const { error } = await this.db.storage.from(this.bucket).upload(path, data, { contentType: "application/pdf", upsert: false });
    if (error) throw new Error(`Storage upload failed: ${error.message}`);
  }
  async getPdf(path: string) {
    const { data, error } = await this.db.storage.from(this.bucket).download(path);
    if (error || !data) throw new Error(`Storage download failed: ${error?.message}`);
    return Buffer.from(await data.arrayBuffer());
  }
  async pdfUrl(path: string) {
    const { data, error } = await this.db.storage.from(this.bucket).createSignedUrl(path, 60 * 10);
    if (error || !data) throw new Error(`Signed URL failed: ${error?.message}`);
    return data.signedUrl;
  }
  async create(run: NewRun) {
    const now = new Date().toISOString();
    const row = { ...run, status: "processing" as const, created_at: now, updated_at: now };
    const { data, error } = await this.db.from("runs").insert(row).select().single();
    if (error) throw new Error(`Insert failed: ${error.message}`);
    return data as RunRecord;
  }
  async update(id: string, patch: Partial<RunRecord>) {
    const { error } = await this.db.from("runs").update({ ...patch, updated_at: new Date().toISOString() }).eq("id", id);
    if (error) throw new Error(`Update failed: ${error.message}`);
  }
  async get(id: string) {
    const { data, error } = await this.db.from("runs").select("*").eq("id", id).maybeSingle();
    if (error) throw new Error(`Select failed: ${error.message}`);
    return (data as RunRecord) ?? null;
  }
  async list(limit = 100) {
    const { data, error } = await this.db.from("runs").select("*").order("created_at", { ascending: false }).limit(limit);
    if (error) throw new Error(`List failed: ${error.message}`);
    return (data ?? []) as RunRecord[];
  }
}

/** In-memory store used by tests only. Not used in production. */
export class MemoryRunStore implements RunStore {
  files = new Map<string, Buffer>();
  rows = new Map<string, RunRecord>();
  async putPdf(path: string, data: Buffer) { if (this.files.has(path)) throw new Error("exists"); this.files.set(path, data); }
  async getPdf(path: string) { const b = this.files.get(path); if (!b) throw new Error("missing"); return b; }
  async pdfUrl(path: string) { return `memory://${path}`; }
  async create(run: NewRun) {
    const now = new Date().toISOString();
    const rec: RunRecord = { ...run, status: "processing", error: null, model: null, facts: null, result: null, duration_ms: null, created_at: now, updated_at: now };
    this.rows.set(run.id, rec);
    return rec;
  }
  async update(id: string, patch: Partial<RunRecord>) { const r = this.rows.get(id); if (r) this.rows.set(id, { ...r, ...patch, updated_at: new Date().toISOString() }); }
  async get(id: string) { return this.rows.get(id) ?? null; }
  async list() { return [...this.rows.values()].sort((a, b) => b.created_at.localeCompare(a.created_at)); }
}

let singleton: RunStore | null = null;
export function getStore(): RunStore {
  if (singleton) return singleton;
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set");
  singleton = new SupabaseRunStore(createClient(url, key, { auth: { persistSession: false } }));
  return singleton;
}
