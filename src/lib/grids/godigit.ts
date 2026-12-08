/**
 * Go Digit "Large Insurance Brokers Mar'26" workbook.
 *  - '4W  RTO'            : RTO code → 4WTP cluster (C), 4W Package cluster (D), SAOD cluster (E)
 *  - '4W SATP'            : Cluster × Segment (fuel + CC band) × Age → Max CD2 (E), Note (F)
 *  - '4W New Business 1+3': Package cluster × make group → CD2 for brand-new 1+3 policies
 */
import { norm, pct, rtoCandidates } from "../normalize";
import type { ComponentRate } from "../types";
import { col, sheet } from "./sources";
import { component, overBranches, policyCite, xlsxCite, type Adapter, type RatingContext } from "./kit";

export const GODIGIT_FILE = "godigit/march-2026/Large Insurance Brokers Mar'26 - Shared.xlsx";
const RTO_SHEET = "4W  RTO";
const SATP_SHEET = "4W SATP";
const NB_SHEET = "4W New Business 1+3";

/** Cluster labels are written inconsistently ("AP TS_Good1 ", "AP TS_Good1/Good2", "Delhi/NCR"). */
export function clusterMatches(rowLabel: string, cluster: string): boolean {
  const target = norm(cluster);
  const parts = rowLabel.split("/").map((p) => p.trim()).filter(Boolean);
  const base = parts[0].includes("_") ? parts[0].slice(0, parts[0].lastIndexOf("_") + 1) : "";
  return parts.some((p, i) => norm(p) === target || (i > 0 && base && !p.includes("_") && norm(base + p) === target));
}

interface Segment { fuel: string; op: "<" | ">" | null; cc: number | null }
export function parseSegment(s: string): Segment | null {
  const m = s.trim().match(/^(Petrol|Diesel|CNG)\s*(?:([<>])\s*(\d+))?$/i);
  return m ? { fuel: m[1].toLowerCase(), op: (m[2] as "<" | ">") ?? null, cc: m[3] ? +m[3] : null } : null;
}

type Tri = "yes" | "no" | "unknown" | "boundary";
function ccTest(seg: Segment, cc: number | null): Tri {
  if (!seg.op || seg.cc === null) return "yes";
  if (cc === null) return "unknown";
  if (cc === seg.cc) return "boundary";
  return (seg.op === "<" ? cc < seg.cc : cc > seg.cc) ? "yes" : "no";
}
function ageTest(age: string, years: number | null): Tri {
  const a = age.trim();
  if (/^all$/i.test(a)) return "yes";
  const m = a.match(/^([<>])\s*(\d+)$/);
  if (!m) return "unknown";
  if (years === null) return "unknown";
  if (years === +m[2]) return "boundary";
  return (m[1] === "<" ? years < +m[2] : years > +m[2]) ? "yes" : "no";
}

/** Decline notes such as "1000-1500CC and <10 age is declined", "Few RTOs for 10+ age are declined". */
export function parseNote(text: string) {
  const t = text.toLowerCase();
  if (!/declin/.test(t)) return null;
  const fewRtos = /few rtos/.test(t);
  let cc: { min?: number; max?: number } | undefined;
  let m = t.match(/more than\s*(\d+)\s*cc/);
  if (m) cc = { min: +m[1] + 0.0001 };
  m = t.match(/(\d+)\s*-\s*(\d+)\s*cc/);
  if (m) cc = { min: +m[1], max: +m[2] };
  let age: { min?: number; max?: number } | "all" | undefined;
  if (/all age/.test(t)) age = "all";
  m = t.match(/(\d+)\s*\+\s*age/);
  if (m) age = { min: +m[1] };
  m = t.match(/<\s*(\d+)\s*age/);
  if (m) age = { max: +m[1] - 0.0001 };
  if (!cc && !age && !fewRtos) return null;
  return { fewRtos, cc, age };
}

