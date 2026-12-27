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

// Used only to convert charges typed in USD. Not a live rate.
export const REF_USD_BDT = 121.5;

export const DEFAULT_AMOUNT_EUR = 12131;

// A bank keeps its place on the board but can't be ranked once either limit is passed.
export const MAX_DAYS_SINCE_READ = 4;
export const MAX_SHEET_AGE_DAYS = 7;

// Readings that were wrong when they were collected. The files keep them, the site skips them.
// BRAC: a leftover October 2025 sheet was read as current from 15 to 27 December 2026.
export const BAD_READINGS = { BRAC: { sell: 143.3802 } };

export const HISTORY_DAYS = 10;
export const FORECAST_HISTORY_DAYS = 14;
export const FORECAST_AHEAD_DAYS = 7;
export const FORECAST_MIN_POINTS = 6;

// Student file charges and documents.
// estimated: true means the numbers are EuroCompass placeholders, not the bank's own.
// PRIME and BRAC come from the documents the branches supplied in November 2026.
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
  EBL: {
    estimated: true,
    charges: [
      charge("open", "Opening the file, once", 7000, "BDT"),
      charge("swift", "SWIFT message", 1100, "BDT"),
      charge("remit", "Remittance fee", 300, "BDT"),
      charge("mid", "Bank in the middle", 20, "EUR"),
    ],
    docs: GENERIC_DOCS,
  },
  CITY: {
    estimated: true,
    charges: [
      charge("open", "Opening the file, once", 7000, "BDT"),
      charge("swift", "SWIFT message", 1150, "BDT"),
      charge("remit", "Remittance fee", 300, "BDT"),
      charge("mid", "Bank in the middle", 20, "EUR"),
    ],
    docs: GENERIC_DOCS,
  },
};
