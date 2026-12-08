/**
 * Shared contract between the extraction layer (LLM), the deterministic
 * rating engine, storage and the UI.
 */

/** A single extracted policy fact, always tied back to the page it came from. */
export interface Fact<T> {
  value: T | null;
  /** 1-based page number in the uploaded policy PDF. */
  page: number | null;
  /** Verbatim text from the policy that supports the value. */
  evidence: string | null;
  /** Extractor's own confidence in this field. */
  confidence?: "high" | "medium" | "low";
}

export type PolicyType = "comprehensive" | "satp" | "saod";
export type BusinessType = "new" | "renewal" | "rollover";
export type Fuel = "petrol" | "diesel" | "cng" | "lpg" | "electric" | "hybrid";

/** Values the extractor found for one field that disagree with each other. */
export interface FactConflict {
  field: string;
  values: { value: string; page: number | null; evidence: string | null }[];
}

export interface PolicyFacts {
  insurer: Fact<string>;
  previousInsurer: Fact<string>;
  /** Raw wording on the policy about new/renewal/rollover, if any. */
  businessTypeStated: Fact<string>;
  policyType: Fact<PolicyType>;
  make: Fact<string>;
  model: Fact<string>;
  variant: Fact<string>;
  fuel: Fact<Fuel>;
  registrationNumber: Fact<string>;
  rtoLocation: Fact<string>;
  rtoState: Fact<string>;
  cc: Fact<number>;
  manufactureYear: Fact<number>;
  registrationDate: Fact<string>;
  policyStartDate: Fact<string>;
  policyEndDate: Fact<string>;
  previousPolicyEndDate: Fact<string>;
  ncbPercent: Fact<number>;
  odPremium: Fact<number>;
  tpPremium: Fact<number>;
  netPremium: Fact<number>;
  totalPremium: Fact<number>;
  addOns: Fact<string[]>;
  cpaCoverIncluded: Fact<boolean>;
  conflicts: FactConflict[];
}

export interface Citation {
  kind: "policy" | "grid" | "derived";
  file: string;
  page?: number;
  sheet?: string;
  /** Cell or range for XLSX (e.g. "E293" or "B11:F11"), table row label for PDF. */
  range?: string;
  row?: string;
  quote?: string;
}

export type StepOutcome = "ok" | "assumption" | "blocker" | "info";

export interface TraceStep {
  title: string;
  decision: string;
  outcome: StepOutcome;
  citations: Citation[];
}

export type ComponentStatus = "resolved" | "unsupported" | "ambiguous" | "not_applicable";

export interface ComponentRate {
  applicable: boolean;
  status: ComponentStatus;
  ratePercent: number | null;
  /** Premium the percentage applies to, as stated by the grid. */
  basis?: string;
  reason: string;
  citations: Citation[];
  /** For ambiguous results: the distinct candidate answers and what drives them. */
  candidates?: { ratePercent: number; when: string; citations: Citation[] }[];
}

export type RunStatus = "resolved" | "unsupported" | "ambiguous";

export interface DerivedFacts {
  insurerKey: string | null;
  rtoCode: string | null;
  businessType: BusinessType | null;
  businessTypeReason: string;
  vehicleAgeYears: number | null;
  vehicleAgeReason: string;
}

export interface RatingResult {
  status: RunStatus;
  grid: { insurer: string; file: string } | null;
  derived: DerivedFacts;
  rates: { od: ComponentRate; tp: ComponentRate };
  confidence: { level: "high" | "medium" | "low"; reason: string };
  trace: TraceStep[];
  /** Clarifying question for the user when a single missing fact blocks resolution. */
  question?: string;
}
