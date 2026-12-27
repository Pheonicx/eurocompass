// The small shows inside the sections: the drummer who calls the race, the market scale and the tea stall.
// They repeat what the text already says, so the page still works without this file.
import { ink, person, vessel } from "./art.js";

const calm = () => document.body.classList.contains("still") || matchMedia("(prefers-reduced-motion:reduce)").matches;
const replay = (el, name) => { el.classList.remove(name); void el.getBoundingClientRect(); el.classList.add(name); };

/* ---------- the boat race ---------- */
const DRUMMER = `<svg viewBox="0 0 130 120" aria-hidden="true"><g ${ink(4)}>
  <path d="M38 112C34 74 44 56 65 56S96 74 92 112Z" fill="#face68"/><circle cx="65" cy="34" r="18" fill="#9a5b3c"/><path d="M46 30C46 10 84 10 84 30 74 22 56 22 46 30Z" fill="#dc4a37"/><path d="M83 27 95 34 85 36Z" fill="#dc4a37"/>
  <path d="M58 36v1M72 36v1M58 43Q65 51 72 43" stroke-width="3.5"/>
  <path d="M26 76H104C112 84 112 106 104 114H26C18 106 18 84 26 76Z" fill="#dc4a37"/><path d="M30 76 42 114 54 76 66 114 78 76 90 114 100 76" fill="none" stroke="#fffcf7" stroke-width="3"/><ellipse cx="25" cy="95" rx="9" ry="19" fill="#fffcf7"/><ellipse cx="105" cy="95" rx="9" ry="19" fill="#fffcf7"/>
  <g class="stick l"><path d="M44 66 24 60" stroke-width="13"/><path d="M44 66 24 60" stroke="#face68" stroke-width="6"/><path d="M24 60 14 90"/></g><g class="stick r"><path d="M86 66 106 60" stroke-width="13"/><path d="M86 66 106 60" stroke="#face68" stroke-width="6"/><path d="M106 60 116 90"/></g></g></svg>`;

let calls = [];
export function wireRace() { document.querySelector("#again .art").innerHTML = DRUMMER; }

// boats: up-to-date banks, best first: [{ key, name, rate }].
export function callRace(boats, taka) {
  const box = document.getElementById("call"), say = document.getElementById("caller"), photo = document.getElementById("photo");
  calls.forEach(clearTimeout); calls = [];
  box.classList.remove("shot");
  if (!boats.length) { say.textContent = "No race today. Every rate sheet is old."; return; }
  const [first, second] = boats, last = boats[boats.length - 1], gap = second ? Math.abs(second.rate - first.rate) : 0;
  const finish = () => {
    box.classList.remove("beating");
    say.textContent = !second ? `${first.name} rows alone. The other sheets are old.` : gap < 0.005 ? `So close! ${first.name} and ${second.name} finish together.` : `${first.name} wins! ${second.name} was ${taka(gap, 2)} a euro behind.`;
    photo.innerHTML = `<div>${vessel(first.key)}</div><b>${first.name}</b><small>${taka(first.rate, 2)} a euro</small>`;
    box.classList.add("shot");
  };
  if (calm()) return finish();
  box.classList.add("beating");
  const lines = [[0, "Dhak dhak! And they're off!"], ...(second ? [[1050, `${second.name} is chasing ${first.name}!`]] : []), ...(boats.length > 2 ? [[2100, `${last.name} is falling behind.`]] : [])];
  calls = lines.map(([at, words]) => setTimeout(() => { say.textContent = words; }, at));
  calls.push(setTimeout(finish, 3150));
}

/* ---------- the market scale: the same euro at two banks, weighed in taka ---------- */
const note = (y) => `<path d="M-27 ${y}H27V${y + 9}H-27Z" fill="#6fae7a"/><circle cx="0" cy="${y + 4.5}" r="2.5" fill="#fffcf7" stroke-width="1.5"/>`;
const pan = (x, cls, notes) => `<g transform="translate(${x} 58)"><g class="pan ${cls}"><path d="M0 0-38 76M0 0 38 76" stroke-width="2.5"/><g stroke-width="2.5">${Array.from({ length: notes }, (_, i) => note(66 - i * 9)).join("")}</g><path d="M-44 76H44C38 96-38 96-44 76Z" fill="#f2b53c"/></g></g>`;

// light and heavy: { name, rate }. score runs from 0 (no real gap) to 100.
export function weigh(light, heavy, score, taka) {
  const svg = document.getElementById("dial"), extra = Math.round(score / 16);
  const key = [light.name, heavy.name, extra].join();
  if (svg.dataset.key !== key) {
    svg.dataset.key = key;
    svg.innerHTML = `<g ${ink(4)}><path d="M150 58V214M112 222C116 206 184 206 188 222Z" stroke-width="8"/><path d="M112 222C116 206 184 206 188 222Z" fill="#8a4b22"/>
      <g class="arm"><path d="M66 58H234" stroke-width="11"/><path d="M66 58H234" stroke="#d08a48" stroke-width="4"/></g><circle cx="150" cy="58" r="11" fill="#face68"/><path d="M150 47V30"/><circle cx="150" cy="25" r="6" fill="#dc4a37"/>${pan(66, "up", 3)}${pan(234, "down", 3 + extra)}</g>
      <g class="tags" text-anchor="middle"><text x="66" y="242">${light.name}</text><text class="v" x="66" y="263"></text><text x="234" y="242">${heavy.name}</text><text class="v" x="234" y="263"></text></g>`;
    void svg.getBoundingClientRect();
  }
  svg.style.setProperty("--t", (2 + score * 0.13).toFixed(1));
  svg.querySelectorAll(".v").forEach((t, i) => { t.textContent = taka([light, heavy][i].rate, 2); });
}

