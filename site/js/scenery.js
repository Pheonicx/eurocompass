// Day/night, pause, bottom menu, and compass needles that point at the cursor.
import { store } from "./format.js";

export function wireScenery() {
  const root = document.documentElement;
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

  if (!matchMedia("(hover:hover) and (prefers-reduced-motion:no-preference)").matches) return;
  const needles = [...document.querySelectorAll(".rose,.logo svg")].map((el) => {
    el.style.transition = "transform .3s cubic-bezier(.3,1.5,.5,1)";
    return { el, angle: 0 };
  });
  let frame = 0;
  addEventListener("pointermove", (e) => {
    frame ||= requestAnimationFrame(() => {
      frame = 0;
      for (const n of needles) {
        const r = n.el.getBoundingClientRect();
        if (r.bottom < 0 || r.top > innerHeight) continue;
        const target = (Math.atan2(e.clientX - r.x - r.width / 2, r.y + r.height / 2 - e.clientY) * 180) / Math.PI;
        n.angle += ((target - n.angle) % 360 + 540) % 360 - 180; // shortest way round
        n.el.style.transform = `rotate(${n.angle}deg)`;
      }
    });
  });
}
