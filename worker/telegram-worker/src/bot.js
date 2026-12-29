// Turns a Telegram message or button tap into a reply.
import { loadRates } from "../../../site/js/dataLoader.js";
import { isOutOfDate } from "../../../site/js/calculations.js";
import { STUDENT_FILE } from "../../../site/js/config.js";
import { SITE, MAX_LABEL, clean, readMoney, readNumber, stateOf } from "./state.js";
import { fileBank, question, report, screen } from "./views.js";
import { call } from "./telegram.js";
import { startUpdate } from "./refresh.js";
import { PREFIX, isOwner, passOn } from "./khata.js";

const COMMANDS = [
  ["dashboard", "Your dashboard"], ["rates", "Every bank today"], ["history", "The last 10 days"], ["wait", "Send now or wait?"],
  ["student", "Student file: papers and full cost"], ["questions", "How it works"],
];
const VIEW_OF = { start: "home", menu: "home", dashboard: "home", recommend: "home", rates: "rates", history: "history", wait: "wait", student: "student", papers: "papers", questions: "questions", help: "questions", status: "status" };
// The keyboard under the typing field. The last four are from the older bot and may still be on someone's phone.
const KEYS = { "🧭 Dashboard": "home", "⛵ All banks": "rates", "🎒 Student file": "student", "❓ Questions": "questions", "📊 Rates": "rates", "🌐 Dashboard": "home", "🟢 Status": "status", "❓ Help": "questions" };
const KEYBOARD = { keyboard: [["🧭 Dashboard", "⛵ All banks"], ["🎒 Student file", "❓ Questions"]].map((row) => row.map((text) => ({ text }))), resize_keyboard: true, is_persistent: true, input_field_placeholder: "Type an amount in euros" };
const COMMAND = /^\/([a-z_]+)(?:@\w+)?(?:\s+([\s\S]+))?$/i;
const OLD_ASK = "💶 Recommend";
const TROUBLE = "⚠️ The bank rates are unavailable right now. Please try again in a few minutes.";

// Tapping through screens shouldn't fetch the rates every time, and a hiccup at GitHub shouldn't stop the bot.
let kept = null;
export const forgetRates = () => { kept = null; };
async function rates(now) {
  if (kept && now - kept.at < 60_000) return kept.data;
  try { kept = { at: now, data: await loadRates() }; return kept.data; }
  catch (err) {
    console.error(err);
    if (!kept) throw err;
    return { ...kept.data, saved: true, banks: kept.data.banks.map((b) => ({ ...b, outOfDate: isOutOfDate(b, now) })) };
  }
}

const HTML = { parse_mode: "HTML", link_preview_options: { is_disabled: true } };

function chatWith(env, chat, from) {
  const isPrivate = chat.type === "private", here = { chat_id: chat.id };
  const say = (text, extra) => call(env, "sendMessage", { ...here, text, ...HTML, ...extra });
  return {
    isPrivate, say, owner: isOwner(env, from, chat),
    edit: (id, view) => call(env, "editMessageText", { ...here, message_id: id, text: view.text, ...HTML, reply_markup: { inline_keyboard: view.buttons } }),
    remove: (id) => call(env, "deleteMessage", { ...here, message_id: id }),
    ask: (state, data, problem) => {
      const q = question(state, data, problem);
      return say(q.text, { reply_markup: { force_reply: true, input_field_placeholder: q.hint } });
    },
    // The pinned dashboard remembers the last choices. Groups are shared, so nothing is pinned there.
    pinned: async () => {
      const message = isPrivate ? (await call(env, "getChat", here))?.pinned_message : null, state = stateOf(message);
      return state ? { id: message.message_id, state } : null;
    },
    // One dashboard per private chat: the new one takes the old one's place.
    async show(view, old) {
      const sent = await say(view.text, { reply_markup: { inline_keyboard: view.buttons } });
      if (!sent || !isPrivate) return;
      await call(env, "pinChatMessage", { ...here, message_id: sent.message_id, disable_notification: true });
      if (old && !(await this.remove(old.id))) await call(env, "unpinChatMessage", { ...here, message_id: old.id }); // too old to delete
    },
  };
}

