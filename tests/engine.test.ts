import { describe, expect, it } from "vitest";
import { rate } from "@/lib/engine";
import { clusterMatches, parseNote, parseSegment } from "@/lib/grids/godigit";
import { loadHdfcGrid, parseSlab } from "@/lib/grids/hdfc";
import { sheet } from "@/lib/grids/sources";
import { GODIGIT_FILE } from "@/lib/grids/godigit";
import { rtoCandidates, deriveFacts } from "@/lib/normalize";
import { blankFacts, f, goDigitFacts, hdfcFacts, relianceFacts, tataFacts } from "./fixtures";

const run = (facts: ReturnType<typeof blankFacts>) => rate(facts, "policy.pdf");
const gridCites = (r: Awaited<ReturnType<typeof run>>) => r.trace.flatMap((s) => s.citations).filter((c) => c.kind === "grid");

describe("sample policies (facts transcribed from the four PDFs)", () => {
  it("HDFC ERGO comprehensive: Zone 2 × <10k OD slab × NCB → OD 15%, TP not published", async () => {
    const r = await run(hdfcFacts());
    expect(r.status).toBe("resolved");
    expect(r.rates.od).toMatchObject({ status: "resolved", ratePercent: 15 });
    expect(r.rates.tp.status).toBe("unsupported");
    expect(r.rates.od.citations.some((c) => c.page === 1 && /Zone 2/.test(c.row ?? "") && /<10k/.test(c.row ?? ""))).toBe(true);
    expect(r.trace.some((s) => /Map RTO to HDFC zone/.test(s.title) && /Zone-2/.test(s.decision))).toBe(true);
    expect(r.confidence.level).toBe("medium"); // fuel unknown + NCB conflict + slab basis are documented assumptions
  });

  it("Go Digit SATP: UP78 → UP_Bad × Petrol>1000 → TP 29.5%, OD not applicable", async () => {
    const r = await run(goDigitFacts());
    expect(r.status).toBe("resolved");
    expect(r.rates.od.status).toBe("not_applicable");
    expect(r.rates.od.ratePercent).toBeNull();
    expect(r.rates.tp).toMatchObject({ status: "resolved", ratePercent: 29.5 });
    expect(r.rates.tp.citations.some((c) => c.sheet === "4W SATP" && c.range === "E293")).toBe(true);
    expect(gridCites(r).some((c) => c.sheet === "4W  RTO" && c.range === "B1609:F1609")).toBe(true);
  });

  it("Reliance comprehensive: UP16 → Delhi region × Petrol × <1000 CC footnote → OD 17.5%, TP 0% (payout on OD only)", async () => {
    const r = await run(relianceFacts());
    expect(r.status).toBe("resolved");
    expect(r.rates.od).toMatchObject({ status: "resolved", ratePercent: 17.5 });
    expect(r.rates.od.citations.map((c) => c.range)).toEqual(expect.arrayContaining(["C11", "H3"]));
    expect(r.rates.tp).toMatchObject({ status: "resolved", ratePercent: 0 });
    expect(r.derived.businessType).toBe("renewal");
  });

  it("Tata AIG SATP: Renewal × CNG × Delhi → TP 38% for every segment, OD not applicable", async () => {
    const r = await run(tataFacts());
    expect(r.rates.od.status).toBe("not_applicable");
    expect(r.rates.tp).toMatchObject({ status: "resolved", ratePercent: 38 });
    expect(r.derived.businessType).toBe("renewal");
    expect(r.rates.tp.citations.some((c) => c.sheet === "Pvtcar" && c.range === "V511")).toBe(true);
    expect(r.trace.some((s) => s.outcome === "assumption" && /same for every possibility/.test(s.title))).toBe(true);
  });
});

