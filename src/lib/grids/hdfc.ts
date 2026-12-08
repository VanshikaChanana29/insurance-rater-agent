/**
 * HDFC ERGO private-car grid (PDF, two pages).
 * Page 1: two rate tables (Zone 1, Zone 2) — rows are premium slabs, columns are
 *         Package/SAOD × Petrol/Non-Petrol × NCB/N-NCB; footnotes below.
 * Pages 1–2: zone table — region, state name, entries placed in a Zone-1 or Zone-2 column.
 * The table layout is recovered from text coordinates at load time; nothing is hand-copied.
 */
import { STATE_BY_CODE, norm, stateCodeOf } from "../normalize";
import type { ComponentRate } from "../types";
import { loadPdfText, pdfLines, type PdfItem } from "./sources";
import { component, overBranches, pdfCite, policyCite, type Adapter, type RatingContext } from "./kit";

export const HDFC_FILE = "hdfc-ergo/feb-2025/Pvt Car New Grid Eff 1st Feb'25 (HDFC ergo) 1.pdf";

type Section = "package" | "saod";
type FuelClass = "petrol" | "nonpetrol";
type NcbClass = "any" | "ncb" | "nncb";

interface RateCell { section: Section; fuel: FuelClass; ncb: NcbClass; value: number; header: string }
interface SlabRow { zone: number; page: number; label: string; min: number; minInclusive: boolean; max: number; maxInclusive: boolean; cells: RateCell[] }
interface ZoneRow { region: string; state: string; page: number; entries: { text: string; zone: number }[] }
export interface HdfcGrid { effectiveFrom: string | null; slabs: SlabRow[]; zoneRows: ZoneRow[]; notes: { page: number; text: string }[] }

/** Merge items on one line into phrases when they touch (≈5.5pt per glyph). */
function phrases(items: PdfItem[]) {
  const out: { x: number; text: string; end: number }[] = [];
  for (const it of items) {
    const last = out[out.length - 1];
    if (last && it.x - last.end < 8) {
      last.text += it.str;
      last.end = it.x + it.str.length * 5.5;
    } else out.push({ x: it.x, text: it.str, end: it.x + it.str.length * 5.5 });
  }
  return out.map((p) => ({ ...p, text: p.text.replace(/\s+/g, " ").trim() }));
}

const nearest = <T extends { x: number }>(arr: T[], x: number) =>
  arr.reduce((best, p) => (Math.abs(p.x - x) < Math.abs(best.x - x) ? p : best));

const UNIT: Record<string, number> = { k: 1e3, K: 1e3, l: 1e5, L: 1e5, cr: 1e7 };

/** "<10k" | ">10-50k" | ">50k-1L" | ">2L" → numeric bounds. */
export function parseSlab(label: string) {
  const t = label.replace(/\s+/g, "");
  let m = t.match(/^<(\d+(?:\.\d+)?)(k|K|L|l)$/);
  if (m) return { min: -Infinity, minInclusive: false, max: +m[1] * UNIT[m[2]], maxInclusive: false };
  m = t.match(/^>(\d+(?:\.\d+)?)(k|K|L|l)?-(\d+(?:\.\d+)?)(k|K|L|l)$/);
  if (m) {
    const u1 = UNIT[m[2] ?? m[4]];
    return { min: +m[1] * u1, minInclusive: false, max: +m[3] * UNIT[m[4]], maxInclusive: true };
  }
  m = t.match(/^>(\d+(?:\.\d+)?)(k|K|L|l)$/);
  if (m) return { min: +m[1] * UNIT[m[2]], minInclusive: false, max: Infinity, maxInclusive: false };
  return null;
}

let cached: HdfcGrid | null = null;