// What stays here when the owner writes: our buttons, commands, keyboard and answers to our questions.
function isOurs({ callback_query: tap, message }) {
  if (tap) return !tap.data?.startsWith(PREFIX);
  const text = (message?.text ?? "").trim(), command = text.match(COMMAND)?.[1].toLowerCase();
  return command ? command === "update" || Object.hasOwn(VIEW_OF, command) : Boolean(KEYS[text] || text === OLD_ASK || stateOf(message?.reply_to_message)?.ask);
}

export async function handleUpdate(update, env, now = Date.now()) {
  const tap = update?.callback_query, message = tap?.message ?? update?.message ?? update?.edited_message;
  if (!message?.chat) return;
  const chat = chatWith(env, message.chat, (tap ?? message).from);
  if (message.pinned_message && !tap) { if (chat.isPrivate && message.from?.is_bot) await chat.remove(message.message_id); return; } // "bot pinned a message"
  if (chat.owner && !isOurs(update)) {
    try { if (await passOn(env, update)) return; }
    catch (err) {
      // It may have saved something before it failed, so never guess and never try again.
      console.error(err);
      if (tap) await call(env, "answerCallbackQuery", { callback_query_id: tap.id });
      return void await chat.say("⚠️ Khata didn't answer. Check your book before you send that again.");
    }
  }
  if (update.edited_message) return;
  try {
    if (tap) await onTap(tap, chat, now);
    else await onMessage(message, env, chat, now);
  } catch (err) { console.error(err); await chat.say(TROUBLE); }
  finally { if (tap) await call(env, "answerCallbackQuery", { callback_query_id: tap.id }); }
}

// Sent every morning by Cloudflare's timer (wrangler.jsonc), for the amount on the owner's dashboard.
export async function sendReport(env, now = Date.now()) {
  if (!env.OWNER_ID) return;
  const chat = chatWith(env, { id: env.OWNER_ID, type: "private" });
  let data;
  try { data = await rates(now); }
  catch (err) { console.error(err); return void await chat.say("🚨 There is no morning report today, because the bank rates couldn't be loaded."); }
  const view = report((await chat.pinned())?.state ?? clean(null), data, now);
  await chat.say(view.text, { reply_markup: { inline_keyboard: view.buttons } });
}

async function onTap(tap, chat, now) {
  if (!tap.data?.startsWith("ec:")) return;
  const [action, ...rest] = tap.data.slice(3).split(":"), value = rest.join(":");
  const known = stateOf(tap.message), old = known ? null : await chat.pinned(), state = known ?? clean({ ...old?.state, ask: null }), data = await rates(now);
  if (action === "ask") return chat.ask(clean({ ...state, ask: value }), data);
  const next = change(state, action, value, data), view = screen(next, data, chat);
  // A tap under a very old message, or under Khata's, comes without our state. Answer with a new dashboard.
  return known ? chat.edit(tap.message.message_id, view) : chat.show(view, old);
}

function change(state, action, value, data) {
  if (action === "view" || action === "mode" || action === "kind" || action === "bank") return clean({ ...state, [action]: value });
  if (action === "basis") return clean({ ...state, vat: { ...state.vat, basis: state.vat.basis === "charges" ? "transfer" : "charges" } });
  if (action === "drop") return clean({ ...state, extras: state.extras.filter((_, i) => i !== Number(value)) });
  const key = fileBank(state, data).bank?.key;
  if (!key) return state;
  if (action === "paper") return clean({ ...state, bank: key, papers: { ...state.papers, [key]: (state.papers[key] ?? 0) ^ (1 << Number(value)) } });
  if (action === "undo") return clean({ ...state, charges: { ...state.charges, [key]: undefined } });
  return state;
}

