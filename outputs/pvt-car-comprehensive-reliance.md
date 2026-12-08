# Decision trace: pvt-car-comprehensive-reliance.pdf

**Status:** `resolved` · **Confidence:** medium (Rate found from cited cells, but it depends on 2 documented assumption(s): Facts that are inferred, not printed; Apply footnote: engine below 1000 CC.)
**Grid:** raters/reliance-indusind/feb-2026/Reliance Broking Premier  FEB 26 Grid.xlsx · **Extraction model:** gemini-2.5-flash

| Component | Status | Rate | Basis | Reason |
|---|---|---|---|---|
| OD | resolved | 17.5% | OD premium | Delhi, Petrol/Bifuel/Comp, less 5 points for < 1000 CC |
| TP | resolved | 0% | TP premium | Terms & Conditions H2: "payout will made on OD Premium". The TP premium on a package policy earns no payout. |

## Trace

1. **Identify insurer** `[ok]`  
   Insurer on policy: "Reliance General Insurance Company Limited" → key reliance-indusind.
   - pvt-car-comprehensive-reliance.pdf · page 2 · Insurer · "Reliance General Insurance Company Limited"
2. **Policy type** `[ok]`  
   Policy type: comprehensive.
   - pvt-car-comprehensive-reliance.pdf · page 2 · Policy type · "Reliance Private Car Package Policy- Schedule"
3. **Facts that are inferred, not printed** `[assumption]`  
   fuel = "petrol" (medium confidence: Inferred from model RENAULT KWID 1.0 RXT O sold in petrol fuel only.)
   - pvt-car-comprehensive-reliance.pdf · page 5 · fuel · "Inferred from model RENAULT KWID 1.0 RXT O sold in petrol fuel only."
4. **Select grid** `[ok]`  
   Using Reliance General (IndusInd) grid: raters/reliance-indusind/feb-2026/Reliance Broking Premier  FEB 26 Grid.xlsx.
   - raters/reliance-indusind/feb-2026/Reliance Broking Premier  FEB 26 Grid.xlsx
5. **Map RTO to region** `[ok]`  
   RTO UP16 → Region_City "Delhi", zone NORTH.
   - pvt-car-comprehensive-reliance.pdf · page 2 · Registration · "UP16CS5830"
   - pvt-car-comprehensive-reliance.pdf · page 2 · RTO location · "UTTAR PRADESH - Noida"
   - raters/reliance-indusind/feb-2026/Reliance Broking Premier  FEB 26 Grid.xlsx · 'RTO List'!A1253:E1253 · "UP16 | Delhi | NORTH"
6. **Look up model segment** `[ok]`  
   RENAULT KWID → segment "SMALL" (model "KWID"). The private-car comp/SAOD grid does not vary by segment; the segment is recorded for the hygiene check (make/model and CC must match the policy).
   - raters/reliance-indusind/feb-2026/Reliance Broking Premier  FEB 26 Grid.xlsx · 'Make Model wise segment'!A397:C397 · "KWID → SMALL"
7. **Business type** `[ok]`  
   Current insurer and previous insurer are the same (Reliance General Insurance Company Ltd.) ⇒ renewal. Sheet 'PRIVATE CAR COMP, SAOD & STP' is "Pvt Car Old Business Grid- Jan-26" (renewal/rollover). Note: the sheet title says Jan-26 inside the FEB 26 workbook; it is the only private-car comp/SAOD table supplied.
   - pvt-car-comprehensive-reliance.pdf · page 13 · Previous insurer · "Full Name of previous insurer Reliance General Insurance Company Ltd."
   - raters/reliance-indusind/feb-2026/Reliance Broking Premier  FEB 26 Grid.xlsx · 'PRIVATE CAR COMP, SAOD & STP'!A1 · "Pvt Car Old Business Grid- Jan-26"
8. **Find region row** `[ok]`  
   Region "Delhi" is listed in row 11 ("Delhi").
   - raters/reliance-indusind/feb-2026/Reliance Broking Premier  FEB 26 Grid.xlsx · 'PRIVATE CAR COMP, SAOD & STP'!A11:F11 · "Delhi"
9. **Classify fuel** `[ok]`  
   Fuel "petrol" → column C ("Petrol/Bifuel/Comp").
   - pvt-car-comprehensive-reliance.pdf · page 5 · Fuel · "Inferred from model RENAULT KWID 1.0 RXT O sold in petrol fuel only."
   - raters/reliance-indusind/feb-2026/Reliance Broking Premier  FEB 26 Grid.xlsx · 'PRIVATE CAR COMP, SAOD & STP'!C2:D2 · "Petrol/Bifuel/Comp | Diesel/EV/Comp"
10. **Apply footnote: engine below 1000 CC** `[assumption]`  
   Engine 999 cc < 1000. Footnote H3 ("Payout for < 1000 CC, PO will be 5% lesser than the above Grid") is read as 5 percentage points off the grid rate: 22.5% → 17.5%. (A relative 5% reduction would give 21.375%. Percentage points is the usual reading of "PO will be 5% lesser".)
   - pvt-car-comprehensive-reliance.pdf · page 2 · CC · "999"
   - raters/reliance-indusind/feb-2026/Reliance Broking Premier  FEB 26 Grid.xlsx · 'PRIVATE CAR COMP, SAOD & STP'!H3 · "Payout for < 1000 CC, PO will be 5% lesser than the above Grid"
