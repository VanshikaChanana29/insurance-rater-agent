# Decision trace: pvt-car-satp-go-digit.pdf

**Status:** `resolved` · **Confidence:** high (Every input fact is cited from the policy and every dimension matched exactly one grid cell.)
**Grid:** raters/godigit/march-2026/Large Insurance Brokers Mar'26 - Shared.xlsx · **Extraction model:** gemini-2.5-flash

| Component | Status | Rate | Basis | Reason |
|---|---|---|---|---|
| OD | not_applicable | — |  | Stand-alone TP policy: there is no OD cover. |
| TP | resolved | 29.5% | Net TP premium | Cluster UP_Bad, segment Petrol>1000, age All |

## Trace

1. **Identify insurer** `[ok]`  
   Insurer on policy: "Go Digit General Insurance Ltd." → key godigit.
   - pvt-car-satp-go-digit.pdf · page 1 · Insurer · "Go Digit General Insurance Ltd."
2. **Policy type** `[ok]`  
   Policy type: satp.
   - pvt-car-satp-go-digit.pdf · page 1 · Policy type · "Digit Private Car Liability Only Policy"
3. **Select grid** `[ok]`  
   Using Go Digit grid: raters/godigit/march-2026/Large Insurance Brokers Mar'26 - Shared.xlsx.
   - raters/godigit/march-2026/Large Insurance Brokers Mar'26 - Shared.xlsx
4. **Map RTO to cluster** `[ok]`  
   RTO UP78 → 4WTP cluster "UP_Bad", 4W Package cluster "UP", SAOD cluster "UP".
   - pvt-car-satp-go-digit.pdf · page 1 · Registration · "UP78FZ1372"
   - raters/godigit/march-2026/Large Insurance Brokers Mar'26 - Shared.xlsx · '4W  RTO'!B1609:F1609 · "UP78 | 4WTP=UP_Bad | 4W Package=UP | 4WSAOD=UP"
5. **Vehicle age** `[ok]`  
   Manufacture year missing/invalid (Year of Mfg. 0001-01-01); used registration year 2019: 2026 − 2019 = 7.
   - pvt-car-satp-go-digit.pdf · page 1 · Mfg year · "Year of Mfg. 0001-01-01"
   - pvt-car-satp-go-digit.pdf · page 1 · Registration date · "Year of Regn. 2019"
6. **Find cluster rows** `[ok]`  
   Sheet '4W SATP' has 5 rows for cluster "UP_Bad" (rows 289–293).
   - raters/godigit/march-2026/Large Insurance Brokers Mar'26 - Shared.xlsx · '4W SATP'!B289:F293
7. **Read rate cell** `[ok]`  
   TP commission = 29.5% (Cluster UP_Bad, segment Petrol>1000, age All).
   - raters/godigit/march-2026/Large Insurance Brokers Mar'26 - Shared.xlsx · '4W SATP'!B293:E293 · "UP_Bad | Petrol>1000 | All | 0.295"
   - raters/godigit/march-2026/Large Insurance Brokers Mar'26 - Shared.xlsx · '4W SATP'!E293 · "0.295"

## Derived facts

- Business type: renewal. Current insurer and previous insurer are the same (Go Digit General Insurance Limited) ⇒ renewal.
- Vehicle age: 7. Manufacture year missing/invalid (Year of Mfg. 0001-01-01); used registration year 2019: 2026 − 2019 = 7.
- RTO code: UP78

## Extracted facts

| Field | Value | Page | Evidence | Confidence |
|---|---|---|---|---|
| insurer | Go Digit General Insurance Ltd. | 1 | Go Digit General Insurance Ltd. | high |
| previousInsurer | Go Digit General Insurance Limited | 2 | Go Digit General Insurance Limited | high |
| businessTypeStated | — |  |  |  |
| policyType | satp | 1 | Digit Private Car Liability Only Policy | high |
| make | HYUNDAI | 1 | HYUNDAI | high |
| model | SANTRO | 1 | SANTRO NEW/1.1MT CORPORATE | high |
| variant | NEW/1.1MT CORPORATE | 1 | SANTRO NEW/1.1MT CORPORATE | high |
| fuel | petrol | 1 | Fuel Type Petrol | high |
| registrationNumber | UP78FZ1372 | 1 | UP78FZ1372 | high |
| rtoLocation | Kanpur | 1 | Kanpur | high |
| rtoState | UTTAR PRADESH | 1 | UTTAR PRADESH | high |
| cc | 1086 | 1 | Cubic Capacity 1086 CC | high |
| manufactureYear | — | 1 | Year of Mfg. 0001-01-01 |  |
| registrationDate | 2019 | 1 | Year of Regn. 2019 | high |
| policyStartDate | 2026-03-25 | 1 | 25-Mar-2026 00:00:01 | high |
| policyEndDate | 2027-03-24 | 1 | 24-Mar-2027 23:59:59 | high |
| previousPolicyEndDate | 2026-03-24 | 2 | Previous Policy Expiry Date 24-Mar-2026 | high |
| ncbPercent | 0 |  |  | high |
| odPremium | — |  |  |  |
| tpPremium | 3416 | 2 | Basic Third-Party Liability () 3416.00 | high |
| netPremium | 3466 | 2 | Net Premium () 3466.00 | high |
| totalPremium | 4089.88 | 2 | Final Premium () 4089.88 | high |
| addOns |  | 1 | AddOn Cover AddOn Coverage Details UIN | high |
| cpaCoverIncluded | false | 3 | PA Owner Driver Declaration:The Policy has been issued without Compulsory Personal Accident Cover to Owner Driver on the basis of your declaration that you do not hold a valid Driving License | high |
