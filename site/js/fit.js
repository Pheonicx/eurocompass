// Keeps words from running into each other or off the page when a phone shows larger text.
const meets = (a, b) => a.right + 6 > b.left && a.left < b.right && a.bottom > b.top && a.top < b.bottom;

// The top row: the moon's words get shorter until they clear the logo. If the logo still reaches the moon, it gets smaller.
function fitTop(top) {
  const logo = top.querySelector(".logo"), button = top.querySelector("#theme"), words = top.querySelector(".ph");
  // Where things rest, whatever the moon is doing right now.
  const box = (el) => {
    let left = 0, up = 0;
    for (let e = el; e && e !== top; e = e.offsetParent) { left += e.offsetLeft; up += e.offsetTop; }
    return { left, top: up, right: left + el.offsetWidth, bottom: up + el.offsetHeight };
  };
  delete top.dataset.tight;
  if (meets(box(logo), box(button))) { top.dataset.tight = "logo"; return; }
  for (const step of ["", "short", "shorter", "none"]) {
    if (step) top.dataset.tight = step;
    if (!meets(box(logo), box(words))) return;
  }
}

// Big sums shrink to the width they have.
function fitSum(el) {
  el.style.setProperty("--fit", 1);
  const room = el.clientWidth / el.scrollWidth;
  if (room < 1) el.style.setProperty("--fit", (room * 0.98).toFixed(3));
}

// The bottom menu: every label gets the size at which the longest one fits its place. The current one is bold, so leave it some room.
function fitBar(bar) {
  bar.style.setProperty("--fit", 1);
  const room = Math.min(...[...bar.querySelectorAll("a:not([hidden]) span")].map((s) => s.parentNode.clientWidth / (s.offsetWidth || 1)));
  if (room < 1.06) bar.style.setProperty("--fit", (room * 0.93).toFixed(3));
}

export function wireFit() {
  const top = document.getElementById("top"), sum = document.getElementById("tot");
  const row = () => fitTop(top), sums = () => fitSum(sum);
  const both = () => { row(); sums(); fitBar(document.getElementById("bar")); };
  both();
  document.fonts.ready.then(both);
  addEventListener("resize", both);
  new MutationObserver(sums).observe(sum, { childList: true, characterData: true, subtree: true });
  new MutationObserver(row).observe(document.getElementById("phase"), { childList: true });
}
