# Decision trace: pvt-car-satp-tata-aig.pdf

**Status:** `resolved` · **Confidence:** medium (Rate found from cited cells, but it depends on 2 documented assumption(s): Find grid rows; Segment / location / NCB / add-on: rate is the same for every possibility.)
**Grid:** raters/tata-aig/march-2026/Tata AIG Standard Grid_Communication_Mar'26_F_v2_0212.xlsx · **Extraction model:** gemini-2.5-flash

| Component | Status | Rate | Basis | Reason |
|---|---|---|---|---|
| OD | not_applicable | — |  | Stand-alone TP policy: there is no OD cover. |
| TP | resolved | 38% | Net premium | Renewal · CNG · SATP @ DELHI (same for all segment / location / ncb / add-on possibilities) |

## Trace

1. **Identify insurer** `[ok]`  
   Insurer on policy: "TATA AIG GENERAL INSURANCE COMPANY LIMITED" → key tata-aig.
   - pvt-car-satp-tata-aig.pdf · page 1 · Insurer · "TATA AIG GENERAL INSURANCE COMPANY LIMITED"
2. **Policy type** `[ok]`  
   Policy type: satp.
   - pvt-car-satp-tata-aig.pdf · page 1 · Policy type · "Auto Secure - Liability Only Policy"
3. **Select grid** `[ok]`  
   Using Tata AIG grid: raters/tata-aig/march-2026/Tata AIG Standard Grid_Communication_Mar'26_F_v2_0212.xlsx.
   - raters/tata-aig/march-2026/Tata AIG Standard Grid_Communication_Mar'26_F_v2_0212.xlsx
4. **Load Tata AIG grid** `[info]`  
   Sheet 'Pvtcar': "Standard Grid for Pvt Car LOB to be applicable from 1st Nov'25 policies". Premium basis: "Package/SAOD % on OD Premium; SATP % on Net Premium".
   - raters/tata-aig/march-2026/Tata AIG Standard Grid_Communication_Mar'26_F_v2_0212.xlsx · 'Pvtcar'!F1:F2 · "Standard Grid for Pvt Car LOB to be applicable from 1st Nov'25 policies / Package/SAOD % on OD Premium; SATP % on Net Premium"
5. **Long-term TP check** `[ok]`  
   The TP period is one year, so guideline C9 ("LTTP not be considered for premium slab as well as payout %") does not apply.
   - pvt-car-satp-tata-aig.pdf · page 1 · Start · "01/04/2026 (00:00 Hrs)"
   - raters/tata-aig/march-2026/Tata AIG Standard Grid_Communication_Mar'26_F_v2_0212.xlsx · 'General Guidelines'!C9 · "LTTP not be considered for premium slab as well as payout %"
6. **Business type** `[ok]`  
   Current insurer and previous insurer are the same (TATA AIG GENERAL INSURANCE CO.LTD.) ⇒ renewal. → "Renewal" rows.
   - pvt-car-satp-tata-aig.pdf · page 11 · Previous insurer · "Name of the Insurer: TATA AIG GENERAL INSURANCE CO.LTD."
   - pvt-car-satp-tata-aig.pdf · page 1 · Insurer · "TATA AIG GENERAL INSURANCE COMPANY LIMITED"
7. **Classify fuel** `[ok]`  
   Fuel "cng" → Fuel Type "CNG".
   - pvt-car-satp-tata-aig.pdf · page 4 · Fuel · "Fuel Type CNG"
8. **Map RTO to location column** `[ok]`  
   "DELHI" matches location column "DELHI" → V "DELHI".
   - pvt-car-satp-tata-aig.pdf · page 4 · RTO location · "RTO Location DELHI"
   - raters/tata-aig/march-2026/Tata AIG Standard Grid_Communication_Mar'26_F_v2_0212.xlsx · 'Pvtcar'!V5 · "DELHI"
9. **Find grid rows** `[assumption]`  
   7 candidate rows (Renewal · CNG · SATP), one per segment type: Compact, MPV SUV, Mid Size, Ultra High End, Mini, High End, Quadricycle. The workbook has no make/model-to-segment table, so the vehicle's segment ("MARUTI ZEN ESTILO") cannot be looked up directly. 7 of these rows are hidden by a saved AutoFilter (Section Text = Package). They are read as data anyway: a filter is a view setting, not a withdrawal.
   - raters/tata-aig/march-2026/Tata AIG Standard Grid_Communication_Mar'26_F_v2_0212.xlsx · 'Pvtcar'!G511:L511 · "Compact | Renewal | CNG | SATP | All | All"
   - raters/tata-aig/march-2026/Tata AIG Standard Grid_Communication_Mar'26_F_v2_0212.xlsx · 'Pvtcar'!G535:L535 · "Quadricycle | Renewal | CNG | SATP | All | All"
