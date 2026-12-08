/**
 * Tata AIG "Standard Grid Mar'26" workbook, sheet 'Pvtcar'.
 * Header row 5: G Type (segment), H Business Type, I Fuel Type, J Section Text, K NCB, L Add On,
 * M..BO one column per location cluster. Row 2 states the premium basis; 'General Guidelines'
 * holds rules such as "LTTP not be considered for … payout %".
 * The workbook has no RTO→cluster or model→segment mapping, so those dimensions are
 * resolved only when the policy names the cluster directly, or when every candidate gives the same rate.
 */
import { STATE_BY_CODE, norm, pct, stateCodeOf } from "../normalize";
import type { ComponentRate } from "../types";
import { col, colIndex, sheet } from "./sources";
import { component, overBranches, policyCite, xlsxCite, type Adapter, type RatingContext } from "./kit";

export const TATA_FILE = "tata-aig/march-2026/Tata AIG Standard Grid_Communication_Mar'26_F_v2_0212.xlsx";
const S = "Pvtcar";
const GG = "General Guidelines";
const FIRST_LOC = "M", LAST_LOC = "BO";

const LOCATION_ALIASES: Record<string, string[]> = {
  "andhra pradesh": ["andra pradesh"], telangana: ["telengana"], "jammu and kashmir": ["jammu kashmir"],
  bengaluru: ["bangalore"], gurgaon: ["haryana"], gurugram: ["haryana"], "new delhi": ["delhi"],
};

function locations() {
  const ws = sheet(TATA_FILE, S);
  const out: { c: string; name: string }[] = [];
  for (let i = colIndex(FIRST_LOC); i <= colIndex(LAST_LOC); i++) out.push({ c: col(i), name: ws.s(`${col(i)}5`) });
  return out;
}

/** Location columns the policy can be placed in: exact city/state match, else numbered clusters of the state. */
function locationCandidates(ctx: RatingContext) {
  const locs = locations();
  const city = norm(ctx.facts.rtoLocation.value);
  const sc = stateCodeOf(ctx.facts.registrationNumber.value);
  const state = norm(sc ? STATE_BY_CODE[sc] : ctx.facts.rtoState.value);
  const names = (n: string) => [n, ...(LOCATION_ALIASES[n] ?? [])];
  for (const key of [city, state]) {
    if (!key) continue;
    const exact = locs.filter((l) => names(key).includes(norm(l.name)));
    if (exact.length) return { cols: exact, how: `"${key === city ? ctx.facts.rtoLocation.value : state}" matches location column "${exact[0].name}"`, exact: true };
  }
  if (sc) {
    const numbered = locs.filter((l) => new RegExp(`^${sc}\\d$`, "i").test(l.name.replace(/\s/g, "")));
    if (numbered.length) return { cols: numbered, how: `State code ${sc} has numbered clusters (${numbered.map((l) => l.name).join(", ")}), and the workbook does not say which RTOs belong to which`, exact: false };
  }
  return { cols: [], how: `No location column matches "${ctx.facts.rtoLocation.value ?? "?"}" / ${state || "unknown state"}`, exact: false };
}

