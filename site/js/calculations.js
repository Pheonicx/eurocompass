// Every sum on the site happens here. No DOM access, so it can be tested with node.
//
// Direction matters:
//   mode "student": you buy euros through a student file, at the bank's student rate. LOWEST is best.
//   mode "send": the same without a student file, at the bank's TT selling rate. LOWEST is best.
//   mode "back": you sell euros, so you get the bank's TT buying rate and the HIGHEST rate is best.

import {
  REF_USD_BDT, MAX_DAYS_SINCE_READ, MAX_SHEET_AGE_DAYS,
  FORECAST_HISTORY_DAYS, FORECAST_AHEAD_DAYS, FORECAST_MIN_POINTS,
} from "./config.js";

const DAY = 864e5;

export const rateFor = (bank, mode) => (mode === "back" ? bank.buy : mode === "student" ? studentRate(bank) : bank.sell);

// The collectors publish a student rate either as {rate} or as {buy, sell}.
// A bank that publishes none is counted at its normal rate; hasStudentRate tells the two apart.
export const hasStudentRate = (bank) => Boolean(bank.student?.rate ?? bank.student?.sell);
export function studentRate(bank) {
  return bank.student?.rate ?? bank.student?.sell ?? bank.sell;
}

// A bank's past rates for charts: [{date, value}], and whether they are its student rates.
// A bank without enough of those shows its normal rate. There is always at least one point.
export function pastRates(bank, history, mode) {
  const days = history[bank.key] ?? [], pick = (field) => days.filter((d) => d[field]).map((d) => ({ date: d.date, value: d[field] }));
  const student = mode === "student" && hasStudentRate(bank) ? pick("student") : [];
  if (forecast(student)) return { points: student, isStudent: true };
  const points = pick(mode === "back" ? "buy" : "sell");
  if (!points.length) points.push({ date: new Date(bank.readAt).toISOString().slice(0, 10), value: mode === "back" ? bank.buy : bank.sell });
  return { points, isStudent: false };
}

export function isOutOfDate(bank, now) {
  if (now - bank.readAt > MAX_DAYS_SINCE_READ * DAY) return true;
  return Boolean(bank.sheetDate) && now - bank.sheetDate > MAX_SHEET_AGE_DAYS * DAY;
}

// Fresh banks, best first, then the out-of-date ones.
export function rankBanks(banks, mode) {
  const by = mode === "back" ? (a, b) => b.buy - a.buy : (a, b) => rateFor(a, mode) - rateFor(b, mode);
  return [...banks].sort((a, b) => a.outOfDate - b.outOfDate || by(a, b));
}

export function chargeInBDT(charge, rate, usd) {
  const amount = Number(charge.amount) || 0;
  if (charge.currency === "EUR") return amount * rate;
  if (charge.currency === "USD") return amount * (usd || REF_USD_BDT);
  return amount;
}

// Full taka cost of sending `eur`. vat = { percent, basis: "charges" | "transfer" }.
export function transferCost({ eur, rate, charges = [], vat = { percent: 0, basis: "charges" }, usd }) {
  const exchange = eur * rate;
  const flat = charges.reduce((sum, c) => sum + chargeInBDT(c, rate, usd), 0);
  const tax = ((Number(vat.percent) || 0) / 100) * (vat.basis === "transfer" ? exchange : flat);
  return { exchange, charges: flat, vat: tax, total: exchange + flat + tax };
}

const spreadOf = (values) => Math.max(...values) - Math.min(...values);

// How much picking the right bank matters today, compared with the last week.
// 50 = as usual, higher = banks are further apart than usual.
export function marketGap(banks, history, mode, days = 7) {
  const fresh = banks.filter((b) => !b.outOfDate);
  if (fresh.length < 2) return null;
  const today = spreadOf(fresh.map((b) => rateFor(b, mode)));
  const fieldOf = (b) => (mode === "back" ? "buy" : mode === "student" && hasStudentRate(b) ? "student" : "sell");
  const dates = [...new Set(fresh.flatMap((b) => (history[b.key] ?? []).map((d) => d.date)))].sort().slice(-days);
  // Only days when every fresh bank was read: a missing bank would fake a narrow gap.
  const past = dates
    .map((date) => fresh.map((b) => history[b.key].find((d) => d.date === date)?.[fieldOf(b)]))
    .filter((row) => row.every(Boolean))
    .map(spreadOf);
  // Nothing to compare with yet: two taka between banks fills the dial.
  if (!past.length) return { today, usual: null, daysCompared: 0, score: Math.max(5, Math.min(95, Math.round(today * 50))), level: "unknown" };
  const usual = past.reduce((a, b) => a + b, 0) / past.length;
  const ratio = usual ? (today - usual) / usual : 0;
  return {
    today, usual, daysCompared: past.length,
    score: Math.max(5, Math.min(95, Math.round(50 + ratio * 50))),
    level: ratio > 0.15 ? "wide" : ratio < -0.15 ? "narrow" : "usual",
  };
}

// Straight line through the last FORECAST_HISTORY_DAYS calendar days, with a rough 95% range.
// The range is the wider of two estimates: scatter around the line, and how far rates drift
// from day to day. Scatter alone is far too confident, because each day's rate follows the last.
// Returns null when there isn't enough history to draw one.
export function forecast(series) {
  if (!series.length) return null;
  const cutoff = Date.parse(series[series.length - 1].date) - FORECAST_HISTORY_DAYS * DAY;
  const recent = series.filter((d) => Date.parse(d.date) > cutoff);
  if (recent.length < FORECAST_MIN_POINTS) return null;
  const t0 = Date.parse(recent[0].date);
  const pts = recent.map((d) => ({ x: (Date.parse(d.date) - t0) / DAY, y: d.value }));
  const n = pts.length;
  const mx = pts.reduce((s, p) => s + p.x, 0) / n;
  const my = pts.reduce((s, p) => s + p.y, 0) / n;
  const sxx = pts.reduce((s, p) => s + (p.x - mx) ** 2, 0);
  const slope = sxx ? pts.reduce((s, p) => s + (p.x - mx) * (p.y - my), 0) / sxx : 0;
  const at = (x) => my + slope * (x - mx);
  const se = Math.sqrt(pts.reduce((s, p) => s + (p.y - at(p.x)) ** 2, 0) / Math.max(1, n - 2));
  // Typical daily move, after taking out the trend and allowing for gaps between readings.
  const steps = pts.slice(1).map((p, i) => (p.y - pts[i].y - slope * (p.x - pts[i].x)) / Math.sqrt(p.x - pts[i].x));
  const dailyMove = Math.sqrt(steps.reduce((s, d) => s + d * d, 0) / Math.max(1, steps.length - 1));
  const last = pts[n - 1];
  const points = Array.from({ length: FORECAST_AHEAD_DAYS }, (_, i) => {
    const x = last.x + i + 1;
    const scatter = se * Math.sqrt(1 + 1 / n + (sxx ? (x - mx) ** 2 / sxx : 0));
    const half = 2.2 * Math.max(scatter, dailyMove * Math.sqrt(i + 1));
    return { date: new Date(t0 + x * DAY).toISOString().slice(0, 10), value: at(x), low: at(x) - half, high: at(x) + half };
  });
  const end = points[points.length - 1];
  // Only call it a direction when today's rate falls outside the range at the end.
  const direction = last.y < end.low ? "up" : last.y > end.high ? "down" : "unclear";
  return { recent, points, slope, direction, change: end.value - last.y };
}
