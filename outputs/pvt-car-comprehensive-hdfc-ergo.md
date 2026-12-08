# Decision trace: pvt-car-comprehensive-hdfc-ergo.pdf

**Status:** `resolved` · **Confidence:** medium (Rate found from cited cells, but it depends on 6 documented assumption(s): Facts that are inferred, not printed; Conflicting values on the policy; Choose premium slab; Classify fuel; Classify NCB; Fuel: rate is the same for every possibility.)
**Grid:** raters/hdfc-ergo/feb-2025/Pvt Car New Grid Eff 1st Feb'25 (HDFC ergo) 1.pdf · **Extraction model:** gemini-2.5-flash

| Component | Status | Rate | Basis | Reason |
|---|---|---|---|---|
| OD | resolved | 15% | OD premium | Zone 2, slab <10k, Package, Petrol (same for all fuel possibilities) |
| TP | unsupported | — |  | The HDFC ERGO grid publishes one Package percentage and no separate TP percentage, and its slab footnote excludes SATP premium. A TP rate is not inferred. |

## Trace

1. **Identify insurer** `[ok]`  
   Insurer on policy: "HDFC ERGO General Insurance Company Limited" → key hdfc-ergo.
   - pvt-car-comprehensive-hdfc-ergo.pdf · page 1 · Insurer · "HDFC ERGO General Insurance Company Limited"
2. **Policy type** `[ok]`  
   Policy type: comprehensive.
   - pvt-car-comprehensive-hdfc-ergo.pdf · page 2 · Policy type · "PRIVATE CAR COMPREHENSIVE POLICY"
3. **Facts that are inferred, not printed** `[assumption]`  
   cpaCoverIncluded = true (medium confidence: Compulsory Deductible (IMT-22) 1,000)
   - pvt-car-comprehensive-hdfc-ergo.pdf · page 1 · cpaCoverIncluded · "Compulsory Deductible (IMT-22) 1,000"
4. **Conflicting values on the policy** `[assumption]`  
   ncbPercent: "35" (p1) vs "25" (p1) vs "25" (p3)
   - pvt-car-comprehensive-hdfc-ergo.pdf · page 1 · ncbPercent · "Less: No Claim Bonus (35%)"
   - pvt-car-comprehensive-hdfc-ergo.pdf · page 1 · ncbPercent · "NCB 25%"
   - pvt-car-comprehensive-hdfc-ergo.pdf · page 3 · ncbPercent · "NCB 25%"
5. **Select grid** `[ok]`  
   Using HDFC ERGO grid: raters/hdfc-ergo/feb-2025/Pvt Car New Grid Eff 1st Feb'25 (HDFC ergo) 1.pdf.
   - raters/hdfc-ergo/feb-2025/Pvt Car New Grid Eff 1st Feb'25 (HDFC ergo) 1.pdf
6. **Load HDFC ERGO grid** `[info]`  
   Parsed 10 slab rows across 2 zone tables and 32 zone-mapping rows from the PDF text layer. Effective from: 1st Feb'25.
   - raters/hdfc-ergo/feb-2025/Pvt Car New Grid Eff 1st Feb'25 (HDFC ergo) 1.pdf · page 1 · Header · "Effective from 1st Feb'25"
7. **Map RTO to HDFC zone** `[ok]`  
   Haryana has entries only in the Zone-2 column ("Haryana"). The NCR row agrees (Zone-2).
   - pvt-car-comprehensive-hdfc-ergo.pdf · page 1 · RTO · "GURGAON"
   - pvt-car-comprehensive-hdfc-ergo.pdf · page 1 · Registration · "HR-26-FB-8239"
   - raters/hdfc-ergo/feb-2025/Pvt Car New Grid Eff 1st Feb'25 (HDFC ergo) 1.pdf · page 2 · Zone table · NORTH · Haryana → "Haryana" in Zone-2 column
   - raters/hdfc-ergo/feb-2025/Pvt Car New Grid Eff 1st Feb'25 (HDFC ergo) 1.pdf · page 2 · Zone table · NORTH · NCR → "NCR" in Zone-2 column
8. **Choose premium slab** `[assumption]`  
   OD premium ₹8,053 falls in slab "<10k". Slab basis: the footnote counts comprehensive + SAOD premium and excludes SATP premium, so only the OD part of this policy is used.
   - pvt-car-comprehensive-hdfc-ergo.pdf · page 1 · OD premium · "Net Own Damage Premium (a) 8053"
   - raters/hdfc-ergo/feb-2025/Pvt Car New Grid Eff 1st Feb'25 (HDFC ergo) 1.pdf · page 1 · Footnote · "Slab will be calculated basis comprehensive + SAOD GWP on PVT CAR (SATP premium is excluded for slab achievement)"
   - raters/hdfc-ergo/feb-2025/Pvt Car New Grid Eff 1st Feb'25 (HDFC ergo) 1.pdf · page 1 · Zone 2 · row "<10k"
9. **Classify fuel** `[assumption]`  
   The policy does not state the fuel type. Both the Petrol and Non-Petrol columns are checked.
   - raters/hdfc-ergo/feb-2025/Pvt Car New Grid Eff 1st Feb'25 (HDFC ergo) 1.pdf · page 1 · Footnote · "*Non Petrol includes Diesel, CNG, LPG"
   - raters/hdfc-ergo/feb-2025/Pvt Car New Grid Eff 1st Feb'25 (HDFC ergo) 1.pdf · page 1 · Footnote · "# EV and Hybrid is to be considered in Petrol Grid"
