// Loads the published rates and turns them into one list of banks.
//
// exports/latest.json only holds the banks that were read in the most recent run, so a bank
// that failed this hour would vanish. Its previous sheet is kept under "last_good", and the
// history files keep its last normal rate.

import { REPO_RAW, BANKS, BANK_PAGES, BAD_READINGS } from "./config.js";
import { isOutOfDate } from "./calculations.js";

async function get(path) {
  const res = await fetch(`${REPO_RAW}/${path}?_=${Date.now()}`);
  if (!res.ok) throw new Error(`${path} answered ${res.status}`);
  return res;
}

// One reading per day: the last one.
export function parseHistory(csv) {
  const byDate = new Map();
  for (const line of csv.trim().split(/\r?\n/).slice(1)) {
    const [date, time, , buy, sell] = line.split(",");
    if (Number(buy) > 0 && Number(sell) > 0) byDate.set(date, { date, time, buy: Number(buy), sell: Number(sell) });
  }
  return [...byDate.values()].sort((a, b) => (a.date < b.date ? -1 : 1));
}

export const dropBadReadings = (key, days) =>
  days.filter((d) => !BAD_READINGS[key] || d.sell !== BAD_READINGS[key].sell);

export function buildBanks(latest, history, now) {
  return Object.keys(BANKS).filter((key) => history[key]?.length).map((key) => {
    const last = history[key][history[key].length - 1];
    const published = [...latest.banks, ...(latest.last_good ?? [])].find((b) => b.bank === key);
    const bank = {
      key, name: BANKS[key], buy: last.buy, sell: last.sell,
      readAt: Date.parse(`${last.date}T${last.time}Z`),
      sheetDate: published?.rate_date ? Date.parse(`${published.rate_date}T06:00Z`) : null,
      student: published?.student ?? null,
      missed: !published, // no sheet on record, so only its last normal rate is known
      sheetUrl: /^https:\/\//.test(published?.source_url) ? published.source_url : BANK_PAGES[key],
    };
    bank.outOfDate = isOutOfDate(bank, now);
    return bank;
  });
}

export async function loadRates() {
  const latest = await (await get("exports/latest.json")).json();
  const history = {};
  // One missing history file must not take the page down.
  await Promise.all(Object.keys(BANKS).map(async (key) => {
    try { history[key] = dropBadReadings(key, parseHistory(await (await get(`history/${key}.csv`)).text())); }
    catch (err) { console.warn(`No history for ${key}`, err); history[key] = []; }
  }));
  const banks = buildBanks(latest, history, Date.now());
  if (!banks.length) throw new Error("No bank rates could be read");
  return { generatedAt: latest.generated_at, banks, history };
}
