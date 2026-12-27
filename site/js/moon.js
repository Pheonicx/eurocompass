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

const SEAS = `<circle cx="-25" cy="-16" r="6"/><circle cx="22" cy="-24" r="7"/><circle cx="-4" cy="-31" r="4"/><circle cx="29" cy="12" r="4.5"/><circle cx="-18" cy="27" r="5"/><circle cx="13" cy="30" r="4"/>`;
// Asleep, but one eye opens now and then to check on you.
const FACE = `<path d="M-20-2Q-13 6-6-2M-5 14Q2 20 9 13"/><path class="shut" d="M8-3Q15 5 22-3"/><g class="open"><circle cx="15" cy="-1" r="5.5"/></g>`;
const MOON = `<svg viewBox="-60 -60 120 120" aria-hidden="true"><defs><clipPath id="lit"><path/></clipPath></defs>
  <circle class="glow" r="50"/><g class="zz"><text x="-42" y="-34">z</text><text x="-42" y="-34">z</text><text x="-42" y="-34">z</text></g>
  <g class="ball"><circle r="${R}" fill="#4b4378"/><g fill="#3b3462">${SEAS}</g><g class="face" stroke="#a79bd6">${FACE}</g>
  <g clip-path="url(#lit)"><circle r="${R}" fill="#fde7ae"/><g fill="#efbe67">${SEAS}</g><circle r="${R}" fill="url(#dots)"/>
  <g fill="#f08cb4"><circle cx="-22" cy="9" r="4.5"/><circle cx="25" cy="7" r="4.5"/></g><g class="face" stroke="#2a1a16">${FACE}</g></g>
  <circle r="${R}" fill="none" stroke="#2a1a16" stroke-width="5"/></g></svg>`;

// Rises over the hut on the Bangladesh side, crosses the sky and stops at the button.
function cross(button, ms) {
  const hero = button.closest("header").getBoundingClientRect(), spot = button.getBoundingClientRect();
  const x = hero.left - spot.left + hero.width * 0.06, y = Math.min(hero.height - 260, innerHeight * 0.8) - (spot.top - hero.top);
  const top = -(spot.top - hero.top) * 0.5; // the highest point of the arc
  const frames = Array.from({ length: 25 }, (_, i) => {
    const k = i / 24, back = 1 - k;
    return { transform: `translate(${x * back ** 1.4}px,${y * back ** 3 + top * 3 * k * back}px) rotate(${-300 * back}deg)` };
  });
  button.classList.add("rising");
  const trip = button.querySelector(".mo").animate(frames, { duration: ms, easing: "cubic-bezier(.45,.05,.4,1)" });
  trip.onfinish = trip.oncancel = () => button.classList.remove("rising");
  return trip;
}

// Returns { show, rise, month, set }.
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
  const calm = () => document.body.classList.contains("still") || matchMedia("(prefers-reduced-motion:reduce)").matches;
  const run = (from, ms) => {
    const span = now.angle - from;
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
  let trip;
  const set = () => { trip?.cancel(); trip = null; };
  const rise = () => {
    show(); set();
    if (calm()) return;
    trip = cross(button, 3600);
    run(0, 4000);
  };
  // A whole month ends on the shape it started from, so there is no jump.
  const month = () => {
    if (frame || calm()) return;
    show();
    run(now.angle - 360, 2700);
  };
  show();
  return { show, rise, month, set };
}
