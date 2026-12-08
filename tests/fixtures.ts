/**
 * Policy facts transcribed by hand from the four sample PDFs (page numbers are PDF pages).
 * They feed the deterministic engine in tests so rating logic is tested without an LLM.
 */
import type { Fact, PolicyFacts } from "@/lib/types";

export const f = <T>(value: T | null, page: number | null = null, evidence: string | null = null): Fact<T> => ({ value, page, evidence, confidence: "high" });
const nil = <T>(): Fact<T> => ({ value: null, page: null, evidence: null });

export function blankFacts(): PolicyFacts {
  return {
    insurer: nil(), previousInsurer: nil(), businessTypeStated: nil(), policyType: nil(), make: nil(), model: nil(), variant: nil(),
    fuel: nil(), registrationNumber: nil(), rtoLocation: nil(), rtoState: nil(), cc: nil(), manufactureYear: nil(), registrationDate: nil(),
    policyStartDate: nil(), policyEndDate: nil(), previousPolicyEndDate: nil(), ncbPercent: nil(), odPremium: nil(), tpPremium: nil(),
    netPremium: nil(), totalPremium: nil(), addOns: nil(), cpaCoverIncluded: nil(), conflicts: [],
  };
}

export const hdfcFacts = (): PolicyFacts => ({
  ...blankFacts(),
  insurer: f("HDFC ERGO General Insurance Company Limited", 1, "HDFC ERGO General Insurance Company Limited"),
  previousInsurer: f("TATA AIG GENERAL INSURANCE CO.LTD.", 1, "29/03/2025 to 28/03/2026 of TATA AIG GENERAL INSURANCE CO.LTD."),
  policyType: f("comprehensive", 1, "PRIVATE CAR COMPREHENSIVE POLICY"),
  make: f("MAHINDRA", 1, "Make MAHINDRA"),
  model: f("BOLERO NEO-N10 (R)", 1, "Model BOLERO NEO-N10 (R)"),
  fuel: nil(), // not printed anywhere on the HDFC policy
  registrationNumber: f("HR-26-FB-8239", 1, "Registration No HR-26-FB-8239"),
  rtoLocation: f("GURGAON", 1, "RTO GURGAON"),
  rtoState: f("Haryana", 1, "HARYANA 122002"),
  cc: f(1493, 1, "Cubic Capacity /Watts 1493"),
  manufactureYear: f(2023, 1, "Year of Manufacture 2023"),
  policyStartDate: f("2026-03-29", 1, "From 29/03/2026 00:01 hrs"),
  policyEndDate: f("2027-03-28", 1, "To 28/03/2027 Midnight"),
  ncbPercent: f(25, 1, "NCB 25%"),
  odPremium: f(8053, 1, "Net Own Damage Premium (a) 8053"),
  tpPremium: f(3816, 1, "Net Liability Premium (b) 3816"),
  netPremium: f(11869, 1, "Total Package Premium (a+b) 11869"),
  totalPremium: f(14005, 1, "Total Premium 14005"),
  addOns: f(["Zero Depreciation", "Engine and Gear box Protection", "Cost of Consumables", "Return to Invoice", "Emergency Assistance Wider", "Loss of Personal Belonging", "Enhanced Roadside Assistance"], 1, "Add on Coverages"),
  cpaCoverIncluded: nil(),
  conflicts: [{ field: "ncbPercent", values: [{ value: "35", page: 1, evidence: "Less: No Claim Bonus (35%) 852" }, { value: "25", page: 1, evidence: "NCB 25%" }] }],
});

export const goDigitFacts = (): PolicyFacts => ({
  ...blankFacts(),
  insurer: f("Go Digit General Insurance Ltd.", 1, "Go Digit General Insurance Ltd."),
  policyType: f("satp", 1, "Digit Private Car Liability Only Policy"),
  make: f("HYUNDAI", 1, "Make HYUNDAI"),
  model: f("SANTRO NEW", 1, "SANTRO NEW/1.1MT CORPORATE"),
  fuel: f("petrol", 1, "Fuel Type Petrol"),
  registrationNumber: f("UP78FZ1372", 1, "Vehicle Registration No. UP78FZ1372"),
  rtoLocation: f("Kanpur Nagar", 1, "RTO Location Kanpur Nagar,UTTAR PRADESH"),
  rtoState: f("Uttar Pradesh", 1, "UTTAR PRADESH"),
  cc: f(1086, 1, "Cubic Capacity 1086 CC"),
  manufactureYear: { value: null, page: 1, evidence: "Year of Mfg. 0001-01-01", confidence: "low" },
  registrationDate: f("2019", 1, "Year of Regn. 2019"),
  policyStartDate: f("2026-03-25", 1, "From 25-Mar-2026"),
  policyEndDate: f("2027-03-24", 1, "To 24-Mar-2027"),
});

