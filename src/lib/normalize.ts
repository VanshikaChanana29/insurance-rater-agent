import type { BusinessType, DerivedFacts, PolicyFacts } from "./types";

/** Lower-case, strip punctuation, collapse whitespace/underscores. */
export function norm(s: unknown): string {
  return String(s ?? "")
    .toLowerCase()
    .replace(/[_\-./,&()]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const INSURER_PATTERNS: [string, RegExp][] = [
  ["hdfc-ergo", /hdfc\s*ergo/i],
  ["godigit", /\bgo\s*digit\b|\bdigit\s+general\b/i],
  ["reliance-indusind", /reliance\s+general|indusind\s+general|\breliance\b/i],
  ["tata-aig", /tata\s*aig/i],
  ["icici-lombard", /icici\s*lombard/i],
  ["bajaj-allianz", /bajaj\s*(allianz|general)/i],
  ["new-india", /new\s+india\s+assurance/i],
  ["sbi-general", /sbi\s+general/i],
];

/** Canonical key for an insurer name, or null when the name is unknown/empty. */
export function insurerKey(name: string | null | undefined): string | null {
  if (!name) return null;
  for (const [key, re] of INSURER_PATTERNS) if (re.test(name)) return key;
  return "other:" + norm(name);
}

/** Indian vehicle-registration state codes → state / UT name. Public reference data. */
export const STATE_BY_CODE: Record<string, string> = {
  AN: "Andaman and Nicobar", AP: "Andhra Pradesh", AR: "Arunachal Pradesh", AS: "Assam",
  BR: "Bihar", CG: "Chhattisgarh", CH: "Chandigarh", DD: "Daman and Diu", DN: "Dadra and Nagar Haveli",
  DL: "Delhi", GA: "Goa", GJ: "Gujarat", HP: "Himachal Pradesh", HR: "Haryana", JH: "Jharkhand",
  JK: "Jammu and Kashmir", KA: "Karnataka", KL: "Kerala", LA: "Ladakh", LD: "Lakshadweep",
  MH: "Maharashtra", ML: "Meghalaya", MN: "Manipur", MP: "Madhya Pradesh", MZ: "Mizoram",
  NL: "Nagaland", OD: "Odisha", OR: "Odisha", PB: "Punjab", PY: "Puducherry", RJ: "Rajasthan",
  SK: "Sikkim", TN: "Tamil Nadu", TR: "Tripura", TS: "Telangana", TG: "Telangana",
  UK: "Uttarakhand", UA: "Uttarakhand", UP: "Uttar Pradesh", WB: "West Bengal",
};

/**
 * Parse the RTO part of a registration number.
 * "HR-26-FB-8239" → HR26, "DL 9C AB 2893" → DL9C (alt DL09), "UP78FZ1372" → UP78.
 * Returns candidate codes in preference order (grids spell RTOs differently).
 */
export function rtoCandidates(registration: string | null | undefined): string[] {
  if (!registration) return [];
  const compact = registration.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const m = compact.match(/^([A-Z]{2})(\d{1,2})([A-Z]?)/);
  if (!m) return [];
  const [, st, num, letter] = m;
  const out = new Set<string>();
  // Delhi style "DL 9C" where C is a vehicle-class letter, also published as DL9C in some grids.
  if (letter && num.length === 1) out.add(`${st}${num}${letter}`);
  out.add(`${st}${num.padStart(2, "0")}`);
  out.add(`${st}${num}`);
  return [...out];
}

export function stateCodeOf(registration: string | null | undefined): string | null {
  const m = (registration ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").match(/^([A-Z]{2})\d/);
  return m && STATE_BY_CODE[m[1]] ? m[1] : null;
}

function year(d: string | null | undefined): number | null {
  if (!d) return null;
  const m = d.match(/(\d{4})/);
  if (!m) return null;
  const y = Number(m[1]);
  return y >= 1950 && y <= 2100 ? y : null;
}

/**
 * Deterministic derived facts. These are rules, not LLM output:
 *  - business type: same insurer as previous insurer ⇒ renewal (challenge rule);
 *    different previous insurer ⇒ rollover; explicit "new vehicle" wording ⇒ new.
 *  - vehicle age in completed years at policy start, from manufacture year
 *    (registration year as a declared fallback).
 */
export function deriveFacts(f: PolicyFacts): DerivedFacts {
  const ik = insurerKey(f.insurer.value);
  const pk = insurerKey(f.previousInsurer.value);
  const rto = rtoCandidates(f.registrationNumber.value)[0] ?? null;

  let businessType: BusinessType | null = null;
  let businessTypeReason: string;
  const stated = (f.businessTypeStated.value ?? "").toLowerCase();
  if (ik && pk) {
    businessType = ik === pk ? "renewal" : "rollover";
    businessTypeReason =
      ik === pk
        ? `Current insurer and previous insurer are the same (${f.previousInsurer.value}) ⇒ renewal.`
        : `Previous insurer (${f.previousInsurer.value}) differs from current insurer ⇒ rollover.`;
  } else if (/\bnew (vehicle|business|car)\b|brand new/.test(stated)) {
    businessType = "new";
    businessTypeReason = `Policy states "${f.businessTypeStated.value}" and names no previous insurer ⇒ new business.`;
  } else if (/renew/.test(stated)) {
    businessType = null;
    businessTypeReason = `Policy says "${f.businessTypeStated.value}" but the previous insurer is not stated, so renewal vs rollover cannot be decided.`;
  } else {
    businessTypeReason = "Previous insurer not found on the policy; business type undetermined.";
  }

  const startY = year(f.policyStartDate.value);
  let mfgY = f.manufactureYear.value;
  let vehicleAgeYears: number | null = null;
  let vehicleAgeReason: string;
  if (mfgY && (mfgY < 1950 || mfgY > 2100)) mfgY = null;
  if (startY && mfgY) {
    vehicleAgeYears = startY - mfgY;
    vehicleAgeReason = `Policy start year ${startY} − manufacture year ${mfgY} = ${vehicleAgeYears}.`;
  } else {
    const regY = year(f.registrationDate.value);
    if (startY && regY) {
      vehicleAgeYears = startY - regY;
      vehicleAgeReason = `Manufacture year missing/invalid (${f.manufactureYear.evidence ?? "n/a"}); used registration year ${regY}: ${startY} − ${regY} = ${vehicleAgeYears}.`;
    } else {
      vehicleAgeReason = "Manufacture/registration year or policy start date missing; age unknown.";
    }
  }

  return { insurerKey: ik, rtoCode: rto, businessType, businessTypeReason, vehicleAgeYears, vehicleAgeReason };
}

export const pct = (fraction: number) => Math.round(fraction * 100 * 1000) / 1000;
