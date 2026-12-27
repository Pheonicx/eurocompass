// Loads the published rates and turns them into one list of banks.
//
// Everything is in exports/latest.json, so the page never has half of it. "banks" holds the banks
// read in the most recent run. A bank that failed then is kept under "last_good" with the date of
// its last sheet. "history" holds the last weeks: [date, buy, sell, student rate or null].

import { REPO_RAW, BANKS, BANK_PAGES } from "./config.js";
import { isOutOfDate } from "./calculations.js";

const days = (rows) => (rows ?? []).map(([date, buy, sell, student]) => ({ date, buy, sell, student: student ?? null }));

export function readRates(latest, now) {
  const history = {}, banks = [], missing = [];
  for (const key of Object.keys(BANKS)) {
    history[key] = days(latest.history?.[key]);
    const isThis = (b) => b.bank === key && b.buy > 0 && b.sell > 0;
    const readNow = latest.banks.find(isThis), entry = readNow ?? latest.last_good?.find(isThis);
    if (!entry) { missing.push(BANKS[key]); continue; }
    const lastDay = history[key].at(-1)?.date ?? entry.rate_date;
    const bank = {
      key, name: BANKS[key], buy: entry.buy, sell: entry.sell,
      readAt: Date.parse(entry.read_at ?? (readNow || !lastDay ? latest.generated_at : `${lastDay}T06:00Z`)),
      sheetDate: entry.rate_date ? Date.parse(`${entry.rate_date}T06:00Z`) : null,
      student: entry.student ?? null,
      // It usually has a student rate, so today's was probably there but unreadable.
      missed: !entry.student && history[key].some((d) => d.student),
      late: !readNow,
      sheetUrl: /^https:\/\//.test(entry.source_url) ? entry.source_url : BANK_PAGES[key],
    };
    bank.outOfDate = isOutOfDate(bank, now);
    banks.push(bank);
  }
  return { generatedAt: latest.generated_at, banks, history, missing, usd: latest.usd?.sell ?? null };
}

export async function loadRates() {
  const res = await fetch(`${REPO_RAW}/exports/latest.json?_=${Date.now()}`);
  if (!res.ok) throw new Error(`The rates answered ${res.status}`);
  const rates = readRates(await res.json(), Date.now());
  if (!rates.banks.length) throw new Error("No bank rates could be read");
  return rates;
}
