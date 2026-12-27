// Text helpers. Taka uses lakh grouping (৳16,32,539) and dates are Dhaka dates.
const num = (n, d = 0) => n.toLocaleString("en-IN", { minimumFractionDigits: d, maximumFractionDigits: d });
export const taka = (n, d = 0) => "৳" + num(n, d);
export const euro = (n) => "€" + n.toLocaleString("en-IN");
export const day = (value, opts = { day: "numeric", month: "short" }) =>
  new Date(value).toLocaleDateString("en-GB", { timeZone: "Asia/Dhaka", ...opts });
export const dayOf = (isoDate) => day(`${isoDate}T06:00Z`);
export const clock = (value) =>
  new Date(value).toLocaleTimeString("en-GB", { timeZone: "Asia/Dhaka", hour: "2-digit", minute: "2-digit" });
export const parseAmount = (text) => Number(String(text).replace(/[^\d.]/g, "")) || 0;
export const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// A bank's name, linked to the official sheet its rate came from.
export const sheetLink = (bank) =>
  `<a class="bk" href="${escapeHtml(bank.sheetUrl)}" target="_blank" rel="noopener" title="Open ${bank.name}'s rate sheet">${bank.name}</a>`;

// Per-browser memory. Private windows can refuse it, so every call may fail quietly.
export const store = {
  get(key, fallback) { try { return JSON.parse(localStorage.getItem("ec." + key)) ?? fallback; } catch { return fallback; } },
  set(key, value) { try { localStorage.setItem("ec." + key, JSON.stringify(value)); } catch { /* not saved */ } },
};

export function chips(el, banks, selected, onPick) {
  const scrolled = el.scrollLeft; // phones show these in one row that swipes sideways
  el.innerHTML = banks.map((b) => `<button data-k="${b.key}" aria-pressed="${b.key === selected}">${b.name}</button>`).join("");
  el.scrollLeft = scrolled;
  el.onclick = (e) => {
    const key = e.target.dataset.k;
    if (!key) return;
    onPick(key);
    el.querySelector(`[data-k="${key}"]`)?.focus();
  };
}
