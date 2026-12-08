/**
 * LLM boundary: the only place an LLM is used. It turns a policy PDF (often a
 * scanned image with no text layer) into PolicyFacts with page + verbatim evidence.
 * All rating decisions happen later, in the deterministic engine.
 */
import { GoogleGenAI, Type, createPartFromUri } from "@google/genai";
import type { Fact, FactConflict, Fuel, PolicyFacts, PolicyType } from "../types";

export const MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";

const FIELDS: Record<keyof Omit<PolicyFacts, "conflicts">, string> = {
  insurer: "Full legal name of the insurer that issued THIS policy.",
  previousInsurer: "Name of the previous insurer (previous policy details / previous insurance section). null if not printed.",
  businessTypeStated: "Any wording that says whether this is a new vehicle, renewal, rollover/ported policy (e.g. 'Renewal of Policy', 'New Vehicle'). null if none.",
  policyType: "One of: comprehensive (package / bundled OD+TP), satp (liability only / stand-alone third party), saod (stand-alone own damage).",
  make: "Vehicle manufacturer, e.g. MARUTI, HYUNDAI.",
  model: "Vehicle model without variant, e.g. KWID, SANTRO.",
  variant: "Variant/sub-type if printed.",
  fuel: "One of: petrol, diesel, cng, lpg, electric, hybrid. Prefer the printed 'Fuel Type'. If not printed anywhere, you may infer only when the model/variant text itself names the fuel (e.g. 'LXI CNG') or the model is sold in one fuel only; then set confidence to 'medium' and explain in evidence. Otherwise null.",
  registrationNumber: "Vehicle registration number exactly as printed (masked digits are fine), e.g. 'HR-26-FB-8239'.",
  rtoLocation: "RTO location / registration authority city as printed.",
  rtoState: "State of the RTO.",
  cc: "Engine cubic capacity in cc (integer).",
  manufactureYear: "Year of manufacture (4-digit). If the printed value is invalid (e.g. 0001), return null, quote it in evidence and set confidence 'low'.",
  registrationDate: "Date or year of first registration, ISO YYYY-MM-DD or YYYY.",
  policyStartDate: "Start of the period of insurance (for SATP the TP cover start), ISO YYYY-MM-DD.",
  policyEndDate: "End of the period of insurance, ISO YYYY-MM-DD.",
  previousPolicyEndDate: "Expiry date of the previous policy, ISO YYYY-MM-DD.",
  ncbPercent: "No Claim Bonus percentage applied on THIS policy (number, 0 if none). If different NCB values appear, also report them in conflicts.",
  odPremium: "Net Own Damage premium in rupees (after NCB/discounts, including OD add-ons, before GST). null for SATP.",
  tpPremium: "Net liability / third-party premium in rupees before GST (as printed, e.g. 'Net Liability Premium' / 'Total Liability Premium').",
  netPremium: "Total premium before GST/tax in rupees.",
  totalPremium: "Total premium payable including GST in rupees.",
  addOns: "List of add-on covers actually purchased, separated by '; '. Empty string if none were opted. null if the policy does not show this.",
  cpaCoverIncluded: "'true' if compulsory personal accident cover for owner-driver is included with a premium, 'false' if explicitly not included / NA, null if unclear.",
};

const factSchema = (desc: string) => ({
  type: Type.OBJECT,
  description: desc,
  properties: {
    value: { type: Type.STRING, nullable: true },
    page: { type: Type.INTEGER, nullable: true, description: "1-based page index inside this PDF file (not a printed page label)." },
    evidence: { type: Type.STRING, nullable: true, description: "Short verbatim snippet from that page supporting the value." },
    confidence: { type: Type.STRING, enum: ["high", "medium", "low"] },
  },
  required: ["value", "page", "evidence", "confidence"],
});

const schema = {
  type: Type.OBJECT,
  properties: {
    ...Object.fromEntries(Object.entries(FIELDS).map(([k, d]) => [k, factSchema(d)])),
    conflicts: {
      type: Type.ARRAY,
      description: "Fields for which the document shows different values in different places (e.g. NCB 35% in the premium table vs NCB 25% elsewhere).",
      items: {
        type: Type.OBJECT,
        properties: {
          field: { type: Type.STRING },
          values: { type: Type.ARRAY, items: { type: Type.OBJECT, properties: { value: { type: Type.STRING }, page: { type: Type.INTEGER, nullable: true }, evidence: { type: Type.STRING, nullable: true } }, required: ["value"] } },
        },
        required: ["field", "values"],
      },
    },
  },
  required: [...Object.keys(FIELDS), "conflicts"],
};

const PROMPT = `You are extracting facts from an Indian private-car motor insurance policy PDF.
Return ONLY facts that are printed in the document, each with the 1-based PDF page index and a short verbatim quote.
Never guess. If a field is not present, value=null, page=null, evidence=null, confidence="high".
Use the policy schedule / certificate pages first; proposal transcripts and previous-policy sections are valid sources for previous insurer and dates.
Numbers: digits only, no currency symbols or commas. Dates: ISO format.
Field definitions:
${Object.entries(FIELDS).map(([k, d]) => `- ${k}: ${d}`).join("\n")}`;