/* ---------- the tea stall ---------- */
const GLASSES = [96, 134, 172, 210];
const STALL = `<svg viewBox="0 0 360 330" aria-hidden="true"><g ${ink(4)}>
  <path d="M40 96V316M320 96V316" stroke-width="12"/><path d="M40 96V316M320 96V316" stroke="#b9753a" stroke-width="5"/>
  <path d="M44 100H316V214H44Z" fill="#8a4b22"/><path d="M58 142H190M58 142V108M190 142V108" stroke-width="5"/><g fill="#face68"><path d="M66 118h20v22H66Z"/><path d="M94 112h18v28H94Z" fill="#dc4a37"/><path d="M120 120h24v20h-24Z" fill="#78a2dc"/><path d="M152 114h18v26h-18Z" fill="#b2d8ba"/></g>
  <g class="seller"><path d="M212 216C208 172 220 152 246 152S284 172 280 216Z" fill="#fffcf7"/><circle cx="246" cy="126" r="23" fill="#9a5b3c"/><path d="M222 122C218 92 276 92 270 122 262 110 232 110 222 122Z" fill="#2a1a16"/><path d="M237 126v2M255 126v2" stroke-width="4"/><path d="M234 137C240 131 252 131 258 137 252 141 240 141 234 137Z" fill="#2a1a16" stroke-width="2"/><path d="M220 170 262 214" stroke="#dc4a37" stroke-width="9"/></g>
  <g class="pour"><path class="stream" d="M0 0V46" stroke="#b9642c" stroke-width="5"/><g class="kettle"><path d="M10-4C8-34 62-34 60-4 58 8 12 8 10-4Z" fill="#c9d3dc"/><path d="M12-14C2-16 2-4-4-2" fill="none" stroke-width="7"/><path d="M20-28C22-50 48-50 50-28" fill="none"/><path d="M26-29H44" stroke-width="7"/></g></g>
  <path d="M26 214H334V234H26Z" fill="#d08a48"/><path d="M36 234H324V318H36Z" fill="#dc4a37"/><path d="M36 252H324M36 300H324" stroke="#face68" stroke-width="5"/>
  <g fill="#fffcf7" stroke-width="3">${GLASSES.map((x, i) => `<g class="glass" data-i="${i}"><path d="M${x - 11} 186H${x + 11}L${x + 8} 214H${x - 8}Z"/><path class="tea" d="M${x - 10} 192H${x + 10}L${x + 8} 212H${x - 8}Z" fill="#b9642c" stroke="none"/><path class="steam" d="M${x - 4} 180q-5-7 0-13t0-13M${x + 5} 180q-5-7 0-13t0-13" fill="none" stroke="#fffcf7"/></g>`).join("")}</g>
  <path d="M18 98 48 44H312L342 98Z" fill="#8c93b0"/><path d="M66 46 44 96M100 46 84 96M134 46 124 96M168 46 164 96M202 46 204 96M236 46 244 96M270 46 284 96M300 46 320 96" stroke-width="3"/><path d="M18 98q13.5 16 27 0t27 0 27 0 27 0 27 0 27 0 27 0 27 0 27 0 27 0 27 0 27 0" fill="#face68"/></g>
  <text x="180" y="286" text-anchor="middle">চা</text></svg>`;
const REPLIES = ["Buying euros? A small number means a happy wallet.", "Have a student file? Then look at the student rate.", "Old tea and old rates: I throw both out.", "I only pour the tea. Your bank moves the money."];

export function wireStall() {
  const stall = document.getElementById("stall"), say = document.getElementById("teller"), items = [...document.querySelectorAll("#questions details")];
  stall.innerHTML = STALL;
  const glasses = [...stall.querySelectorAll(".glass")], pour = stall.querySelector(".pour"), poured = new Set();
  let timer;
  const over = (i) => { pour.style.transform = `translate(${GLASSES[i]}px,158px)`; };
  const serve = (i, quietly) => {
    const fresh = !poured.has(i);
    poured.add(i);
    over(i);
    if (quietly) { glasses[i].classList.add("full"); return; }
    clearTimeout(timer);
    say.textContent = REPLIES[i];
    if (!fresh) return;
    if (!calm()) replay(pour, "go");
    setTimeout(() => glasses[i].classList.add("full"), calm() ? 0 : 500);
    if (poured.size === items.length) timer = setTimeout(() => { say.textContent = "Four answers, four teas. They're on the house!"; }, 3600);
  };
  items.forEach((item, i) => {
    if (item.open) serve(i, true);
    item.querySelector("summary").addEventListener("click", () => { if (!item.open) serve(i); });
  });
}
