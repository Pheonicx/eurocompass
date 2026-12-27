// The river of past rates and the lighthouse looking ahead, drawn as SVG at the size they are shown.
import { dayOf } from "./format.js";
import { lighthouse, DUCK, DUCKLING } from "./art.js";

const INK = "#2a1a16";
const NARROW = 700;

function curve(pts) {
  return pts.reduce((d, [x, y], i) => {
    if (!i) return `M${x} ${y}`;
    const [px, py] = pts[i - 1], m = (px + x) / 2;
    return `${d}C${m} ${py} ${m} ${y} ${x} ${y}`;
  }, "");
}

function size(svg, wideHeight, narrowHeight, isNarrow) {
  const width = Math.round(svg.clientWidth) || 1100, narrow = isNarrow ?? width < NARROW, height = narrow ? narrowHeight : wideHeight;
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  return { width, height, narrow };
}
const clamp = (x, low, high) => Math.max(low, Math.min(high, x));

const TIDE = `<g class="staff"></g><path class="water"/><path class="depth" fill="url(#ripple)"/><path class="shine"/><path class="edge"/>
  <g class="days"></g><g class="best"><text text-anchor="middle" y="40"></text></g><g class="brood"></g>
  <g class="float"><g class="tilt"><g class="nod">${DUCK}</g></g></g>
  <g class="plaque"><path class="string"/><rect x="-62" y="-52" width="124" height="52" rx="4"/><text class="v" text-anchor="middle" y="-26"></text><text class="d" text-anchor="middle" y="-9"></text></g>`;

