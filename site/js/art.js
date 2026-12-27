// Line drawings that react to the data. Painted pictures live in assets/; anything that has to
// change colour, move in parts or show a number is drawn here instead.

const INK = "#2a1a16";
const HULL = { CITY: "#dc4a37", SONALI: "#f2b53c", PRIME: "#4a78cc", EBL: "#2f9a63", BRAC: "#dd4b99" };
const SHIRTS = ["#fffcf7", "#face68", "#f6accf", "#b2d8ba"];

// A nouka baich racing boat, heading right. The flag carries its place in the race.
export function raceBoat(key) {
  const colour = HULL[key] ?? "#8a7768";
  const rower = (x, i) => `<g class="rower" style="animation-delay:${-0.03 * i}s">
      <path d="M${x - 9} 62C${x - 8} 48 ${x - 1} 43 ${x + 5} 46S${x + 10} 58 ${x + 9} 62Z" fill="${SHIRTS[i % 4]}" stroke="${INK}" stroke-width="3"/>
      <circle cx="${x + 5}" cy="37" r="7" fill="#9a5b3c" stroke="${INK}" stroke-width="3"/><path d="M${x - 2} 36C${x - 1} 28 ${x + 10} 27 ${x + 12} 35 ${x + 7} 33 ${x + 2} 33 ${x - 2} 36Z" fill="${INK}"/></g>`;
  const oar = (x, i) => `<g class="oar" style="transform-origin:${x + 6}px 58px;animation-delay:${-0.03 * i}s"><path d="M${x + 10} 52 ${x - 12} 88" stroke="${INK}" stroke-width="4.500" stroke-linecap="round"/><path d="M${x - 8} 80 ${x - 17} 98 ${x - 8} 98 ${x - 3} 84Z" fill="#fffcf7" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/></g>`;
  const seats = [76, 104, 132, 160, 188];
  return `<svg class="boat" viewBox="0 0 250 108" aria-hidden="true">
    <g class="pole"><path d="M30 50V4" stroke="${INK}" stroke-width="4" stroke-linecap="round"/><path class="cloth" d="M30 4C16 -1 8 10 -10 4V30C8 36 16 25 30 30Z" fill="#fffcf7" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/></g>
    ${seats.map(rower).join("")}
    <path d="M6 28C26 56 62 63 122 63S212 55 244 16C240 60 206 86 122 86S22 74 6 28Z" fill="${colour}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
    <path d="M22 54C52 72 84 75 122 75S200 71 232 47" fill="none" stroke="#fffcf7" stroke-width="4" stroke-dasharray="1 9" stroke-linecap="round"/>
    <path d="M222 53C228 46 234 38 238 31" fill="none" stroke="#fffcf7" stroke-width="5" stroke-linecap="round"/>
    ${seats.map(oar).join("")}</svg>`;
}

// The lighthouse stands on today; its lamp is at 0,0 and the tower reaches down to `height`.
export function lighthouse(height) {
  const h = Math.max(46, height), at = (t) => 9 + 9 * t; // half-width, wider towards the rock
  const band = (a, b) => `M${-at(a)} ${14 + (h - 14) * a}L${at(a)} ${14 + (h - 14) * a}L${at(b)} ${14 + (h - 14) * b}L${-at(b)} ${14 + (h - 14) * b}Z`;
  return `<g stroke="${INK}" stroke-width="3" stroke-linejoin="round">
    <path d="M-40 ${h + 8}C-34 ${h - 12} -20 ${h - 8} -14 ${h - 14}S20 ${h - 12} 26 ${h - 4} 38 ${h - 4} 42 ${h + 8}Z" fill="#6a5478"/>
    <path d="${band(0, 1)}" fill="#fffcf7"/><path d="${band(0.2, 0.42)}${band(0.64, 0.86)}" fill="#ec6eb0"/>
    <path d="M-9 -9H9V13H-9Z" fill="#face68"/><path d="M-14 13H14" stroke-width="5" stroke-linecap="round"/><path d="M-12 -9 0 -23 12 -9Z" fill="#dc4a37"/></g>`;
}

// Suitcase in two layers, so papers can slide in between the lid and the front.
export const CASE_BACK = `<svg viewBox="0 0 340 250" aria-hidden="true"><path class="lid" d="M26 128C24 84 25 44 32 22 120 12 222 12 308 22 316 48 317 88 314 128Z" fill="#b9753a" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/><path d="M42 128C41 90 42 58 46 38 130 29 214 29 294 38 299 62 300 94 298 128Z" fill="#f9c3dc" stroke="${INK}" stroke-width="3"/><path d="M42 74 298 74M42 104 298 104" stroke="#ec6eb0" stroke-width="3" stroke-dasharray="1 10" stroke-linecap="round"/></svg>`;
export const CASE_FRONT = `<svg viewBox="0 0 340 250" aria-hidden="true"><path d="M20 126C110 118 232 118 320 126 326 160 325 206 319 234 232 243 110 243 22 234 15 204 15 160 20 126Z" fill="#d08a48" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>
  <path d="M70 122V239M270 122V239" stroke="${INK}" stroke-width="20"/><path d="M70 125V236M270 125V236" stroke="#8a4b22" stroke-width="14"/><path d="M58 150H82V170H58ZM258 150H282V170H258Z" fill="#face68" stroke="${INK}" stroke-width="4"/>
  <path d="M136 122C136 102 204 102 204 122" fill="none" stroke="${INK}" stroke-width="14" stroke-linecap="round"/><path d="M137 121C140 107 200 107 203 121" fill="none" stroke="#8a4b22" stroke-width="6" stroke-linecap="round"/>
  <g transform="rotate(-7 126 196)"><path d="M96 180H158V212H96Z" fill="#78a2dc" stroke="${INK}" stroke-width="3"/><path d="M103 204C112 186 118 206 127 192S142 204 151 188" fill="none" stroke="#fffcf7" stroke-width="4" stroke-linecap="round"/></g>
  <g transform="rotate(9 214 200)"><circle cx="214" cy="198" r="21" fill="#face68" stroke="${INK}" stroke-width="3"/><path d="M223 188A13 13 0 1 0 223 208M200 194H216M200 202H216" fill="none" stroke="${INK}" stroke-width="3.500" stroke-linecap="round"/></g></svg>`;