export const tataAdapter: Adapter = {
  key: "tata-aig",
  insurerName: "Tata AIG",
  file: TATA_FILE,
  resolve(ctx) {
    const { facts, derived, trace } = ctx;
    const ws = sheet(TATA_FILE, S);
    const gg = sheet(TATA_FILE, GG);
    const pt = facts.policyType.value;
    const basisNote = ws.s("F2");
    trace.add("Load Tata AIG grid", `Sheet '${S}': "${ws.s("F1")}". Premium basis: "${basisNote}".`, "info",
      [xlsxCite(TATA_FILE, S, "F1:F2", `${ws.s("F1")} / ${basisNote}`)]);
    if (!pt) return { od: component.ambiguous("Policy type could not be read."), tp: component.ambiguous("Policy type could not be read."), question: "Is this a comprehensive, SAOD or SATP policy?" };

    // Long-term TP exclusion (General Guidelines C9)
    const lttp = gg.s("C9");
    const start = Date.parse(facts.policyStartDate.value ?? ""), end = Date.parse(facts.policyEndDate.value ?? "");
    if (pt === "satp" && !isNaN(start) && !isNaN(end) && (end - start) / 86400000 > 400) {
      trace.add("Long-term TP check", `TP period is longer than one year, and guideline C9 says "${lttp}".`, "blocker", [xlsxCite(TATA_FILE, GG, "C9", lttp)]);
      return { od: component.notApplicable("Stand-alone TP policy: there is no OD cover."), tp: component.unsupported(`Long-term TP is excluded from payout: "${lttp}".`, [xlsxCite(TATA_FILE, GG, "C9", lttp)]) };
    }
    if (pt === "satp") trace.add("Long-term TP check", `The TP period is one year, so guideline C9 ("${lttp}") does not apply.`, "ok", [...policyCite(ctx, facts.policyStartDate, "Start"), xlsxCite(TATA_FILE, GG, "C9", lttp)]);

    // Dimensions
    const section = pt === "satp" ? "SATP" : pt === "saod" ? "SAOD" : "Package";
    const business = derived.businessType === "new" ? ["Brand New"] : derived.businessType === "renewal" ? ["Renewal"] : derived.businessType === "rollover" ? ["Rollover"] : ["Renewal", "Rollover"];
    trace.add("Business type", derived.businessTypeReason + (business.length > 1 ? " Both Renewal and Rollover rows are checked." : ` → "${business[0]}" rows.`),
      business.length > 1 ? "assumption" : "ok", [...policyCite(ctx, facts.previousInsurer, "Previous insurer"), ...policyCite(ctx, facts.insurer, "Insurer")]);

    const f = facts.fuel.value;
    const fuels = f === "diesel" ? ["Diesel"] : f === "cng" ? ["CNG"] : f === "electric" ? ["Electric"] : f === "petrol" ? ["Other Than Diesel"]
      : f === "lpg" || f === "hybrid" ? ["Other Than Diesel", "CNG", "Electric"] : ["Diesel", "CNG", "Electric", "Other Than Diesel"];
    trace.add("Classify fuel", f ? `Fuel "${f}" → Fuel Type ${fuels.map((x) => `"${x}"`).join(" / ")}.` : "Fuel not stated; every fuel row is checked.",
      fuels.length > 1 ? "assumption" : "ok", policyCite(ctx, facts.fuel, "Fuel"));

    const ncb = facts.ncbPercent.value;
    const ncbKeys = section === "SATP" ? ["All"] : ncb === null ? ["Yes", "No"] : [ncb > 0 ? "Yes" : "No"];
    const addOns = facts.addOns.value;
    const addKeys = section === "SATP" ? ["All"] : addOns === null ? ["Yes", "No"] : [addOns.length ? "Yes" : "No"];

    const loc = locationCandidates(ctx);
    trace.add("Map RTO to location column", loc.how + (loc.cols.length ? ` → ${loc.cols.map((l) => `${l.c} "${l.name}"`).join(", ")}.` : "."),
      loc.cols.length === 0 ? "blocker" : loc.exact ? "ok" : "assumption",
      [...policyCite(ctx, facts.rtoLocation, "RTO location"), ...loc.cols.map((l) => xlsxCite(TATA_FILE, S, `${l.c}5`, l.name))]);
    const odNA = component.notApplicable("Stand-alone TP policy: there is no OD cover.");
    if (!loc.cols.length) {
      const r = component.unsupported(`${loc.how}; the workbook has no RTO-to-cluster mapping.`);
      return { od: section === "SATP" ? odNA : r, tp: section === "SATP" ? r : component.unsupported(r.reason) };
    }

    // Rows matching business/fuel/section/ncb/addon, for every segment type (the workbook has no model→segment map)
    const rows: { r: number; type: string }[] = [];
    for (let r = 6; r <= 565; r++) {
      if (ws.s(`J${r}`) !== section) continue;
      if (!business.includes(ws.s(`H${r}`))) continue;
      if (!fuels.includes(ws.s(`I${r}`))) continue;
      const k = ws.s(`K${r}`), l = ws.s(`L${r}`);
      if (!(k === "All" || ncbKeys.includes(k))) continue;
      if (!(l === "All" || addKeys.includes(l))) continue;
      rows.push({ r, type: ws.s(`G${r}`) });
    }
    if (!rows.length) {
      const r = component.unsupported(`No '${S}' row for ${business.join("/")} · ${fuels.join("/")} · ${section}.`, [xlsxCite(TATA_FILE, S, "G5:L5")]);
      trace.add("Find grid rows", r.reason, "blocker", r.citations);
      return { od: section === "SATP" ? odNA : r, tp: section === "SATP" ? r : component.unsupported(r.reason) };
    }
    const hidden = rows.filter((x) => ws.hidden(x.r));
    trace.add("Find grid rows",
      `${rows.length} candidate rows (${business.join("/")} · ${fuels.join("/")} · ${section}), one per segment type: ${[...new Set(rows.map((x) => x.type))].join(", ")}. The workbook has no make/model-to-segment table, so the vehicle's segment ("${facts.make.value ?? "?"} ${facts.model.value ?? ""}") cannot be looked up directly.` +
        (hidden.length ? ` ${hidden.length} of these rows are hidden by a saved AutoFilter (Section Text = Package). They are read as data anyway: a filter is a view setting, not a withdrawal.` : ""),
      "assumption", rows.slice(0, 1).concat(rows.slice(-1)).map((x) => xlsxCite(TATA_FILE, S, `G${x.r}:L${x.r}`, `${ws.s(`G${x.r}`)} | ${ws.s(`H${x.r}`)} | ${ws.s(`I${x.r}`)} | ${ws.s(`J${x.r}`)} | ${ws.s(`K${x.r}`)} | ${ws.s(`L${x.r}`)}`)));

    const cell = (r: number, c: string): ComponentRate => {
      const v = ws.v(`${c}${r}`);
      const cite = xlsxCite(TATA_FILE, S, `${c}${r}`, `${ws.s(`G${r}`)} | ${ws.s(`H${r}`)} | ${ws.s(`I${r}`)} | ${ws.s(`J${r}`)} @ ${ws.s(`${c}5`)} = ${v}`);
      if (typeof v !== "number") return component.unsupported(`Cell ${c}${r} has no numeric rate.`, [cite]);
      if (v <= 0) return component.unsupported(`The grid publishes 0% at ${c}${r} (${ws.s(`G${r}`)}, ${ws.s(`${c}5`)}).`, [cite]);
      return component.resolved(pct(v), section === "SATP" ? "Net premium" : "OD premium", `${ws.s(`H${r}`)} · ${ws.s(`I${r}`)} · ${section} @ ${ws.s(`${c}5`)}`, [cite]);
    };
    const rate = overBranches(ctx, "Segment / location / NCB / add-on", rows.flatMap((x) => loc.cols.map((l) => ({ key: [x.r, l.c] as [number, string], when: `${x.type} · ${ws.s(`K${x.r}`)}/${ws.s(`L${x.r}`)} @ ${l.name} (${l.c}${x.r})` }))),
      ([r, c]) => cell(r, c));
    if (rate.status === "resolved") trace.add("Read rate cell", `${section === "SATP" ? "TP" : "OD"} commission = ${rate.ratePercent}% on ${rate.basis} (${rate.reason}).`, "ok", rate.citations.slice(0, 3));

    if (section === "SATP") return { od: odNA, tp: rate };
    const tp = section === "SAOD" ? component.notApplicable("Stand-alone OD policy: there is no TP cover.")
      : component.resolved(0, "TP premium", `Row 2: "${basisNote}". On a package policy only the OD premium earns payout.`, [xlsxCite(TATA_FILE, S, "F2", basisNote), xlsxCite(TATA_FILE, GG, "C7", gg.s("C7"))]);
    return { od: rate, tp };
  },
};
