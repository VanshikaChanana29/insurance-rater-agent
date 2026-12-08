/**
 * Reliance (IndusInd) "Broking Premier FEB 26" workbook.
 *  - 'RTO List'                       : RTO code → Region_City (C), Zone (E)
 *  - 'PRIVATE CAR COMP, SAOD & STP'   : region rows × Petrol/Bifuel comp (C), Diesel/EV comp (D), SA OD (E), STP (F);
 *                                       terms & conditions in column H (payout basis, <1000 CC reduction, add-on bundle)
 *  - "FEB'26 - Grid"                  : PC STP Non-Diesel by RTO region × CC band (AR:AT)
 *  - 'Make Model wise segment'        : make/model → vehicle segment
 *  - 'Enabler, PO Guidelines & T&C'   : hygiene rules (CPA mandatory else 1% deducted)
 */
import { norm, rtoCandidates } from "../normalize";
import type { ComponentRate } from "../types";
import { sheet } from "./sources";
import { component, overBranches, policyCite, xlsxCite, type Adapter, type RatingContext } from "./kit";

export const RELIANCE_FILE = "reliance-indusind/feb-2026/Reliance Broking Premier  FEB 26 Grid.xlsx";
const RTO = "RTO List";
const PC = "PRIVATE CAR COMP, SAOD & STP";
const FEB = "FEB'26 - Grid";
const SEG = "Make Model wise segment";
const TC = "Enabler, PO Guidelines & T&C";

/**
 * Region_City values in 'RTO List' that are not spelled the same way as the
 * private-car grid's "RTO region" tokens. Each use is reported as an assumption.
 */
export const REGION_ALIASES: Record<string, string> = {
  up1: "up", up2: "up", lucknow: "up", varanasi: "up",
  "guj 1": "gujrat", gujarat: "gujrat", ahmedabad: "gujrat", surat: "gujrat", vadodara: "gujrat", rajkot: "gujrat",
  jamnagar: "gujrat", vapi: "gujrat", gandhidham: "gujrat",
  rom: "rest of maharashtra", nagpur: "rest of maharashtra", nashik: "rest of maharashtra", ahmednagar: "rest of maharashtra",
  aurangabad: "rest of maharashtra", kolhapur: "rest of maharashtra", solapur: "rest of maharashtra",
  bangalore: "banglore", karnataka: "rest of ka", mysore: "rest of ka", mangalore: "rest of ka",
  telangana: "ts", "andhra pradesh": "ap",
  chennai: "tamilnadu", coimbatore: "tamilnadu", erode: "tamilnadu", madurai: "tamilnadu",
  cochin: "kerala", calicut: "kerala", thiruvananthapuram: "kerala",
  "hp and jammu": "hp", shimla: "hp", jammu: "jk", srinagar: "jk", ladakh: "jk",
  amritsar: "punjab", ludhiana: "punjab", jaipur: "rajasthan",
  "north east": "ne", guwahati: "ne", agartala: "ne", aizwal: "ne",
  patna: "bihar", ranchi: "jharkhand", jamshedpur: "jharkhand",
  cuttack: "odisha", bhubaneshwar: "odisha", rourkela: "odisha", siliguri: "west bengal",
};

function findRto(ctx: RatingContext) {
  const ws = sheet(RELIANCE_FILE, RTO);
  for (const code of rtoCandidates(ctx.facts.registrationNumber.value)) {
    for (let r = 2; r <= ws.maxRow; r++) {
      if (ws.s(`B${r}`).toUpperCase() === code) return { row: r, code, city: ws.s(`C${r}`), zone: ws.s(`E${r}`) };
    }
  }
  return null;
}

