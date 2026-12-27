import { DEFAULT_AMOUNT_EUR, HISTORY_DAYS } from "./config.js";
import { loadRates } from "./dataLoader.js";
import { isOutOfDate, rankBanks, rateFor, marketGap, forecast } from "./calculations.js";
import { taka, euro, day, dayOf, clock, parseAmount, chips, store } from "./format.js";
import { drawHistory, drawForecast } from "./charts.js";
import { renderStudent, wireStudent } from "./student.js";
import { wireScenery } from "./scenery.js";

const $ = (id) => document.getElementById(id);
const COIN = '<em></em><img src="assets/coin.webp" alt="">';
const ui = { mode: "send", historyBank: null, aheadBank: null, boardSeen: false, drawn: {} };
let data = null;

const amount = () => parseAmount($("amt").value);
const seriesFor = (key) => data.history[key].map((d) => ({ date: d.date, value: ui.mode === "send" ? d.sell : d.buy }));
// Redraw a chart only when what it shows has changed, so typing doesn't restart its animation.
const changed = (name, key) => ui.drawn[name] !== key && ((ui.drawn[name] = key), true);

function renderHero(ranked) {
  const fresh = ranked.filter((b) => !b.outOfDate), best = fresh[0], worst = fresh[fresh.length - 1], eur = amount(), send = ui.mode === "send";
  $("amtl").textContent = send ? "I need to send" : "I'm bringing back";
  const when = `updated ${day(data.generatedAt)} at ${clock(data.generatedAt)}, Dhaka time.`;
  $("fine").textContent = `Exchange only, before bank charges. ${data.saved ? "Saved copy of rates" : "Rates"} ${when}`;
  $("stampt").textContent = `Rates updated ${day(data.generatedAt, { day: "numeric", month: "long", year: "numeric" })}.`;
  if (!best) {
    $("ghost").textContent = $("save").textContent = ""; $("tot").textContent = "৳?";
    $("now").textContent = "Every rate sheet we have is out of date.";
    $("win").textContent = "We can't recommend a bank until a newer sheet arrives.";
    return;
  }
  const rate = rateFor(best, ui.mode), gap = Math.abs(rateFor(worst, ui.mode) - rate) * eur;
  $("ghost").textContent = rate.toFixed(2);
  $("now").innerHTML = `<span class="hl">${best.name}</span> ${send ? "is cheapest" : "pays most"} at <b>${taka(rate, 2)}</b> a euro`;
  $("win").innerHTML = send ? `At <strong>${best.name}</strong> that costs` : `<strong>${best.name}</strong> would pay you`;
  $("tot").textContent = taka(Math.round(eur * rate));
  $("tot").classList.toggle("long", $("tot").textContent.length > 12);
  $("save").textContent = !eur ? "Type an amount to compare" : fresh.length > 1 ? `${taka(Math.round(gap))} ${send ? "less" : "more"} than ${worst.name}` : "";
}

