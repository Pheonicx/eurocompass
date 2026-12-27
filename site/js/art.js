// Line drawings that react to the data. Painted pictures live in assets/; anything that has to
// change colour, move in parts or show a number is drawn here instead.

const INK = "#2a1a16";
const HULL = { CITY: "#dc4a37", SONALI: "#f2b53c", PRIME: "#4a78cc", EBL: "#2f9a63", BRAC: "#dd4b99" };
const SHIRTS = ["#fffcf7", "#face68", "#f6accf", "#b2d8ba"];
export const ink = (w) => `stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
// Printed dots, to match the painted pictures. #dots is defined in index.html.
const shade = (d) => `<path d="${d}" fill="url(#dots)"/>`;

export const person = (x, y, shirt, cls = "rower") => `<g class="${cls}"><path d="M${x - 9} ${y + 22}C${x - 8} ${y + 8} ${x - 1} ${y + 3} ${x + 5} ${y + 6}S${x + 10} ${y + 18} ${x + 9} ${y + 22}Z" fill="${shirt}" ${ink(3)}/>
  <circle cx="${x + 5}" cy="${y - 3}" r="7" fill="#9a5b3c" ${ink(3)}/><path d="M${x - 2} ${y - 4}C${x - 1} ${y - 12} ${x + 10} ${y - 13} ${x + 12} ${y - 5} ${x + 7} ${y - 7} ${x + 2} ${y - 7} ${x - 2} ${y - 4}Z" fill="${INK}"/></g>`;
const oar = (x) => `<g class="oar" style="transform-origin:${x + 6}px 58px"><path d="M${x + 10} 52 ${x - 12} 88" ${ink(4.5)}/><path d="M${x - 8} 80 ${x - 17} 98 ${x - 8} 98 ${x - 3} 84Z" fill="#fffcf7" ${ink(3)}/></g>`;

// Five kinds of boat from Bangladesh's rivers, all heading right. Each moves in its own way.
const VESSELS = {
  // The long racing boat of the nouka baich, with a crew that rows together.
  racer(c) {
    const seats = [76, 104, 132, 160, 188], hull = "M6 28C26 56 62 63 122 63S212 55 244 16C240 60 206 86 122 86S22 74 6 28Z";
    return `${seats.map((x, i) => person(x, 40, SHIRTS[i % 4])).join("")}<path d="${hull}" fill="${c}" ${ink(4)}/>${shade(hull)}
      <path d="M22 54C52 72 84 75 122 75S200 71 232 47" fill="none" stroke="#fffcf7" stroke-width="4" stroke-dasharray="1 9" stroke-linecap="round"/>${seats.map(oar).join("")}`;
  },
  // A covered country boat, pushed along by a boatman with a pole.
  sampan(c) {
    const hull = "M8 46C40 60 80 64 126 64S206 58 240 34C232 72 196 88 126 88S24 80 8 46Z", roof = "M76 62C78 18 98 8 126 8S176 18 180 62Z";
    return `<path d="${roof}" fill="#d9a55c" ${ink(4)}/><path d="M92 61C93 24 104 11 112 9M112 62C112 28 118 14 126 8M146 62C146 28 140 14 126 8M164 61C163 24 152 11 142 9M81 40H175M86 25H168" fill="none" stroke="#8a5a24" stroke-width="3"/>${shade(roof)}
      <path d="M160 62C160 38 166 28 171 30 178 40 180 52 180 62Z" fill="${INK}"/>
      <g class="punt" style="transform-origin:212px 46px">${person(206, 32, "#fffcf7", "man")}<path d="M222 2 200 104" ${ink(4.5)}/></g>
      <path d="${hull}" fill="${c}" ${ink(4)}/>${shade(hull)}<path d="M30 66C70 78 176 79 218 61" fill="none" stroke="${INK}" stroke-width="3"/>`;
  },
  // A cargo boat under a big patched sail that fills with wind.
  sail(c) {
    const hull = "M10 52C44 62 82 65 128 65S204 60 238 40C228 74 194 88 128 88S26 82 10 52Z", cloth = "M76 -20C104 -12 150 -12 182 -22 200 0 200 28 186 48 150 56 106 56 74 48 88 26 88 2 76 -20Z";
    return `<path d="M126 66V-30" ${ink(6)}/><g class="cloth-sail" style="transform-origin:126px 14px"><path d="${cloth}" fill="#fffcf7" ${ink(4)}/>
      <path d="M86 -3C116 3 160 3 195 -4L198 20C160 27 118 27 86 20Z" fill="${c}" ${ink(3)}/><path d="M112 29H136V48H112Z" fill="#face68" ${ink(3)}/>${shade(cloth)}</g><path d="M72 -20 186 -24" ${ink(5)}/>
      ${person(206, 38, "#f6accf", "man")}<path d="${hull}" fill="#8a4b22" ${ink(4)}/>${shade(hull)}<path d="M26 66C66 77 180 78 222 60" fill="none" stroke="${c}" stroke-width="6" stroke-linecap="round"/>`;
  },
  // The mayurpankhi, a festival boat with a peacock for a prow.
  peacock(c) {
    const hull = "M8 40C34 60 74 64 120 64 164 64 194 62 204 40 209 20 204 4 218 -8 236 -10 238 8 230 18 226 60 204 88 122 88S24 76 8 40Z";
    return `<g class="crest"><path d="M222 -8 214 -28M226 -9 226 -31M230 -7 238 -27" ${ink(3)}/><g fill="#face68" ${ink(2.5)}><circle cx="213" cy="-29" r="4"/><circle cx="226" cy="-32" r="4"/><circle cx="239" cy="-28" r="4"/></g></g>
      <path d="M92 62V30M156 62V30" ${ink(5)}/><path d="M80 31C98 27 110 14 124 4 138 14 150 27 168 31Z" fill="${c}" ${ink(4)}/><path d="M124 4V-7" ${ink(4)}/><path d="M80 31q7 9 14.7 0 7.3 9 14.7 0 7.3 9 14.7 0 7.3 9 14.7 0 7.3 9 14.7 0 7.3 9 14.5 0" fill="#face68" ${ink(2.5)}/>
      ${person(120, 40, "#face68", "man")}<path d="${hull}" fill="#2c8fa3" ${ink(4)}/>${shade(hull)}<path d="M236 2 249 7 235 12Z" fill="#f2b53c" ${ink(3)}/><circle cx="225" cy="2" r="3.5" fill="${INK}"/>
      <g fill="#face68" ${ink(2.5)}>${[44, 72, 100, 128, 156, 184].map((x) => `<circle cx="${x}" cy="75" r="6"/>`).join("")}</g><g fill="${c}">${[44, 72, 100, 128, 156, 184].map((x) => `<circle cx="${x}" cy="75" r="2.5"/>`).join("")}</g>${[62, 178].map(oar).join("")}`;
  },
  // A Dhaka river launch: two decks and a smoking funnel.
  launch(c) {
    const hull = "M12 56H242C238 74 226 88 208 88H40C24 86 14 74 12 56Z";
    return `<g fill="#fffcf7" ${ink(2.5)}>${[0, 1, 2].map((i) => `<circle class="puff" style="animation-delay:${-0.8 * i}s" cx="96" cy="-16" r="8"/>`).join("")}</g><path d="M86 6V-14H106V6Z" fill="${c}" ${ink(4)}/><path d="M86 -6H106" stroke="${INK}" stroke-width="6"/>
      <path d="M62 6H190L198 30H62Z" fill="#fffcf7" ${ink(4)}/><path d="M48 30H214L222 56H48Z" fill="#fffcf7" ${ink(4)}/><g fill="#78a2dc" ${ink(2.5)}>${[74, 98, 122, 146].map((x) => `<path d="M${x} 12h13v11h-13Z"/>`).join("")}${[62, 88, 114, 140, 166].map((x) => `<path d="M${x} 37h14v12h-14Z"/>`).join("")}<path d="M170 12h13l4 11h-17ZM192 37h15l4 12h-19Z"/></g>
      <path d="${hull}" fill="${c}" ${ink(4)}/>${shade(hull)}<path d="M20 68H234" stroke="#fffcf7" stroke-width="4"/><g fill="#face68" ${ink(2.5)}>${[64, 104, 144, 184].map((x) => `<circle cx="${x}" cy="78" r="5"/>`).join("")}</g>`;
  },
};
const FLEET = { CITY: "racer", SONALI: "sampan", PRIME: "sail", EBL: "launch", BRAC: "peacock" };

// The flag at the back carries the bank's place in the race.
export function vessel(key) {
  const kind = FLEET[key] ?? "racer";
  return `<svg class="boat v-${kind}" viewBox="0 0 250 108" aria-hidden="true">${VESSELS[kind](HULL[key] ?? "#8a7768")}
    <path d="M30 58V4" ${ink(4)}/><path class="cloth" d="M30 4C16 -1 8 10 -10 4V30C8 36 16 25 30 30Z" fill="#fffcf7" ${ink(3)}/></svg>`;
}

// The start: river steps with a rickshaw waiting at the top.
export const GHAT = `<svg viewBox="0 0 360 170" aria-hidden="true"><path d="M0 92C70 80 130 84 196 96L212 170H0Z" fill="var(--land)" ${ink(4)}/>
  <g fill="#e2a26c" ${ink(4)}><path d="M190 96H236V114H190ZM196 114H266V132H196ZM202 132H298V150H202ZM206 150H330V172H206Z"/></g><path d="M190 96H236V114H266V132H298V150H330V172H206Z" fill="url(#dots)"/>
  <path d="M56 88C52 60 58 36 50 14" fill="none" stroke="${INK}" stroke-width="13"/><path d="M56 88C52 60 58 36 50 14" fill="none" stroke="#b9753a" stroke-width="6"/><g fill="#2f9a63" ${ink(3.5)}><path d="M50 14C30 -4 10 0 0 18 18 12 34 16 50 14ZM50 14C64 -8 90 -4 98 16 80 8 66 14 50 14ZM50 14C30 14 16 28 14 48 26 32 38 24 50 14ZM50 14C68 16 80 30 82 50 70 34 62 24 50 14Z"/></g>
  <g ${ink(4)}><path d="M104 40C104 22 124 14 146 18L150 52H108Z" fill="#dc4a37"/><path d="M106 34 148 30M107 43 149 41" stroke="#face68" stroke-width="3"/><path d="M106 52H150V66H112Z" fill="#4a78cc"/><path d="M148 62 176 66 188 40M176 66 194 80M180 40H194M150 44 176 66" fill="none"/><g fill="#fffcf7"><circle cx="122" cy="76" r="13"/><circle cx="194" cy="80" r="13"/></g><circle cx="122" cy="76" r="2"/><circle cx="194" cy="80" r="2"/></g></svg>`;

// The finish: the Brandenburg Gate, with a flag to row towards.
export const GATE = `<svg viewBox="0 0 360 170" aria-hidden="true"><path d="M20 172C40 130 90 116 150 114S300 110 360 112V172Z" fill="var(--land)" ${ink(4)}/>
  <path d="M148 114V62M172 114V62M212 114V62M236 114V62M276 114V62M300 114V62" stroke="${INK}" stroke-width="18"/><path d="M148 112V62M172 112V62M212 112V62M236 112V62M276 112V62M300 112V62" stroke="#f0cf94" stroke-width="10"/>
  <path d="M132 112H188V122H132ZM204 112H244V122H204ZM260 112H316V122H260ZM130 46H318V64H130ZM142 34H306V46H142ZM180 22H268V34H180Z" fill="#e6bd78" ${ink(4)}/><path d="M130 46H318V64H130ZM142 34H306V46H142Z" fill="url(#dots)"/><path d="M150 55H298" stroke="${INK}" stroke-width="3" stroke-dasharray="10 9"/>
  <path d="M192 22C192 10 200 6 206 10L210 22M212 22C212 8 220 4 226 9L230 22M234 22H256M244 22V4M238 10H250" fill="#5fae8d" ${ink(4)}/><circle cx="244" cy="0" r="5" fill="#5fae8d" ${ink(3)}/>
  <path d="M84 122V58" ${ink(5)}/><g class="wave-flag" ${ink(3)}><path d="M84 58C70 52 60 64 42 58V68C60 74 70 62 84 68Z" fill="${INK}"/><path d="M84 68C70 62 60 74 42 68V78C60 84 70 72 84 78Z" fill="#dc4a37"/><path d="M84 78C70 72 60 84 42 78V88C60 94 70 82 84 88Z" fill="#face68"/></g></svg>`;

// The mother duck marks the chosen day and each duckling is one day. Their waterline is at 0,0.
export const DUCK = `<g ${ink(3.5)}><path d="M-34-20C-26-8-8-14 4-14 6-24 2-30 4-38 8-52 30-50 30-34 30-24 24-20 26-10 28 6 14 13-4 13S-32 6-34-20Z" fill="#fffcf7"/><path d="M29-38 44-33 29-29Z" fill="#f2b53c"/><circle cx="20" cy="-37" r="2.5" fill="${INK}" stroke="none"/><path d="M-18-4C-10-10 4-10 10-5 4 5-10 6-18-4Z" fill="#c9d3dc"/><path d="M5-24C12-20 20-20 27-23" stroke="#2f9a63" stroke-width="5"/></g>`;
export const DUCKLING = `<g ${ink(3)}><path d="M-15-9C-11-4-4-6 1-6 0-19 17-20 16-8 15-3 15 6 2 6S-14 2-15-9Z" fill="#face68"/><path d="M15-11 22-8 15-6Z" fill="#dc4a37"/><circle cx="10" cy="-11" r="1.6" fill="${INK}" stroke="none"/></g>`;

// The far end of the trip: a German city, with a train to catch.
export const CITYLINE = `<svg viewBox="0 0 1100 330" aria-hidden="true"><g ${ink(4)}>
  <path d="M96 300V128M96 128V26" stroke-width="13"/><path d="M96 300V128" stroke="#c9d3dc" stroke-width="6"/><path d="M96 80V30" stroke="#dc4a37" stroke-width="6"/><circle cx="96" cy="112" r="27" fill="#c9d3dc"/><path d="M70 116H122" stroke-width="7"/><path d="M80 300 90 210H102L112 300Z" fill="#c9d3dc"/>
  <path d="M156 300V206H244V300Z" fill="#f6accf"/><path d="M148 206 200 168 252 206Z" fill="#8a4b22"/><path d="M172 224h18v24h-18ZM210 224h18v24h-18ZM172 262h18v24h-18ZM210 262h18v24h-18Z" fill="#face68"/>
  <path d="M296 300V150L322 38 348 150V300ZM372 300V150L398 38 424 150V300Z" fill="#8c93b0"/><path d="M424 300V196H540V300Z" fill="#a5abc4"/><path d="M340 196 360 160 380 196V300H340Z" fill="#a5abc4"/><path d="M424 196 440 172H530L540 196Z" fill="#5c6388"/><circle cx="360" cy="214" r="12" fill="#face68"/><path d="M348 300V262C348 246 372 246 372 262V300Z" fill="#8a4b22"/>
  <path d="M322 160V210M398 160V210M322 232V282M398 232V282M322 26V46M314 33H330M398 26V46M390 33H406" /><path d="M446 226C446 212 460 212 460 226V270H446ZM478 226C478 212 492 212 492 226V270H478ZM510 226C510 212 524 212 524 226V270H510Z" fill="#78a2dc"/>
  <path d="M590 300V212H850V300Z" fill="#fbe3b8"/><path d="M668 212V300M690 212V300M716 212V300M742 212V300M766 212V300" stroke-width="8"/><path d="M652 212 717 170 782 212Z" fill="#fffcf7"/><path d="M582 212H652M782 212H858" stroke-width="8"/><path d="M606 232h20v36h-20ZM636 232h16v36h-16ZM790 232h16v36h-16ZM816 232h20v36h-20Z" fill="#78a2dc"/><circle cx="717" cy="196" r="8" fill="#face68"/>
  <path d="M900 300V146H956V300Z" fill="#b2d8ba"/><path d="M956 300V186H1030V300Z" fill="#4a78cc"/><path d="M912 164h12v14h-12ZM934 164h12v14h-12ZM912 194h12v14h-12ZM934 194h12v14h-12ZM912 224h12v14h-12ZM934 224h12v14h-12Z" fill="#face68"/><path d="M970 204H1016M970 222H1016M970 240H1016" stroke="#fffcf7"/></g>
  <path d="M296 150H348V300H296ZM372 150H424V300H372ZM590 212H850V300H590ZM156 206H244V300H156ZM900 146H956V300H900ZM956 186H1030V300H956Z" fill="url(#dots)"/>