export async function loadHdfcGrid(): Promise<HdfcGrid> {
  if (cached) return cached;
  const items = await loadPdfText(HDFC_FILE);
  const lines = pdfLines(items);
  const grid: HdfcGrid = { effectiveFrom: null, slabs: [], zoneRows: [], notes: [] };

  let zone = 0;
  let group: { x: number; text: string }[] = [];
  let fuel: { x: number; text: string }[] = [];
  let leaf: { x: number; text: string }[] = [];
  let inZoneTable = false;
  let z1x = 0, z2x = 0;
  let region = "", state = "";

  for (const line of lines) {
    const ph = phrases(line.items);
    const text = ph.map((p) => p.text).join(" ");

    const eff = text.match(/Effective from (.+)$/i);
    if (eff) { grid.effectiveFrom = eff[1].trim(); continue; }

    const zt = text.match(/^Zone (\d)$/);
    if (zt) { zone = +zt[1]; inZoneTable = false; continue; }

    if (/State Name/.test(text)) {
      inZoneTable = true;
      z1x = ph.find((p) => /^Zone-?1$/.test(p.text.replace(/\s/g, "")))?.x ?? z1x;
      z2x = ph.find((p) => /^Zone-?2$/.test(p.text.replace(/\s/g, "")))?.x ?? z2x;
      continue;
    }

    if (inZoneTable) {
      const mid = (z1x + z2x) / 2;
      const regionP = ph.find((p) => p.x < 140);
      const stateP = ph.find((p) => p.x >= 140 && p.x < 260);
      if (regionP) region = regionP.text;
      if (stateP) state = stateP.text;
      const entries = ph.filter((p) => p.x >= 260).map((p) => ({ text: p.text, zone: p.x < mid ? 1 : 2 }));
      if (stateP) grid.zoneRows.push({ region, state, page: line.page, entries });
      else if (entries.length && grid.zoneRows.length) grid.zoneRows[grid.zoneRows.length - 1].entries.push(...entries);
      continue;
    }

    if (zone && /Package/.test(text) && /SAOD/.test(text)) { group = ph; continue; }
    if (zone && /Petrol/.test(text) && !/%/.test(text) && !/includes|Grid/i.test(text)) { fuel = ph; continue; }
    if (zone && /NCB/.test(text) && !/%/.test(text) && !/considered/i.test(text)) { leaf = ph; continue; }

    const values = ph.filter((p) => /^\d+(\.\d+)?%$/.test(p.text));
    if (zone && values.length && leaf.length) {
      const label = ph.filter((p) => !/%$/.test(p.text)).map((p) => p.text).join("");
      const b = parseSlab(label);
      if (!b) continue;
      grid.slabs.push({
        zone, page: line.page, label, ...b,
        cells: values.map((v) => {
          const g = nearest(group.filter((p) => /Package|SAOD/.test(p.text)), v.x).text;
          const f = nearest(fuel, v.x).text;
          const l = nearest(leaf, v.x).text.replace(/\s/g, "");
          return {
            section: /SAOD/.test(g) ? "saod" : "package",
            fuel: /^Non/i.test(f) ? "nonpetrol" : "petrol",
            ncb: /^NCB&N-?NCB$/i.test(l) ? "any" : /^N-?NCB$/i.test(l) ? "nncb" : "ncb",
            value: parseFloat(v.text),
            header: `${g} / ${f} / ${nearest(leaf, v.x).text}`,
          } satisfies RateCell;
        }),
      });
      continue;
    }

    if (/^(Slab|\*|#)/.test(text)) grid.notes.push({ page: line.page, text });
  }

  if (grid.slabs.length < 10 || grid.zoneRows.length < 20) {
    throw new Error(`HDFC grid layout not recognised (slabs=${grid.slabs.length}, zoneRows=${grid.zoneRows.length})`);
  }
  cached = grid;
  return grid;
}

const CITY_ALIASES: Record<string, string> = { gurugram: "gurgaon", bengaluru: "bangalore", "new delhi": "delhi" };
const NCR_CITIES = ["gurgaon", "gurugram", "faridabad", "noida", "greater noida", "ghaziabad", "sonipat", "sonepat", "gautam buddha nagar"];
const STATE_ALIASES: Record<string, string[]> = {
  "jammu and kashmir": ["j k", "jammu kashmir"],
  "andaman and nicobar": ["andamans"],
  "dadra and nagar haveli": ["dadra nagar haveli"],
  "daman and diu": ["daman"],
};

function cityNorm(s: string | null) {
  const n = norm(s);
  return CITY_ALIASES[n] ?? n;
}

/** Map the policy's registration state / RTO city to an HDFC zone with citations. */
function resolveZone(ctx: RatingContext, grid: HdfcGrid): { zone: number | null; why: string; cite: ReturnType<typeof pdfCite>[]; blocker?: "unsupported" | "ambiguous" } {
  const { facts } = ctx;
  const sc = stateCodeOf(facts.registrationNumber.value);
  const stateName = sc ? STATE_BY_CODE[sc] : facts.rtoState.value;
  const city = cityNorm(facts.rtoLocation.value);
  if (!stateName) return { zone: null, why: "Registration state could not be determined from the policy.", cite: [], blocker: "ambiguous" };
  const sN = norm(stateName);
  const names = [sN, ...(STATE_ALIASES[sN] ?? [])];

  const row = grid.zoneRows.find((r) => names.includes(norm(r.state)));
  const cite = (r: ZoneRow, e?: { text: string; zone: number }) =>
    pdfCite(HDFC_FILE, r.page, `Zone table · ${r.region} · ${r.state}${e ? ` → "${e.text}" in Zone-${e.zone} column` : ""}`);

  if (!row) {
    // Some territories only appear as an entry under another state (e.g. ANDAMANS, DAMAN).
    for (const r of grid.zoneRows) {
      const e = r.entries.find((x) => names.some((n) => norm(x.text) === n || norm(x.text).startsWith(n)));
      if (e) return { zone: e.zone, why: `${stateName} appears as entry "${e.text}" under ${r.state}, placed in Zone-${e.zone}.`, cite: [cite(r, e)] };
    }
    return { zone: null, why: `${stateName} is not listed in the HDFC ERGO zone table.`, cite: [], blocker: "unsupported" };
  }

  let zone: number | null = null;
  let why = "";
  let used: { text: string; zone: number } | undefined;
  const specific = row.entries.find((e) => city && !/^rest of/i.test(e.text) && (cityNorm(e.text) === city || (city.length > 3 && cityNorm(e.text).includes(city))));
  const rest = row.entries.find((e) => /^rest of/i.test(e.text));
  const zonesInRow = new Set(row.entries.map((e) => e.zone));
  if (specific) { used = specific; zone = specific.zone; why = `RTO city "${facts.rtoLocation.value}" is listed as "${specific.text}" under ${row.state} in the Zone-${zone} column.`; }
  else if (rest) { used = rest; zone = rest.zone; why = `RTO city "${facts.rtoLocation.value ?? "?"}" is not listed separately under ${row.state}; "${rest.text}" is in the Zone-${zone} column.`; }
  else if (zonesInRow.size === 1) { used = row.entries[0]; zone = used.zone; why = `${row.state} has entries only in the Zone-${zone} column ("${used.text}").`; }
  else return { zone: null, why: `${row.state} is split across zones and the RTO city "${facts.rtoLocation.value ?? "unknown"}" does not match a listed entry.`, cite: [cite(row)], blocker: "ambiguous" };

  const out = { zone, why, cite: [cite(row, used)] };
  if (NCR_CITIES.includes(city)) {
    const ncr = grid.zoneRows.find((r) => norm(r.state) === "ncr");
    const ncrZone = ncr?.entries[0]?.zone;
    if (ncr && ncrZone && ncrZone !== zone) {
      return { zone: null, why: `${facts.rtoLocation.value} is in the NCR; the state row says Zone-${zone} but the NCR row says Zone-${ncrZone}.`, cite: [cite(row, used), cite(ncr, ncr.entries[0])], blocker: "ambiguous" };
    }
    if (ncr && ncrZone) { out.why += ` The NCR row agrees (Zone-${ncrZone}).`; out.cite.push(cite(ncr, ncr.entries[0])); }
  }
  return out;
}

function inSlab(s: SlabRow, v: number) {
  const lo = s.minInclusive ? v >= s.min : v > s.min;
  const hi = s.maxInclusive ? v <= s.max : v < s.max;
  return lo && hi;
}

export const hdfcAdapter: Adapter = {
  key: "hdfc-ergo",
  insurerName: "HDFC ERGO",
  file: HDFC_FILE,
  async resolve(ctx) {
    const { facts, derived, trace } = ctx;
    const grid = await loadHdfcGrid();
    const noteCite = (re: RegExp) => grid.notes.filter((n) => re.test(n.text)).map((n) => pdfCite(HDFC_FILE, n.page, "Footnote", n.text));

    trace.add("Load HDFC ERGO grid",
      `Parsed ${grid.slabs.length} slab rows across ${new Set(grid.slabs.map((s) => s.zone)).size} zone tables and ${grid.zoneRows.length} zone-mapping rows from the PDF text layer. Effective from: ${grid.effectiveFrom ?? "not stated"}.`,
      "info", [pdfCite(HDFC_FILE, 1, "Header", `Effective from ${grid.effectiveFrom}`)]);

    const pt = facts.policyType.value;
    if (pt === "satp") {
      trace.add("Policy type", "Stand-alone TP. The HDFC ERGO grid only has Package and SAOD tables, so it publishes no TP rate.", "blocker", noteCite(/SATP/));
      return {
        od: component.notApplicable("Stand-alone TP policy: there is no OD cover."),
        tp: component.unsupported("The HDFC ERGO private-car grid has no SATP/TP table; it also excludes SATP premium from slabs.", noteCite(/SATP/)),
      };
    }
    if (!pt) return {
      od: component.ambiguous("Policy type (package / SAOD / SATP) could not be read from the policy."),
      tp: component.ambiguous("Policy type could not be read from the policy."),
      question: "Is this a comprehensive (package), stand-alone OD or stand-alone TP policy?",
    };
    const section: Section = pt === "saod" ? "saod" : "package";

    // 1. Zone
    const z = resolveZone(ctx, grid);
    trace.add("Map RTO to HDFC zone", z.why, z.blocker ? "blocker" : "ok", [...policyCite(ctx, facts.rtoLocation, "RTO"), ...policyCite(ctx, facts.registrationNumber, "Registration"), ...z.cite]);
    if (z.zone === null) {
      const r = z.blocker === "unsupported" ? component.unsupported(z.why, z.cite) : component.ambiguous(z.why, [], z.cite);
      return { od: r, tp: section === "saod" ? component.notApplicable("Stand-alone OD policy: there is no TP cover.") : r };
    }

    // 2. Slab basis (OD premium; footnote excludes SATP premium)
    const slabNote = noteCite(/^Slab/);
    const od = facts.odPremium.value;
    if (od === null) {
      const r = component.ambiguous("The grid needs the OD premium to pick a slab, and it could not be read from the policy.", [], slabNote);
      return { od: r, tp: component.unsupported("HDFC ERGO grid publishes no TP rate."), question: "What is the net Own Damage premium on this policy?" };
    }
    const zoneSlabs = grid.slabs.filter((s) => s.zone === z.zone);
    const slab = zoneSlabs.find((s) => inSlab(s, od));
    trace.add("Choose premium slab",
      slab
        ? `OD premium ₹${od.toLocaleString("en-IN")} falls in slab "${slab.label}". Slab basis: the footnote counts comprehensive + SAOD premium and excludes SATP premium, so only the OD part of this policy is used.`
        : `OD premium ₹${od.toLocaleString("en-IN")} is on a slab boundary that no row covers (labels: ${zoneSlabs.map((s) => s.label).join(", ")}).`,
      slab ? "assumption" : "blocker",
      [...policyCite(ctx, facts.odPremium, "OD premium"), ...slabNote, ...(slab ? [pdfCite(HDFC_FILE, slab.page, `Zone ${z.zone} · row "${slab.label}"`)] : [])]);
    if (!slab) {
      const r = component.ambiguous(`OD premium ₹${od} sits exactly on a slab boundary the grid leaves undefined.`, [], slabNote);
      return { od: r, tp: component.unsupported("HDFC ERGO grid publishes no TP rate.") };
    }
    const altBasis = facts.netPremium.value;
    if (altBasis !== null && section === "package") {
      const alt = zoneSlabs.find((s) => inSlab(s, altBasis));
      if (alt && alt.label !== slab.label) {
        trace.add("Check the other slab reading",
          `If the slab used total net premium ₹${altBasis.toLocaleString("en-IN")} (OD + TP), it would be "${alt.label}". The footnote excludes SATP premium, so the OD-only slab "${slab.label}" is used.`,
          "info", [...policyCite(ctx, facts.netPremium, "Net premium"), ...slabNote]);
      }
    }

    // 3. Fuel class and NCB class (footnotes define the mapping)
    const f = facts.fuel.value;
    const fuelBranches: { key: FuelClass; when: string }[] =
      f === "petrol" || f === "electric" || f === "hybrid" ? [{ key: "petrol", when: `fuel ${f} → Petrol column` }]
      : f === "diesel" || f === "cng" || f === "lpg" ? [{ key: "nonpetrol", when: `fuel ${f} → Non-Petrol column` }]
      : [{ key: "petrol", when: "if petrol/EV/hybrid" }, { key: "nonpetrol", when: "if diesel/CNG/LPG" }];
    trace.add("Classify fuel",
      f ? `Fuel "${f}" → ${fuelBranches[0].key === "petrol" ? "Petrol" : "Non-Petrol"} column (footnotes: Non-Petrol = Diesel, CNG, LPG; EV and Hybrid use the Petrol grid).`
        : "The policy does not state the fuel type. Both the Petrol and Non-Petrol columns are checked.",
      f ? "ok" : "assumption",
      [...policyCite(ctx, facts.fuel, "Fuel"), ...noteCite(/Non Petrol|EV and Hybrid/)]);

    const ncb = facts.ncbPercent.value;
    let ncbBranches: { key: NcbClass; when: string }[];
    if (derived.businessType === "new") ncbBranches = [{ key: "ncb", when: "new business is treated as NCB" }];
    else if (ncb !== null) ncbBranches = [{ key: ncb > 0 ? "ncb" : "nncb", when: `NCB ${ncb}%` }];
    else ncbBranches = [{ key: "ncb", when: "if NCB > 0" }, { key: "nncb", when: "if no NCB" }];
    const ncbConflict = facts.conflicts.find((c) => /ncb/i.test(c.field));
    trace.add("Classify NCB",
      derived.businessType === "new" ? "New business is treated as NCB (footnote)."
        : ncb !== null ? `NCB ${ncb}% → ${ncb > 0 ? "NCB" : "N-NCB"} column.${ncbConflict ? ` The policy shows conflicting NCB values (${ncbConflict.values.map((v) => `${v.value} on p${v.page}`).join(", ")}), but all of them are above 0%, so the column is still NCB.` : ""}`
        : "NCB could not be read. Both the NCB and N-NCB columns are checked.",
      ncb === null || ncbConflict ? "assumption" : "ok",
      [...policyCite(ctx, facts.ncbPercent, "NCB"), ...(derived.businessType === "new" ? noteCite(/New Business/) : [])]);

    const lookup = (fc: FuelClass, nc: NcbClass): ComponentRate => {
      const cell = slab.cells.find((c) => c.section === section && c.fuel === fc && (c.ncb === "any" || c.ncb === nc));
      if (!cell) return component.unsupported(`No ${section}/${fc}/${nc} column in Zone ${z.zone}.`);
      const cite = pdfCite(HDFC_FILE, slab.page, `Zone ${z.zone} · row "${slab.label}" · column ${cell.header}`, `${cell.value.toFixed(2)}%`);
      if (cell.value <= 0) return component.unsupported("The grid publishes 0% for this cell.", [cite]);
      return component.resolved(cell.value, "OD premium", `Zone ${z.zone}, slab ${slab.label}, ${section === "package" ? "Package" : "SAOD"}, ${fc === "petrol" ? "Petrol" : "Non-Petrol"}${cell.ncb === "any" ? "" : `, ${cell.ncb === "ncb" ? "NCB" : "N-NCB"}`}`, [cite]);
    };

    const odRate = overBranches(ctx, "Fuel", fuelBranches, (fc) =>
      overBranches(ctx, "NCB", ncbBranches, (nc) => lookup(fc, nc)));

    if (odRate.status === "resolved") trace.add("Read rate cell", `OD commission = ${odRate.ratePercent}% (${odRate.reason}).`, "ok", odRate.citations);

    const tp = section === "saod"
      ? component.notApplicable("Stand-alone OD policy: there is no TP cover.")
      : component.unsupported("The HDFC ERGO grid publishes one Package percentage and no separate TP percentage, and its slab footnote excludes SATP premium. A TP rate is not inferred.", slabNote);
    if (section === "package") trace.add("TP component", tp.reason, "info", slabNote);

    return { od: odRate, tp };
  },
};