describe("HDFC ERGO resilience", () => {
  it("parses both zone tables and the zone map from the PDF text layer", async () => {
    const g = await loadHdfcGrid();
    expect(g.slabs).toHaveLength(10);
    expect(g.slabs.every((s) => s.cells.length === 6)).toBe(true);
    expect(g.zoneRows.find((z) => z.state === "Delhi")?.entries[0].zone).toBe(1);
    expect(g.notes.map((n) => n.text).join(" ")).toMatch(/Non Petrol includes Diesel, CNG, LPG/);
  });
  it("slab labels", () => {
    expect(parseSlab("<10k")).toMatchObject({ max: 10000, maxInclusive: false });
    expect(parseSlab(">10-50k")).toMatchObject({ min: 10000, max: 50000 });
    expect(parseSlab(">50k-1L")).toMatchObject({ min: 50000, max: 100000 });
  });
  it("premium exactly on the 10k boundary is ambiguous, not guessed", async () => {
    const x = hdfcFacts(); x.odPremium = f(10000, 1, "10000");
    expect((await run(x)).rates.od.status).toBe("ambiguous");
  });
  it("diesel with no NCB uses the N-NCB column (Zone 2, <10k → 10%)", async () => {
    const x = hdfcFacts(); x.fuel = f("diesel", 1, "Diesel"); x.ncbPercent = f(0, 1, "NCB 0%"); x.conflicts = [];
    expect((await run(x)).rates.od).toMatchObject({ status: "resolved", ratePercent: 10 });
  });
  it("unknown fuel with no NCB is ambiguous because Petrol and Non-Petrol differ", async () => {
    const x = hdfcFacts(); x.ncbPercent = f(0, 1, "0%"); x.conflicts = [];
    const r = await run(x);
    expect(r.rates.od.status).toBe("ambiguous");
    expect(r.rates.od.candidates?.map((c) => c.ratePercent).sort()).toEqual([10, 15]);
  });
  it("Bangalore is Zone 1, rest of Karnataka is Zone 2", async () => {
    const a = hdfcFacts(); a.registrationNumber = f("KA-01-AB-1234"); a.rtoLocation = f("Bangalore"); a.fuel = f("petrol");
    const b = hdfcFacts(); b.registrationNumber = f("KA-09-AB-1234"); b.rtoLocation = f("Mysore"); b.fuel = f("petrol");
    expect((await run(a)).rates.od.ratePercent).toBe(17.5);
    expect((await run(b)).rates.od.ratePercent).toBe(15);
  });
  it("missing OD premium asks a clarifying question", async () => {
    const x = hdfcFacts(); x.odPremium = f<number>(null);
    const r = await run(x);
    expect(r.status).toBe("ambiguous");
    expect(r.question).toMatch(/Own Damage premium/);
  });
  it("SATP policy has no HDFC table → TP unsupported, OD not applicable", async () => {
    const x = hdfcFacts(); x.policyType = f("satp");
    const r = await run(x);
    expect(r.status).toBe("unsupported");
    expect(r.rates.od.status).toBe("not_applicable");
  });
});

describe("Go Digit resilience", () => {
  it("cluster label variants", () => {
    expect(clusterMatches("AP TS_Good1 ", "AP TS_GOOD1")).toBe(true);
    expect(clusterMatches("AP TS_Good1/Good2", "AP TS_GOOD2")).toBe(true);
    expect(clusterMatches("Delhi/NCR", "NCR")).toBe(true);
    expect(clusterMatches("UP_Bad", "UP_Good")).toBe(false);
  });
  it("segment and note parsing", () => {
    expect(parseSegment("Petrol>1000")).toEqual({ fuel: "petrol", op: ">", cc: 1000 });
    expect(parseSegment("CNG")).toEqual({ fuel: "cng", op: null, cc: null });
    expect(parseNote("1000-1500CC and <10 age is declined")).toMatchObject({ fewRtos: false, cc: { min: 1000, max: 1500 } });
    expect(parseNote("Few RTOs for 10+ age are declined")).toMatchObject({ fewRtos: true, age: { min: 10 } });
  });
  it("engine exactly 1000 cc is a band boundary → ambiguous", async () => {
    const x = goDigitFacts(); x.cc = f(1000, 1, "1000 CC");
    expect((await run(x)).rates.tp.status).toBe("ambiguous");
  });
  it("a 0% cell is a decline, reported as unsupported (UP_Bad Diesel<1500)", async () => {
    const x = goDigitFacts(); x.fuel = f("diesel"); x.cc = f(1248);
    const r = await run(x);
    expect(r.status).toBe("unsupported");
    expect(r.rates.tp.reason).toMatch(/0%/);
  });
  it("LPG has no segment in the grid → unsupported", async () => {
    const x = goDigitFacts(); x.fuel = f("lpg");
    expect((await run(x)).rates.tp.status).toBe("unsupported");
  });
  it("a decline note that matches the vehicle blocks the rate (HR_Bad Petrol>1000, 1000-1500 CC, age < 10)", async () => {
    const ws = sheet(GODIGIT_FILE, "4W  RTO");
    let code = "";
    for (let r = 3; r <= ws.maxRow && !code; r++) if (ws.s(`C${r}`) === "HR_Bad") code = ws.s(`B${r}`);
    expect(code).not.toBe("");
    const x = goDigitFacts(); x.registrationNumber = f(code); x.cc = f(1197); x.manufactureYear = f(2022);
    const r = await run(x);
    expect(r.rates.tp.status).toBe("unsupported");
    expect(r.rates.tp.reason).toMatch(/declin/);
  });
  it("comprehensive old business has no Go Digit sheet → unsupported", async () => {
    const x = goDigitFacts(); x.policyType = f("comprehensive"); x.previousInsurer = f("ICICI Lombard");
    expect((await run(x)).status).toBe("unsupported");
  });
});