/** Find the private-car grid row whose "RTO region" list contains the region. */
function findPcRow(region: string) {
  const ws = sheet(RELIANCE_FILE, PC);
  const target = norm(region);
  const alias = REGION_ALIASES[target];
  for (const [key, viaAlias] of [[target, false], [alias, true]] as [string | undefined, boolean][]) {
    if (!key) continue;
    for (let r = 3; r <= 17; r++) {
      const tokens = ws.s(`B${r}`).split(",").map(norm);
      if (tokens.includes(key)) return { row: r, label: ws.s(`B${r}`), viaAlias, token: key };
    }
  }
  return null;
}

function segmentOf(ctx: RatingContext) {
  const ws = sheet(RELIANCE_FILE, SEG);
  const make = norm(ctx.facts.make.value);
  const model = norm(ctx.facts.model.value);
  if (!make || !model) return null;
  let best: { row: number; seg: string; model: string } | null = null;
  for (let r = 2; r <= ws.maxRow; r++) {
    if (norm(ws.s(`A${r}`)) !== make) continue;
    const m = norm(ws.s(`B${r}`));
    if (m && (model === m || model.startsWith(m + " ")) && (!best || m.length > norm(best.model).length)) best = { row: r, seg: ws.s(`C${r}`), model: ws.s(`B${r}`) };
  }
  return best;
}

