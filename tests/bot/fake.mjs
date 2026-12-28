// A stand-in for Telegram: it keeps the chat, checks what the real one would refuse, and lets a test type and tap.
import worker from "../../worker/telegram-worker/src/index.js";
import { forgetRates } from "../../worker/telegram-worker/src/bot.js";

const BANKS = { EBL: [131.24, 136.12, { rate: 134.9258 }], CITY: [132.1783, 134.8086, { rate: 134.81 }], BRAC: [131.7212, 135.6887, { rate: 134.6721 }], PRIME: [132.365, 135.3731, { rate: 135.3731 }], SONALI: [132.9513, 135.4244] };
const iso = (ms) => new Date(ms).toISOString();

// late: banks that failed in the last run. missing: banks without any rate. hoursOld: since the last run.
export function rateFiles({ old = [], late = [], missing = [], hoursOld = 0, now = Date.now(), fails = false } = {}) {
  const read = now - hoursOld * 36e5, history = {};
  const entries = Object.entries(BANKS).filter(([bank]) => !missing.includes(bank)).map(([bank, [buy, sell, student]]) => {
    const wave = (i) => (i === 13 ? 0 : Math.sin(i) / 5);
    history[bank] = Array.from({ length: 14 }, (_, i) => [iso(read - (13 - i) * 864e5).slice(0, 10), buy + wave(i), sell + wave(i), student ? student.rate + wave(i) : null]);
    return { bank, buy, sell, student, read_at: iso(read), rate_date: iso(read - (old.includes(bank) ? 400 : 0) * 864e5).slice(0, 10), source_url: `https://bank.example/${bank}?a=1&b=2` };
  });
  const latest = JSON.stringify({ generated_at: iso(read), summary: null, usd: { buy: 124.45, sell: 125.45, banks: 5 }, history,
    banks: entries.filter((e) => !late.includes(e.bank)), last_good: entries.filter((e) => late.includes(e.bank)) });
  return (path) => (!fails && path === "exports/latest.json" ? latest : null);
}

