// A private page for the site's owner. It only holds a frame: what's inside comes from its own server, with
// its own sign-in, and the browser keeps the two apart. This page can't read it, and nothing from it is kept here.
const HOME = "https://khata.eurocompass.workers.dev", KEY = "ec.khata";
const page = /^#\/[\w/-]*$/.test(location.hash) ? location.hash : "";
const frame = document.createElement("iframe");
frame.title = "Khata";
frame.allow = `publickey-credentials-get ${HOME}; publickey-credentials-create ${HOME}; camera ${HOME}; clipboard-write ${HOME}`;
frame.src = `${HOME}/${page}`;
document.body.append(frame);

// It says only whether it's open. Then the site's menu shows a Khata button on this device, and nowhere else.
let heard = false;
addEventListener("message", (e) => {
  if (e.origin !== HOME || e.source !== frame.contentWindow) return;
  heard = true;
  document.getElementById("wait").hidden = true;
  try { if (e.data?.khata === "open") localStorage.setItem(KEY, "1"); else if (e.data?.khata === "closed") localStorage.removeItem(KEY); } catch { /* then there's just no button */ }
});
setTimeout(() => {
  if (heard) return;
  frame.remove();
  const again = Object.assign(document.createElement("a"), { href: "", textContent: "Try again" });
  document.getElementById("wait").replaceChildren("Khata didn't open. Check your internet. ", again);
}, 20000);

// Lets this page open without internet too.
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