</svg>`;

export const TRAIN = `<svg viewBox="0 0 640 96" aria-hidden="true">${[8, 216].map((x) => `<g ${ink(4)}><path d="M${x} 12H${x + 200}V74H${x}Z" fill="#dc4a37"/><path d="M${x} 62H${x + 200}" stroke="#fffcf7" stroke-width="5"/>${[14, 50, 122, 158].map((w) => `<path d="M${x + w} 24h26v22h-26Z" fill="#d8ecfb"/>`).join("")}<path d="M${x + 88} 22h22v52h-22Z" fill="#3b2148"/><path class="door" d="M${x + 88} 22h22v52h-22Z" fill="#fffcf7"/></g>`).join("")}
  <g ${ink(4)}><path d="M424 12H574C604 14 624 44 630 74H424Z" fill="#dc4a37"/><path d="M424 62H626" stroke="#fffcf7" stroke-width="5"/><path d="M584 22C598 28 608 38 614 50H584Z" fill="#d8ecfb"/>${[14, 50, 122].map((w) => `<path d="M${424 + w} 24h26v22h-26Z" fill="#d8ecfb"/>`).join("")}<path d="M512 22h22v52h-22Z" fill="#3b2148"/><path class="door" d="M512 22h22v52h-22Z" fill="#fffcf7"/>
  <path d="M208 66H216M416 66H424" stroke-width="8"/><g fill="#8a7768">${[34, 66, 156, 188, 242, 274, 364, 396, 450, 482, 566, 598].map((x) => `<circle cx="${x}" cy="78" r="9"/>`).join("")}</g></g></svg>`;

// You, with the suitcase from the student file section.
export const TRAVELLER = `<svg viewBox="0 0 74 104" aria-hidden="true"><g ${ink(3.5)}>
  <g class="leg"><path d="M27 66 24 98H34L36 68" fill="#4a78cc"/></g><g class="leg two"><path d="M34 66 37 98H47L44 66" fill="#4a78cc"/></g>
  <path d="M14 38C8 40 8 62 15 64L24 63V38Z" fill="#2f9a63"/><path d="M21 38C27 32 42 32 47 38L49 70H20Z" fill="#dd4b99"/>
  <circle cx="35" cy="20" r="12" fill="#9a5b3c"/><path d="M23 21C20 6 32 2 41 5S49 16 47 19C41 17 36 12 34 12 32 17 27 17 23 21Z" fill="${INK}"/><path d="M40 21v1M37 27Q41 29 43 26" stroke-width="2.5"/>
  <path d="M43 42 57 62" stroke-width="10"/><path d="M43 42 57 62" stroke="#dd4b99" stroke-width="4"/>
  <path d="M54 68V62H64V68" fill="none"/><path d="M46 68H72V96H46Z" fill="#d08a48"/><path d="M52 68V96M66 68V96" stroke="#8a4b22"/><circle cx="59" cy="82" r="4.5" fill="#face68" stroke-width="2"/></g></svg>`;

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
  <g transform="rotate(9 214 200)"><circle cx="214" cy="198" r="21" fill="#face68" stroke="${INK}" stroke-width="3"/><path d="M223 188A13 13 0 1 0 223 208M200 194H216M200 202H216" fill="none" stroke="${INK}" stroke-width="3.5" stroke-linecap="round"/></g></svg>`;
