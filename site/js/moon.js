// The night button shows the moon as it really looks right now, worked out from the date alone.
const RAD = Math.PI / 180;
const R = 40;

// Meeus, Astronomical Algorithms, chapter 48. `angle` runs from 0 (new) through 180 (full) to 360.
export function moonAt(time) {
  const T = (time / 86400000 + 2440587.5 - 2451545) / 36525;
  const D = (297.8501921 + 445267.1114034 * T) * RAD;
  const sun = (357.5291092 + 35999.0502909 * T) * RAD;
  const moon = (134.9633964 + 477198.8675055 * T) * RAD;
  const raw = D / RAD + 6.289 * Math.sin(moon) - 2.1 * Math.sin(sun) + 1.274 * Math.sin(2 * D - moon)
    + 0.658 * Math.sin(2 * D) + 0.214 * Math.sin(2 * moon) + 0.11 * Math.sin(D);
  const angle = ((raw % 360) + 360) % 360;
  return { angle, lit: (1 - Math.cos(angle * RAD)) / 2, growing: angle < 180 };
}

export function moonWords({ angle, lit, growing }) {
  if (Math.abs(angle - 180) < 7) return "full";
  if (angle < 7 || angle > 353) return "new, all dark";
  return `${Math.round(lit * 100)}% lit, ${growing ? "growing" : "shrinking"}`;
}

// The sunlit part, as seen from Bangladesh and Germany: it grows from the right and shrinks to the left.
export function litShape(angle) {
  const a = ((angle % 360) + 360) % 360;
  const growing = a < 180, more = a > 90 && a < 270;
  const edge = Math.abs(R * Math.cos(a * RAD)).toFixed(2);
  return `M0 -${R}A${R} ${R} 0 0 ${growing ? 1 : 0} 0 ${R}A${edge} ${R} 0 0 ${growing === more ? 1 : 0} 0 -${R}Z`;
}

const star = (x, y, s) => `<path class="tw" d="M${x} ${y - s}Q${x} ${y} ${x + s} ${y} ${x} ${y} ${x} ${y + s} ${x} ${y} ${x - s} ${y} ${x} ${y} ${x} ${y - s}Z"/>`;
const SEAS = `<path d="M-19 -22C-9 -31 3 -25 1 -16S-15 -5 -21 -10 -25 -18 -19 -22ZM9 -20C17 -26 27 -17 24 -9S10 -7 8 -12 5 -17 9 -20ZM-27 4C-20 -1 -10 4 -12 12S-26 19 -29 13 -31 7 -27 4Z"/><circle cx="12" cy="7" r="5"/><circle cx="4" cy="26" r="6.5"/><circle cx="23" cy="17" r="3.5"/>`;
const MOON = `<svg viewBox="-60 -60 120 120" aria-hidden="true"><defs><clipPath id="lit"><path/></clipPath></defs>
  <circle class="glow" r="50"/>${star(-49, -37, 8)}${star(50, 36, 6)}${star(46, -46, 5)}
  <g class="ball"><circle r="${R}" fill="#4b4378"/><g fill="#3b3462">${SEAS}</g>
  <g clip-path="url(#lit)"><circle r="${R}" fill="#fde7ae"/><g fill="#e9b04f">${SEAS}</g><circle r="${R}" fill="url(#dots)"/></g>
  <circle r="${R}" fill="none" stroke="#2a1a16" stroke-width="5"/></g></svg>`;

// Returns { show, play }: show draws today's shape, play runs through the shapes up to it.
export function wireMoon(button, words) {
  button.querySelector(".mo").innerHTML = MOON;
  const lit = button.querySelector("#lit path"), glow = button.querySelector(".glow");
  let frame = 0, now;
  const draw = (angle) => {
    lit.setAttribute("d", litShape(angle));
    glow.style.opacity = 0.05 + 0.2 * (1 - Math.cos(angle * RAD)) / 2;
  };
  const show = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    now = moonAt(Date.now());
    draw(now.angle);
    const [size, way] = moonWords(now).split(", ");
    words.innerHTML = size + (way ? `<i>, ${way}</i>` : "");
  };
  // A whole month ends on the same shape it started from, so it can follow the mouse without a jump.
  const play = (wholeMonth) => {
    if (frame && wholeMonth) return;
    show();
    if (document.body.classList.contains("still") || matchMedia("(prefers-reduced-motion:reduce)").matches) return;
    const from = wholeMonth ? now.angle - 360 : 0, span = now.angle - from, ms = 900 + span * 5;
    let start;
    const step = (t) => {
      start ??= t;
      const k = Math.min(1, (t - start) / ms);
      draw(from + span * (1 - (1 - k) ** 3));
      frame = k < 1 ? requestAnimationFrame(step) : 0;
    };
    draw(from);
    frame = requestAnimationFrame(step);
  };
  show();
  return { show, play };
}
