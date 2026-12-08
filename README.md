# Insurance Rater Agent

An explainable agent that reads an Indian private-car motor policy PDF, finds the broker commission (brokerage) rate for the **OD** and **TP** components in the supplied insurer grids, and shows how it got there, step by step, with a citation for each step.

- **Hosted app:** https://insurance-rater-agent-v6fh.onrender.com. No login is needed. On the free tier, the first request after idle can take about a minute.
- **Decision traces for the four sample policies:** [`outputs/`](outputs/)

| Sample policy | Status | OD | TP | Key path |
|---|---|---|---|---|
| [HDFC ERGO comprehensive](outputs/pvt-car-comprehensive-hdfc-ergo.md) | resolved | **15%** on OD premium | not published by grid | HR-26 Gurgaon → Haryana → Zone 2 · OD ₹8,053 → `<10k` · Package · NCB |
| [Go Digit SATP](outputs/pvt-car-satp-go-digit.md) | resolved | N/A | **29.5%** on net TP premium | UP78 → `UP_Bad` (`'4W  RTO'!B1609`) · Petrol>1000 · age All → `'4W SATP'!E293` |
| [Reliance comprehensive](outputs/pvt-car-comprehensive-reliance.md) | resolved | **17.5%** on OD premium | **0%** (payout on OD only) | UP16 → Region "Delhi" (`'RTO List'!A1253`) · Petrol/Bifuel 22.5 (`C11`) · footnote `H3` (<1000 CC) −5 |
| [Tata AIG SATP](outputs/pvt-car-satp-tata-aig.md) | resolved | N/A | **38%** on net premium | Renewal (Tata→Tata) · CNG · SATP · DELHI column → `Pvtcar!V511`, same for all 7 segment types |

## How it works

```
 browser ──upload PDF──▶ Next.js API ──▶ Supabase Storage (private bucket: original PDF)
                              │
                              ├─▶ Supabase Postgres `runs` row (status=processing)
                              │
                              ├─▶ LLM extraction (Gemini, PDF in → JSON facts with page + quote)      ◀── the only LLM step
                              │
                              ├─▶ Deterministic engine (TypeScript): facts + raters/ → rates + trace  ◀── reproducible, unit-tested
                              │
                              └─▶ `runs` row updated (facts, result, trace, status=done)
```

1. **Extraction (LLM).** The sample policies are scanned images with no text layer, so a vision LLM (Gemini 2.5 Flash, temperature 0, JSON schema) reads them. Every fact comes back with its 1-based PDF page, a verbatim quote and a confidence level. Missing values stay `null`. Values that conflict within the document are reported, for example the HDFC policy shows NCB 35% in the premium table and 25% in the NCB box. Model output is validated and coerced in `src/lib/extract/gemini.ts` (`toFacts`).
2. **Derived facts (code).** The RTO code comes from the registration number. Business type follows the challenge rule: same insurer as the previous insurer means renewal, a different one means rollover. Vehicle age is policy-start year minus manufacture year, falling back to the registration year when the manufacture year is invalid (Go Digit prints `0001-01-01`). See `src/lib/normalize.ts`.
3. **Rating (code, no LLM).** One adapter per insurer in `src/lib/grids/` reads the **original** file in `raters/` at runtime:
   - XLSX files are read with SheetJS, using cached cell values and cell addresses. Rows hidden by a saved AutoFilter are detected and reported.
   - The HDFC ERGO PDF grid is read from its text layer with pdf.js. The table structure (zones, slab rows, Package/SAOD × Petrol/Non-Petrol × NCB columns, the zone map and the footnotes) is rebuilt from x/y coordinates. No rate is hand-copied, and the parse is checked on every load.
4. **Result.** The result is `resolved`, `unsupported` or `ambiguous`, with OD and TP assessed separately. OD is `not_applicable` (not 0) for stand-alone TP. Each result includes granular citations (`file · 'Sheet'!Cell` or `file · page · table row/column`), a confidence level with its reason, an ordered trace, and a clarifying question when one missing fact blocks the answer.

