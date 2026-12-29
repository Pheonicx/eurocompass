import { DEFAULT_AMOUNT_EUR, HISTORY_DAYS } from "./config.js";
import { loadRates } from "./dataLoader.js";
import { isOutOfDate, rankBanks, rateFor, hasStudentRate, pastRates, marketGap, forecast } from "./calculations.js";
import { taka, euro, day, dayOf, clock, parseAmount, chips, store, sheetLink, listOf } from "./format.js";
import { drawHistory, drawForecast } from "./charts.js";
import { renderStudent, wireStudent } from "./student.js";
import { vessel } from "./art.js";

const $ = (id) => document.getElementById(id);
const ui = { mode: "send", kind: store.get("kind", "student"), historyBank: null, aheadBank: null, boardSeen: false, drawn: {}, signs: {} };
let data = null, station = null, scenes = null;
// The owner's private page. Its buttons only show on a device where it is open (see khata/khata.js).
if (store.get("khata", 0)) document.querySelectorAll(".mine").forEach((a) => { a.hidden = false; });

// Which of a bank's rates is being compared: "student", "send" (normal) or "back".
const rateKind = () => (ui.mode === "back" ? "back" : ui.kind === "normal" ? "send" : "student");
const kindName = (bank) => (ui.mode === "back" ? "Normal buying rate" : rateKind() === "student" && hasStudentRate(bank) ? "Student rate" : "Normal rate");
const sheetDay = (bank) => (bank.sheetDate ? day(bank.sheetDate) : null);
const amount = () => parseAmount($("amt").value);
const pastOf = (bank) => pastRates(bank, data.history, rateKind());
const pastName = (isStudent) => (ui.mode === "back" ? "normal buying" : isStudent ? "student" : "normal");
// Redraw a chart only when what it shows has changed, so typing doesn't restart its animation.
const changed = (name, key) => ui.drawn[name] !== key && ((ui.drawn[name] = key), true);

function renderHero(ranked) {
  const fresh = ranked.filter((b) => !b.outOfDate), best = fresh[0], worst = fresh[fresh.length - 1], eur = amount(), send = ui.mode === "send";
  $("aim").textContent = send ? "Pay fewer taka" : "Get more taka";
  $("does").textContent = send ? "what your transfer to Germany will cost at each one" : "how much taka each one would pay for the euros you bring home";
  $("wh").textContent = send ? "Send now or wait?" : "Exchange now or wait?";
  $("amtl").textContent = send ? "I need to send" : "I'm bringing back";
  const when = `updated ${day(data.generatedAt)} at ${clock(data.generatedAt)}, Dhaka time.`;
  $("kind").hidden = !send;
  $("kind").querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.kind === (ui.kind === "normal" ? "normal" : "student")));
  const warnings = data.missing?.length ? [`We have no rates for ${listOf(data.missing)} right now, so this only compares the others.`] : [];
  $("fine").textContent = `${data.saved ? "Saved copy of rates" : "Rates"} ${when}`;
  $("stampt").textContent = `Rates updated ${day(data.generatedAt, { day: "numeric", month: "long", year: "numeric" })}.`;
  const warn = () => { $("older").hidden = !warnings.length; $("older").textContent = warnings.join(" "); };
  if (!best) {
    warn();
    $("save").textContent = $("cargo-t").textContent = $("cargo-e").textContent = $("pigt").textContent = ""; $("tot").textContent = "৳?";
    $("now").textContent = "Every rate sheet we have is out of date.";
    $("win").textContent = "We can't recommend a bank until a newer sheet arrives.";
    return;
  }
  const rate = rateFor(best, rateKind()), gap = Math.abs(rateFor(worst, rateKind()) - rate) * eur;
  $("fine").innerHTML = `${kindName(best)} from the bank's own sheet${sheetDay(best) ? " of " + sheetDay(best) : ""}, before bank charges.<br>${data.saved ? "Saved copy," : "We last looked"} ${day(data.generatedAt)} at ${clock(data.generatedAt)}, Dhaka time.`;
  // A cheap rate can simply be an old one, so say when the winner's sheet lags behind the others.
  const newest = Math.max(...fresh.map((b) => b.sheetDate ?? 0));
  if (best.sheetDate && newest - best.sheetDate >= 2 * 864e5) warnings.push(`${best.name}'s newest sheet is from ${sheetDay(best)}, older than the others. Ask for today's rate before you decide.`);
  warn();
  $("now").innerHTML = `<span class="hl">${sheetLink(best)}</span> ${send ? "is cheapest" : "pays most"} at <b>${taka(rate, 2)}</b> a euro<small>${send ? (rateKind() !== "student" ? "normal rate, without a student file" : hasStudentRate(best) ? "with a student file" : "normal rate, no student rate found") : "normal rate for euro coming in"}</small>`;
  $("win").innerHTML = send ? `At <strong>${sheetLink(best)}</strong> that costs` : `<strong>${sheetLink(best)}</strong> would pay you`;
  $("tot").textContent = taka(Math.round(eur * rate));
  $("tot").classList.toggle("long", $("tot").textContent.length > 12);
  // The paper boat carries the money: taka on the Bangladeshi side, euro on the German side.
  $("cargo-t").textContent = taka(Math.round(eur * rate)); $("cargo-e").textContent = euro(eur);
  document.querySelector(".sail").style.setProperty("--load", Math.min(1, Math.log10(eur + 1) / 6).toFixed(2));
  document.documentElement.dataset.mode = ui.mode;
  $("pigt").textContent = fresh.length > 1 && Math.round(gap) ? `${taka(Math.round(gap))} stays in the pig when you pick ${best.name} over ${worst.name}.` : "";
  $("save").textContent = !eur ? "Type an amount to compare" : fresh.length < 2 ? "" : !Math.round(gap) ? "About the same at every bank" : `${taka(Math.round(gap))} ${send ? "less" : "more"} than ${worst.name}`;
}