function noteApplies(n: NonNullable<ReturnType<typeof parseNote>>, cc: number | null, age: number | null): "yes" | "no" | "unknown" {
  const parts: ("yes" | "no" | "unknown")[] = [];
  if (n.cc) parts.push(cc === null ? "unknown" : (n.cc.min === undefined || cc >= n.cc.min) && (n.cc.max === undefined || cc <= n.cc.max) ? "yes" : "no");
  if (n.age && n.age !== "all") parts.push(age === null ? "unknown" : (n.age.min === undefined || age >= n.age.min) && (n.age.max === undefined || age <= n.age.max) ? "yes" : "no");
  if (parts.includes("no")) return "no";
  if (parts.includes("unknown")) return "unknown";
  return "yes";
}

function findRto(ctx: RatingContext) {
  const ws = sheet(GODIGIT_FILE, RTO_SHEET);
  const cands = rtoCandidates(ctx.facts.registrationNumber.value);
  for (const code of cands) {
    for (let r = 3; r <= ws.maxRow; r++) {
      if (ws.s(`B${r}`).toUpperCase() === code) {
        return { row: r, code, tp: ws.s(`C${r}`), pkg: ws.s(`D${r}`), saod: ws.s(`E${r}`) };
      }
    }
  }
  return null;
}

function satpRate(ctx: RatingContext, cluster: string): ComponentRate {
  const { facts, derived, trace } = ctx;
  const ws = sheet(GODIGIT_FILE, SATP_SHEET);
  const fuel = facts.fuel.value;
  const cc = facts.cc.value;
  const age = derived.vehicleAgeYears;

  const clusterRows: number[] = [];
  for (let r = 3; r <= ws.maxRow; r++) if (ws.s(`B${r}`) && clusterMatches(ws.s(`B${r}`), cluster)) clusterRows.push(r);
  if (!clusterRows.length) return component.unsupported(`Cluster "${cluster}" has no rows on sheet '${SATP_SHEET}'.`);
  trace.add("Find cluster rows", `Sheet '${SATP_SHEET}' has ${clusterRows.length} rows for cluster "${cluster}" (rows ${clusterRows[0]}–${clusterRows[clusterRows.length - 1]}).`, "ok",
    [xlsxCite(GODIGIT_FILE, SATP_SHEET, `B${clusterRows[0]}:F${clusterRows[clusterRows.length - 1]}`)]);

  const fuelBranches = fuel ? [fuel] : ["petrol", "diesel", "cng"];
  const evalFuel = (fu: string): ComponentRate => {
    if (!["petrol", "diesel", "cng"].includes(fu)) {
      return component.unsupported(`The grid's segments only cover Petrol, Diesel and CNG; fuel "${fu}" has no segment.`,
        [xlsxCite(GODIGIT_FILE, SATP_SHEET, `C${clusterRows[0]}:C${clusterRows[clusterRows.length - 1]}`)]);
    }
    const rows = clusterRows.filter((r) => parseSegment(ws.s(`C${r}`))?.fuel === fu);
    if (!rows.length) return component.unsupported(`Cluster "${cluster}" has no ${fu} segment.`);
    const scored = rows.map((r) => {
      const seg = parseSegment(ws.s(`C${r}`))!;
      const c = ccTest(seg, cc), a = ageTest(ws.s(`D${r}`), age);
      const state: Tri = [c, a].includes("no") ? "no" : [c, a].includes("boundary") ? "boundary" : [c, a].includes("unknown") ? "unknown" : "yes";
      return { r, state };
    });
    const matches = scored.filter((x) => x.state === "yes");
    const open = scored.filter((x) => x.state === "unknown" || x.state === "boundary");
    if (matches.length === 1 && !open.length) return rowRate(ctx, ws, matches[0].r);
    if (!matches.length && !open.length) return component.unsupported(`No ${fu} segment row in cluster "${cluster}" covers ${cc ?? "?"} cc at age ${age ?? "?"}.`,
      rows.map((r) => xlsxCite(GODIGIT_FILE, SATP_SHEET, `B${r}:E${r}`)));
    const branchRows = [...matches, ...open];
    if (open.some((x) => x.state === "boundary")) {
      trace.add("Segment boundary", `CC ${cc} or age ${age} sits exactly on a band edge (e.g. "<1000" vs ">1000"), and the grid does not say which side it belongs to.`, "assumption",
        branchRows.map((x) => xlsxCite(GODIGIT_FILE, SATP_SHEET, `C${x.r}:D${x.r}`, `${ws.s(`C${x.r}`)} / ${ws.s(`D${x.r}`)}`)));
    }
    return overBranches(ctx, "Segment / age band", branchRows.map((x) => ({ key: x.r, when: `${ws.s(`C${x.r}`)}, age ${ws.s(`D${x.r}`)} (row ${x.r})` })), (r) => rowRate(ctx, ws, r));
  };
  return overBranches(ctx, "Fuel", fuelBranches.map((f) => ({ key: f, when: `fuel ${f}` })), evalFuel);
}

