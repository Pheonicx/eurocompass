// Hand-drawn style line charts, as inline SVG.
import { dayOf } from "./format.js";

const COIN = "assets/coin.webp";

function curve(pts) {
  return pts.reduce((d, [x, y], i) => {
    if (!i) return `M${x} ${y}`;
    const [px, py] = pts[i - 1], m = (px + x) / 2;
    return `${d}C${m} ${py} ${m} ${y} ${x} ${y}`;
  }, "");
}
const line = (d, colour, width, extra = "") =>
  `<path class="ln" pathLength="1" d="${d}" fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round" filter="url(#wob)" ${extra}/>`;

// On phones the charts scroll sideways: start at the newest day.
const showNewest = (svg) => { svg.parentElement.scrollLeft = svg.parentElement.scrollWidth; };

// points: [{date, value}]; bestIndex gets the coin.
export function drawHistory(svg, points, bestIndex) {
  const v = points.map((p) => p.value), min = Math.min(...v), span = Math.max(Math.max(...v) - min, 0.4);
  const pts = v.map((value, i) => [46 + i * (1088 / Math.max(1, v.length - 1)), 248 - ((value - min) / span) * 176]);
  const d = curve(pts);
  svg.innerHTML = line(d, "var(--rose)", 17, 'opacity=".55" transform="translate(4 6)"') + line(d, "var(--on)", 5) +
    pts.map(([x, y], i) => `<g>${i === bestIndex
      ? `<image href="${COIN}" x="${x - 21}" y="${y - 21}" width="42" height="42"/>`
      : `<circle cx="${x}" cy="${y}" r="7" fill="var(--paper)" stroke="var(--on)" stroke-width="3.5"/>`}
      <text class="v" text-anchor="middle" x="${x}" y="${y - (i === bestIndex ? 32 : 20)}">${v[i].toFixed(2)}</text>
      <text class="day" text-anchor="middle" x="${x}" y="316">${dayOf(points[i].date)}</text></g>`).join("");
  showNewest(svg);
}

// f: result of forecast()
export function drawForecast(svg, f) {
  const t0 = Date.parse(f.recent[0].date), end = f.points[f.points.length - 1], last = f.recent[f.recent.length - 1];
  const all = [...f.recent.map((d) => d.value), ...f.points.flatMap((p) => [p.low, p.high])];
  const min = Math.min(...all), span = Math.max(Math.max(...all) - min, 0.4);
  const X = (date) => 40 + ((Date.parse(date) - t0) / (Date.parse(end.date) - t0)) * 650;
  const Y = (value) => 262 - ((value - min) / span) * 212;
  const lastPt = [X(last.date), Y(last.value)];
  const top = [lastPt, ...f.points.map((p) => [X(p.date), Y(p.high)])], low = [lastPt, ...f.points.map((p) => [X(p.date), Y(p.low)])];
  const ex = X(end.date), ey = Y(end.value);
  svg.innerHTML = `<defs><pattern id="dots" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><circle cx="4" cy="4" r="2.3" fill="#f6accf"/></pattern></defs>
    <path d="M${top.map((p) => p.join(" ")).join("L")}L${low.reverse().map((p) => p.join(" ")).join("L")}Z" fill="url(#dots)" opacity=".62"/>` +
    line(curve(f.recent.map((d) => [X(d.date), Y(d.value)])), "var(--on)", 5) +
    `<path d="M${lastPt.join(" ")}L${f.points.map((p) => `${X(p.date)} ${Y(p.value)}`).join("L")}" fill="none" stroke="#face68" stroke-width="5" stroke-linecap="round" stroke-dasharray="1 13"/>
    <image href="${COIN}" x="${lastPt[0] - 20}" y="${lastPt[1] - 20}" width="40" height="40"/>
    <circle cx="${ex}" cy="${ey}" r="8" fill="#3b2148" stroke="#face68" stroke-width="4"/>
    <text class="v" text-anchor="middle" x="${lastPt[0]}" y="${lastPt[1] - 30}">${last.value.toFixed(2)}</text>
    <text class="v" x="${ex + 14}" y="${ey + 5}">${end.value.toFixed(2)}</text>
    <text class="day" x="40" y="316">${dayOf(f.recent[0].date)}</text>
    <text class="day" text-anchor="middle" x="${lastPt[0]}" y="316">${dayOf(last.date)}</text>
    <text class="day" text-anchor="middle" x="${ex}" y="316">${dayOf(end.date)}</text>`;
  showNewest(svg);
}
