/**
 * Deterministic rating engine: PolicyFacts → RatingResult.
 * No LLM calls happen here; the same facts always give the same result and trace.
 */
import { deriveFacts } from "./normalize";
import { godigitAdapter } from "./grids/godigit";
import { hdfcAdapter } from "./grids/hdfc";
import { component, policyCite, Trace, type Adapter, type RatingContext } from "./grids/kit";
import { relianceAdapter } from "./grids/reliance";
import { tataAdapter } from "./grids/tata";
import type { ComponentRate, PolicyFacts, RatingResult, RunStatus } from "./types";

export const ADAPTERS: Adapter[] = [hdfcAdapter, godigitAdapter, relianceAdapter, tataAdapter];

function overall(od: ComponentRate, tp: ComponentRate): RunStatus {
  const applicable = [od, tp].filter((c) => c.applicable);
  if (applicable.some((c) => c.status === "ambiguous")) return "ambiguous";
  if (applicable.some((c) => c.status === "resolved" && (c.ratePercent ?? 0) > 0)) return "resolved";
  if (applicable.length && applicable.every((c) => c.status === "resolved")) return "resolved";
  return "unsupported";
}

export async function rate(facts: PolicyFacts, policyFile: string): Promise<RatingResult> {
  const trace = new Trace();
  const derived = deriveFacts(facts);
  const ctx: RatingContext = { facts, derived, policyFile, trace };

  trace.add("Identify insurer", facts.insurer.value ? `Insurer on policy: "${facts.insurer.value}" → key ${derived.insurerKey}.` : "Insurer name not found on the policy.",
    facts.insurer.value ? "ok" : "blocker", policyCite(ctx, facts.insurer, "Insurer"));
  trace.add("Policy type", facts.policyType.value ? `Policy type: ${facts.policyType.value}.` : "Policy type not found.",
    facts.policyType.value ? "ok" : "blocker", policyCite(ctx, facts.policyType, "Policy type"));
  const inferred = Object.entries(facts).filter(([, v]) => v && typeof v === "object" && "confidence" in v && v.value !== null && (v as { confidence?: string }).confidence !== "high" && (v as { confidence?: string }).confidence !== undefined);
  if (inferred.length) {
    trace.add("Facts that are inferred, not printed",
      inferred.map(([k, v]) => `${k} = ${JSON.stringify((v as { value: unknown }).value)} (${(v as { confidence: string }).confidence} confidence: ${(v as { evidence?: string }).evidence ?? "no evidence"})`).join("; "),
      "assumption", inferred.flatMap(([k, v]) => policyCite(ctx, v as never, k)));
  }
  if (facts.conflicts.length) {
    trace.add("Conflicting values on the policy",
      facts.conflicts.map((c) => `${c.field}: ${c.values.map((v) => `"${v.value}" (p${v.page ?? "?"})`).join(" vs ")}`).join("; "),
      "assumption", facts.conflicts.flatMap((c) => c.values.map((v) => ({ kind: "policy" as const, file: policyFile, page: v.page ?? undefined, quote: v.evidence ?? v.value, row: c.field }))));
  }

  const adapter = ADAPTERS.find((a) => a.key === derived.insurerKey);
  if (!adapter) {
    const why = derived.insurerKey
      ? `No commission grid for "${facts.insurer.value}" is in the supplied raters/ folder (available: ${ADAPTERS.map((a) => a.insurerName).join(", ")}).`
      : "The insurer could not be identified, so no grid can be selected.";
    trace.add("Select grid", why, "blocker");
    const r = component.unsupported(why);
    const satp = facts.policyType.value === "satp", saod = facts.policyType.value === "saod";
    const od = satp ? component.notApplicable("Stand-alone TP policy: there is no OD cover.") : r;
    const tp = saod ? component.notApplicable("Stand-alone OD policy: there is no TP cover.") : r;
    return { status: "unsupported", grid: null, derived, rates: { od, tp }, confidence: { level: derived.insurerKey ? "high" : "low", reason: why }, trace: trace.steps };
  }
  trace.add("Select grid", `Using ${adapter.insurerName} grid: raters/${adapter.file}.`, "ok", [{ kind: "grid", file: adapter.file }]);

  let res;
  try {
    res = await adapter.resolve(ctx);
  } catch (e) {
    const msg = `Grid could not be read: ${(e as Error).message}`;
    trace.add("Grid error", msg, "blocker");
    const r = component.unsupported(msg);
    res = { od: r, tp: r };
  }

  const status = overall(res.od, res.tp);
  const lowFacts = Object.entries(facts).filter(([, v]) => v && typeof v === "object" && "confidence" in v && v.value !== null && (v as { confidence?: string }).confidence === "low").map(([k]) => k);
  const assumptions = trace.assumptions.length;
  let level: "high" | "medium" | "low" = "high";
  let reason: string;
  if (status === "resolved") {
    if (lowFacts.length) { level = "low"; reason = `Rate found, but the extractor was unsure about: ${lowFacts.join(", ")}.`; }
    else if (assumptions) { level = "medium"; reason = `Rate found from cited cells, but it depends on ${assumptions} documented assumption(s): ${trace.assumptions.map((a) => a.title).join("; ")}.`; }
    else reason = "Every input fact is cited from the policy and every dimension matched exactly one grid cell.";
  } else if (status === "unsupported") {
    level = lowFacts.length ? "medium" : "high";
    reason = "The supplied evidence shows that no supported rate exists for this policy (see the blocking step in the trace).";
  } else {
    level = "low";
    reason = "The grid gives different answers depending on facts that are missing or contradictory; the possible answers are listed.";
  }
  return {
    status, grid: { insurer: adapter.insurerName, file: adapter.file }, derived,
    rates: { od: res.od, tp: res.tp }, confidence: { level, reason }, trace: trace.steps, question: res.question,
  };
}