10. **Classify NCB** `[assumption]`  
   NCB 35% → NCB column. The policy shows conflicting NCB values (35 on p1, 25 on p1, 25 on p3), but all of them are above 0%, so the column is still NCB.
   - pvt-car-comprehensive-hdfc-ergo.pdf · page 1 · NCB · "Less: No Claim Bonus (35%)"
11. **Fuel: rate is the same for every possibility** `[assumption]`  
   Checked 2 possibilities (if petrol/EV/hybrid; if diesel/CNG/LPG); all give 15%, so the unknown does not change the answer.
   - raters/hdfc-ergo/feb-2025/Pvt Car New Grid Eff 1st Feb'25 (HDFC ergo) 1.pdf · page 1 · Zone 2 · row "<10k" · column Package / Petrol / NCB & N-NCB · "15.00%"
   - raters/hdfc-ergo/feb-2025/Pvt Car New Grid Eff 1st Feb'25 (HDFC ergo) 1.pdf · page 1 · Zone 2 · row "<10k" · column Package / Non-Petrol / NCB · "15.00%"
12. **Read rate cell** `[ok]`  
   OD commission = 15% (Zone 2, slab <10k, Package, Petrol (same for all fuel possibilities)).
   - raters/hdfc-ergo/feb-2025/Pvt Car New Grid Eff 1st Feb'25 (HDFC ergo) 1.pdf · page 1 · Zone 2 · row "<10k" · column Package / Petrol / NCB & N-NCB · "15.00%"
   - raters/hdfc-ergo/feb-2025/Pvt Car New Grid Eff 1st Feb'25 (HDFC ergo) 1.pdf · page 1 · Zone 2 · row "<10k" · column Package / Non-Petrol / NCB · "15.00%"
13. **TP component** `[info]`  
   The HDFC ERGO grid publishes one Package percentage and no separate TP percentage, and its slab footnote excludes SATP premium. A TP rate is not inferred.
   - raters/hdfc-ergo/feb-2025/Pvt Car New Grid Eff 1st Feb'25 (HDFC ergo) 1.pdf · page 1 · Footnote · "Slab will be calculated basis comprehensive + SAOD GWP on PVT CAR (SATP premium is excluded for slab achievement)"

## Derived facts

- Business type: rollover. Previous insurer (TATA AIG GENERAL INSURANCE CO.LTD.) differs from current insurer ⇒ rollover.
- Vehicle age: 3. Policy start year 2026 − manufacture year 2023 = 3.
- RTO code: HR26

## Extracted facts

| Field | Value | Page | Evidence | Confidence |
|---|---|---|---|---|
| insurer | HDFC ERGO General Insurance Company Limited | 1 | HDFC ERGO General Insurance Company Limited | high |
| previousInsurer | TATA AIG GENERAL INSURANCE CO.LTD. | 1 | TATA AIG GENERAL INSURANCE CO.LTD. | high |
| businessTypeStated | — |  |  |  |
| policyType | comprehensive | 2 | PRIVATE CAR COMPREHENSIVE POLICY | high |
| make | MAHINDRA | 1 | MAHINDRA | high |
| model | BOLERO | 1 | BOLERO NEO-N10 (R) | high |
| variant | NEO-N10 (R) | 1 | BOLERO NEO-N10 (R) | high |
| fuel | — |  |  |  |
| registrationNumber | HR-26-FB-8239 | 1 | HR-26-FB-8239 | high |
| rtoLocation | GURGAON | 1 | GURGAON | high |
| rtoState | HARYANA | 1 | HARYANA - 122002 | high |
| cc | 1493 | 1 | 1493 | high |
| manufactureYear | 2023 | 1 | 2023 | high |
| registrationDate | — |  |  |  |
| policyStartDate | 2026-03-29 | 1 | From 29/03/2026 00:01 hrs | high |
| policyEndDate | 2027-03-28 | 1 | To 28 Mar, 2027 23:59 | high |
| previousPolicyEndDate | 2026-03-28 | 1 | 29/03/2025 to 28/03/2026 | high |
| ncbPercent | 35 | 1 | Less: No Claim Bonus (35%) | high |
| odPremium | 8053 | 1 | Net Own Damage Premium (a) 8053 | high |
| tpPremium | 3816 | 1 | Net Liability Premium (b) 3816 | high |
| netPremium | — |  |  |  |
| totalPremium | 14005 | 1 | Total Premium 14005 | high |
| addOns | Zero Depreciation, Engine and Gear box Protection, Cost of Consumables, Return to Invoice - A Purchase Invoice Value, Emergency Assistance Wider, Loss of Personal Belonging, Enhanced Roadside Assistance Cover | 1 | Zero Depreciation (IRDAN125A0021V01201415)
Engine and Gear box Protection (IRDAN125A0004V01201213)
Cost of Consumables (IRDAN125A0003V01201213)
Return to Invoice - A Purchase Invoice Value -
(IRDAN125RP0001V02201415/A0061V02202324)
Emergency Assistance Wider (IRDAN125A0016V01201314)
Loss of Personal Belonging - IRDAN125RP0001V02201415/A00023V01202122
(IRDAN146RPMT0041V01202425/A0063V01202425)
Enhanced Roadside Assistance Cover (IRDAN125RP0001V02201415/A0076V01202526 | high |
| cpaCoverIncluded | true | 1 | Compulsory Deductible (IMT-22) 1,000 | medium |

**Conflicts:** ncbPercent: 35 (p1) vs 25 (p1) vs 25 (p3)