function renderBoard(ranked) {
  const fresh = ranked.filter((b) => !b.outOfDate), eur = amount(), send = ui.mode === "send", rows = $("rows");
  const top = fresh[0] ? rateFor(fresh[0], ui.mode) : 0, range = fresh[0] ? Math.abs(rateFor(fresh[fresh.length - 1], ui.mode) - top) || 1 : 1;
  $("rh").textContent = send ? "lowest wins" : "highest wins";
  $("ax").innerHTML = send ? "<span>cheapest</span><span>dearest</span>" : "<span>pays most</span><span>pays least</span>";
  $("axe").textContent = `On ${euro(eur)}`;
  if (rows.children.length !== ranked.length) {
    rows.innerHTML = ranked.map(() => `<div class="row"><div class="rk"></div><div class="nm"></div><div class="track" style="--x:0">${COIN}</div><div class="rt"></div><div class="ex"></div></div>`).join("");
  }
  ranked.forEach((b, i) => {
    const row = rows.children[i], [rank, name, track, rate, extra] = row.children;
    row.className = "row" + (b.outOfDate ? " old" : i ? "" : " best");
    rank.textContent = b.outOfDate ? "" : i + 1;
    name.innerHTML = `${b.name}<small>${b.outOfDate && b.sheetDate ? "sheet dated " + day(b.sheetDate, { day: "numeric", month: "short", year: "numeric" }) : "read " + day(b.readAt)}</small>`;
    rate.textContent = taka(rateFor(b, ui.mode), 2);
    track.classList.toggle("no", b.outOfDate);
    if (b.outOfDate) {
      track.innerHTML = '<span class="stamp" style="margin-top:4px">OUT OF DATE</span>';
      extra.textContent = "not ranked";
      return;
    }
    if (!track.querySelector("em")) track.innerHTML = COIN;
    const gap = Math.abs(rateFor(b, ui.mode) - top);
    track.dataset.x = gap / range;
    if (ui.boardSeen) track.style.setProperty("--x", track.dataset.x);
    extra.innerHTML = i ? `<b>${taka(Math.round(gap * eur))}</b> ${send ? "more" : "less"} <span>than ${fresh[0].name}</span>` : `<b>${send ? "cheapest" : "pays most"}</b>`;
  });
}

function renderHistory(ranked) {
  ui.historyBank ??= ranked[0].key;
  const bank = ranked.find((b) => b.key === ui.historyBank), points = seriesFor(bank.key).slice(-HISTORY_DAYS), v = points.map((p) => p.value);
  if (changed("history", bank.key + ui.mode + data.generatedAt + $("chart").clientWidth)) {
    chips($("hb"), ranked, bank.key, (key) => { ui.historyBank = key; render(); });
    drawHistory($("chart"), points, v.indexOf(ui.mode === "send" ? Math.min(...v) : Math.max(...v)));
    $("chart").setAttribute("aria-label", `${bank.name}, taka per euro: ` + points.map((p) => `${dayOf(p.date)} ${p.value.toFixed(2)}`).join(", "));
  }
  const diff = v[v.length - 1] - v[0], size = Math.abs(diff);
  $("say").textContent = bank.outOfDate ? `${bank.name}'s sheet is out of date, so don't read anything into this line.`
    : size < 0.005 ? `${bank.name} ended the period exactly where it started.`
    : `A euro at ${bank.name} is ${taka(size, 2)} ${diff < 0 ? "cheaper" : "dearer"} than it was on ${dayOf(points[0].date)}. On ${euro(amount())} that's ${taka(Math.round(size * amount()))}.`;
}

function renderAhead(ranked) {
  const fresh = ranked.filter((b) => !b.outOfDate), send = ui.mode === "send";
  if (!fresh.length) { $("ahead").innerHTML = ""; $("verdict").textContent = "We need a fresh rate sheet before looking ahead."; return; }
  if (!fresh.some((b) => b.key === ui.aheadBank)) ui.aheadBank = fresh[0].key;
  const bank = fresh.find((b) => b.key === ui.aheadBank), f = forecast(seriesFor(bank.key));
  if (changed("ahead", bank.key + ui.mode + data.generatedAt + $("ahead").clientWidth)) {
    chips($("fb"), fresh, bank.key, (key) => { ui.aheadBank = key; render(); });
    if (f) drawForecast($("ahead"), f); else $("ahead").innerHTML = "";
  }
  if (!f) { $("verdict").textContent = `Not enough history at ${bank.name} to look ahead yet.`; return; }
  const end = f.points[f.points.length - 1], money = taka(Math.round(Math.abs(f.change) * amount()));
  $("ahead").setAttribute("aria-label", `${bank.name}: ${f.recent[f.recent.length - 1].value.toFixed(2)} now, about ${end.value.toFixed(2)} by ${dayOf(end.date)}, likely between ${end.low.toFixed(2)} and ${end.high.toFixed(2)}`);
  const waitingHelps = send ? f.direction === "down" : f.direction === "up";
  $("verdict").textContent = f.direction === "unclear"
    ? `No clear direction at ${bank.name}. By ${dayOf(end.date)} it could be anywhere from ${taka(end.low, 2)} to ${taka(end.high, 2)}, so pick the day that suits you.`
    : `${bank.name} has been ${f.direction === "up" ? "climbing" : "falling"}. If that carries on, waiting until ${dayOf(end.date)} could ${waitingHelps ? "save" : "cost"} you about ${money}. Rates often break a run like this, so treat it as a hint.`;
}

