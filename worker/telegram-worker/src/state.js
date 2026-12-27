// What a person has chosen: amount, bank, ticked papers, corrected charges.
//
// The bot has no database. Each dashboard message carries its own state inside the link behind the
// word "EuroCompass", and Telegram hands that link back with every tap and reply. The newest
// dashboard is pinned, so a command typed later can find it again (see bot.js).
import { BANKS, STUDENT_FILE, DEFAULT_AMOUNT_EUR } from "../../../site/js/config.js";

export const SITE = "https://eurocompass.pages.dev/";
const LINK = SITE + "?bot=";
export const MAX_AMOUNT = 9_999_999, MAX_EXTRAS = 5, MAX_LABEL = 24;
export const VIEWS = ["home", "rates", "history", "wait", "student", "papers", "charges", "questions", "status"];
export const CURRENCIES = ["BDT", "EUR", "USD"];

const amount = (n, low = 0) => (Number.isFinite(n) && n >= low && n <= MAX_AMOUNT ? Math.round(n * 100) / 100 : null);
const only = (list, value, fallback) => (list.includes(value) ? value : fallback);

// Anyone can write a link by hand, so nothing in it is trusted: every field is checked and the rest dropped.
export function clean(raw) {
  const s = raw && typeof raw === "object" ? raw : {}, papers = {}, charges = {};
  for (const [key, file] of Object.entries(STUDENT_FILE)) {
    const mask = Number.isInteger(s.papers?.[key]) ? s.papers[key] & ((1 << file.docs.length) - 1) : 0;
    if (mask) papers[key] = mask;
    for (const c of file.charges) {
      const n = amount(s.charges?.[key]?.[c.id]);
      if (n !== null) (charges[key] ??= {})[c.id] = n;
    }
  }
  return {
    view: only(VIEWS, s.view, "home"),
    mode: only(["send", "back"], s.mode, "send"),
    kind: only(["student", "normal"], s.kind, "student"),
    eur: amount(s.eur, 1) ?? DEFAULT_AMOUNT_EUR,
    bank: Object.hasOwn(BANKS, s.bank ?? "") ? s.bank : null,
    papers, charges,
    extras: (Array.isArray(s.extras) ? s.extras : []).slice(0, MAX_EXTRAS).filter((x) => x && amount(x.amount) !== null).map((x) => ({
      label: [...String(x.label)].slice(0, MAX_LABEL).join("") || "Other cost", amount: amount(x.amount), currency: only(CURRENCIES, x.currency, "BDT"),
    })),
    vat: { percent: Math.min(100, amount(s.vat?.percent) ?? 0), basis: only(["charges", "transfer"], s.vat?.basis, "charges") },
    // Set only on a message that asks for something: "eur", "extra", "vat" or "charge:swift".
    ask: /^(eur|extra|vat|charge:[a-z]+)$/.test(s.ask ?? "") ? s.ask : null,
  };
}

export function stateLink(state) {
  const bytes = new TextEncoder().encode(JSON.stringify(state));
  return LINK + btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

// The state inside one of the bot's own messages, or null when it has none.
export function stateOf(message) {
  if (!message?.from?.is_bot) return null;
  const url = message.entities?.find((e) => e.type === "text_link" && e.url.startsWith(LINK))?.url;
  if (!url) return null;
  try {
    const text = atob(url.slice(LINK.length).replaceAll("-", "+").replaceAll("_", "/"));
    return clean(JSON.parse(new TextDecoder().decode(Uint8Array.from(text, (c) => c.charCodeAt(0)))));
  } catch { return null; }
}

// Reads a number the way people here type it: 12,131 · 1,20,000 · 12.131 · 1500,50 · ১২০০০.
export function readNumber(text) {
  let t = String(text).replace(/[০-৯]/g, (d) => d.charCodeAt(0) - 0x09e6).replace(/[\s']/g, "");
  if (/^[1-9]\d{0,2}([.,]\d{2,3})*[.,]\d{3}$/.test(t)) t = t.replace(/[.,]/g, "");
  else {
    const cents = t.match(/^(.*)[.,](\d{1,2})$/);
    t = cents ? cents[1].replace(/[.,]/g, "") + "." + cents[2] : t.replace(/[.,]/g, "");
  }
  return /^\d+(\.\d+)?$/.test(t) && Number(t) <= MAX_AMOUNT ? Number(t) : null;
}

const UNIT = { "€": "EUR", eur: "EUR", euro: "EUR", euros: "EUR", "$": "USD", usd: "USD", "৳": "BDT", tk: "BDT", bdt: "BDT", taka: "BDT" };
const UNITS = "€|\\$|৳|euros?|eur|usd|bdt|taka|tk";
const MONEY = new RegExp(`^(.*?)(?:(?<=^|\\s)(${UNITS}))?\\s*([\\d০-৯][\\d০-৯.,']*)\\s*(${UNITS})?\\.?$`, "i");

// "Courier 500", "Blocked account 89 eur" or just "€500": { label, amount, currency }, or null.
export function readMoney(text) {
  const m = String(text).trim().match(MONEY), n = m && readNumber(m[3]);
  if (n === null || n === undefined) return null;
  return { label: m[1].replace(/[\s:,-]+$/, "").trim(), amount: n, currency: UNIT[(m[4] ?? m[2])?.toLowerCase()] ?? null };
}