function renderBoard(ranked) {
  const fresh = ranked.filter((b) => !b.outOfDate), eur = amount(), send = ui.mode === "send", rows = $("rows");
  const top = fresh[0] ? rateFor(fresh[0], rateKind()) : 0, range = fresh[0] ? Math.abs(rateFor(fresh[fresh.length - 1], rateKind()) - top) || 1 : 1;
  $("rh").textContent = !fresh.length ? "Nobody is racing until a newer rate sheet arrives."
    : send ? `Every boat is headed for Germany. The cheaper the bank's euro, the further ahead it gets, and ${fresh[0].name} is in front.`
    : `Every boat is headed home to Bangladesh. The more taka a bank pays for your euro, the further ahead it gets, and ${fresh[0].name} is in front.`;
  $("tip").textContent = `Tap a bank's name to open its official rate sheet, and look for EUR ${!send ? 'under "TT clean", on the buying side' : rateKind() === "student" ? 'under "student files" (at Sonali, "TT" selling)' : 'under "TT", on the selling side'}.`;
  ui.fleet = fresh.map((b) => ({ key: b.key, name: b.name, rate: rateFor(b, rateKind()) }));
  const changedOrder = changed("board", rateKind() + ranked.map((b) => b.key + b.outOfDate));
  if (changedOrder) {
    rows.innerHTML = ranked.map((b) => `<li class="row"><div class="nm"></div><div class="lane"><div class="run"><div class="bt">${vessel(b.key)}<b class="rk" aria-hidden="true"></b></div></div></div><div class="val"><span class="rt"></span><span class="ex"></span></div></li>`).join("");
  }
  ranked.forEach((b, i) => {
    const row = rows.children[i], at = (c) => row.querySelector(c), gap = Math.abs(rateFor(b, rateKind()) - top);
    row.className = "row" + (b.outOfDate ? " old" : i ? "" : " best");
    // 1 is the far shore, 0 is the start. An out-of-date bank never leaves the start.
    row.dataset.x = b.outOfDate ? 0 : 1 - gap / range;
    at(".rk").textContent = b.outOfDate ? "" : i + 1;
const dated = b.sheetDate ? "sheet of " + day(b.sheetDate, b.outOfDate ? { day: "numeric", month: "short", year: "numeric" } : undefined) : "seen " + day(b.readAt);
    at(".nm").innerHTML = `${sheetLink(b)}<small>${dated}${rateKind() === "student" && !hasStudentRate(b) ? `<br>normal, ${b.missed ? "we couldn't read its student rate" : "no student rate listed"}` : ""}</small>`;
    at(".rt").textContent = taka(rateFor(b, rateKind()), 2);
    at(".ex").innerHTML = b.outOfDate ? '<span class="stamp">OUT OF DATE</span>'
      : i ? (Math.round(gap * eur) ? `<b>${taka(Math.round(gap * eur))}</b> ${send ? "more" : "less"}` : eur ? "about the same" : "") : `<b>${send ? "cheapest" : "pays most"}</b>`;
  });
  if (changedOrder && ui.boardSeen) race();
}

// Line the boats up at the start, then let them row to their places.
function race() {
  const board = $("rows"), rows = [...board.children];
  clearTimeout(ui.racing);
  board.classList.remove("rowing", "done");
  rows.forEach((r) => r.style.setProperty("--x", 0));
  void board.offsetWidth; // apply the start line before the next change
  board.classList.add("rowing");
  rows.forEach((r) => r.style.setProperty("--x", r.dataset.x));
  scenes?.callRace(ui.fleet, taka);
  ui.racing = setTimeout(() => { board.classList.remove("rowing"); board.classList.add("done"); }, 3200);
}