// points: [{date, value}]. The water's height is the rate. Every day is a duckling floating at its
// level, the best day wears a crown, and the mother duck reads out whichever day she swims to.
// Returns a function that makes her swim through all the days.
export function drawHistory(svg, points, bestIndex, bestLabel) {
  const { width, height, narrow } = size(svg, 430, 350, matchMedia("(max-width:860px)").matches); // where phone.css makes it shorter
  if (!svg.querySelector(".water")) svg.innerHTML = TIDE;
  const $ = (c) => svg.querySelector(c), last = points.length - 1;
  const right = narrow ? 42 : Math.max(90, (width - 1180) / 2 + 60), left = narrow ? 74 : Math.max(130, (width - 1180) / 2 + 110);
  const high = narrow ? 138 : 150, low = height - (narrow ? 104 : 130);
  const v = points.map((p) => p.value), min = Math.min(...v), max = Math.max(...v), span = Math.max(max - min, 0.4);
  const Y = (value) => low - ((value - min) / span) * (low - high);
  // Days sit at their real distance, so a gap in the record looks like a gap.
  const t = points.map((p) => Date.parse(p.date)), days = Math.max(1, t[last] - t[0]);
  const pts = v.map((value, i) => [left + ((t[i] - t[0]) / days) * (width - right - left), Y(value)]);
  const surface = curve([[-20, pts[0][1]], ...pts, [width + 20, pts[last][1]]]);
  // Browsers that can will let the water rise and fall between banks; the rest jump straight there.
  const set = (c, d) => { $(c).setAttribute("d", d); $(c).style.d = `path("${d}")`; };
  const body = `${surface}V${height + 10}H-20Z`;
  set(".water", body); set(".depth", body); set(".edge", surface); set(".shine", surface);

  // The measuring staff in the water doubles as the scale.
  const sx = narrow ? 14 : left - 92, step = span > 1.6 ? 1 : span > 0.7 ? 0.5 : 0.2, marks = [];
  for (let m = Math.ceil((min - step / 2) / step) * step; m <= max + step * 0.75; m += step) if (Y(m) < pts[0][1] - 10) marks.push(m);
  if (!marks.length) marks.push(max);
  const foot = height + 10, head = Y(marks[marks.length - 1]) - 22;
  $(".staff").innerHTML = `<path d="M${sx - 7} ${head}h14V${foot}h-14Z" fill="#fffcf7" stroke="${INK}" stroke-width="3"/>` + marks.map((m) =>
    `<path d="M${sx - 7} ${Y(m)}h14" stroke="#dc4a37" stroke-width="6"/><text x="${sx + 13}" y="${Y(m) - 6}">${m.toFixed(step < 1 ? 1 : 0)}</text>`).join("");

  // Label as many days as fit, always the first and the last.
  const room = narrow ? 88 : 66, shown = [last];
  for (let i = last - 1; i > 0; i--) if (pts[shown[0]][0] - pts[i][0] >= room && pts[i][0] - pts[0][0] >= room) shown.unshift(i);
  if (last) shown.unshift(0);
  $(".days").innerHTML = shown.map((i) => `<text text-anchor="middle" x="${clamp(pts[i][0], 30, width - 30)}" y="${height - 22}">${dayOf(points[i].date)}</text>`).join("");
  $(".best").style.transform = `translate(${pts[bestIndex][0]}px,${pts[bestIndex][1]}px)`;
  $(".best text").textContent = bestLabel;

  const h = narrow ? 44 : 58, small = narrow ? 0.72 : 1.05;
  $(".brood").innerHTML = pts.map(([x, y], i) => `<g transform="translate(${x} ${y + 3}) scale(${small})"><g class="kid" style="animation-delay:-${(i * 0.7) % 3}s">${DUCKLING}${i === bestIndex ? `<path d="M2-19 0-29 6-25 10-31 14-25 19-28 16-18Z" fill="#f2b53c" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>` : ""}</g></g>`).join("");
  const kids = [...svg.querySelectorAll(".kid")];
  $(".nod").setAttribute("transform", `scale(${h / 48})`);
  let now = -1;
  const moveTo = (i) => {
    if (i === now) return;
    kids[now]?.parentNode.classList.remove("under");
    kids[i].parentNode.classList.add("under"); // the mother covers this one
    $(".nod").parentNode.parentNode.classList.toggle("left", i < now);
    now = i;
    const [x, y] = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(last, i + 1)];
    const slope = (Math.atan2(b[1] - a[1], b[0] - a[0] || 1) * 180) / Math.PI;
    $(".float").style.transform = `translate(${x}px,${y}px)`;
    $(".tilt").style.transform = `rotate(${clamp(slope * 0.6, -16, 16)}deg)`;
    const px = clamp(x, 70, width - 70);
    $(".plaque").style.transform = `translate(${px}px,${y - h - 12}px)`;
    $(".string").setAttribute("d", `M${x - px} 0V20`);
    $(".plaque .v").textContent = "৳" + v[i].toFixed(2);
    $(".plaque .d").textContent = dayOf(points[i].date);
    svg.setAttribute("aria-valuenow", i);
    svg.setAttribute("aria-valuetext", `${dayOf(points[i].date)}: ${v[i].toFixed(2)} taka${i === bestIndex ? ", " + bestLabel : ""}`);
  };
  svg.setAttribute("aria-valuemin", 0); svg.setAttribute("aria-valuemax", last);
  moveTo(last);
  svg.onpointerdown = svg.onpointermove = (e) => {
    const x = e.clientX - svg.getBoundingClientRect().left;
    moveTo(pts.reduce((best, p, k) => (Math.abs(p[0] - x) < Math.abs(pts[best][0] - x) ? k : best), 0));
  };
  svg.onkeydown = (e) => {
    const to = { ArrowLeft: now - 1, ArrowDown: now - 1, ArrowRight: now + 1, ArrowUp: now + 1, Home: 0, End: last }[e.key];
    if (to === undefined) return;
    e.preventDefault(); moveTo(clamp(to, 0, last));
  };
  return (done) => {
    moveTo(0);
    const swim = setInterval(() => { if (now < last && svg.isConnected) moveTo(now + 1); else { clearInterval(swim); done(); } }, 620);
    return () => clearInterval(swim);
  };
}

const FOG = [[0.42, 0.62, 0.8], [0.78, 0.12, 0.9], [0.86, 0.5, 1.1], [0.6, 0.9, 1], [0.92, 0.88, 0.8]]; // across, down, size
const star = (x, y, r) => `M${x} ${y - r}L${x + r * 0.28} ${y - r * 0.28} ${x + r} ${y} ${x + r * 0.28} ${y + r * 0.28} ${x} ${y + r} ${x - r * 0.28} ${y + r * 0.28} ${x - r} ${y} ${x - r * 0.28} ${y - r * 0.28}Z`;

