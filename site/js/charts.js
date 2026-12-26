// Hand-drawn style line charts, as inline SVG drawn at the size they are shown.
import { dayOf } from "./format.js";

const COIN = "assets/coin.webp";
const NARROW = 700;

function curve(pts) {
  return pts.reduce((d, [x, y], i) => {
    if (!i) return `M${x} ${y}`;
    const [px, py] = pts[i - 1], m = (px + x) / 2;
    return `${d}C${m} ${py} ${m} ${y} ${x} ${y}`;
  }, "");
}
const line = (d, colour, width, extra = "") =>
  `<path class="ln" pathLength="1" d="${d}" fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round" filter="url(#wob)" ${extra}/>`;

function size(svg, narrowHeight) {
  const width = Math.round(svg.clientWidth) || 1100, narrow = width < NARROW, height = narrow ? narrowHeight : 330;
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  return { width, height, narrow };
}
// Keep a centred label inside the picture.
const clamp = (x, width, half = 24) => Math.max(half, Math.min(width - half, x));

// points: [{date, value}]; bestIndex gets the coin.
// Wide screens label every day. Phones label the ones that matter and show the rest under your finger.
export function drawHistory(svg, points, bestIndex) {
  const { width, height, narrow } = size(svg, 250);
  const side = narrow ? 16 : 46, bottom = height - 82, last = points.length - 1;
  const v = points.map((p) => p.value), min = Math.min(...v), span = Math.max(Math.max(...v) - min, 0.4);
  const pts = v.map((value, i) => [side + i * ((width - side * 2) / Math.max(1, last)), bottom - ((value - min) / span) * (bottom - (narrow ? 58 : 72))]);
  const d = curve(pts);
  // A coin at the bottom of the line gets its label underneath, clear of the line.
  const offset = (i) => (i !== bestIndex ? -20 : v[i] === min && narrow ? 36 : narrow ? -26 : -32);
  const label = (i) => {
    const [x, y] = pts[i], cx = clamp(x, width);
    return `<text class="v" text-anchor="middle" x="${cx}" y="${y + offset(i)}">${v[i].toFixed(2)}</text>
      <text class="day" text-anchor="middle" x="${cx}" y="${height - 14}">${dayOf(points[i].date)}</text>`;
  };
  let shown = points.map((_, i) => i);
  if (narrow) {
    shown = [last];
    for (const i of [bestIndex, 0]) if (shown.every((s) => Math.abs(pts[s][0] - pts[i][0]) > 62)) shown.push(i);
  }
  const r = narrow ? 5.5 : 7, c = narrow ? 34 : 42;
  svg.innerHTML = line(d, "var(--rose)", narrow ? 13 : 17, 'opacity=".55" transform="translate(4 6)"') + line(d, "var(--on)", narrow ? 4 : 5) +
    pts.map(([x, y], i) => (i === bestIndex
      ? `<image href="${COIN}" x="${x - c / 2}" y="${y - c / 2}" width="${c}" height="${c}"/>`
      : `<circle cx="${x}" cy="${y}" r="${r}" fill="var(--paper)" stroke="var(--on)" stroke-width="3"/>`)).join("") +
    `<g class="labels">${shown.map(label).join("")}</g>` +
    (narrow ? `<rect class="pick" width="${width}" height="${height}" fill="transparent"/>` : "");
  svg.onpointerdown = svg.onpointermove = null;
  if (!narrow) return;
  const labels = svg.querySelector(".labels");
  svg.onpointerdown = svg.onpointermove = (e) => {
    const x = e.clientX - svg.getBoundingClientRect().left;
    const i = pts.reduce((best, p, k) => (Math.abs(p[0] - x) < Math.abs(pts[best][0] - x) ? k : best), 0);
    labels.innerHTML = `<path d="M${pts[i][0]} ${pts[i][1] + 12}V${height - 32}" stroke="var(--on)" stroke-width="2" stroke-dasharray="1 7" stroke-linecap="round"/>
      <circle cx="${pts[i][0]}" cy="${pts[i][1]}" r="10" fill="none" stroke="var(--rose)" stroke-width="5"/>${label(i)}`;
  };
}

// f: result of forecast()
export function drawForecast(svg, f) {
  const { width, height, narrow } = size(svg, 270);
  const t0 = Date.parse(f.recent[0].date), end = f.points[f.points.length - 1], last = f.recent[f.recent.length - 1];
  const all = [...f.recent.map((d) => d.value), ...f.points.flatMap((p) => [p.low, p.high])];
  const min = Math.min(...all), span = Math.max(Math.max(...all) - min, 0.4);
  const left = narrow ? 6 : 40, right = width - (narrow ? 58 : 70), base = height - 58;
  const X = (date) => left + ((Date.parse(date) - t0) / (Date.parse(end.date) - t0)) * (right - left);
  const Y = (value) => base - ((value - min) / span) * (base - (narrow ? 22 : 50));
  const lastPt = [X(last.date), Y(last.value)];
  const top = [lastPt, ...f.points.map((p) => [X(p.date), Y(p.high)])], low = [lastPt, ...f.points.map((p) => [X(p.date), Y(p.low)])];
  const ex = X(end.date), ey = Y(end.value), c = narrow ? 34 : 40, path = (list) => list.map((p) => p.join(" ")).join("L");
  svg.innerHTML = `<defs><pattern id="dots" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><circle cx="4" cy="4" r="2.3" fill="#f6accf"/></pattern></defs>
    <path d="M${path(top)}L${path(low.reverse())}Z" fill="url(#dots)" opacity=".62"/>` +
    line(curve(f.recent.map((d) => [X(d.date), Y(d.value)])), "var(--on)", narrow ? 4 : 5) +
    `<path d="M${lastPt.join(" ")}L${f.points.map((p) => `${X(p.date)} ${Y(p.value)}`).join("L")}" fill="none" stroke="#face68" stroke-width="5" stroke-linecap="round" stroke-dasharray="1 13"/>
    <image href="${COIN}" x="${lastPt[0] - c / 2}" y="${lastPt[1] - c / 2}" width="${c}" height="${c}"/>
    <circle cx="${ex}" cy="${ey}" r="8" fill="#3b2148" stroke="#face68" stroke-width="4"/>
    <text class="v" text-anchor="end" x="${lastPt[0] + 8}" y="${lastPt[1] - 26}">${last.value.toFixed(2)}</text>
    <text class="v" x="${ex + 12}" y="${ey + 5}">${end.value.toFixed(2)}</text>
    <text class="day" x="${left}" y="${height - 14}">${dayOf(f.recent[0].date)}</text>
    <text class="day" text-anchor="middle" x="${lastPt[0]}" y="${height - 14}">${dayOf(last.date)}</text>
    <text class="day" text-anchor="middle" x="${ex}" y="${height - 14}">${dayOf(end.date)}</text>`;
}