function stopSwim() {
  ui.stopSwim?.(); ui.stopSwim = null;
  $("play").textContent = "Play the days";
}

// The best bank whose recent record is long enough to draw.
const withHistory = (ranked) => ranked.find((b) => !b.outOfDate && forecast(pastOf(b).points)) ?? ranked[0];

function renderHistory(ranked) {
  ui.historyBank ??= withHistory(ranked).key;
  const send = ui.mode === "send";
  $("hh").textContent = send ? "Low water, cheap euro" : "High water, better pay";
  const bank = ranked.find((b) => b.key === ui.historyBank), past = pastOf(bank), points = past.points.slice(-HISTORY_DAYS), v = points.map((p) => p.value);
  $("hp").textContent = `The river is ${bank.name}'s ${pastName(past.isStudent)} rate over its last ${points.length === 1 ? "day" : points.length + " days"} on record. Every duckling is one day. Tap one and the mother duck swims there to read it.${Date.parse(points.at(-1).date) - Date.parse(points[0].date) >= points.length * 864e5 ? " Wide stretches are days we couldn't read." : ""}${rateKind() === "student" && !past.isStudent ? ` We don't have enough of ${bank.name}'s past student rates to show those.` : ""}`;
  if (changed("history", bank.key + rateKind() + data.generatedAt + $("chart").clientWidth)) {
    chips($("hb"), ranked, bank.key, (key) => { ui.historyBank = key; render(); });
    stopSwim();
    ui.swim = drawHistory($("chart"), points, v.indexOf(send ? Math.min(...v) : Math.max(...v)), send ? "cheapest" : "best");
    $("chart").setAttribute("aria-label", `${bank.name}, taka per euro by day`);
  }
  const diff = v[v.length - 1] - v[0], size = Math.abs(diff);
  ui.signs["#history"] = bank.outOfDate ? "old sheet" : size < 0.005 ? "no change" : `${taka(size, 2)} ${diff < 0 ? "cheaper" : "dearer"}`;
  $("say").textContent = bank.outOfDate ? `${bank.name}'s sheet is out of date, so don't read anything into this line.`
    : size < 0.005 ? `${bank.name} ended the period exactly where it started.`
    : `At the ${pastName(past.isStudent)} rate, a euro at ${bank.name} is ${taka(size, 2)} ${diff < 0 ? "cheaper" : "dearer"} than it was on ${dayOf(points[0].date)}.${amount() ? ` On ${euro(amount())} that's ${taka(Math.round(size * amount()))}.` : ""}`;
}

function renderAhead(ranked) {
  const fresh = ranked.filter((b) => !b.outOfDate), send = ui.mode === "send";
  if (!fresh.length) { ui.signs["#wait"] = "old sheets"; $("ahead").innerHTML = ""; $("verdict").textContent = "We need a fresh rate sheet before looking ahead."; return; }
  if (!fresh.some((b) => b.key === ui.aheadBank)) ui.aheadBank = withHistory(fresh).key;
  const bank = fresh.find((b) => b.key === ui.aheadBank), past = pastOf(bank), f = forecast(past.points);
  if (changed("ahead", bank.key + rateKind() + data.generatedAt + $("ahead").clientWidth)) {
    chips($("fb"), fresh, bank.key, (key) => { ui.aheadBank = key; render(); });
    if (f) drawForecast($("ahead"), f); else $("ahead").innerHTML = "";
  }
  ui.signs["#wait"] = !f ? "not enough days yet" : { up: "euro climbing", down: "euro falling", unclear: "no clear direction" }[f.direction];
  if (!f) { $("verdict").textContent = `Not enough history at ${bank.name} to look ahead yet.`; return; }
  const end = f.points[f.points.length - 1], money = taka(Math.round(Math.abs(f.change) * amount()));
  $("ahead").setAttribute("aria-label", `${bank.name}, ${pastName(past.isStudent)} rate: ${f.recent[f.recent.length - 1].value.toFixed(2)} now, about ${end.value.toFixed(2)} by ${dayOf(end.date)}, likely between ${end.low.toFixed(2)} and ${end.high.toFixed(2)}`);
  const waitingHelps = send ? f.direction === "down" : f.direction === "up";
  $("verdict").textContent = f.direction === "unclear"
    ? `No clear direction in ${bank.name}'s ${pastName(past.isStudent)} rate. By ${dayOf(end.date)} it could be anywhere from ${taka(end.low, 2)} to ${taka(end.high, 2)}, so pick the day that suits you.`
    : `${bank.name}'s ${pastName(past.isStudent)} rate has been ${f.direction === "up" ? "climbing" : "falling"}. If that carries on, waiting until ${dayOf(end.date)} could ${waitingHelps ? "save" : "cost"} you about ${money}. Rates often break a run like this, so treat it as a hint.`;
}

