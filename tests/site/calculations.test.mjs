// Run with: node --test "tests/site/*.test.mjs"
import test from "node:test";
import assert from "node:assert/strict";
import { rankBanks, transferCost, isOutOfDate, marketGap, forecast, pastRates, studentRate, hasStudentRate } from "../../site/js/calculations.js";
import { parseAmount } from "../../site/js/format.js";
import { REF_USD_BDT } from "../../site/js/config.js";
import { readRates } from "../../site/js/dataLoader.js";

const NOW = Date.parse("2026-12-26T15:00Z");
const bank = (key, buy, sell, extra = {}) => ({ key, name: key, buy, sell, readAt: NOW, sheetDate: null, outOfDate: false, student: null, ...extra });

test("sending money: the lowest selling rate is best", () => {
  const order = rankBanks([bank("EBL", 131, 135.88), bank("CITY", 131.9, 134.58), bank("PRIME", 132.1, 135.13)], "send");
  assert.deepEqual(order.map((b) => b.key), ["CITY", "PRIME", "EBL"]);
});
test("bringing euros back: the highest buying rate is best", () => {
  const order = rankBanks([bank("EBL", 131, 135.88), bank("SONALI", 132.6, 135.07)], "back");
  assert.equal(order[0].key, "SONALI");
});
test("an out-of-date bank never ranks first, however good its rate", () => {
  const order = rankBanks([bank("BRAC", 150, 100, { outOfDate: true }), bank("CITY", 131.9, 134.58)], "send");
  assert.equal(order[0].key, "CITY");
});
test("a year-old rate sheet is out of date even when it was read today", () => {
  assert.equal(isOutOfDate({ readAt: NOW, sheetDate: Date.parse("2025-10-30") }, NOW), true);
  assert.equal(isOutOfDate({ readAt: NOW, sheetDate: Date.parse("2026-12-24") }, NOW), false);
  assert.equal(isOutOfDate({ readAt: NOW - 5 * 864e5, sheetDate: null }, NOW), true);
});
test("euro charges are converted at the bank's rate, not added as taka", () => {
  const c = transferCost({ eur: 1000, rate: 135, charges: [{ amount: 6900, currency: "BDT" }, { amount: 20, currency: "EUR" }] });
  assert.equal(c.total, 135000 + 6900 + 2700);
});
test("flat euro charge does not grow with the amount sent", () => {
  const ch = [{ amount: 20, currency: "EUR" }];
  assert.equal(transferCost({ eur: 1000, rate: 135, charges: ch }).charges, transferCost({ eur: 9000, rate: 135, charges: ch }).charges);
});
test("VAT can apply to the charges or to the transfer", () => {
  const base = { eur: 1000, rate: 135, charges: [{ amount: 1000, currency: "BDT" }] };
  assert.equal(transferCost({ ...base, vat: { percent: 15, basis: "charges" } }).vat, 150);
  assert.equal(transferCost({ ...base, vat: { percent: 15, basis: "transfer" } }).vat, 20250);
});
test("student rate accepts both published shapes", () => {
  assert.equal(studentRate(bank("A", 1, 135, { student: { rate: 134 } })), 134);
  assert.equal(studentRate(bank("A", 1, 135, { student: { buy: 130, sell: 133 } })), 133);
  assert.equal(studentRate(bank("A", 1, 135)), 135);
});
test("student files rank by the student rate, and a bank without one keeps its normal rate", () => {
  // The banks' own sheets, 22 to 27 December 2026
  const banks = [bank("CITY", 132.1783, 134.8086, { student: { rate: 134.81 } }), bank("SONALI", 132.9513, 135.4244),
    bank("EBL", 131.24, 136.12, { student: { rate: 134.9258 } }), bank("BRAC", 131.52, 135.4858, { student: { rate: 134.3105 } })];
  assert.deepEqual(rankBanks(banks, "student").map((b) => b.key), ["BRAC", "CITY", "EBL", "SONALI"]);
  assert.deepEqual(rankBanks(banks, "send").map((b) => b.key), ["CITY", "SONALI", "BRAC", "EBL"]);
  assert.deepEqual(banks.map(hasStudentRate), [true, false, true, true]);
  assert.ok(Math.abs(marketGap(banks, {}, "student").today - 1.1139) < 1e-9);
});
const entry = (key, more = {}) => ({ bank: key, buy: 131.9, sell: 134.58, rate_date: "2026-12-26", read_at: "2026-12-26T14:00:00+00:00", ...more });
const published = (more) => readRates({ generated_at: "2026-12-26T14:00:00+00:00", banks: [], ...more }, NOW);
test("the sheet link is the bank's PDF when we have it, and its rate page when we don't", () => {
  const link = (source_url) => published({ banks: [entry("CITY", { source_url })] }).banks[0].sheetUrl;
  assert.equal(link("https://citybankplc.com/a.pdf"), "https://citybankplc.com/a.pdf");
  assert.equal(link(undefined), "https://www.citybankplc.com/exchange-rates");
  assert.equal(link("javascript:alert(1)"), "https://www.citybankplc.com/exchange-rates");
});
test("a bank that failed this time keeps its last sheet, with that sheet's own date", () => {
  const { banks } = published({ last_good: [entry("CITY", { rate_date: "2026-12-24", read_at: "2026-12-24T09:00:00+00:00", student: { rate: 134 } })] });
  assert.equal(banks[0].student.rate, 134);
  assert.equal(banks[0].late, true);
  assert.equal(new Date(banks[0].sheetDate).toISOString().slice(0, 10), "2026-12-24");
  assert.equal(new Date(banks[0].readAt).toISOString().slice(0, 10), "2026-12-24");
});
test("a bank without history still counts, and a bank without any rate is named as missing", () => {
  const r = published({ banks: [entry("BRAC"), entry("CITY", { sell: null })] });
  assert.deepEqual(r.banks.map((b) => b.key), ["BRAC"]);
  assert.deepEqual(r.missing, ["City Bank", "Sonali Bank", "Prime Bank", "EBL"]);
  assert.deepEqual(pastRates(r.banks[0], r.history, "send").points, [{ date: "2026-12-26", value: 134.58 }]);
});
test("an unreadable student rate isn't the same as having none", () => {
  const missed = (student) => published({ banks: [entry("CITY")], history: { CITY: [["2026-12-25", 131, 134, student]] } }).banks[0].missed;
  assert.equal(missed(134), true);
  assert.equal(missed(null), false);
});
test("charts use student rates once there are enough, and normal ones before that", () => {
  const days = (n) => Array.from({ length: 10 }, (_, i) => [`2026-12-${11 + i}`, 131, 135 + i / 10, i < n ? 134 : null]);
  const past = (n, mode, student = { rate: 134 }) => { const r = published({ banks: [entry("CITY", { student })], history: { CITY: days(n) } }); return pastRates(r.banks[0], r.history, mode); };
  assert.equal(past(10, "student").isStudent, true);
  assert.equal(past(10, "student").points[9].value, 134);
  assert.equal(past(2, "student").isStudent, false);
  assert.equal(past(10, "student", null).isStudent, false);
  assert.equal(past(10, "send").points[9].value, 135.9);
  assert.equal(past(10, "back").points[9].value, 131);
});
test("dollar costs use the banks' rate, or the fixed one when there is none", () => {
  const cost = (usd) => transferCost({ eur: 0, rate: 135, charges: [{ amount: 100, currency: "USD" }], usd }).total;
  assert.equal(cost(126), 12600);
  assert.equal(cost(null), 100 * REF_USD_BDT);
});
test("the usual gap at student rates compares student rates", () => {
  const day = (sell, student) => [{ date: "2026-12-26", buy: 1, sell, student }];
  const g = marketGap([bank("A", 1, 136, { student: { rate: 134 } }), bank("B", 1, 135)], { A: day(136, 134), B: day(135, null) }, "student");
  assert.equal(g.usual, 1); assert.equal(g.level, "usual");
});
test("market gap ignores out-of-date banks", () => {
  const d = (sell) => [{ date: "2026-12-26", buy: 1, sell }];
  const g = marketGap([bank("A", 1, 134), bank("B", 1, 135), bank("C", 1, 143, { outOfDate: true })], { A: d(134), B: d(135), C: d(143) }, "send");
  assert.equal(g.today, 1); assert.equal(g.level, "usual");
});
const days = (values) => values.map((value, i) => ({ date: new Date(Date.UTC(2026, 11, 1 + i)).toISOString().slice(0, 10), value }));
test("forecast: a steady climb is called up, a flat wobble is unclear, short history is refused", () => {
  assert.equal(forecast(days([1, 2, 3, 4, 5, 6, 7, 8])).direction, "up");
  assert.equal(forecast(days([5, 5.2, 4.9, 5.1, 5, 5.1, 4.9, 5])).direction, "unclear");
  assert.equal(forecast(days([1, 2, 3])), null);
});
test("forecast counts calendar days, so missing days don't bend the line", () => {
  const s = days([1, 2, 3, 4, 5, 6, 7, 8, 9]).filter((_, i) => i !== 4 && i !== 5);
  assert.ok(Math.abs(forecast(s).slope - 1) < 1e-9);
});
test("forecast ignores readings older than the calendar window", () => {
  const old = [{ date: "2026-11-01", value: 200 }, { date: "2026-11-02", value: 190 }];
  assert.equal(forecast([...old, ...days([5, 5, 5, 5, 5, 5, 5])]).slope, 0);
});
test("forecast doesn't call a direction on a drift no bigger than normal daily moves", () => {
  // City Bank selling rates, 13 to 24 December 2026
  const city = days([135.3892, 135.4267, 134.8142, 134.8142, 134.0893, 134.0893, 134.0893, 133.9375, 134.3772, 134.497, 134.6134, 134.5758]);
  assert.equal(forecast(city).direction, "unclear");
});
test("amounts are read the way people type them", () => {
  const read = { "12,131": 12131, "12.131": 12131, "1.212.131": 1212131, "12.5": 12.5, "0.125": 0.125, "১২,১৩১": 12131, "৭০০০": 7000, "€500": 500, "": 0, abc: 0 };
  for (const [typed, value] of Object.entries(read)) assert.equal(parseAmount(typed), value, typed);
});
