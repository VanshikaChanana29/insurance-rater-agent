/**
 * Run the four sample policies end to end and write structured outputs + decision traces to ./outputs.
 *   npm run samples                 # Gemini extraction + deterministic rating (needs GEMINI_API_KEY)
 *   npm run samples -- --cached     # re-rate using facts saved by a previous run (no LLM call)
 *   npm run samples -- some.pdf     # any other policy PDF(s)
 */
import fs from "fs";
import path from "path";
import { rate } from "../src/lib/engine";
import { extractFacts } from "../src/lib/extract/gemini";
import type { Citation, PolicyFacts, RatingResult } from "../src/lib/types";

function loadEnv() {
  for (const f of [".env.local", ".env"]) {
    if (!fs.existsSync(f)) continue;
    for (const line of fs.readFileSync(f, "utf8").split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  }
}

const cite = (c: Citation) =>
  [c.kind === "grid" ? `raters/${c.file}` : c.file, c.sheet ? `'${c.sheet}'!${c.range ?? ""}` : c.range, c.page ? `page ${c.page}` : null, c.row, c.quote ? `"${c.quote}"` : null]
    .filter(Boolean).join(" · ");

function markdown(file: string, facts: PolicyFacts, r: RatingResult, model: string) {
  const rateLine = (n: string, c: RatingResult["rates"]["od"]) =>
    `| ${n} | ${c.status} | ${c.ratePercent === null ? "—" : `${c.ratePercent}%`} | ${c.basis ?? ""} | ${c.reason.replace(/\|/g, "/")} |`;
  const factRows = Object.entries(facts).filter(([k]) => k !== "conflicts").map(([k, v]) => {
    const f = v as { value: unknown; page: number | null; evidence: string | null; confidence?: string };
    return `| ${k} | ${f.value === null ? "—" : Array.isArray(f.value) ? f.value.join(", ") : String(f.value)} | ${f.page ?? ""} | ${(f.evidence ?? "").replace(/\|/g, "/")} | ${f.value === null ? "" : f.confidence ?? ""} |`;
  });
  return `# Decision trace: ${file}

**Status:** \`${r.status}\` · **Confidence:** ${r.confidence.level} (${r.confidence.reason})
**Grid:** ${r.grid ? `raters/${r.grid.file}` : "none"} · **Extraction model:** ${model}

| Component | Status | Rate | Basis | Reason |
|---|---|---|---|---|
${rateLine("OD", r.rates.od)}
${rateLine("TP", r.rates.tp)}
${r.question ? `\n> Clarifying question: ${r.question}\n` : ""}
## Trace

${r.trace.map((s, i) => `${i + 1}. **${s.title}** \`[${s.outcome}]\`  \n   ${s.decision}${s.citations.length ? "\n" + s.citations.map((c) => `   - ${cite(c)}`).join("\n") : ""}`).join("\n")}

## Derived facts

- Business type: ${r.derived.businessType ?? "unknown"}. ${r.derived.businessTypeReason}
- Vehicle age: ${r.derived.vehicleAgeYears ?? "unknown"}. ${r.derived.vehicleAgeReason}
- RTO code: ${r.derived.rtoCode ?? "unknown"}

## Extracted facts

| Field | Value | Page | Evidence | Confidence |
|---|---|---|---|---|
${factRows.join("\n")}
${facts.conflicts.length ? `\n**Conflicts:** ${facts.conflicts.map((c) => `${c.field}: ${c.values.map((v) => `${v.value} (p${v.page})`).join(" vs ")}`).join("; ")}\n` : ""}`;
}

(async () => {
  loadEnv();
  const args = process.argv.slice(2);
  const cached = args.includes("--cached");
  const files = args.filter((a) => !a.startsWith("--"));
  const targets = files.length ? files : fs.readdirSync("sample-policies").filter((f) => f.endsWith(".pdf")).map((f) => path.join("sample-policies", f));
  fs.mkdirSync("outputs", { recursive: true });
  for (const file of targets) {
    const name = path.basename(file, ".pdf");
    const factsPath = path.join("outputs", `${name}.facts.json`);
    let facts: PolicyFacts, model: string;
    if (cached && fs.existsSync(factsPath)) {
      ({ facts, model } = JSON.parse(fs.readFileSync(factsPath, "utf8")));
    } else {
      process.stdout.write(`extracting ${name} … `);
      ({ facts, model } = await extractFacts(fs.readFileSync(file), path.basename(file)));
      fs.writeFileSync(factsPath, JSON.stringify({ model, facts }, null, 2));
    }
    const r = await rate(facts, path.basename(file));
    fs.writeFileSync(path.join("outputs", `${name}.json`), JSON.stringify({ file: path.basename(file), model, status: r.status, facts, derived: r.derived, rates: r.rates, confidence: r.confidence, trace: r.trace, grid: r.grid, question: r.question }, null, 2));
    fs.writeFileSync(path.join("outputs", `${name}.md`), markdown(path.basename(file), facts, r, model));
    console.log(`${name}: ${r.status} | OD ${r.rates.od.status} ${r.rates.od.ratePercent ?? ""} | TP ${r.rates.tp.status} ${r.rates.tp.ratePercent ?? ""} | ${r.confidence.level}`);
  }
})().catch((e) => { console.error(e); process.exit(1); });