// f: result of forecast(). Past days are stars, today is the lighthouse, and its beam is the likely range.
export function drawForecast(svg, f) {
  const { width, height, narrow } = size(svg, 400, 330);
  const t0 = Date.parse(f.recent[0].date), end = f.points[f.points.length - 1], last = f.recent[f.recent.length - 1];
  const all = [...f.recent.map((d) => d.value), ...f.points.flatMap((p) => [p.low, p.high])];
  const min = Math.min(...all), span = Math.max(Math.max(...all) - min, 0.4);
  const left = 10, right = width - (narrow ? 66 : 74), base = height - 96, sea = height - 44;
  const X = (date) => left + ((Date.parse(date) - t0) / (Date.parse(end.date) - t0)) * (right - left);
  const Y = (value) => base - ((value - min) / span) * (base - 26);
  // The fog is as thick as the forecast is unsure: clear under half a percent, thickest at three.
  const thick = clamp((((end.high - end.low) / end.value) * 100 - 0.5) / 2.5, 0, 1), fogTop = Math.max(30, Y(end.high));
  const stars = f.recent.map((d) => [X(d.date), Y(d.value)]), [lx, ly] = stars[stars.length - 1];
  const ex = X(end.date), ey = Y(end.value), wave = (y) => `M-20 ${y}${"q11 -9 22 0t22 0".repeat(Math.ceil((width + 40) / 44))}V${height}H-20Z`;
  svg.innerHTML = `<defs><linearGradient id="glow" gradientUnits="userSpaceOnUse" x1="${lx}" x2="${ex}" y1="0" y2="0"><stop stop-color="#face68"/><stop offset="1" stop-color="#face68" stop-opacity=".22"/></linearGradient>
    ${["#5a76b8", "#3f5a9c"].map((c, i) => `<linearGradient id="sea${i}">${[[0, 0], [0.08, 1], [0.92, 1], [1, 0]].map(([at, o]) => `<stop offset="${at}" stop-color="${c}" stop-opacity="${o}"/>`).join("")}</linearGradient>`).join("")}</defs>
    <path class="beam" style="transform-origin:${lx}px ${ly}px" d="M${lx} ${ly}L${ex} ${Y(end.high)}V${Y(end.low)}Z" fill="url(#glow)"/>
    <path d="M${stars.map((p) => p.join(" ")).join("L")}" fill="none" stroke="#fbeee6" stroke-width="2" stroke-dasharray="2 6" stroke-linecap="round" opacity=".75"/>
    <path d="${stars.slice(0, -1).map(([x, y]) => star(x, y, narrow ? 8 : 11)).join("")}" fill="#fffcf7"/>
    <path d="M${lx + 20} ${ly + (ey - ly) * (20 / (ex - lx))}L${ex} ${ey}" stroke="#fffcf7" stroke-width="3.500" stroke-linecap="round" stroke-dasharray="1 10"/>
    <g class="fog" style="--thick:${thick.toFixed(2)}">${FOG.map(([a, b, r], i) => `<g class="bank" style="animation-delay:-${i * 2.3}s"><path transform="translate(${lx + (ex - lx) * a} ${fogTop + (sea - 26 - fogTop) * b}) scale(${r * (narrow ? 0.62 : 1)})" d="M-70 14C-92 14-90-12-66-10-60-34-24-34-18-16-4-38 34-32 34-10 58-20 82-4 70 10 66 18 40 14 34 14Z"/></g>`).join("")}</g>
    <circle cx="${ex}" cy="${ey}" r="7" fill="#3b2148" stroke="#fffcf7" stroke-width="3.500"/>
    <path fill="url(#sea0)" d="${wave(sea - 8)}"/>
    <g transform="translate(${lx} ${ly})">${lighthouse(sea - ly - 8)}</g>
    <g transform="translate(${lx + (ex - lx) * 0.6} ${sea + 8})"><image class="moored" href="assets/boat.webp" x="-34" y="-46" width="68" height="55"/></g>
    <path fill="url(#sea1)" d="${wave(sea)}"/>
    <text class="v" text-anchor="end" x="${lx - 18}" y="${ly - 16}">${last.value.toFixed(2)}</text>
    <text class="v" x="${ex + 13}" y="${ey + 5}">${end.value.toFixed(2)}</text>
    <text x="${ex + 8}" y="${Y(end.high) + 4}">${end.high.toFixed(2)}</text><text x="${ex + 8}" y="${Y(end.low) + 4}">${end.low.toFixed(2)}</text>
    <text x="${left + 16}" y="${height - 14}">${dayOf(f.recent[0].date)}</text>
    <text text-anchor="middle" x="${lx}" y="${height - 14}">${dayOf(last.date)}</text>
    <text text-anchor="middle" x="${ex}" y="${height - 14}">${dayOf(end.date)}</text>`;
}
