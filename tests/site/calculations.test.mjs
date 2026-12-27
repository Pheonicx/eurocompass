import { parseAmount } from "../../site/js/format.js";
// Run with: node --test "tests/site/*.test.mjs"
import test from "node:test";
import assert from "node:assert/strict";
import { rankBanks, transferCost, isOutOfDate, marketGap, forecast, studentRate, hasStudentRate } from "../../site/js/calculations.js";
import { parseHistory, buildBanks, dropBadReadings } from "../../site/js/dataLoader.js";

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
test("the sheet link is the bank's PDF when we have it, and its rate page when we don't", () => {
  const h = { CITY: [{ date: "2026-12-26", time: "07:52:53", buy: 131.9, sell: 134.58 }] };
  const read = (banks) => buildBanks({ banks }, h, NOW)[0].missed;
  assert.equal(read([]), true); // failed this run: not the same as having no student rate
  assert.equal(read([{ bank: "CITY" }]), false);
  const kept = buildBanks({ banks: [], last_good: [{ bank: "CITY", rate_date: "2026-12-24", student: { rate: 134 } }] }, h, NOW)[0];
  assert.equal(kept.missed, false);
  assert.equal(kept.student.rate, 134);
  assert.equal(new Date(kept.sheetDate).toISOString().slice(0, 10), "2026-12-24"); // its own date, not today's
  const link = (source_url) => buildBanks({ banks: [{ bank: "CITY", source_url }] }, h, NOW)[0].sheetUrl;
  assert.equal(link("https://citybankplc.com/a.pdf"), "https://citybankplc.com/a.pdf");
  assert.equal(link(undefined), "https://www.citybankplc.com/exchange-rates");
  assert.equal(link("javascript:alert(1)"), "https://www.citybankplc.com/exchange-rates");
});
test("history keeps the last reading of each day and skips broken rows", () => {
  const h = parseHistory("Date,Time,Currency,Buy,Sell\n2026-12-25,08:00:00,EUR,1,2\n2026-12-25,20:00:00,EUR,3,4\n2026-12-26,08:00:00,EUR,x,5\n");
  assert.deepEqual(h, [{ date: "2026-12-25", time: "20:00:00", buy: 3, sell: 4 }]);
});
test("a bank missing from latest.json keeps its last good reading", () => {
  const banks = buildBanks({ banks: [] }, { CITY: [{ date: "2026-12-26", time: "07:52:53", buy: 131.9, sell: 134.58 }] }, NOW);
  assert.equal(banks[0].sell, 134.58);
  assert.equal(banks[0].outOfDate, false);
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
test("BRAC's wrong December readings are skipped, its real ones kept", () => {
  const days = [{ date: "2026-12-26", sell: 143.3802 }, { date: "2026-12-27", sell: 135.4858 }];
  assert.deepEqual(dropBadReadings("BRAC", days).map((d) => d.date), ["2026-12-27"]);
  assert.equal(dropBadReadings("CITY", days).length, 2);
});

test("amounts are read the way people type them", () => {
  const read = { "12,131": 12131, "12.131": 12131, "1.212.131": 1212131, "12.5": 12.5, "0.125": 0.125, "১২,১৩১": 12131, "৭০০০": 7000, "€500": 500, "": 0, abc: 0 };
  for (const [typed, value] of Object.entries(read)) assert.equal(parseAmount(typed), value, typed);
});
