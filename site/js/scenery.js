// Day/night, pause and the bottom menu.
import { store } from "./format.js";
import { GHAT, GATE, CITYLINE, TRAIN } from "./art.js";

export function wireScenery() {
  const root = document.documentElement;
  for (const [id, art] of Object.entries({ ghat: GHAT, gate: GATE, cityline: CITYLINE, train: TRAIN })) document.getElementById(id).innerHTML = art;
  document.getElementById("theme").onclick = () => {
    root.dataset.theme = root.dataset.theme === "night" ? "day" : "night";
    store.set("theme", root.dataset.theme);
  };
  document.getElementById("pause").onclick = (e) => {
    e.currentTarget.setAttribute("aria-pressed", document.body.classList.toggle("still"));
  };
  // Rest the animations of any section that isn't on screen, so phones stay cool.
  const rest = new IntersectionObserver((entries) => entries.forEach((e) => e.target.classList.toggle("off", !e.isIntersecting)), { rootMargin: "80px" });
  document.querySelectorAll("header,main>section,footer").forEach((el) => rest.observe(el));

  const tabs = [...document.querySelectorAll("#bar a")];
  const current = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (e.isIntersecting) tabs.forEach((a) => a.hash === "#" + e.target.id ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current"));
  }), { rootMargin: "-45% 0px -54% 0px" });
  tabs.forEach((a) => current.observe(document.querySelector(a.hash)));
}