function renderGap() {
  const g = marketGap(data.banks, data.history, ui.mode), fresh = data.banks.filter((b) => !b.outOfDate).length;
  $("fresh").textContent = `${fresh} of ${data.banks.length} banks have an up-to-date sheet.`;
  if (!g) { $("gap").textContent = "We need at least two up-to-date banks to tell."; return; }
  const worth = taka(Math.round(g.today * amount()));
  $("needle").style.transform = `rotate(${(g.score - 50) * 1.7}deg)`;
  const compared = g.usual === null ? "" : g.level === "wide" ? ` That gap is wider than the past week's ${taka(g.usual, 2)}, so comparing pays off more than usual.`
    : g.level === "narrow" ? ` That gap is narrower than the past week's ${taka(g.usual, 2)}, so the choice matters less than usual.` : ` That's about the same as the past week.`;
  $("gap").textContent = `Best and worst bank are ${taka(g.today, 2)} apart, worth ${worth} on ${euro(amount())}.${compared}`;
  $("dial").setAttribute("aria-label", `Gap between banks: ${g.level === "usual" ? "about as usual" : g.level + "r than usual"}`);
}

function render() {
  if (!data) return;
  const ranked = rankBanks(data.banks, ui.mode);
  renderHero(ranked); renderBoard(ranked); renderHistory(ranked); renderAhead(ranked); renderGap();
  renderStudent(data.banks, amount());
}

function wire() {
  $("amt").value = DEFAULT_AMOUNT_EUR.toLocaleString("en-IN");
  $("amt").addEventListener("input", render);
  $("amt").addEventListener("blur", (e) => { e.target.value = amount().toLocaleString("en-IN"); });
  document.querySelector(".tabs").addEventListener("click", ({ target }) => {
    if (!target.dataset.mode) return;
    ui.mode = target.dataset.mode;
    document.querySelectorAll(".tabs button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.mode === ui.mode));
    render();
  });
  // Coins roll the first time the board comes into view.
  new IntersectionObserver((entries, observer) => {
    if (!entries[0].isIntersecting || !data) return;
    ui.boardSeen = true; observer.disconnect();
    document.querySelectorAll(".track[data-x]").forEach((t, i) => setTimeout(() => t.style.setProperty("--x", t.dataset.x), i * 110));
  }, { threshold: [0, 0.2, 0.4, 0.6, 0.8] }).observe($("rows"));
  // Charts are drawn to fit, so redraw them when the width changes (turning the phone).
  let width = innerWidth;
  addEventListener("resize", () => { if (innerWidth !== width) { width = innerWidth; render(); } });
  wireStudent(); wireScenery();
}

async function start() {
  wire();
  try {
    data = await loadRates();
    store.set("rates", data);
  } catch (err) {
    console.error(err);
    const saved = store.get("rates", null);
    if (!saved) {
      $("now").innerHTML = '<span class="oops" style="display:block">We couldn\'t load the rates. Check your connection, then <a href="">try again</a>.</span>';
      $("tot").textContent = "৳?";
      return;
    }
    // A saved copy ages: judge it by today, not by the day it was saved.
    const banks = saved.banks.map((b) => ({ ...b, outOfDate: isOutOfDate(b, Date.now()) }));
    data = { ...saved, banks, saved: true };
  }
  $("calc").classList.remove("busy");
  render();
}
start();