async function onMessage(message, env, chat, now) {
  const text = (message.text ?? "").trim(), command = text.match(COMMAND);
  const asked = stateOf(message.reply_to_message);
  if (!command && !KEYS[text] && text !== OLD_ASK && asked?.ask) return onAnswer(text, asked, message, chat, now);
  if (!chat.isPrivate && !command) return; // people in a group are talking to each other

  if (chat.owner && command?.[1].toLowerCase() === "update") {
    const problem = await startUpdate(env);
    return chat.say(problem ? `🔑 The update could not be started.\n\n${problem}` : "✅ The key works. All five banks are being read now, and the new rates are here in about 2 minutes.");
  }

  const old = await chat.pinned(), state = clean({ ...old?.state, ask: null }), data = await rates(now);
  if (text === OLD_ASK) return chat.ask({ ...state, view: "home", ask: "eur" }, data);

  const name = command?.[1].toLowerCase(), typed = command ? command[2] : KEYS[text] ? null : text;
  let view = command ? (Object.hasOwn(VIEW_OF, name) && VIEW_OF[name]) : KEYS[text] ?? "home", eur = null;
  if (command && !view) return chat.say("I don't know that command. Send /dashboard to see your dashboard, or just type an amount in euros.");
  if (typed || !command && !KEYS[text]) {
    eur = euros(typed);
    if (!eur && !(name === "start")) return chat.say("Type an amount in euros, like <code>5000</code>, or send /dashboard.");
  }
  if (name === "start") await welcome(env, chat);
  return chat.show(screen(clean({ ...state, view, ...(eur && { eur }) }), data, chat), old);
}

// "5000", "€5,000" or "5000 euro", but not "5000 taka" and not a sentence with a number in it.
function euros(text) {
  const m = readMoney(text ?? "");
  return m && !m.label && (m.currency ?? "EUR") === "EUR" && m.amount >= 1 ? m.amount : null;
}

async function onAnswer(text, asked, message, chat, now) {
  const data = await rates(now), again = (problem) => chat.ask(asked, data, problem), money = readMoney(text);
  let next;
  if (asked.ask === "eur") {
    const eur = euros(text);
    if (!eur) return again("That doesn't look like an amount in euros.");
    next = { ...asked, eur };
  } else if (asked.ask === "vat") {
    const percent = readNumber(text.replace(/%$/, ""));
    if (percent === null || percent > 100) return again("The percentage has to be a number from 0 to 100.");
    next = { ...asked, vat: { ...asked.vat, percent } };
  } else if (asked.ask === "extra") {
    if (!money) return again("Put the amount at the end, like <code>Courier 500</code>.");
    if ([...money.label].length > MAX_LABEL) return again(`Please keep the name to ${MAX_LABEL} letters.`);
    next = { ...asked, extras: [...asked.extras, { ...money, label: money.label || "Other cost", currency: money.currency ?? "BDT" }] };
  } else {
    const id = asked.ask.slice(7), key = fileBank(asked, data).bank?.key;
    const charge = STUDENT_FILE[key]?.charges.find((c) => c.id === id);
    if (!charge) throw new Error(`No charge ${id} at ${key}`);
    if (!money || money.label) return again("Please type just the number.");
    if (money.currency && money.currency !== charge.currency) return again(`This charge is counted in ${charge.currency === "EUR" ? "euros" : "taka"}.`);
    next = { ...asked, bank: key, charges: { ...asked.charges, [key]: { ...asked.charges[key], [id]: money.amount } } };
  }
  await chat.show(screen(clean({ ...next, ask: null }), data, chat), await chat.pinned());
  await chat.remove(message.reply_to_message.message_id); // the question is answered
}

async function welcome(env, chat) {
  if (chat.isPrivate) {
    await chat.say("👋 <b>Welcome to EuroCompass.</b>\nI compare what five Bangladeshi banks charge for a euro. Type an amount in euros any time, or tap a button on your dashboard below.", { reply_markup: KEYBOARD });
    if (!chat.owner) await call(env, "setChatMenuButton", { chat_id: chat.id, menu_button: { type: "web_app", text: "Full site", web_app: { url: SITE } } });
  }
  await call(env, "setMyCommands", { commands: COMMANDS.map(([command, description]) => ({ command, description })) });
}