11. **Check footnote: add-on bundle** `[ok]`  
   No Tyre or Return-to-Invoice add-on was found (add-ons: Nil Depreciation Cover, Consumable Expenses, Engine Protector, Key Protect cover), so footnote H6 does not apply.
   - pvt-car-comprehensive-reliance.pdf · page 5 · Add-ons · "Selected add-on covers checked on page 5"
   - raters/reliance-indusind/feb-2026/Reliance Broking Premier  FEB 26 Grid.xlsx · 'PRIVATE CAR COMP, SAOD & STP'!H6 · "Addon Bundle (Tyre / RTI) if Sourced, 2.5% Additional Payout Shall be offered"
12. **Check footnote: stand-alone ZD** `[ok]`  
   Footnote H4 ("Standlone ZD policies 2.5%will be redused from the above Grid") is for stand-alone zero-depreciation policies only, so it does not apply here.
   - raters/reliance-indusind/feb-2026/Reliance Broking Premier  FEB 26 Grid.xlsx · 'PRIVATE CAR COMP, SAOD & STP'!H4 · "Standlone ZD policies 2.5%will be redused from the above Grid"
13. **Check hygiene rule: CPA** `[ok]`  
   Compulsory PA cover is present, so the 1% CPA deduction does not apply.
   - pvt-car-comprehensive-reliance.pdf · page 2 · CPA · "Compulsory PA cover to Owner Driver 375.00"
   - raters/reliance-indusind/feb-2026/Reliance Broking Premier  FEB 26 Grid.xlsx · 'Enabler, PO Guidelines & T&C'!A47 · "3.CPA is mandatoryfor all policies,Else 1% PO shall be deducted from the overall PO."
14. **Final OD rate** `[ok]`  
   OD commission = 17.5% (Delhi, Petrol/Bifuel/Comp, less 5 points for < 1000 CC).
   - raters/reliance-indusind/feb-2026/Reliance Broking Premier  FEB 26 Grid.xlsx · 'PRIVATE CAR COMP, SAOD & STP'!C11 · "Delhi | Petrol/Bifuel/Comp = 22.5"
   - raters/reliance-indusind/feb-2026/Reliance Broking Premier  FEB 26 Grid.xlsx · 'PRIVATE CAR COMP, SAOD & STP'!H3 · "Payout for < 1000 CC, PO will be 5% lesser than the above Grid"
15. **TP component** `[ok]`  
   Terms & Conditions H2: "payout will made on OD Premium". The TP premium on a package policy earns no payout.
   - raters/reliance-indusind/feb-2026/Reliance Broking Premier  FEB 26 Grid.xlsx · 'PRIVATE CAR COMP, SAOD & STP'!H2 · "payout will made on OD Premium"

## Derived facts

- Business type: renewal. Current insurer and previous insurer are the same (Reliance General Insurance Company Ltd.) ⇒ renewal.
- Vehicle age: 5. Policy start year 2025 − manufacture year 2020 = 5.
- RTO code: UP16

## Extracted facts

| Field | Value | Page | Evidence | Confidence |
|---|---|---|---|---|
| insurer | Reliance General Insurance Company Limited | 2 | Reliance General Insurance Company Limited | high |
| previousInsurer | Reliance General Insurance Company Ltd. | 13 | Full Name of previous insurer Reliance General Insurance Company Ltd. | high |
| businessTypeStated | Renewal of Policy | 9 | Renewal of Policy | high |
| policyType | comprehensive | 2 | Reliance Private Car Package Policy- Schedule | high |
| make | RENAULT | 2 | RENAULT KWID 1.0 RXT O | high |
| model | KWID | 2 | RENAULT KWID 1.0 RXT O | high |
| variant | 1.0 RXT O | 2 | RENAULT KWID 1.0 RXT O | high |
| fuel | petrol | 5 | Inferred from model RENAULT KWID 1.0 RXT O sold in petrol fuel only. | medium |
| registrationNumber | UP16CS5830 | 2 | UP16CS5830 | high |
| rtoLocation | Noida | 2 | UTTAR PRADESH - Noida | high |
| rtoState | UTTAR PRADESH | 2 | UTTAR PRADESH - Noida | high |
| cc | 999 | 2 | 999 | high |
| manufactureYear | 2020 | 2 | OCT-2020 | high |
| registrationDate | 2020-12-24 | 5 | Date of Registration 24-Dec-2020 | high |
| policyStartDate | 2025-12-23 | 2 | From 00:00 Hrs on 23-Dec-2025 to Midnight of 22-Dec-2026 | high |
| policyEndDate | 2026-12-22 | 2 | From 00:00 Hrs on 23-Dec-2025 to Midnight of 22-Dec-2026 | high |
| previousPolicyEndDate | 2025-12-22 | 13 | Previous Policy Expiry 22-Dec-25 | high |
| ncbPercent | 25 | 2 | Deduct 25 % for NCB | high |
| odPremium | 4714 | 2 | TOTAL OWN DAMAGE PREMIUM 4,714.00 | high |
| tpPremium | 2519 | 2 | TOTAL LIABILITY PREMIUM 2,519.00 | high |
| netPremium | 7233 | 2 | TOTAL PACKAGE PREMIUM (Sec I + II + III) 7,233.00 | high |
| totalPremium | 8535 | 2 | TOTAL PREMIUM PAYABLE (₹) 8,535.00 | high |
| addOns | Nil Depreciation Cover, Consumable Expenses, Engine Protector, Key Protect cover | 5 | Selected add-on covers checked on page 5 | high |
| cpaCoverIncluded | true | 2 | Compulsory PA cover to Owner Driver 375.00 | high |
