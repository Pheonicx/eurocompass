// The night sky: stars, and behind the headline a shooting star and on wide screens the Plough,
// whose two end stars point to the North Star. Sailors found north that way before compasses.
const STRIPS = 8; // the stars come out strip by strip, following the moon across

// Right ascension in hours and declination in degrees.
const PLOUGH = [[13.79, 49.3], [13.4, 54.9], [12.9, 56], [12.26, 57], [11.9, 53.7], [11.03, 56.4], [11.06, 61.75]];
const NORTH = [2.53, 89.3];
const LINES = "0 1 2 3 4 5 6 3".split(" ").map(Number);

// Looking north with the pole overhead, one unit per degree.
function place([hours, dec]) {
  const turn = (hours - 11.05) * 15 * Math.PI / 180, r = 90 - dec;
  return [-r * Math.sin(turn), r * Math.cos(turn)];
}

const sparkle = (x, y, s) => `M${x} ${y - s}Q${x} ${y} ${x + s} ${y} ${x} ${y} ${x} ${y + s} ${x} ${y} ${x - s} ${y} ${x} ${y} ${x} ${y - s}Z`;

function plough(left, top, scale) {
  const at = (p) => { const [x, y] = place(p); return [left + (x + 27) * scale, top + (y + 2) * scale].map((n) => +n.toFixed(1)); };
  const stars = PLOUGH.map(at), north = at(NORTH);
  return `<g class="plough"><path class="join" pathLength="1" d="M${LINES.map((i) => stars[i].join(" ")).join("L")}"/>
    <path class="point" d="M${stars[6].join(" ")}L${north.join(" ")}"/>
    ${stars.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4"/>`).join("")}
    <path class="tw" d="${sparkle(...north, 15)}"/><text x="${north[0] + 18}" y="${north[1] + 6}">north</text></g>`;
}

export function wireSky(hero) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("class", "scene sky");
  svg.setAttribute("aria-hidden", "true");
  hero.prepend(svg);
  const draw = () => {
    const box = hero.getBoundingClientRect(), w = box.width, h = box.height - 190;
    const inHero = (rects) => [
      Math.min(...rects.map((r) => r.left)) - box.left - 8, Math.min(...rects.map((r) => r.top)) - box.top - 4,
      Math.max(...rects.map((r) => r.right)) - box.left + 8, Math.max(...rects.map((r) => r.bottom)) - box.top + 4];
    // Where the letters are, because a paragraph's own box is as wide as its column.
    const letters = (el) => {
      const rects = [], walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), range = document.createRange();
      while (walk.nextNode()) { range.selectNodeContents(walk.currentNode); rects.push(...range.getClientRects()); }
      return rects;
    };
    // Keep stars out from behind small words.
    const words = [...hero.querySelectorAll("nav a,.copy p,.cta a,.ph,figcaption")].map(letters).filter((r) => r.length).map(inHero);
    const ticket = hero.querySelector(".calc"), calc = inHero([(ticket ?? hero.querySelector(".board")).getBoundingClientRect()]), copy = words.reduce((right, r) => Math.max(right, r[1] > 300 ? r[2] : 0), 0);
    const gap = calc[0] - copy;
    let drawn = "";
    if (ticket && w > 1000 && gap > 210) {
      const scale = Math.min(6.6, (gap - 20) / 34);
      const left = copy + (gap - 34 * scale) / 2;
      drawn = plough(left, 335, scale);
      words.push([left - 10, 315, left + 34 * scale, 335 + 44 * scale]);
    }
    // The same "random" sky each time, so it doesn't jump when the page is resized.
    let seed = 7;
    const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const strips = Array.from({ length: STRIPS }, () => "");
    const count = Math.round(Math.min(300, 90 + (w * h) / 4600));
    for (let i = 0; i < count; i++) {
      const fx = next(), x = Math.round(fx * w), y = Math.round(next() ** 1.25 * h), size = next(), tint = Math.floor(next() * 5);
      const inside = ([l, t, r, b]) => x > l && x < r && y > t && y < b;
      if (words.some(inside) || inside(calc)) continue;
      strips[Math.floor(fx * STRIPS)] += size > 0.72
        ? `<path class="tw t${tint}" style="animation-delay:-${(size * 40 % 5).toFixed(1)}s" d="${sparkle(x, y, Math.round(6 + (size - 0.72) * 30))}"/>`
        : `<circle class="t${tint}" cx="${x}" cy="${y}" r="${(1 + size * 2).toFixed(1)}"/>`;
    }
    svg.setAttribute("viewBox", `0 0 ${w} ${box.height}`);
    svg.innerHTML = strips.map((s, i) => `<g class="strip" style="--i:${i}">${s}</g>`).join("") + drawn
      + (!ticket ? "" : '<g class="shoot"><path d="M0 0-120-26-118-20Z"/><path d="M0-11 3-3 11 0 3 3 0 11-3 3-11 0-3-3Z"/></g>');
  };
  new ResizeObserver(draw).observe(hero);
}