function rowRate(ctx: RatingContext, ws: ReturnType<typeof sheet>, r: number): ComponentRate {
  const { facts, derived, trace } = ctx;
  const raw = ws.v(`E${r}`);
  const rowCite = xlsxCite(GODIGIT_FILE, SATP_SHEET, `B${r}:E${r}`, `${ws.s(`B${r}`)} | ${ws.s(`C${r}`)} | ${ws.s(`D${r}`)} | ${raw}`);
  const rateCite = xlsxCite(GODIGIT_FILE, SATP_SHEET, `E${r}`, String(raw));
  if (typeof raw !== "number") return component.unsupported(`Rate cell E${r} is not a number.`, [rowCite]);
  if (raw <= 0) return component.unsupported(`The grid publishes 0% for ${ws.s(`B${r}`)} / ${ws.s(`C${r}`)} (declined segment).`, [rowCite, rateCite]);
  const note = ws.s(`F${r}`);
  if (note) {
    const n = parseNote(note);
    const noteCite = xlsxCite(GODIGIT_FILE, SATP_SHEET, `F${r}`, note);
    if (!n) return component.ambiguous(`Row ${r} has a note the engine cannot interpret: "${note}".`, [], [rowCite, noteCite]);
    const applies = noteApplies(n, facts.cc.value, derived.vehicleAgeYears);
    if (applies === "yes" && !n.fewRtos) return component.unsupported(`Note on row ${r} declines this profile: "${note}".`, [rowCite, noteCite]);
    if (applies === "yes" && n.fewRtos) return component.ambiguous(`Note on row ${r} says "${note}". This profile is in scope, but the list of declined RTOs is not in the supplied file.`, [{ ratePercent: pct(raw), when: "if this RTO is not one of the declined RTOs", citations: [rateCite] }], [rowCite, noteCite]);
    if (applies === "unknown") return component.ambiguous(`Note on row ${r} ("${note}") depends on a fact that could not be read.`, [{ ratePercent: pct(raw), when: "if the note's decline condition does not apply", citations: [rateCite] }], [rowCite, noteCite]);
    trace.add("Check row note", `Row ${r} note "${note}" does not apply to this vehicle (${facts.cc.value ?? "?"} cc, age ${derived.vehicleAgeYears ?? "?"}).`, "ok", [noteCite]);
  }
  return component.resolved(pct(raw), "Net TP premium", `Cluster ${ws.s(`B${r}`)}, segment ${ws.s(`C${r}`)}, age ${ws.s(`D${r}`)}`, [rowCite, rateCite]);
}

function newBusinessPackage(ctx: RatingContext, cluster: string): ComponentRate {
  const ws = sheet(GODIGIT_FILE, NB_SHEET);
  const make = norm(ctx.facts.make.value);
  let row = 0;
  for (let r = 4; r <= ws.maxRow; r++) if (norm(ws.s(`A${r}`)) === norm(cluster)) row = r;
  if (!row) return component.unsupported(`Package cluster "${cluster}" is not on sheet '${NB_SHEET}'.`);
  const cols: { c: string; header: string }[] = [];
  for (let c = 1; c <= 7; c++) {
    const h = ws.s(`${col(c)}3`);
    if (make && h.split(/[,\-]/).map(norm).some((x) => x === make || (x.length > 3 && make.startsWith(x)))) cols.push({ c: col(c), header: h });
  }
  if (!make) return component.ambiguous("Vehicle make could not be read; the new-business grid varies by make.");
  if (!cols.length) {
    const others = ws.s("H3");
    if (/others/i.test(others)) cols.push({ c: "H", header: others });
  }
  const values = new Set(cols.map((x) => ws.v(`${x.c}${row}`)));
  if (cols.length > 1 && values.size > 1) {
    return component.ambiguous(`Make "${ctx.facts.make.value}" is listed under more than one make group with different rates.`,
      cols.map((x) => ({ ratePercent: pct(Number(ws.v(`${x.c}${row}`))), when: x.header.slice(0, 40), citations: [xlsxCite(GODIGIT_FILE, NB_SHEET, `${x.c}${row}`)] })));
  }
  const v = Number(ws.v(`${cols[0].c}${row}`));
  return component.resolved(pct(v), "OD premium (1+3 new business)", `New-business cluster ${ws.s(`A${row}`)}, make group "${cols[0].header.slice(0, 40)}"`,
    [xlsxCite(GODIGIT_FILE, NB_SHEET, `A${row}`, ws.s(`A${row}`)), xlsxCite(GODIGIT_FILE, NB_SHEET, `${cols[0].c}3`, cols[0].header.slice(0, 80)), xlsxCite(GODIGIT_FILE, NB_SHEET, `${cols[0].c}${row}`, String(v))]);
}

