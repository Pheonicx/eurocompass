// Shared constants for the site. Bank facts live here and nowhere else.

export const REPO_RAW = "https://raw.githubusercontent.com/Pheonicx/eurocompass/main";

export const BANKS = {
  CITY: "City Bank",
  SONALI: "Sonali Bank",
  PRIME: "Prime Bank",
  EBL: "EBL",
  BRAC: "BRAC Bank",
};

// Each bank's own rate page, used when we don't have a direct link to the sheet.
export const BANK_PAGES = {
  CITY: "https://www.citybankplc.com/exchange-rates",
  SONALI: "https://www.sonalibank.com.bd/",
  PRIME: "https://www.primebank.com.bd/exchange-rate",
  EBL: "https://www.ebl.com.bd/forexrate",
  BRAC: "https://www.bracbank.com/en/treasury/foreign-exchange",
};

// Taka per dollar, used only when no bank's dollar rate could be read (December 2026).
export const REF_USD_BDT = 125.45;

export const DEFAULT_AMOUNT_EUR = 12131;

// A bank keeps its place on the board but can't be ranked once either limit is passed.
export const MAX_DAYS_SINCE_READ = 4;
export const MAX_SHEET_AGE_DAYS = 7;

export const HISTORY_DAYS = 10;
export const FORECAST_HISTORY_DAYS = 14;
export const FORECAST_AHEAD_DAYS = 7;
export const FORECAST_MIN_POINTS = 6;

// Student file charges and documents.
// estimated: true means at least one number is a EuroCompass placeholder, not the bank's own.
// incomplete: true means the bank doesn't publish every charge, so its total is too low.
// checked is the month the charges were last compared with the bank's own document. The morning report
// asks for a new check once it is CHECK_CHARGES_DAYS old.
// caution is shown above the receipt and says what is not from the bank.
// PRIME and BRAC come from the documents the branches supplied in November 2026.
// EBL, CITY and SONALI come from published schedules, checked 27 December 2026. Amounts include
// 15% VAT where the schedule says VAT is added. Remittance fees are the tier for over ৳10 lakh.
export const CHECK_CHARGES_DAYS = 90;
const GENERIC_DOCS = [
  ["letter", "Admission letter"],
  ["home", "Proof of living costs"],
  ["refund", "The university's refund policy"],
  ["cert", "Educational certificates"],
  ["passport", "Student ID or visa"],
  ["photo", "Photographs"],
  ["receipt", "Proof of payment"],
];

const charge = (id, label, amount, currency, note = "") => ({ id, label, amount, currency, note });

export const STUDENT_FILE = {
  PRIME: {
    checked: "2026-11",
    contact: { label: "gsn@primebank.com.bd", href: "mailto:gsn@primebank.com.bd" },
    charges: [
      charge("open", "Opening the file, once", 6900, "BDT", "includes ৳900 VAT"),
      charge("swift", "SWIFT message", 1150, "BDT"),
      charge("remit", "Remittance fee", 345, "BDT", "bank quotes ৳115 to ৳575"),
      charge("mid", "Bank in the middle", 22, "EUR", "bank quotes €17 to €27"),
    ],
    docs: [
      ["letter", "Admission letter showing yearly tuition and programme structure"],
      ["home", "Proof of rent, food and living costs"],
      ["refund", "The university's refund policy"],
      ["cert", "Educational certificates"],
      ["passport", "Visa, if you already have one"],
      ["photo", "One photo of you and one of your financier"],
      ["receipt", "Latest results, progression copies and payment vouchers"],
    ],
  },
  BRAC: {
    checked: "2026-11",
    contact: { label: "bracbank.com", href: "https://www.bracbank.com" },
    charges: [
      charge("open", "Opening the file, once", 8625, "BDT", "includes ৳575 VAT"),
      charge("mid", "Bank in the middle", 60, "EUR", "flat charge"),
    ],
    docs: [
      ["letter", "Offer letter from the university"],
      ["refund", "The university's refund policy"],
      ["invoice", "Invoice or cost breakdown"],
      ["cert", "All educational certificates"],
      ["passport", "Copy of your passport"],
      ["photo", "One photo of you"],
    ],
  },
  // https://ebl.com.bd/assets/home/schedule/Retail-SOC-1st-Nov-2026.pdf (page numbered 10, from 1 November 2026)
  // https://www.ebl.com.bd/student-banking/EBL-Student-File-Services (৳8,625 with VAT)
  // The schedule also has a ৳5,000 + VAT opening offer that ends on 31 December 2026, not used here.
  EBL: {
    checked: "2026-12",
    estimated: true,
    caution: "EBL charges its actual cost for the SWIFT message and the bank in the middle, so those two are our estimates. The document list is a general one. Ask the branch about both.",
    contact: { label: "EBL student file page", href: "https://www.ebl.com.bd/student-banking/EBL-Student-File-Services" },
    charges: [
      charge("open", "Opening the file, once", 8625, "BDT", "includes ৳1,125 VAT"),
      charge("swift", "SWIFT message", 1100, "BDT", "our estimate"),
      charge("remit", "Remittance fee", 575, "BDT", "includes ৳75 VAT, less for ৳10 lakh or under"),
      charge("mid", "Bank in the middle", 20, "EUR", "our estimate"),
    ],
    docs: GENERIC_DOCS,
  },
  // https://citybankplc.com/uploads/files/reports/fees-and-charges/17826409678096821.pdf
  // (pages 11, 13 and 16, from 1 July 2026). "mid" is its nostro charge for student banking.
  CITY: {
    checked: "2026-12",
    caution: "These charges are from City Bank's July 2026 schedule, which says other banks' charges may be added on top. The document list is a general one, so check it with the branch.",
    charges: [
      charge("open", "Opening the file, once", 9200, "BDT", "includes ৳1,200 VAT"),
      charge("swift", "SWIFT message", 920, "BDT", "includes ৳120 VAT"),
      charge("remit", "Remittance fee", 575, "BDT", "includes ৳75 VAT, less for ৳10 lakh or under"),
      charge("mid", "Bank in the middle", 4600, "BDT", "includes ৳600 VAT, ৳3,450 for €12,000 or under"),
    ],
    docs: GENERIC_DOCS,
  },
  // https://www.sonalibank.com.bd/PDF_file/schedule_of_charges/foreign_exchange_tran/schedule_of_charges_foreign_2021.pdf
  // (section C.02, circular 42 of 18 November 2021, still linked from the bank's home page).
  // It gives no VAT rate and no charge for the bank in the middle.
  SONALI: {
    checked: "2026-12",
    incomplete: true,
    caution: "Sonali Bank's published charges are from November 2021. They leave out VAT and the bank in the middle, so the real total will be higher. The document list is a general one. Ask the branch.",
    contact: { label: "Sonali Bank student file portal", href: "https://studentfile.sonalibank.com.bd/studentfile/" },
    charges: [
      charge("open", "Opening the file, once", 3000, "BDT", "before any VAT"),
      charge("swift", "SWIFT message", 1000, "BDT", "before any VAT"),
      charge("remit", "Remittance fee", 500, "BDT", "before any VAT, less for ৳10 lakh or under"),
      charge("mid", "Bank in the middle", 0, "EUR", "not published, ask the branch"),
    ],
    docs: GENERIC_DOCS,
  },
};