function packageRate(ctx: RatingContext, pcRow: number, saod: boolean): ComponentRate {
  const { facts, trace } = ctx;
  const ws = sheet(RELIANCE_FILE, PC);
  const tc = sheet(RELIANCE_FILE, TC);
  const fuel = facts.fuel.value;
  const colFor = (f: string) => (saod ? "E" : ["petrol", "cng", "lpg"].includes(f) ? "C" : ["diesel", "electric"].includes(f) ? "D" : null);
  const branches = saod ? [{ key: "any", when: "SAOD (any fuel)" }]
    : fuel && colFor(fuel) ? [{ key: fuel, when: `fuel ${fuel}` }]
    : [{ key: "petrol", when: "if petrol/bi-fuel" }, { key: "diesel", when: "if diesel/EV" }];
  if (!saod) trace.add("Classify fuel",
    fuel && colFor(fuel) ? `Fuel "${fuel}" → column ${colFor(fuel)} ("${ws.s(`${colFor(fuel)}2`)}").`
      : `Fuel ${fuel ? `"${fuel}" does not map to a grid column` : "is not stated on the policy"}. Both the Petrol/Bifuel and Diesel/EV columns are checked.`,
    fuel && colFor(fuel) ? "ok" : "assumption",
    [...policyCite(ctx, facts.fuel, "Fuel"), xlsxCite(RELIANCE_FILE, PC, "C2:D2", `${ws.s("C2")} | ${ws.s("D2")}`)]);

  const base = (f: string): ComponentRate => {
    const c = colFor(f)!;
    const v = Number(ws.v(`${c}${pcRow}`));
    const cite = xlsxCite(RELIANCE_FILE, PC, `${c}${pcRow}`, `${ws.s(`B${pcRow}`)} | ${ws.s(`${c}2`)} = ${v}`);
    if (!(v > 0)) return component.unsupported(`The grid publishes ${v}% for ${ws.s(`B${pcRow}`)} / ${ws.s(`${c}2`)}.`, [cite]);
    return component.resolved(v, "OD premium", `${ws.s(`B${pcRow}`)}, ${ws.s(`${c}2`)}`, [cite]);
  };

  // Footnote H3: "< 1000 CC, PO will be 5% lesser than the above Grid"
  const cc = facts.cc.value;
  const h3 = ws.s("H3");
  const withCc = (f: string): ComponentRate => {
    const b = base(f);
    if (b.status !== "resolved") return b;
    const ccBranches = cc !== null ? [{ key: cc < 1000, when: `${cc} cc` }] : [{ key: true, when: "if < 1000 cc" }, { key: false, when: "if ≥ 1000 cc" }];
    return overBranches(ctx, "Engine CC", ccBranches, (small) => small
      ? { ...b, ratePercent: Math.round((b.ratePercent! - 5) * 100) / 100, reason: `${b.reason}, less 5 points for < 1000 CC`, citations: [...b.citations, xlsxCite(RELIANCE_FILE, PC, "H3", h3)] }
      : b);
  };
  let r = overBranches(ctx, "Fuel", branches, (k) => (saod ? base("any") : withCc(k)));
  if (r.status !== "resolved") return r;
  if (cc !== null && cc < 1000) {
    trace.add("Apply footnote: engine below 1000 CC",
      `Engine ${cc} cc < 1000. Footnote H3 ("${h3}") is read as 5 percentage points off the grid rate: ${r.ratePercent! + 5}% → ${r.ratePercent}%. (A relative 5% reduction would give ${Math.round((r.ratePercent! + 5) * 0.95 * 1000) / 1000}%. Percentage points is the usual reading of "PO will be 5% lesser".)`,
      "assumption", [...policyCite(ctx, facts.cc, "CC"), xlsxCite(RELIANCE_FILE, PC, "H3", h3)]);
  } else if (cc !== null) {
    trace.add("Check footnote: engine below 1000 CC", `Engine ${cc} cc ≥ 1000, so footnote H3 does not apply.`, "ok", [xlsxCite(RELIANCE_FILE, PC, "H3", h3)]);
  }

  // Footnote H6: add-on bundle (Tyre / RTI) +2.5%
  const addOns = facts.addOns.value;
  const h6 = ws.s("H6");
  if (addOns) {
    const bundle = addOns.filter((a) => /tyre|tire|return to invoice|\brti\b/i.test(a));
    if (bundle.length) {
      r = { ...r, ratePercent: Math.round((r.ratePercent! + 2.5) * 100) / 100, reason: `${r.reason}, plus 2.5 for Tyre/RTI add-on`, citations: [...r.citations, xlsxCite(RELIANCE_FILE, PC, "H6", h6)] };
      trace.add("Apply footnote: add-on bundle", `Add-ons include ${bundle.join(", ")}. Footnote H6 adds 2.5 points → ${r.ratePercent}%.`, "assumption", [...policyCite(ctx, facts.addOns, "Add-ons"), xlsxCite(RELIANCE_FILE, PC, "H6", h6)]);
    } else trace.add("Check footnote: add-on bundle", `No Tyre or Return-to-Invoice add-on was found (add-ons: ${addOns.join(", ") || "none"}), so footnote H6 does not apply.`, "ok", [...policyCite(ctx, facts.addOns, "Add-ons"), xlsxCite(RELIANCE_FILE, PC, "H6", h6)]);
  } else trace.add("Check footnote: add-on bundle", "The add-on list could not be read. Footnote H6 (+2.5 for Tyre/RTI) is not applied.", "assumption", [xlsxCite(RELIANCE_FILE, PC, "H6", h6)]);
  trace.add("Check footnote: stand-alone ZD", `Footnote H4 ("${ws.s("H4")}") is for stand-alone zero-depreciation policies only, so it does not apply here.`, "ok", [xlsxCite(RELIANCE_FILE, PC, "H4", ws.s("H4"))]);

  // Hygiene rule: CPA mandatory else 1% deducted
  const cpaRule = tc.s("A47");
  if (facts.cpaCoverIncluded.value === false) {
    r = { ...r, ratePercent: Math.round((r.ratePercent! - 1) * 100) / 100, reason: `${r.reason}, less 1 for missing CPA`, citations: [...r.citations, xlsxCite(RELIANCE_FILE, TC, "A47", cpaRule)] };
    trace.add("Apply hygiene rule: CPA", `The policy has no compulsory PA cover. Rule A47 deducts 1% → ${r.ratePercent}%.`, "assumption", [...policyCite(ctx, facts.cpaCoverIncluded, "CPA"), xlsxCite(RELIANCE_FILE, TC, "A47", cpaRule)]);
  } else if (facts.cpaCoverIncluded.value === true) {
    trace.add("Check hygiene rule: CPA", "Compulsory PA cover is present, so the 1% CPA deduction does not apply.", "ok", [...policyCite(ctx, facts.cpaCoverIncluded, "CPA"), xlsxCite(RELIANCE_FILE, TC, "A47", cpaRule)]);
  }
  return r;
}