export const godigitAdapter: Adapter = {
  key: "godigit",
  insurerName: "Go Digit",
  file: GODIGIT_FILE,
  resolve(ctx) {
    const { facts, derived, trace } = ctx;
    const rto = findRto(ctx);
    if (!rto) {
      trace.add("Map RTO to cluster", `RTO code ${rtoCandidates(facts.registrationNumber.value).join(" / ") || "(unreadable)"} is not on sheet '${RTO_SHEET}'.`, "blocker", policyCite(ctx, facts.registrationNumber, "Registration"));
      const r = component.unsupported("RTO not found in the Go Digit RTO mapping.");
      return { od: facts.policyType.value === "satp" ? component.notApplicable("Stand-alone TP policy: there is no OD cover.") : r, tp: r };
    }
    const rtoCite = xlsxCite(GODIGIT_FILE, RTO_SHEET, `B${rto.row}:F${rto.row}`, `${rto.code} | 4WTP=${rto.tp} | 4W Package=${rto.pkg} | 4WSAOD=${rto.saod}`);
    trace.add("Map RTO to cluster", `RTO ${rto.code} → 4WTP cluster "${rto.tp}", 4W Package cluster "${rto.pkg}", SAOD cluster "${rto.saod}".`, "ok",
      [...policyCite(ctx, facts.registrationNumber, "Registration"), rtoCite]);

    const pt = facts.policyType.value;
    if (pt === "satp") {
      trace.add("Vehicle age", derived.vehicleAgeReason, derived.vehicleAgeYears === null ? "assumption" : "ok",
        [...policyCite(ctx, facts.manufactureYear, "Mfg year"), ...policyCite(ctx, facts.registrationDate, "Registration date")]);
      const tp = satpRate(ctx, rto.tp);
      if (tp.status === "resolved") trace.add("Read rate cell", `TP commission = ${tp.ratePercent}% (${tp.reason}).`, "ok", tp.citations);
      return { od: component.notApplicable("Stand-alone TP policy: there is no OD cover."), tp };
    }
    if (pt === "comprehensive" && derived.businessType === "new") {
      const od = newBusinessPackage(ctx, rto.pkg);
      trace.add("New-business package grid", od.reason, od.status === "resolved" ? "ok" : "blocker", od.citations);
      return { od, tp: component.unsupported("The 1+3 new-business sheet publishes a single CD2 rate and no separate TP percentage.") };
    }
    const why = pt === "comprehensive"
      ? `The Go Digit workbook has private-car package rates only for brand-new 1+3 business ('${NB_SHEET}'); business type here is ${derived.businessType ?? "unknown"}.`
      : pt === "saod" ? "The Go Digit workbook has no private-car SAOD sheet." : "Policy type could not be read.";
    trace.add("Find applicable sheet", why, "blocker", [xlsxCite(GODIGIT_FILE, NB_SHEET, "A2:I3")]);
    const r = pt ? component.unsupported(why) : component.ambiguous(why);
    return { od: r, tp: pt === "saod" ? component.notApplicable("Stand-alone OD policy: there is no TP cover.") : r };
  },
};
