// Student file: document checklist and the editable receipt.
import { STUDENT_FILE, REF_USD_BDT } from "./config.js";
import { studentRate, transferCost } from "./calculations.js";
import { CASE_BACK, CASE_FRONT } from "./art.js";
import { taka, euro, chips, store, sheetLink, parseAmount, escapeHtml, monthOf } from "./format.js";

const $ = (id) => document.getElementById(id);
const TICK = `<svg class="tk" viewBox="0 0 92 92" aria-hidden="true"><path pathLength="1" d="M17 50C26 58 33 68 38 76 46 52 60 30 84 12" fill="none" stroke="#1e8c55" stroke-width="10" stroke-linecap="round" stroke-linejoin="round" filter="url(#wob)"/></svg>`;

let selected = store.get("bank", "PRIME");
let edits = store.get("charges", {});            // {PRIME: {open: 7000}}
let extras = store.get("extras", []);            // [{label, amount, currency}], added at every bank
let vat = store.get("vat", { percent: 0, basis: "charges" });
let context = null;

const chargesFor = (key) => [
  ...STUDENT_FILE[key].charges.map((c) => ({ ...c, amount: edits[key]?.[c.id] ?? c.amount })), ...extras];
const costAt = (bank) => transferCost({ eur: context.eur, rate: studentRate(bank), charges: chargesFor(bank.key), vat, usd: context.usd });

function drawDocs() {
  const done = store.get("docs." + selected, []);
  $("docs").innerHTML = STUDENT_FILE[selected].docs.map(([icon, text], i) => `<li>
    <input type="checkbox" id="d${i}" ${done.includes(i) ? "checked" : ""}>
    <div class="sheet"><div class="in"><label for="d${i}"><img src="assets/i-${icon}.webp" alt=""><span>${text}</span></label></div></div>${TICK}</li>`).join("");
  // The same papers again, waiting to drop into the suitcase.
  const papers = STUDENT_FILE[selected].docs, middle = (papers.length - 1) / 2;
  $("case").innerHTML = CASE_BACK + papers.map(([icon], i) => `<img src="assets/i-${icon}.webp" alt="" style="--i:${((i - middle) / middle).toFixed(2)};--up:${i % 2}">`).join("") + CASE_FRONT + "<b>PACKED</b>";
  // The scanner shows every paper the bank wants: solid once it's in the case, an empty outline while it's missing.
  $("xray").innerHTML = papers.map(([icon]) => `<i><img src="assets/i-${icon}.webp" alt=""></i>`).join("") + "<b></b>";
  drawProgress();
}
function drawProgress() {
  const boxes = [...document.querySelectorAll("#docs input")], n = boxes.filter((b) => b.checked).length;
  document.querySelectorAll("#case img").forEach((p, i) => p.classList.toggle("in", boxes[i].checked));
  $("case").classList.toggle("full", n === boxes.length);
  $("xray").classList.toggle("ok", n === boxes.length);
  document.querySelectorAll("#xray i").forEach((p, i) => p.classList.toggle("in", boxes[i].checked));
  $("xray").lastChild.textContent = n === boxes.length ? "ALL CLEAR" : `${boxes.length - n} MISSING`;
  $("prog").textContent = n === boxes.length ? `All ${n} papers packed. Off to the branch!` : n ? `${n} of ${boxes.length} papers packed` : `${boxes.length} papers to pack`;
}