function satpRate(ctx: RatingContext, region: string): ComponentRate {
  const { facts, trace } = ctx;
  const ws = sheet(RELIANCE_FILE, FEB);
  if (facts.fuel.value === "diesel") return component.unsupported("Reliance publishes private-car SATP rates only for non-diesel vehicles ('PC STP Non-Diesel').", [xlsxCite(RELIANCE_FILE, FEB, "AR2:AT3", "PC STP Non-Diesel")]);
  let row = 0;
  for (let r = 5; r <= 76; r++) if (norm(ws.s(`C${r}`)) === norm(region)) row = r;
  if (!row) return component.unsupported(`Region "${region}" is not on the PC STP grid.`);
  const cc = facts.cc.value;
  const pick = (c: string): ComponentRate => {
    const v = Number(ws.v(`${c}${row}`));
    const cite = xlsxCite(RELIANCE_FILE, FEB, `${c}${row}`, `${ws.s(`C${row}`)} | ${ws.s(`${c}3`)} = ${v}`);
    return v > 0 ? component.resolved(v * (v < 1 ? 100 : 1), "Net TP premium", `PC STP Non-Diesel, ${ws.s(`C${row}`)}, ${ws.s(`${c}3`)}`, [cite])
      : component.unsupported(`The PC STP grid publishes 0% for ${ws.s(`C${row}`)} / ${ws.s(`${c}3`)}, so no TP commission is payable.`, [cite]);
  };
  const branches = cc !== null ? [{ key: cc < 1000 ? "AR" : cc <= 1500 ? "AS" : "AT", when: `${cc} cc` }]
    : ["AR", "AS", "AT"].map((c) => ({ key: c, when: ws.s(`${c}3`) }));
  trace.add("PC STP lookup", `Region row ${row} (${ws.s(`C${row}`)}) on sheet '${FEB}', CC band ${branches.map((b) => b.when).join(" / ")}.`, "ok", [xlsxCite(RELIANCE_FILE, FEB, `A${row}:C${row}`)]);
  return overBranches(ctx, "CC band", branches, pick);
}