type Raw = { value: string | null; page: number | null; evidence: string | null; confidence?: "high" | "medium" | "low" };

const num = (s: string | null) => {
  if (s === null) return null;
  const n = Number(String(s).replace(/[₹,\s%]/g, ""));
  return Number.isFinite(n) ? n : null;
};

const FUELS: Fuel[] = ["petrol", "diesel", "cng", "lpg", "electric", "hybrid"];
const POLICY_TYPES: Record<string, PolicyType> = { comprehensive: "comprehensive", package: "comprehensive", satp: "satp", "liability only": "satp", saod: "saod" };

function conv<T>(raw: Raw | undefined, map: (s: string) => T | null): Fact<T> {
  if (!raw) return { value: null, page: null, evidence: null };
  const value = raw.value === null || raw.value === "" || /^(null|na|n\/a)$/i.test(raw.value) ? null : map(raw.value);
  return { value, page: raw.page ?? null, evidence: raw.evidence ?? null, confidence: raw.confidence ?? "high" };
}

/** Validate and coerce the model's JSON into PolicyFacts. Exported for tests. */
export function toFacts(json: Record<string, unknown>): PolicyFacts {
  const r = (k: string) => json[k] as Raw | undefined;
  const s = (x: string) => x.trim();
  const year = (x: string) => { const n = num(x); return n !== null && n >= 1950 && n <= 2100 ? Math.trunc(n) : null; };
  const addOnsRaw = r("addOns");
  return {
    insurer: conv(r("insurer"), s),
    previousInsurer: conv(r("previousInsurer"), s),
    businessTypeStated: conv(r("businessTypeStated"), s),
    policyType: conv(r("policyType"), (x) => POLICY_TYPES[x.toLowerCase().trim()] ?? null),
    make: conv(r("make"), s),
    model: conv(r("model"), s),
    variant: conv(r("variant"), s),
    fuel: conv(r("fuel"), (x) => (FUELS.includes(x.toLowerCase().trim() as Fuel) ? (x.toLowerCase().trim() as Fuel) : null)),
    registrationNumber: conv(r("registrationNumber"), s),
    rtoLocation: conv(r("rtoLocation"), s),
    rtoState: conv(r("rtoState"), s),
    cc: conv(r("cc"), num),
    manufactureYear: conv(r("manufactureYear"), year),
    registrationDate: conv(r("registrationDate"), s),
    policyStartDate: conv(r("policyStartDate"), s),
    policyEndDate: conv(r("policyEndDate"), s),
    previousPolicyEndDate: conv(r("previousPolicyEndDate"), s),
    ncbPercent: conv(r("ncbPercent"), num),
    odPremium: conv(r("odPremium"), num),
    tpPremium: conv(r("tpPremium"), num),
    netPremium: conv(r("netPremium"), num),
    totalPremium: conv(r("totalPremium"), num),
    addOns: addOnsRaw && addOnsRaw.value === "" ? { value: [], page: addOnsRaw.page, evidence: addOnsRaw.evidence, confidence: addOnsRaw.confidence ?? "high" }
      : conv(addOnsRaw, (x) => x.split(/;|\n/).map((a) => a.trim()).filter(Boolean)),
    cpaCoverIncluded: conv(r("cpaCoverIncluded"), (x) => (/^(true|yes)$/i.test(x) ? true : /^(false|no)$/i.test(x) ? false : null)),
    conflicts: Array.isArray(json.conflicts) ? (json.conflicts as FactConflict[]).filter((c) => c && c.field && Array.isArray(c.values) && c.values.length > 1) : [],
  };
}

export async function extractFacts(pdf: Buffer, fileName: string): Promise<{ facts: PolicyFacts; model: string; raw: unknown }> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY is not set");
  const ai = new GoogleGenAI({ apiKey });
  const uploaded = await ai.files.upload({
    file: new Blob([new Uint8Array(pdf)], { type: "application/pdf" }),
    config: { mimeType: "application/pdf", displayName: fileName.slice(0, 100) },
  });
  let file = uploaded;
  for (let i = 0; i < 30 && file.state === "PROCESSING"; i++) {
    await new Promise((res) => setTimeout(res, 2000));
    file = await ai.files.get({ name: file.name! });
  }
  if (file.state === "FAILED") throw new Error("Gemini could not process the PDF");

  let lastErr: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await ai.models.generateContent({
        model: MODEL,
        contents: [{ role: "user", parts: [createPartFromUri(file.uri!, "application/pdf"), { text: PROMPT }] }],
        config: { responseMimeType: "application/json", responseSchema: schema, temperature: 0 },
      });
      const json = JSON.parse(res.text ?? "{}");
      ai.files.delete({ name: file.name! }).catch(() => {});
      return { facts: toFacts(json), model: MODEL, raw: json };
    } catch (e) {
      lastErr = e;
      await new Promise((res) => setTimeout(res, 3000 * (attempt + 1)));
    }
  }
  throw lastErr;
}