export const relianceFacts = (): PolicyFacts => ({
  ...blankFacts(),
  insurer: f("Reliance General Insurance Company Limited", 2, "Reliance General Insurance Company Limited"),
  previousInsurer: f("Reliance General Insurance Company Ltd.", 13, "Full Name of previous insurer Reliance General Insurance Company Ltd."),
  businessTypeStated: f("Renewal of Policy", 9, "This Proposal is for: Renewal of Policy"),
  policyType: f("comprehensive", 2, "Reliance Private Car Package Policy- Schedule"),
  make: f("RENAULT", 2, "RENAULT KWID 1.0 RXT O"),
  model: f("KWID", 2, "RENAULT KWID 1.0 RXT O"),
  variant: f("1.0 RXT O", 2, "RENAULT KWID 1.0 RXT O"),
  fuel: { value: "petrol", page: 2, evidence: "RENAULT KWID 1.0 RXT O (fuel not printed; inferred from model/variant)", confidence: "medium" },
  registrationNumber: f("UP16CS5830", 2, "Registration No. UP16CS5830"),
  rtoLocation: f("Noida", 2, "RTO Location UTTAR PRADESH - Noida"),
  rtoState: f("Uttar Pradesh", 2, "UTTAR PRADESH - Noida"),
  cc: f(999, 2, "CC / HP 999"),
  manufactureYear: f(2020, 2, "Mfg. Month & Year OCT-2020"),
  policyStartDate: f("2025-12-23", 2, "From 00:00 Hrs on 23-Dec-2025"),
  policyEndDate: f("2026-12-22", 2, "to Midnight of 22-Dec-2026"),
  ncbPercent: f(25, 2, "Deduct 25 % for NCB"),
  odPremium: f(4714, 2, "TOTAL OWN DAMAGE PREMIUM 4,714.00"),
  tpPremium: f(2519, 2, "TOTAL LIABILITY PREMIUM 2,519.00"),
  netPremium: f(7233, 2, "TOTAL PACKAGE PREMIUM (Sec I + II + III) 7,233.00"),
  totalPremium: f(8535, 2, "TOTAL PREMIUM PAYABLE 8,535.00"),
  addOns: f(["Nil Depreciation", "Consumable Expenses", "Engine Protector", "Loss of Personal Belongings", "Key Protect cover", "Emergency Medical Assistance", "Assistance cover- 24/7 RSA"], 2, "Add on Cover/s Opted"),
  cpaCoverIncluded: f(true, 2, "Compulsory PA cover to Owner Driver 375.00"),
});

export const tataFacts = (): PolicyFacts => ({
  ...blankFacts(),
  insurer: f("TATA AIG GENERAL INSURANCE COMPANY LIMITED", 1, "TATA AIG GENERAL INSURANCE COMPANY LIMITED"),
  previousInsurer: f("TATA AIG GENERAL INSURANCE CO.LTD.", 11, "Name of the Insurer: TATA AIG GENERAL INSURANCE CO.LTD."),
  policyType: f("satp", 1, "Auto Secure - Liability Only Policy"),
  make: f("MARUTI", 4, "MARUTI / ZEN ESTILO / LXI CNG"),
  model: f("ZEN ESTILO", 4, "MARUTI / ZEN ESTILO / LXI CNG"),
  variant: f("LXI CNG", 4, "MARUTI / ZEN ESTILO / LXI CNG"),
  fuel: f("cng", 4, "Fuel Type CNG"),
  registrationNumber: f("DL 9C AB 2893", 4, "Registration No. DL 9C AB 2893"),
  rtoLocation: f("DELHI", 4, "RTO Location DELHI"),
  rtoState: f("Delhi", 4, "DELHI"),
  cc: f(998, 4, "CC/KW 998"),
  manufactureYear: f(2011, 4, "Mfg. Year 2011"),
  registrationDate: f("2011-11-02", 4, "Date of Registration 02/11/2011"),
  policyStartDate: f("2026-04-01", 1, "Third-Party Cover 01/04/2026 (00:00 Hrs)"),
  policyEndDate: f("2027-03-31", 1, "31/03/2027 (Midnight)"),
  previousPolicyEndDate: f("2024-08-30", 11, "Date of Expiry: 30/08/2024"),
  tpPremium: f(2154, 5, "Total Liability Premium (A) 2154"),
  netPremium: f(2154, 5, "Net Premium (B) 2154"),
  totalPremium: f(2542, 5, "Total Policy Premium 2542"),
  addOns: f([], 12, "Add-On Covers Opted:NA"),
});