// Telegram's own rules for HTML messages, as far as the bot uses them.
export function entities(html) {
  const open = [], found = [];
  let text = "";
  const plain = (s) => s.replace(/&(#\d+|lt|gt|amp|quot);/g, (_, c) => ({ lt: "<", gt: ">", amp: "&", quot: '"' })[c] ?? String.fromCharCode(c.slice(1)));
  for (const [part, close, tag, attrs] of html.matchAll(/<(\/?)(\w+)([^>]*)>|[^<]+|</g)) {
    if (!tag) { if (part.includes("<")) throw new Error("stray <"); text += plain(part); continue; }
    if (!["a", "b", "i", "u", "s", "pre", "code"].includes(tag)) throw new Error(`tag <${tag}>`);
    if (!close) { open.push({ tag, at: text.length, url: plain(attrs.match(/href="([^"]*)"/)?.[1] ?? "") }); continue; }
    const last = open.pop();
    if (last?.tag !== tag) throw new Error(`</${tag}> closes <${last?.tag}>`);
    if (tag === "a") { if (!/^https?:/.test(last.url)) throw new Error("link " + last.url); found.push({ type: "text_link", offset: last.at, length: text.length - last.at, url: last.url }); }
  }
  if (open.length) throw new Error("unclosed tag");
  if (!text.trim() || text.length > 4096) throw new Error(`length ${text.length}`);
  return { text, entities: found };
}

const size = (s) => new TextEncoder().encode(s).length;
function checkMarkup(markup, type) {
  for (const b of (markup?.inline_keyboard ?? []).flat()) {
    if (b.callback_data && size(b.callback_data) > 64) throw new Error("callback_data too long");
    if (b.web_app && type !== "private") throw new Error("web_app outside a private chat");
    if (!b.text || !(b.callback_data || b.web_app || b.url)) throw new Error("bad button");
  }
  if (size(markup?.input_field_placeholder ?? "") > 64) throw new Error("placeholder");
}

export class Chat {
  constructor({ type = "private", env = {}, files = rateFiles() } = {}) {
    Object.assign(this, { type, files, id: 7, next: 1, messages: new Map(), pins: [], calls: [], refused: [], started: [], github: 204 });
    this.env = { TELEGRAM_BOT_TOKEN: "T", ...env };
    this.headers = env.TELEGRAM_SECRET ? { "x-telegram-bot-api-secret-token": env.TELEGRAM_SECRET } : {};
    forgetRates();
    globalThis.fetch = (url, init) => this.fetch(String(url), init);
  }
  async fetch(url, init) {
    if (url.startsWith("https://api.github.com/")) { this.started.push({ url, ...init }); return new Response(null, { status: this.github }); }
    if (!url.startsWith("https://api.telegram.org/botT/")) {
      const body = this.files(new URL(url).pathname.split("/main/")[1]);
      return new Response(body ?? "", { status: body ? 200 : 404 });
    }
    const method = url.split("/").pop(), body = JSON.parse(init.body);
    this.calls.push({ method, body });
    try { return Response.json({ ok: true, result: this[method]?.(body) ?? true }); }
    catch (err) { this.refused.push(`${method}: ${err.message}`); return Response.json({ ok: false, error_code: 400, description: err.message }, { status: 400 }); }
  }
  sendMessage(b) {
    checkMarkup(b.reply_markup, this.type);
    const m = { message_id: this.next++, from: { id: 1, is_bot: true }, chat: { id: this.id, type: this.type }, html: b.text, ...entities(b.text), reply_markup: b.reply_markup };
    this.messages.set(m.message_id, m);
    return m;
  }
  editMessageText(b) {
    checkMarkup(b.reply_markup, this.type);
    const m = this.messages.get(b.message_id);
    if (m.html === b.text && JSON.stringify(m.reply_markup) === JSON.stringify(b.reply_markup)) throw new Error("Bad Request: message is not modified");
    return Object.assign(m, { html: b.text, ...entities(b.text), reply_markup: b.reply_markup });
  }
  deleteMessage(b) { if (!this.messages.delete(b.message_id)) throw new Error("message to delete not found"); this.pins = this.pins.filter((id) => id !== b.message_id); }
  pinChatMessage(b) { this.pins.push(b.message_id); }
  unpinChatMessage(b) { this.pins = this.pins.filter((id) => id !== b.message_id); }
  getChat() { return { id: this.id, pinned_message: this.messages.get(Math.max(...this.pins)) }; }

  async send(update, headers = this.headers) {
    return worker.fetch(new Request("https://bot.example/telegram", { method: "POST", headers, body: JSON.stringify(update) }), this.env);
  }
  // Cloudflare's timer going off.
  async morning(now = Date.now()) { const before = this.last; await worker.scheduled({ scheduledTime: now }, this.env); return this.last === before ? null : this.last; }
  async update(now) { const before = this.last; await worker.scheduled({ cron: "0 9,16 * * *", scheduledTime: now }, this.env); return this.last === before ? null : this.last; }
  async type_(text, extra = {}) {
    const m = { message_id: this.next++, from: { id: 42, is_bot: false }, chat: { id: this.id, type: this.type }, text, ...extra };
    this.messages.set(m.message_id, m);
    await this.send({ message: m });
    return this.last;
  }
  get last() { return [...this.messages.values()].filter((m) => m.from.is_bot).at(-1); }
  buttons(m = this.last) { return (m.reply_markup?.inline_keyboard ?? []).flat(); }
  async tap(label, m = this.last) {
    const b = this.buttons(m).find((x) => x.text.includes(label));
    if (!b) throw new Error(`No button "${label}" among ${this.buttons(m).map((x) => x.text).join(" | ")}`);
    return this.press(b.callback_data, m);
  }
  async press(data, m = this.last) {
    await this.send({ callback_query: { id: "c", from: { id: 42, is_bot: false }, message: m, data } });
    return this.last;
  }
  // What a phone does by itself after the bot asks a question.
  async answer(text) { return this.type_(text, { reply_to_message: this.last }); }
}
