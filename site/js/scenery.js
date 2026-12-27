// Day/night, pause and the bottom menu.
import { store } from "./format.js";
import { wireMoon } from "./moon.js";
import { wireSky } from "./sky.js";
import { GHAT, GATE } from "./art.js";

export function wireScenery() {
  const root = document.documentElement;
  for (const [id, art] of Object.entries({ ghat: GHAT, gate: GATE })) document.getElementById(id).innerHTML = art;
  const theme = document.getElementById("theme");
  const words = document.getElementById("phase");
  // Just after an update, a browser may still hold the older page, which has no place for the moon.
  const moon = words ? wireMoon(theme, words) : { show() {}, rise() {}, month() {}, set() {} };
  const night = () => root.dataset.theme === "night";
  wireSky(document.getElementById("top"));
  wireSky(document.querySelector("footer"));
  if (night()) moon.rise();
  theme.onclick = () => {
    root.dataset.theme = night() ? "day" : "night";
    store.set("theme", root.dataset.theme);
    if (night()) moon.rise(); else moon.set();
  };
  theme.onpointerenter = (e) => { if (night() && e.pointerType === "mouse") moon.month(); };
  // A page left open for days still shows the right moon when someone comes back to it.
  document.addEventListener("visibilitychange", () => { if (!document.hidden) moon.show(); });
  document.getElementById("pause").onclick = (e) => {
    e.currentTarget.setAttribute("aria-pressed", document.body.classList.toggle("still"));
  };
  // Rest the animations of any section that isn't on screen, so phones stay cool.
  const rest = new IntersectionObserver((entries) => entries.forEach((e) => e.target.classList.toggle("off", !e.isIntersecting)), { rootMargin: "80px" });
  document.querySelectorAll("header,main>section,footer").forEach((el) => rest.observe(el));

  const tabs = [...document.querySelectorAll('#bar a[href^="#"]')];
  const current = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (e.isIntersecting) tabs.forEach((a) => a.hash === "#" + e.target.id ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current"));
  }), { rootMargin: "-45% 0px -54% 0px" });
  tabs.forEach((a) => current.observe(document.querySelector(a.hash)));
}