describe("Reliance resilience", () => {
  it("≥ 1000 CC does not take the 5-point reduction", async () => {
    const x = relianceFacts(); x.cc = f(1197);
    expect((await run(x)).rates.od.ratePercent).toBe(22.5);
  });
  it("unknown fuel is ambiguous (Petrol/Bifuel 22.5 vs Diesel/EV 10, both less 5 for < 1000 CC)", async () => {
    const x = relianceFacts(); x.fuel = f<"petrol">(null);
    const r = await run(x);
    expect(r.rates.od.status).toBe("ambiguous");
    expect(r.rates.od.candidates?.map((c) => c.ratePercent).sort((a, b) => a - b)).toEqual([5, 17.5]);
  });
  it("missing CPA cover deducts 1 point; a Return-to-Invoice add-on adds 2.5", async () => {
    const a = relianceFacts(); a.cpaCoverIncluded = f(false);
    const b = relianceFacts(); b.addOns = f(["Return to Invoice"]);
    expect((await run(a)).rates.od.ratePercent).toBe(16.5);
    expect((await run(b)).rates.od.ratePercent).toBe(20);
  });
  it("new business is outside the old-business private-car grid", async () => {
    const x = relianceFacts(); x.previousInsurer = f<string>(null); x.businessTypeStated = f("New Vehicle");
    expect((await run(x)).status).toBe("unsupported");
  });
  it("private-car SATP is published as 0% → unsupported", async () => {
    const x = relianceFacts(); x.policyType = f("satp");
    const r = await run(x);
    expect(r.rates.od.status).toBe("not_applicable");
    expect(r.rates.tp.status).toBe("unsupported");
  });
});

describe("Tata AIG resilience", () => {
  it("long-term TP is excluded by General Guidelines C9", async () => {
    const x = tataFacts(); x.policyEndDate = f("2029-03-31");
    const r = await run(x);
    expect(r.rates.tp.status).toBe("unsupported");
    expect(r.rates.tp.citations[0]).toMatchObject({ sheet: "General Guidelines", range: "C9" });
  });
  it("a location with no column is unsupported", async () => {
    const x = tataFacts(); x.registrationNumber = f("LD-01-A-1"); x.rtoLocation = f("Kavaratti"); x.rtoState = f("Lakshadweep");
    expect((await run(x)).rates.tp.status).toBe("unsupported");
  });
});

describe("general", () => {
  it("insurer with no supplied grid is unsupported with an explanation", async () => {
    const x = goDigitFacts(); x.insurer = f("ICICI Lombard General Insurance");
    const r = await run(x);
    expect(r.status).toBe("unsupported");
    expect(r.rates.tp.reason).toMatch(/No commission grid/);
  });
  it("RTO parsing", () => {
    expect(rtoCandidates("HR-26-FB-8239")[0]).toBe("HR26");
    expect(rtoCandidates("DL 9C AB 2893")).toEqual(["DL9C", "DL09", "DL9"]);
    expect(rtoCandidates("UP78FZ1372")[0]).toBe("UP78");
  });
  it("business type: same insurer ⇒ renewal, different ⇒ rollover", () => {
    expect(deriveFacts(hdfcFacts()).businessType).toBe("rollover");
    expect(deriveFacts(tataFacts()).businessType).toBe("renewal");
  });
  it("is deterministic: same facts give the same result", async () => {
    expect(JSON.stringify(await run(relianceFacts()))).toBe(JSON.stringify(await run(relianceFacts())));
  });
});