function drawReceipt() {
  const file = STUDENT_FILE[selected], name = context.banks.find((b) => b.key === selected).name;
  const option = (value, label, current) => `<option value="${value}" ${value === current ? "selected" : ""}>${label}</option>`;
  $("rec").innerHTML = `<h3>${name}, all in</h3><div id="warn"></div>
    <div class="ln2"><span>You send</span><b id="r-eur"></b></div>
    <div class="ln2"><span>Rate</span><b id="r-rate"></b></div>
    <div class="ln2"><span>In taka</span><b id="r-exchange"></b></div>
    ${chargesFor(selected).filter((c) => c.id).map((c) => `<div class="ln2"><span><label for="f-${c.id}">${c.label}</label>${c.note ? `<small>${c.note}</small>` : ""}</span><u>${c.currency === "EUR" ? "€" : "৳"}</u><input id="f-${c.id}" data-charge="${c.id}" inputmode="decimal" value="${c.amount}"></div>`).join("")}
    ${extras.map((x, i) => `<div class="extra"><input data-extra="${i}" data-field="label" aria-label="Name of this cost" value="${escapeHtml(x.label)}"><input data-extra="${i}" data-field="amount" inputmode="decimal" aria-label="Amount" value="${x.amount || ""}" placeholder="0"><select data-extra="${i}" data-field="currency" aria-label="Currency">${["BDT", "EUR", "USD"].map((c) => option(c, c, x.currency)).join("")}</select><button data-remove="${i}" aria-label="Remove ${escapeHtml(x.label)}">×</button></div>`).join("")}
    <button class="link" data-add>Add another cost</button><button class="link" id="undo" data-reset>Undo my changes</button>
    <div class="vat"><label for="vatp">Extra VAT %</label><input id="vatp" inputmode="decimal" value="${vat.percent}"><select id="vatb" aria-label="VAT applies to">${option("charges", "on the charges", vat.basis)}${option("transfer", "on the transfer", vat.basis)}</select></div>
    <p class="ask" id="usd">USD costs use ${context.usd ? `${taka(context.usd, 2)} per dollar, the middle of the banks' latest rates` : `a fixed ${taka(REF_USD_BDT, 2)} per dollar`}.</p>
    <div class="sum"><span>Total</span><b id="r-total"></b></div>
    ${file.contact ? `<p class="ask">Ask the bank: <a href="${file.contact.href}">${file.contact.label}</a></p>` : ""}
    <p class="ask">We last checked these charges in ${monthOf(file.checked)}.</p>
    <div class="vs" id="vs"></div>`;
}

function drawTotals() {
  const bank = context.banks.find((b) => b.key === selected), file = STUDENT_FILE[selected], cost = costAt(bank);
  $("warn").innerHTML = bank.outOfDate
    ? `<p class="warn">The rate below is from an old sheet, so this total is wrong. Ask ${bank.name} for today's rate.</p>`
    : file.caution ? `<p class="warn">${file.caution}</p>` : "";
  $("undo").hidden = !edits[selected];
  $("usd").hidden = !extras.some((x) => x.currency === "USD");
  $("r-eur").textContent = euro(context.eur);
  $("r-rate").textContent = taka(studentRate(bank), 4);
  $("r-exchange").textContent = taka(Math.round(cost.exchange));
  $("r-total").textContent = taka(Math.round(cost.total));
  $("vs").innerHTML = "<h3>Next to the others</h3>" + context.banks.filter((b) => STUDENT_FILE[b.key] && b.key !== selected).map((b) => {
    const other = STUDENT_FILE[b.key], label = `<span>${sheetLink(b)}${other.incomplete ? " (fees missing)" : other.estimated ? " (estimate)" : ""}</span>`;
    if (b.outOfDate) return `<div>${label}<span>rate out of date</span></div>`;
    const total = costAt(b).total;
    if (bank.outOfDate) return `<div>${label}<span>${taka(Math.round(total))}</span></div>`;
    const diff = Math.round(total - cost.total);
    if (!diff) return `<div>${label}<span>about the same</span></div>`;
    return `<div>${label}<span class="${diff > 0 ? "more" : "less"}">${taka(Math.abs(diff))} ${diff > 0 ? "more" : "less"}</span></div>`;
  }).join("");
}

function redraw() {
  chips($("sb"), context.banks.filter((b) => STUDENT_FILE[b.key]).sort((a, b) => Object.keys(STUDENT_FILE).indexOf(a.key) - Object.keys(STUDENT_FILE).indexOf(b.key)), selected, (key) => {
    selected = key; store.set("bank", key); redraw();
    $("roll").classList.remove("print"); void $("roll").offsetWidth; $("roll").classList.add("print");
  });
  drawDocs(); drawReceipt(); drawTotals();
}

export function renderStudent(banks, eur, usd) {
  const first = !context;
  context = { banks, eur, usd };
  if (!banks.some((b) => b.key === selected && STUDENT_FILE[selected])) selected = banks.find((b) => STUDENT_FILE[b.key])?.key;
  if (!selected) return;
  first ? redraw() : drawTotals();
}

export function wireStudent() {
  $("docs").addEventListener("change", () => {
    store.set("docs." + selected, [...document.querySelectorAll("#docs input")].flatMap((b, i) => (b.checked ? [i] : [])));
    drawProgress();
  });
  $("rec").addEventListener("input", ({ target: t }) => {
    if (t.dataset.charge) { (edits[selected] ??= {})[t.dataset.charge] = parseAmount(t.value); store.set("charges", edits); }
    if (t.dataset.extra) { extras[t.dataset.extra][t.dataset.field] = t.dataset.field === "amount" ? parseAmount(t.value) : t.value; store.set("extras", extras); }
    if (t.id === "vatp") vat.percent = parseAmount(t.value);
    if (t.id === "vatb") vat.basis = t.value;
    store.set("vat", vat);
    drawTotals();
  });
  $("rec").addEventListener("click", ({ target: t }) => {
    if ("add" in t.dataset) extras.push({ label: "Other cost", amount: 0, currency: "BDT" });
    else if (t.dataset.remove) extras.splice(Number(t.dataset.remove), 1);
    else if ("reset" in t.dataset) delete edits[selected];
    else return;
    store.set("extras", extras); store.set("charges", edits);
    drawReceipt(); drawTotals();
    if ("add" in t.dataset) { const f = $("rec").querySelector(`[data-extra="${extras.length - 1}"]`); f.focus(); f.select(); }
  });
}