10. **Segment / location / NCB / add-on: rate is the same for every possibility** `[assumption]`  
   Checked 7 possibilities (Compact · All/All @ DELHI (V511); MPV SUV · All/All @ DELHI (V515); Mid Size · All/All @ DELHI (V519); Ultra High End · All/All @ DELHI (V523); Mini · All/All @ DELHI (V527); High End · All/All @ DELHI (V531); Quadricycle · All/All @ DELHI (V535)); all give 38%, so the unknown does not change the answer.
   - raters/tata-aig/march-2026/Tata AIG Standard Grid_Communication_Mar'26_F_v2_0212.xlsx · 'Pvtcar'!V511 · "Compact | Renewal | CNG | SATP @ DELHI = 0.38"
   - raters/tata-aig/march-2026/Tata AIG Standard Grid_Communication_Mar'26_F_v2_0212.xlsx · 'Pvtcar'!V515 · "MPV SUV | Renewal | CNG | SATP @ DELHI = 0.38"
   - raters/tata-aig/march-2026/Tata AIG Standard Grid_Communication_Mar'26_F_v2_0212.xlsx · 'Pvtcar'!V519 · "Mid Size | Renewal | CNG | SATP @ DELHI = 0.38"
   - raters/tata-aig/march-2026/Tata AIG Standard Grid_Communication_Mar'26_F_v2_0212.xlsx · 'Pvtcar'!V523 · "Ultra High End | Renewal | CNG | SATP @ DELHI = 0.38"
   - raters/tata-aig/march-2026/Tata AIG Standard Grid_Communication_Mar'26_F_v2_0212.xlsx · 'Pvtcar'!V527 · "Mini | Renewal | CNG | SATP @ DELHI = 0.38"
   - raters/tata-aig/march-2026/Tata AIG Standard Grid_Communication_Mar'26_F_v2_0212.xlsx · 'Pvtcar'!V531 · "High End | Renewal | CNG | SATP @ DELHI = 0.38"
   - raters/tata-aig/march-2026/Tata AIG Standard Grid_Communication_Mar'26_F_v2_0212.xlsx · 'Pvtcar'!V535 · "Quadricycle | Renewal | CNG | SATP @ DELHI = 0.38"
11. **Read rate cell** `[ok]`  
   TP commission = 38% on Net premium (Renewal · CNG · SATP @ DELHI (same for all segment / location / ncb / add-on possibilities)).
   - raters/tata-aig/march-2026/Tata AIG Standard Grid_Communication_Mar'26_F_v2_0212.xlsx · 'Pvtcar'!V511 · "Compact | Renewal | CNG | SATP @ DELHI = 0.38"
   - raters/tata-aig/march-2026/Tata AIG Standard Grid_Communication_Mar'26_F_v2_0212.xlsx · 'Pvtcar'!V515 · "MPV SUV | Renewal | CNG | SATP @ DELHI = 0.38"
   - raters/tata-aig/march-2026/Tata AIG Standard Grid_Communication_Mar'26_F_v2_0212.xlsx · 'Pvtcar'!V519 · "Mid Size | Renewal | CNG | SATP @ DELHI = 0.38"

## Derived facts

- Business type: renewal. Current insurer and previous insurer are the same (TATA AIG GENERAL INSURANCE CO.LTD.) ⇒ renewal.
- Vehicle age: 15. Policy start year 2026 − manufacture year 2011 = 15.
- RTO code: DL9C

## Extracted facts

| Field | Value | Page | Evidence | Confidence |
|---|---|---|---|---|
| insurer | TATA AIG GENERAL INSURANCE COMPANY LIMITED | 1 | TATA AIG GENERAL INSURANCE COMPANY LIMITED | high |
| previousInsurer | TATA AIG GENERAL INSURANCE CO.LTD. | 11 | Name of the Insurer: TATA AIG GENERAL INSURANCE CO.LTD. | high |
| businessTypeStated | — |  |  |  |
| policyType | satp | 1 | Auto Secure - Liability Only Policy | high |
| make | MARUTI | 4 | MARUTI / ZEN ESTILO / | high |
| model | ZEN ESTILO | 4 | MARUTI / ZEN ESTILO / | high |
| variant | LXI CNG | 4 | LXI CNG | high |
| fuel | cng | 4 | Fuel Type CNG | high |
| registrationNumber | DL 9C AB 2893 | 4 | Registration No. DL 9C AB 2893 | high |
| rtoLocation | DELHI | 4 | RTO Location DELHI | high |
| rtoState | — |  |  |  |
| cc | 998 | 4 | CC/KW 998 | high |
| manufactureYear | 2011 | 4 | Mfg. Year 2011 | high |
| registrationDate | 2011-11-02 | 4 | Date of Registration 02/11/2011 | high |
| policyStartDate | 2026-04-01 | 1 | 01/04/2026 (00:00 Hrs) | high |
| policyEndDate | 2027-03-31 | 1 | 31/03/2027 (Midnight) | high |
| previousPolicyEndDate | 2024-08-30 | 11 | 2. Date of Expiry: 30/08/2024 | high |
| ncbPercent | 0 | 11 | 6. NCB in Previous Policy: NA | high |
| odPremium | — |  |  |  |
| tpPremium | 2154 | 5 | Net Premium (B) 2154 | high |
| netPremium | 2154 | 5 | Net Premium (B) 2154 | high |
| totalPremium | 2542 | 1 | Premium Amount (Including GST) 2542 | high |
| addOns |  | 12 | Add-On Covers Opted: NA | high |
| cpaCoverIncluded | false | 1 | Compulsory PA Cover for Owner-Driver NA | high |
