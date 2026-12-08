import { describe, expect, it } from "vitest";
import fs from "fs";
import { createRun, processRun } from "@/lib/pipeline";
import { MemoryRunStore, SupabaseRunStore } from "@/lib/store";
import { toFacts } from "@/lib/extract/gemini";
import { goDigitFacts } from "./fixtures";

const pdf = fs.readFileSync("sample-policies/pvt-car-satp-go-digit.pdf");
const fakeExtractor = async () => ({ facts: goDigitFacts(), model: "fixture" });

describe("pipeline + storage boundary", () => {
  it("stores the PDF and a processing run, then completes with facts and result", async () => {
    const store = new MemoryRunStore();
    const run = await createRun(store, "pvt-car-satp-go-digit.pdf", pdf);
    expect(run.status).toBe("processing");
    expect(store.files.get(run.storage_path)?.equals(pdf)).toBe(true);
    await processRun(store, run.id, { extractor: fakeExtractor });
    const done = await store.get(run.id);
    expect(done?.status).toBe("done");
    expect(done?.facts?.insurer.value).toMatch(/Digit/);
    expect(done?.result?.rates.tp.ratePercent).toBe(29.5);
    expect(done?.sha256).toMatch(/^[a-f0-9]{64}$/);
  });

  it("a new store instance over the same data sees previous runs (no in-process state)", async () => {
    const a = new MemoryRunStore();
    const run = await createRun(a, "x.pdf", pdf);
    await processRun(a, run.id, { extractor: fakeExtractor });
    const b = new MemoryRunStore();
    b.rows = new Map(JSON.parse(JSON.stringify([...a.rows])));
    b.files = a.files;
    expect((await b.list()).map((r) => r.id)).toContain(run.id);
    expect((await b.get(run.id))?.result?.status).toBe("resolved");
  });

  it("re-rating uses saved facts and does not call the extractor again", async () => {
    const store = new MemoryRunStore();
    const run = await createRun(store, "x.pdf", pdf);
    await processRun(store, run.id, { extractor: fakeExtractor });
    let calls = 0;
    await processRun(store, run.id, { extractor: async () => { calls++; return fakeExtractor(); } });
    expect(calls).toBe(0);
    expect((await store.get(run.id))?.status).toBe("done");
  });

  it("extraction failure is recorded as an error, not lost", async () => {
    const store = new MemoryRunStore();
    const run = await createRun(store, "x.pdf", pdf);
    await processRun(store, run.id, { extractor: async () => { throw new Error("LLM down"); } });
    expect(await store.get(run.id)).toMatchObject({ status: "error", error: "LLM down" });
  });

  it("rejects files that are not PDFs", async () => {
    await expect(createRun(new MemoryRunStore(), "a.pdf", Buffer.from("hello"))).rejects.toThrow(/not a PDF/);
  });

  it("SupabaseRunStore writes PDFs to the bucket and rows to the runs table", async () => {
    const calls: string[] = [];
    const rows: Record<string, unknown>[] = [];
    const q = (table: string) => {
      const chain: Record<string, unknown> = {};
      Object.assign(chain, {
        insert: (row: Record<string, unknown>) => { calls.push(`${table}.insert`); rows.push(row); return chain; },
        update: (p: Record<string, unknown>) => { calls.push(`${table}.update`); Object.assign(rows[0], p); return chain; },
        select: () => chain, eq: () => chain, order: () => chain, limit: () => Promise.resolve({ data: rows, error: null }),
        single: () => Promise.resolve({ data: rows[rows.length - 1], error: null }),
        maybeSingle: () => Promise.resolve({ data: rows[0] ?? null, error: null }),
        then: (res: (v: unknown) => void) => res({ error: null }),
      });
      return chain;
    };
    const fake = {
      from: q,
      storage: { from: (b: string) => ({ upload: async (p: string) => { calls.push(`storage:${b}:${p}`); return { error: null }; } }) },
    };
    const store = new SupabaseRunStore(fake as never, "policies");
    const run = await createRun(store, "my policy.pdf", pdf);
    expect(calls[0]).toMatch(/^storage:policies:\d{4}-\d{2}-\d{2}\/[0-9a-f-]{36}\/my_policy\.pdf$/);
    expect(calls[1]).toBe("runs.insert");
    expect(run.status).toBe("processing");
    await store.update(run.id, { status: "done" });
    expect((await store.list())[0].status).toBe("done");
  });
});

describe("LLM output validation", () => {
  it("coerces strings to typed facts and drops junk", () => {
    const facts = toFacts({
      insurer: { value: "Go Digit General Insurance Ltd.", page: 1, evidence: "Go Digit", confidence: "high" },
      policyType: { value: "Liability Only", page: 1, evidence: "Liability Only Policy", confidence: "high" },
      fuel: { value: "Petrol", page: 1, evidence: "Fuel Type Petrol", confidence: "high" },
      cc: { value: "1,086", page: 1, evidence: "1086 CC", confidence: "high" },
      manufactureYear: { value: "0001", page: 1, evidence: "0001-01-01", confidence: "low" },
      odPremium: { value: "NA", page: null, evidence: null, confidence: "high" },
      addOns: { value: "", page: 1, evidence: "AddOn Cover", confidence: "high" },
      conflicts: [{ field: "ncbPercent", values: [{ value: "35" }] }],
    });
    expect(facts.policyType.value).toBe("satp");
    expect(facts.fuel.value).toBe("petrol");
    expect(facts.cc.value).toBe(1086);
    expect(facts.manufactureYear.value).toBeNull();
    expect(facts.odPremium.value).toBeNull();
    expect(facts.addOns.value).toEqual([]);
    expect(facts.conflicts).toEqual([]); // a single value is not a conflict
    expect(facts.make.value).toBeNull();
  });
});
