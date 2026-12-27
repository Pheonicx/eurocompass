// The end of the page is a German platform: the money has crossed, now it's your turn.
// The departure board is the site menu, and what it says comes from today's rates.
import { TRAIN, CITYLINE, TRAVELLER } from "./art.js";

const WISHES = ["GUTE REISE!", "শুভ যাত্রা", "HAVE A GOOD TRIP"];
const LETTERS = "ABCDEFGHIKLMNOPRSTUVWZ0123456789€৳";
const calm = () => document.body.classList.contains("still") || matchMedia("(prefers-reduced-motion:reduce)").matches;

function flaps(el, count) {
  el.innerHTML = "<i></i>".repeat(count);
  const cells = [...el.children];
  let timer;
  return (words, still) => {
    const bengali = /[\u0980-\u09f1]/.test(words); // Bengali letters join up, so they can't sit on separate flaps
    const text = (bengali ? "" : words.toUpperCase()).slice(0, count);
    const start = el.dataset.center === undefined ? 0 : Math.floor((count - text.length) / 2);
    const want = cells.map((_, i) => text[i - start]?.trim() ?? "");
    const settle = () => el.dataset.whole = bengali ? words : "";
    clearInterval(timer);
    if (still) { cells.forEach((c, i) => { c.textContent = want[i]; }); settle(); return; }
    el.dataset.whole = "";
    let tick = 0;
    timer = setInterval(() => {
      let busy = false;
      cells.forEach((c, i) => {
        const left = 4 + i * 0.6 - tick;
        if (left < 0 || (c.textContent === want[i] && left > 3 && !want[i])) return;
        busy = true;
        c.textContent = left < 1 ? want[i] : LETTERS[Math.floor(Math.random() * LETTERS.length)];
        c.classList.toggle("a", tick % 2 === 0); c.classList.toggle("b", tick % 2 === 1); // restarts the flip
      });
      tick++;
      if (!busy) { clearInterval(timer); settle(); }
    }, 70);
  };
}

const MARKS = Array.from({ length: 12 }, (_, i) => `<path d="M0-41V-${i % 3 ? 35 : 30}" stroke-width="${i % 3 ? 3 : 6}" transform="rotate(${i * 30})"/>`).join("");
const CLOCK = `<svg viewBox="-54 -54 108 108" aria-hidden="true"><circle r="48" fill="#fffcf7" stroke="#2a1a16" stroke-width="7"/><g stroke="#2a1a16">${MARKS}<path class="h" d="M0 8V-25" stroke-width="7"/><path class="m" d="M0 9V-38" stroke-width="5"/></g><g class="s" stroke="#dc4a37" fill="#dc4a37"><path d="M0 12V-24" stroke-width="2.5"/><circle cy="-28" r="5"/></g></svg>`;

function clockAt(el, zone) {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: zone, hour: "numeric", minute: "numeric", second: "numeric", hourCycle: "h23" });
  el.querySelector("div").innerHTML = CLOCK;
  const hands = ["h", "m", "s"].map((c) => el.querySelector("." + c));
  return (now) => {
    const [h, m, s] = parts.format(now).split(":").map(Number);
    [h * 30 + m / 2, m * 6 + s / 10, s * 6].forEach((turn, i) => hands[i].setAttribute("transform", `rotate(${turn})`));
    return h * 60 + m;
  };
}

// Returns a function that puts new words on the board: { "#rates": "BRAC Bank leads", ... }.
export function wireStation(footer) {
  const at = (s) => footer.querySelector(s);
  at("#cityline").innerHTML = CITYLINE; at("#train").innerHTML = TRAIN; at("#you").innerHTML = TRAVELLER;
  const title = flaps(at("#wish"), 16);
  const rows = [...footer.querySelectorAll("#dep a")].map((a) => ({ to: a.hash, show: flaps(a.querySelector("b"), 20), link: a, on: null }));
  const clocks = [clockAt(at("#dhaka"), "Asia/Dhaka"), clockAt(at("#berlin"), "Europe/Berlin")];
  let signs = {}, wish = 0, seen = false, timers = [];

  const board = () => rows.forEach((r) => {
    const words = signs[r.to] ?? "delayed"; // no rates: what any German station would say
    r.link.setAttribute("aria-description", words);
    if (!seen || r.on === words) return;
    r.on = words; r.show(words, calm());
  });
  const tick = () => {
    const now = new Date(), [dhaka, berlin] = clocks.map((c) => c(now));
    at("#apart").textContent = `${Math.round(((dhaka - berlin + 1440) % 1440) / 60)} hours behind`;
  };
  tick();
  title(WISHES[0], true);
  new IntersectionObserver(([e]) => {
    seen = e.isIntersecting;
    timers.forEach(clearInterval); timers = [];
    if (!seen) return;
    board(); tick();
    title(WISHES[wish], calm());
    timers = [setInterval(tick, 1000), setInterval(() => { if (!calm()) title(WISHES[wish = (wish + 1) % WISHES.length]); }, 6500)];
  }, { threshold: 0.15 }).observe(at(".board"));
  return (next) => { signs = next; board(); };
}
