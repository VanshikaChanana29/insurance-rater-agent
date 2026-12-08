import type {
  Citation, ComponentRate, DerivedFacts, Fact, PolicyFacts, StepOutcome, TraceStep,
} from "../types";

export class Trace {
  steps: TraceStep[] = [];
  add(title: string, decision: string, outcome: StepOutcome = "ok", citations: Citation[] = []) {
    this.steps.push({ title, decision, outcome, citations });
  }
  get assumptions() {
    return this.steps.filter((s) => s.outcome === "assumption");
  }
}

export interface RatingContext {
  facts: PolicyFacts;
  derived: DerivedFacts;
  policyFile: string;
  trace: Trace;
}

export interface AdapterResult {
  od: ComponentRate;
  tp: ComponentRate;
  question?: string;
}

export interface Adapter {
  key: string;
  insurerName: string;
  /** Path of the source rate card inside ./raters. */
  file: string;
  resolve(ctx: RatingContext): Promise<AdapterResult> | AdapterResult;
}

export function policyCite(ctx: RatingContext, fact: Fact<unknown>, label?: string): Citation[] {
  if (fact.value === null && !fact.evidence) return [];
  return [{
    kind: "policy",
    file: ctx.policyFile,
    page: fact.page ?? undefined,
    quote: fact.evidence ?? undefined,
    row: label,
  }];
}

export function xlsxCite(file: string, sheet: string, range: string, quote?: string): Citation {
  return { kind: "grid", file, sheet, range, quote };
}

export function pdfCite(file: string, page: number, row: string, quote?: string): Citation {
  return { kind: "grid", file, page, row, quote };
}

export const component = {
  resolved(ratePercent: number, basis: string, reason: string, citations: Citation[]): ComponentRate {
    return { applicable: true, status: "resolved", ratePercent, basis, reason, citations };
  },
  unsupported(reason: string, citations: Citation[] = []): ComponentRate {
    return { applicable: true, status: "unsupported", ratePercent: null, reason, citations };
  },
  ambiguous(
    reason: string,
    candidates: { ratePercent: number; when: string; citations: Citation[] }[] = [],
    citations: Citation[] = [],
  ): ComponentRate {
    return { applicable: true, status: "ambiguous", ratePercent: null, reason, citations, candidates };
  },
  notApplicable(reason: string): ComponentRate {
    return { applicable: false, status: "not_applicable", ratePercent: null, reason, citations: [] };
  },
};

/**
 * Evaluate a lookup over every plausible value of an unknown/uncertain input.
 * If every branch lands on the same rate, the unknown does not matter and the
 * result is resolved (recorded as an assumption). Otherwise it is ambiguous.
 */
export function overBranches<K>(
  ctx: RatingContext,
  label: string,
  branches: { key: K; when: string }[],
  lookup: (key: K) => ComponentRate,
): ComponentRate {
  const results = branches.map((b) => ({ b, r: lookup(b.key) }));
  if (results.length === 1) return results[0].r;
  const resolved = results.filter((x) => x.r.status === "resolved");
  const rates = new Set(resolved.map((x) => x.r.ratePercent));
  if (resolved.length === results.length && rates.size === 1) {
    const first = resolved[0].r;
    ctx.trace.add(
      `${label}: rate is the same for every possibility`,
      `Checked ${results.length} possibilities (${branches.map((b) => b.when).join("; ")}); all give ${first.ratePercent}%, so the unknown does not change the answer.`,
      "assumption",
      results.flatMap((x) => x.r.citations),
    );
    return { ...first, reason: `${first.reason} (same for all ${label.toLowerCase()} possibilities)`, citations: results.flatMap((x) => x.r.citations) };
  }
  if (results.every((x) => x.r.status === "unsupported")) {
    return { ...results[0].r, reason: `${results[0].r.reason} (for every ${label.toLowerCase()} possibility)` };
  }
  return component.ambiguous(
    `${label} is uncertain and the grid gives different outcomes for the possibilities.`,
    results.map((x) =>
      x.r.status === "resolved"
        ? { ratePercent: x.r.ratePercent!, when: x.b.when, citations: x.r.citations }
        : { ratePercent: NaN, when: `${x.b.when}: ${x.r.status} — ${x.r.reason}`, citations: x.r.citations },
    ).map((c) => ({ ...c, ratePercent: Number.isNaN(c.ratePercent) ? -1 : c.ratePercent })),
  );
}

export function fuelLabel(f: string | null) {
  return f ? f.toUpperCase() : "UNKNOWN";
}