### How unknowns are handled

When an input is missing or uncertain (fuel not printed, unknown segment, CC on a band edge), the engine **evaluates every possible value**:

- If every possibility gives the same rate, the result is resolved, and the trace records the check as an assumption. Example: Tata AIG has no model-to-segment table, but all 7 segment rows give 38% for Delhi CNG renewal SATP.
- If the possibilities give different rates, the result is `ambiguous` and lists each candidate with the condition that produces it. The engine never picks one.

Declines and zeros are refusals, not numbers. A published `0%` (Go Digit `All_India_Decline`, Reliance private-car STP) is reported as `unsupported`. A note such as "1000-1500CC and <10 age is declined" is parsed and applied. A note the engine cannot fully evaluate, such as "Few RTOs … are declined" when the RTO list is not supplied, gives `ambiguous`, not a number.

## Persistence (where things are stored)

| What | Where | Why it survives refresh / reopen / restart / redeploy |
|---|---|---|
| Uploaded policy PDFs | Supabase Storage, private bucket `policies`, path `YYYY-MM-DD/<run-id>/<file>.pdf` | Managed object storage outside the app container |
| Runs: extracted facts, result, trace, status, errors, SHA-256 | Supabase Postgres table `public.runs` (JSONB columns) | Managed database outside the app container |
| Rate cards | `raters/` folder in this repo, deployed with the app | Read-only source data, versioned in git |

The app server keeps no state on disk. The history page lists runs from Postgres, and the PDF button opens a short-lived signed URL to the stored file. Each state change is written before the next step starts, so a run interrupted by a restart stays `processing` and is resumed automatically when the history is next loaded (after 5 minutes without progress). **Re-rate** re-runs only the deterministic engine on the saved facts. **Re-extract** re-reads the stored PDF with the LLM.

There is no authentication: all runs are shared and visible to anyone who has the URL. The table is protected by row-level security, and only the server, using the service-role key, can read or write it.

## Setup

Requirements: Node 20–24 (22 recommended), a Supabase project and a Gemini API key.

```bash
npm ci
cp .env.example .env.local      # fill in GEMINI_API_KEY, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
# In Supabase → SQL editor, run supabase/schema.sql (creates the `runs` table and the private `policies` bucket)
npm run dev                     # http://localhost:3000
npm test                        # unit + storage-boundary tests (no network, no API keys)
npm run samples                 # extract + rate the 4 sample PDFs → outputs/*.json, outputs/*.md
npm run samples -- --cached     # re-rate from saved facts without calling the LLM
```

### Deploy (Render + Supabase)