function renderGap() {
  const g = marketGap(data.banks, data.history, rateKind()), fresh = data.banks.filter((b) => !b.outOfDate).length;
  $("fresh").textContent = `${fresh} of ${data.banks.length} banks have an up-to-date sheet.`;
  $("dial").style.display = g ? "" : "none";
  if (!g) { $("gap").textContent = "We need at least two up-to-date banks to tell."; return; }
  const worth = taka(Math.round(g.today * amount()));
  const weighed = data.banks.filter((b) => !b.outOfDate).map((b) => ({ name: b.name, rate: rateFor(b, rateKind()) })).sort((a, b) => a.rate - b.rate);
  scenes?.weigh(weighed[0], weighed[weighed.length - 1], g.score, taka);
  const compared = g.usual === null ? "" : g.level === "wide" ? ` That gap is wider than the past week's ${taka(g.usual, 2)}, so comparing pays off more than usual.`
    : g.level === "narrow" ? ` That gap is narrower than the past week's ${taka(g.usual, 2)}, so the choice matters less than usual.` : ` That's about the same as the past week.`;
  $("gap").textContent = `Best and worst bank are ${taka(g.today, 2)} apart${amount() ? `, worth ${worth} on ${euro(amount())}` : ""}.${compared}`;
  $("dial").setAttribute("aria-label", `Gap between banks: ${g.level === "unknown" ? taka(g.today, 2) : g.level === "usual" ? "about as usual" : g.level + "r than usual"}`);
}

function render() {
  if (!data) return;
  const ranked = rankBanks(data.banks, rateKind());
  renderHero(ranked); renderBoard(ranked); renderHistory(ranked); renderAhead(ranked); renderGap();
  renderStudent(data.banks, amount(), data.usd);
  ui.signs["#rates"] = ranked[0].outOfDate ? "old sheets" : `${ranked[0].name} leads`;
  ui.signs["#top"] = amount() ? $("tot").textContent : "type an amount";
  signs();
}

// The departure board at the end repeats today's answers. The packed papers change on their own.
function signs() {
  if (!data || !station) return;
  const boxes = [...document.querySelectorAll("#docs input")], packed = boxes.filter((b) => b.checked).length;
  station({ ...ui.signs, "#student": packed === boxes.length ? "all packed" : `${packed} of ${boxes.length} packed` });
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
  $("kind").addEventListener("click", ({ target }) => {
    if (!target.dataset.kind) return;
    ui.kind = target.dataset.kind; store.set("kind", ui.kind); render();
  });
  // The race starts the first time the board comes into view.
  new IntersectionObserver((entries, observer) => {
    if (!entries[0].isIntersecting || !data) return;
    ui.boardSeen = true; observer.disconnect();
    race();
  }, { threshold: [0, 0.2, 0.4, 0.6, 0.8] }).observe($("rows"));
  $("again").addEventListener("click", () => { if (data) { ui.boardSeen = true; race(); } });
  $("play").addEventListener("click", () => {
    if (ui.stopSwim) return stopSwim();
    $("play").textContent = "Stop";
    ui.stopSwim = ui.swim?.(stopSwim);
  });
  $("chart").addEventListener("pointerdown", stopSwim);
  $("fb").addEventListener("click", () => { $("letter").classList.remove("read"); void $("letter").offsetWidth; $("letter").classList.add("read"); });
  $("pig").addEventListener("click", ({ currentTarget: pig }) => {
    pig.classList.remove("fed"); void pig.offsetWidth; pig.classList.add("fed");
  });
  // Charts are drawn to fit, so redraw them when the width changes (turning the phone).
  let width = innerWidth;
  addEventListener("resize", () => { if (innerWidth !== width) { width = innerWidth; render(); } });
  wireStudent();
  $("student").addEventListener("change", signs);
  $("student").addEventListener("click", signs);
  // The pictures are extra: loaded on their own, so the rates still show if they fail.
  import("./scenery.js").then((m) => { m.wireScenery(); return import("./fit.js"); }).then((m) => m.wireFit()).catch((err) => console.error(err));
  import("./scenes.js").then((m) => { m.wireRace(); m.wireStall(); scenes = m; if (data) renderGap(); }).catch((err) => console.error(err));
  import("./station.js").then((m) => { station = m.wireStation(document.querySelector("footer")); signs(); }).catch((err) => console.error(err));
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
      document.body.classList.add("norates"); // nothing below the ticket can be filled in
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