export const relianceAdapter: Adapter = {
  key: "reliance-indusind",
  insurerName: "Reliance General (IndusInd)",
  file: RELIANCE_FILE,
  resolve(ctx) {
    const { facts, derived, trace } = ctx;
    const pt = facts.policyType.value;
    const rto = findRto(ctx);
    if (!rto) {
      trace.add("Map RTO to region", `RTO ${rtoCandidates(facts.registrationNumber.value).join(" / ") || "(unreadable)"} is not in '${RTO}'.`, "blocker", policyCite(ctx, facts.registrationNumber, "Registration"));
      const r = component.unsupported("RTO not found in the Reliance RTO list.");
      return { od: pt === "satp" ? component.notApplicable("Stand-alone TP policy: there is no OD cover.") : r, tp: r };
    }
    trace.add("Map RTO to region", `RTO ${rto.code} → Region_City "${rto.city}", zone ${rto.zone}.`, "ok",
      [...policyCite(ctx, facts.registrationNumber, "Registration"), ...policyCite(ctx, facts.rtoLocation, "RTO location"),
        xlsxCite(RELIANCE_FILE, RTO, `A${rto.row}:E${rto.row}`, `${rto.code} | ${rto.city} | ${rto.zone}`)]);

    const seg = segmentOf(ctx);
    trace.add("Look up model segment",
      seg ? `${facts.make.value} ${facts.model.value} → segment "${seg.seg}" (model "${seg.model}"). The private-car comp/SAOD grid does not vary by segment; the segment is recorded for the hygiene check (make/model and CC must match the policy).`
        : `${facts.make.value ?? "?"} ${facts.model.value ?? "?"} is not in '${SEG}'. The private-car grid does not vary by segment, so this does not block the lookup.`,
      seg ? "ok" : "info", seg ? [xlsxCite(RELIANCE_FILE, SEG, `A${seg.row}:C${seg.row}`, `${seg.model} → ${seg.seg}`)] : []);

    if (pt === "satp") {
      const tp = satpRate(ctx, rto.city);
      return { od: component.notApplicable("Stand-alone TP policy: there is no OD cover."), tp };
    }
    if (!pt) return { od: component.ambiguous("Policy type could not be read."), tp: component.ambiguous("Policy type could not be read."), question: "Is this a comprehensive, SAOD or SATP policy?" };

    const pcTitle = sheet(RELIANCE_FILE, PC).s("A1");
    if (derived.businessType === "new") {
      trace.add("Business type", `New business. Sheet '${PC}' is titled "${pcTitle}" (old business only).`, "blocker", [xlsxCite(RELIANCE_FILE, PC, "A1", pcTitle)]);
      const r = component.unsupported(`The private-car grid covers old business only ("${pcTitle}"); this is a new-business policy.`, [xlsxCite(RELIANCE_FILE, PC, "A1", pcTitle)]);
      return { od: r, tp: pt === "saod" ? component.notApplicable("Stand-alone OD policy: there is no TP cover.") : r };
    }
    trace.add("Business type", `${derived.businessTypeReason} Sheet '${PC}' is "${pcTitle}" (renewal/rollover). Note: the sheet title says Jan-26 inside the FEB 26 workbook; it is the only private-car comp/SAOD table supplied.`,
      derived.businessType ? "ok" : "assumption", [...policyCite(ctx, facts.previousInsurer, "Previous insurer"), xlsxCite(RELIANCE_FILE, PC, "A1", pcTitle)]);

    const pc = findPcRow(rto.city);
    if (!pc) {
      trace.add("Find region row", `Region "${rto.city}" is not listed in any "RTO region" cell of '${PC}' (B3:B17).`, "blocker", [xlsxCite(RELIANCE_FILE, PC, "B3:B17")]);
      const r = component.unsupported(`Region "${rto.city}" is not covered by the private-car grid.`, [xlsxCite(RELIANCE_FILE, PC, "B3:B17")]);
      return { od: r, tp: pt === "saod" ? component.notApplicable("Stand-alone OD policy: there is no TP cover.") : r };
    }
    trace.add("Find region row",
      pc.viaAlias ? `Region "${rto.city}" is spelled differently in the grid; using the alias table, it maps to "${pc.token}" in row ${pc.row} ("${pc.label}").`
        : `Region "${rto.city}" is listed in row ${pc.row} ("${pc.label}").`,
      pc.viaAlias ? "assumption" : "ok", [xlsxCite(RELIANCE_FILE, PC, `A${pc.row}:F${pc.row}`, pc.label)]);

    const od = packageRate(ctx, pc.row, pt === "saod");
    if (od.status === "resolved") trace.add("Final OD rate", `OD commission = ${od.ratePercent}% (${od.reason}).`, "ok", od.citations);
    const h2 = sheet(RELIANCE_FILE, PC).s("H2");
    const tp = pt === "saod" ? component.notApplicable("Stand-alone OD policy: there is no TP cover.")
      : component.resolved(0, "TP premium", `Terms & Conditions H2: "${h2}". The TP premium on a package policy earns no payout.`, [xlsxCite(RELIANCE_FILE, PC, "H2", h2)]);
    if (pt !== "saod") trace.add("TP component", tp.reason, "ok", tp.citations);
    return { od, tp };
  },
};