1. Create the Supabase project and run `supabase/schema.sql`.
2. On Render, choose New → Blueprint, then pick this repository. `render.yaml` defines the web service (`npm ci && npm run build`, `npm start`, health check `/api/health`).
3. Set `GEMINI_API_KEY`, `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in the service's environment.
4. `GET /api/health` reports whether both keys are configured.

## Tests

`npm test` runs 37 tests:

- **Rating:** the four sample policies, using facts transcribed by hand from the PDFs, with expected rates **and** expected cell citations. Edge cases covered:
  - slab boundary at exactly ₹10,000
  - CC at exactly 1,000
  - unknown fuel where the answer is invariant, and where it differs
  - published 0% treated as a decline
  - parsed decline notes
  - LPG with no segment
  - long-term TP exclusion
  - insurer without a grid
  - Reliance CPA and add-on rules
  - Bangalore versus rest of Karnataka zoning
  - determinism
- **Storage boundary:**
  - the PDF is stored before the run row is created
  - a run finishes with facts and result saved
  - a fresh store instance sees earlier runs
  - re-rating does not call the LLM
  - an extraction failure is saved as an error
  - non-PDF files are rejected
  - the Supabase adapter writes to the bucket and the `runs` table
- **LLM output validation:** coercion and rejection of malformed values.

## Assumptions and interpretations

Each of these appears in the trace as an `assumption` step whenever it affects a result.

- **HDFC ERGO slab basis.** The footnote reads "Slab will be calculated basis comprehensive + SAOD GWP … (SATP premium is excluded)". The slab is therefore taken from the **OD premium** (₹8,053 → `<10k` → 15%). The trace also shows that using OD + TP (₹11,869) would select `>10-50k` (17.5%).
- **HDFC ERGO TP.** The grid publishes a single Package percentage and no TP percentage. TP is reported as `unsupported`; it is not copied from the Package figure.
- **HDFC ERGO fuel.** The policy never prints the fuel. Petrol and Non-Petrol/NCB give the same rate in Zone 2 `<10k`, so the result is still resolved. This is shown as an invariance check.
- **Reliance `<1000 CC` footnote.** "PO will be 5% lesser" is read as 5 **percentage points** (22.5 → 17.5). The relative reading (21.375%) is shown in the trace.
- **Reliance and Tata AIG package TP.** Both grids state that payout is on OD premium ("payout will made on OD Premium" and "Package/SAOD % on OD Premium"), so TP on a package policy is `0%` and cites that sentence.
- **Reliance fuel.** The Reliance sample does not print the fuel. If the extractor infers it from the model or variant, it marks the fact `medium` confidence and the trace lists it under "Facts that are inferred, not printed". If it is not inferred, the result is `ambiguous`, with 17.5% (petrol) and 5% (diesel) as candidates.
- **Region aliases.** Reliance region names differ between the `RTO List` sheet and the private-car sheet (for example `Up1` vs `UP`). The alias table in `reliance.ts` is explicit, and every use is marked as an assumption.
- **Tata AIG location columns.** The workbook has no RTO-to-cluster table. A column is used only when the policy's RTO city or state matches it by name. Otherwise every numbered cluster of the state is evaluated (invariant → resolved, otherwise ambiguous).
- **Tata AIG hidden rows.** The SATP rows are hidden by a saved AutoFilter (`Section Text = Package`). A filter is a view setting, so the rows are read as data and the trace says so.
- **Tata AIG lapse.** The previous Tata policy expired 30/08/2024 and the new one starts 01/04/2026. The challenge's rule (same insurer ⇒ renewal) is applied. Rollover would give the same 38%.
- **Grid dates.** The supplied grid is the one used, with its effective date shown in the trace (HDFC ERGO from Feb'25; Tata AIG from Nov'25 policies). No newer grid is assumed to exist.

## Failure modes and trade-offs

- **Extraction is the weakest link.** Scanned PDFs depend on the vision model. The mitigations are the page and quote shown for every fact, conflict reporting, confidence levels, "not found" in place of guesses, and Re-extract. A wrong extraction is visible in the facts table next to its evidence.
- **Adapters encode layout knowledge per insurer**, such as which column is the 4WTP cluster or which footnote changes what. This is deliberate: it keeps resolution testable and citable. The cost is that a new insurer, or a new layout from an existing one, needs a new adapter. Policies from insurers without a grid return `unsupported` and name the grids that are available.
- **Background processing runs in the web process.** This keeps the deployment to a single service. A crash mid-run is recovered by the stale-run resume, and if a run fails, its error is saved and shown on the run.
- **Free-tier hosting** sleeps when idle, so the first request after idle is slow. Data is not affected, because it lives in Supabase.
- **No authentication**, by choice, so reviewers can use the app immediately. Anyone with the URL can see all runs.

## Repository layout

```
app/                    Next.js UI (upload, history, run detail) and API routes
src/lib/extract/        LLM boundary (Gemini) + output validation
src/lib/grids/          one adapter per insurer + XLSX/PDF readers + trace/citation kit
src/lib/engine.ts       deterministic orchestration, status and confidence
src/lib/store.ts        Supabase storage/DB boundary (+ in-memory store for tests)
src/lib/pipeline.ts     upload → store → extract → rate → save
raters/, sample-policies/  supplied files, unmodified (see docs/MANIFEST.json for checksums)
outputs/                structured outputs + Markdown decision traces for the 4 samples
tests/                  vitest suites
supabase/schema.sql     table + bucket
```
