import { readFileSync } from "node:fs";
// Run with: node --test "tests/bot/*.test.mjs"
import test from "node:test";
import assert from "node:assert/strict";
import { Chat, rateFiles } from "./fake.mjs";
import worker from "../../worker/telegram-worker/src/index.js";
import { clean, readMoney, readNumber, stateLink, stateOf } from "../../worker/telegram-worker/src/state.js";

console.error = () => {}; // failures are provoked on purpose below
const has = (m, ...parts) => parts.forEach((p) => assert.ok(m.text.includes(p), `"${p}" missing in:\n${m.text}`));
const fine = (chat) => assert.deepEqual(chat.refused.filter((r) => !r.includes("not modified")), []);

test("numbers are read the way people type them", () => {
  for (const [typed, n] of [["12131", 12131], ["12,131", 12131], ["12.131", 12131], ["1,20,000", 120000], ["1.234.567", 1234567], ["1500,50", 1500.5], ["1,500.50", 1500.5], ["12.5", 12.5], ["১২০০০", 12000], ["12 131", 12131], ["0", 0], ["0.5", 0.5]]) assert.equal(readNumber(typed), n, typed);
  for (const typed of ["", "abc", "-5", "1e9", "99999999999", "."]) assert.equal(readNumber(typed), null, typed);
});
test("a name, an amount and a currency can be typed together", () => {
  assert.deepEqual(readMoney("Courier 500"), { label: "Courier", amount: 500, currency: null });
  assert.deepEqual(readMoney("Blocked account: 89 eur"), { label: "Blocked account", amount: 89, currency: "EUR" });
  assert.deepEqual(readMoney("€5,000"), { label: "", amount: 5000, currency: "EUR" });
  assert.deepEqual(readMoney("Visa $75"), { label: "Visa", amount: 75, currency: "USD" });
  assert.deepEqual(readMoney("Form 2 500tk"), { label: "Form 2", amount: 500, currency: "BDT" });
  assert.equal(readMoney("Courier"), null);
});

test("/start greets, sets the menu and pins one dashboard", async () => {
  const chat = new Chat(), m = await chat.type_("/start");
  has(m, "Your dashboard", "€12,131", "BRAC Bank is cheapest", "৳16,33,707", "Send now or wait?", "Student file at BRAC Bank");
  assert.deepEqual(chat.pins, [m.message_id]);
  assert.ok(chat.calls.some((c) => c.method === "setMyCommands") && chat.calls.some((c) => c.method === "setChatMenuButton"));
  assert.ok(chat.buttons().some((b) => b.web_app));
  fine(chat);
});
test("every button on every screen works, in both directions and at both rates", async () => {
  const chat = new Chat(), seen = new Set(), start = await chat.type_("/dashboard"), todo = [structuredClone(start)];
  while (todo.length) {
    const m = todo.pop();
    for (const b of chat.buttons(m)) {
      if (!b.callback_data || b.callback_data.includes(":ask:")) continue;
      const s = stateOf(m), key = [s.view, s.mode, s.kind, s.bank, b.callback_data].join();
      if (seen.has(key) || /paper|basis/.test(b.callback_data) && s.bank !== null) continue;
      seen.add(key);
      chat.messages.set(m.message_id, structuredClone(m));
      await chat.press(b.callback_data, chat.messages.get(m.message_id));
      const after = chat.messages.get(m.message_id);
      assert.ok(!/undefined|NaN|null|\[object/.test(after.text), after.text);
      todo.push(structuredClone(after));
    }
  }
  assert.ok(seen.size > 200, String(seen.size));
  fine(chat);
});
test("typing an amount replaces the dashboard and keeps the other choices", async () => {
  const chat = new Chat(), first = await chat.type_("/dashboard");
  await chat.tap("Normal rate");
  const m = await chat.type_("5.000");
  has(m, "€5,000, normal rate", "City Bank is cheapest");
  assert.ok(!chat.messages.has(first.message_id));
  assert.deepEqual(chat.pins, [m.message_id]);
  has(await chat.type_("⛵ All banks"), "Today's boat race", "€5,000");
  has(await chat.type_("/recommend 900 eur"), "€900");
  fine(chat);
});
test("bringing euros back ranks the highest buying rate first", async () => {
  const chat = new Chat();
  await chat.type_("/dashboard");
  has(await chat.tap("Euro to taka"), "Sonali Bank pays most", "৳16,12,832");
});
test("changing the amount asks, and a wrong answer is asked again", async () => {
  const chat = new Chat();
  await chat.type_("/dashboard");
  const asked = await chat.tap("Change amount");
  assert.equal(asked.reply_markup.force_reply, true);
  has(await chat.answer("lots"), "doesn't look like an amount");
  has(await chat.answer("7500"), "Your dashboard", "€7,500");
  assert.equal([...chat.messages.values()].filter((m) => m.from.is_bot && m.text.includes("Your dashboard")).length, 1);
  fine(chat);
});
test("the student file: papers, corrected charges, other costs, VAT and undo", async () => {
  const chat = new Chat();
  await chat.type_("/student 1000");
  await chat.tap("Prime Bank");
  has(chat.last, "Total  ৳1,46,746"); // 135373.1 + 6900 + 1150 + 345 + 22 x 135.3731
  await chat.tap("Papers"); await chat.tap("⬜ 3");
  has(chat.last, "✅ 3.", "1 of 7 papers packed");
  await chat.tap("Student file"); await chat.tap("Change charges");
  await chat.tap("SWIFT message"); await chat.answer("1000");
  has(chat.last, "Total now  ৳1,46,596");
  await chat.tap("Add another cost"); has(await chat.answer("Courier"), "amount at the end"); await chat.answer("Courier <b> 500");
  has(chat.last, "Total now  ৳1,47,096");
  await chat.tap("Extra VAT"); await chat.answer("10%");
  await chat.tap("Student file");
  has(chat.last, "SWIFT message  ৳1,000 (your number)", "Courier <b>  ৳500", "Extra VAT, 10% on the charges  ৳1,172", "Total  ৳1,48,269");
  await chat.tap("Change charges"); await chat.tap("Remove Courier"); await chat.tap("Undo my changes");
  assert.ok(!chat.buttons().some((b) => b.text.includes("Undo")));
  has(await chat.type_("/papers"), "✅ 3."); // still packed in a new message
  fine(chat);
});
test("out-of-date banks are never recommended, also when all of them are", async () => {
  const some = new Chat({ files: rateFiles({ old: ["BRAC"] }) });
  has(await some.type_("/dashboard"), "City Bank is cheapest", "BRAC Bank, out of date");
  const all = new Chat({ files: rateFiles({ old: ["BRAC", "CITY", "EBL", "PRIME", "SONALI"] }) });
  for (const c of ["/dashboard", "/rates", "/history", "/wait", "/student", "/status"]) await all.type_(c);
  has(await all.type_("/dashboard"), "can't recommend a bank");
  fine(some); fine(all);
});
test("no rates at all gives a friendly message, and Telegram still gets its 200", async () => {
  for (const type of ["private", "group"]) for (const c of ["/rates", "/status", "/recommend 1000"]) {
    const chat = new Chat({ type, files: rateFiles({ fails: true }) });
    has(await chat.type_(c), "unavailable");
  }
  const chat = new Chat({ files: rateFiles({ fails: true }) });
  assert.equal((await chat.send({ message: 5 })).status, 200);
  for (const path of ["/rates", "/summary", "/best"]) assert.equal((await worker.fetch(new Request("https://bot.example" + path), {})).status, 503);
});
test("groups: commands answer, chatter doesn't, nothing is pinned", async () => {
  const chat = new Chat({ type: "group" });
  await chat.type_("see you at 5000"); await chat.type_("5000");
  assert.equal(chat.calls.length, 0);
  has(await chat.type_("/rates@EuroBot"), "Today's boat race");
  await chat.tap("Dashboard");
  assert.deepEqual(chat.pins, []);
  fine(chat);
});
test("the state survives the trip, stays small, and forged state is cleaned", () => {
  const long = "ক".repeat(40), full = clean({ view: "charges", eur: 9999999, bank: "PRIME", papers: { PRIME: 127, EBL: 127, CITY: 127, SONALI: 127, BRAC: 63 },
    charges: Object.fromEntries(["PRIME", "EBL", "CITY", "SONALI"].map((k) => [k, { open: 999999.99, swift: 999999.99, remit: 999999.99, mid: 999999.99 }])),
    extras: Array(9).fill({ label: long, amount: 99999.99, currency: "USD" }), vat: { percent: 15, basis: "transfer" } });
  const url = stateLink(full), message = (u, is_bot = true) => ({ from: { is_bot }, entities: [{ type: "text_link", url: u }] });
  assert.equal(full.extras.length, 5);
  assert.ok(url.length < 2048, String(url.length));
  assert.deepEqual(stateOf(message(url)), full);
  assert.equal(stateOf(message(url, false)), null);
  assert.equal(stateOf(message(url.slice(0, 60))), null);
  const forged = clean({ view: "constructor", bank: "__proto__", eur: "x", papers: 3, charges: { PRIME: { open: -4, evil: 1 } }, extras: [null, { amount: "7" }], vat: "no", ask: "charge:<b>" });
  assert.deepEqual(forged, clean({}));
});
test("only Telegram can send messages in once a secret is set", async () => {
  const chat = new Chat({ env: { TELEGRAM_SECRET: "s" } });
  assert.equal((await chat.send({ message: {} }, {})).status, 403);
  has(await chat.type_("/dashboard"), "Your dashboard");
});

const companion = (answer) => {
  const got = [];
  return { got, KHATA: { fetch: async (url, init) => { got.push({ ...JSON.parse(init.body), secret: init.headers["x-telegram-bot-api-secret-token"] }); return answer(got.at(-1)); } } };
};
const ownerEnv = (khata, more = {}) => ({ KHATA: khata.KHATA, OWNER_ID: "42", TELEGRAM_SECRET: "s", ...more });
test("the owner's other messages go to the private companion, and refused ones come back", async () => {
  const khata = companion((u) => Response.json({ handled: u.message?.text !== "5000" })), chat = new Chat({ env: ownerEnv(khata) });
  await chat.type_("/dashboard");
  assert.ok(chat.buttons().some((b) => b.callback_data === "k:home"));
  await chat.tap("Khata"); await chat.type_("hello there"); await chat.type_("/login"); await chat.type_(undefined, { photo: [{}] });
  assert.equal(khata.got.length, 4);
  assert.equal(khata.got[0].secret, "s");
  has(await chat.type_("5000"), "€5,000");
  await chat.tap("Change amount"); await chat.answer("600");
  assert.equal(khata.got.length, 5); // an answer to our own question stays here
  has(await chat.press("ec:view:home", chat.sendMessage({ text: "a message of Khata's" })), "Your dashboard", "€600");
});
test("nobody else reaches the companion or sees its button", async () => {
  const cases = [{ OWNER_ID: "43" }, { OWNER_ID: undefined }, { TELEGRAM_SECRET: undefined }];
  for (const more of cases) {
    const khata = companion(() => Response.json({ handled: true })), chat = new Chat({ env: ownerEnv(khata, more) });
    await chat.type_("/dashboard");
    assert.ok(!chat.buttons().some((b) => b.text.includes("Khata")));
    await chat.press("k:home"); await chat.type_("hello"); await chat.type_("/khata");
    assert.equal(khata.got.length, 0);
  }
  const khata = companion(() => Response.json({ handled: true })), group = new Chat({ type: "group", env: ownerEnv(khata) });
  await group.type_("/khata"); await group.type_("/dashboard");
  assert.equal(khata.got.length, 0);
  assert.ok(!group.buttons().some((b) => b.text.includes("Khata")));
});
test("a companion that fails is never retried or guessed at", async () => {
  for (const answer of [() => new Response("", { status: 500 }), () => Response.json({}), () => { throw new Error("down"); }]) {
    const khata = companion(answer), chat = new Chat({ env: ownerEnv(khata) });
    has(await chat.type_("5000"), "didn't answer");
    assert.equal(khata.got.length, 1);
  }
});

const MONDAY = Date.parse("2026-12-28T03:00Z"), SUNDAY = Date.parse("2027-04-04T03:00Z"), ME = { OWNER_ID: "42" };
test("the morning report uses the dashboard's amount and leaves the dashboard alone", async () => {
  const chat = new Chat({ env: ME, files: rateFiles({ now: MONDAY }) }), board = await chat.type_("/dashboard 5000"), m = await chat.morning(MONDAY);
  has(m, "Monday 28 December", "Sending €5,000, student rate", "BRAC Bank is cheapest", "🥉 EBL  ৳134.93", "Sonali Bank  ৳135.42 (normal rate)");
  assert.ok(!/⚠️|🚨|💤|🗓|undefined|NaN/.test(m.text), m.text);
  assert.deepEqual(chat.pins, [board.message_id]);
  has(await chat.tap("Open my dashboard"), "Your dashboard", "€5,000");
  assert.ok(chat.messages.has(m.message_id));
  fine(chat);
});
test("the morning report says what is old, late or missing", async () => {
  const chat = new Chat({ env: ME, files: rateFiles({ now: MONDAY, old: ["BRAC"], late: ["CITY"], missing: ["EBL"] }) });
  const m = await chat.morning(MONDAY);
  has(m, "City Bank is cheapest", "BRAC Bank isn't ranked", "City Bank couldn't be read last time", "no rates for EBL right now");
  assert.ok(!m.text.includes("🚨"));
  fine(chat);
});
test("the morning report warns when updates stop, and when nothing loads", async () => {
  has(await new Chat({ env: ME, files: rateFiles({ now: MONDAY, hoursOld: 30 }) }).morning(MONDAY), "🚨 The rates haven't been updated since 27 Dec");
  has(await new Chat({ env: ME, files: rateFiles({ fails: true }) }).morning(MONDAY), "no morning report today");
});
test("Cloudflare's timer starts the two daily updates, and a key that fails is mentioned once a day", async () => {
  const config = readFileSync(new URL("../../worker/telegram-worker/wrangler.jsonc", import.meta.url), "utf8");
  assert.ok(config.includes('"crons": ["0 3 * * *", "0 9,16 * * *"]'));
  const env = { ...ME, GITHUB_TOKEN: "key" }, chat = new Chat({ env });
  assert.equal(await chat.update(MONDAY), null);
  assert.equal(chat.started.length, 1);
  assert.match(chat.started[0].url, /\/Pheonicx\/eurocompass\/actions\/workflows\/update_rates\.yml\/dispatches$/);
  assert.deepEqual([chat.started[0].method, chat.started[0].body, chat.started[0].headers.authorization], ["POST", '{"ref":"main"}', "Bearer key"]);
  chat.github = 401;
  const day = [];
  for (const hour of [6, 13]) { const m = await chat.update(MONDAY + hour * 36e5); if (m) day.push(m); }
  assert.equal(day.length, 1);
  has(day[0], "at 3 PM could not be started", "expired", "/update");
  fine(chat);
  const without = new Chat({ env: ME });
  has(await without.update(MONDAY + 6 * 36e5), "has no key", "GITHUB_TOKEN");
  assert.equal(without.started.length, 0);
});
test("/update starts one right away for the owner only, and says what is wrong with the key", async () => {
  const khata = companion(() => Response.json({ handled: true })), chat = new Chat({ env: ownerEnv(khata, { GITHUB_TOKEN: " key\n" }) });
  has(await chat.type_("/update"), "The key works");
  assert.equal(chat.started[0].headers.authorization, "Bearer key");
  for (const [status, words] of [[401, "expired"], [403, "isn't allowed"], [404, "isn't allowed"], [500, "passes by itself"]]) {
    chat.github = status;
    has(await chat.type_("/update"), "could not be started", words);
  }
  assert.equal(khata.got.length, 0);
  has(await new Chat({ env: ownerEnv(khata) }).type_("/update"), "has no key");
  const stranger = new Chat({ env: ownerEnv(khata, { OWNER_ID: "43", GITHUB_TOKEN: "key" }) });
  has(await stranger.type_("/update"), "don't know that command");
  assert.equal(stranger.started.length, 0);
  fine(chat);
});
test("old charges are brought up on Sundays only, and strangers get no report", async () => {
  const at = async (now, env = ME) => new Chat({ env, files: rateFiles({ now }) }).morning(now);
  has(await at(SUNDAY), "check the student file charges again for", "Prime Bank");
  assert.ok(!(await at(SUNDAY + 864e5)).text.includes("🗓"));
  assert.equal(await at(MONDAY, {}), null);
});
test("a missing bank is named on the dashboard, and charts show the student rate", async () => {
  const chat = new Chat({ files: rateFiles({ missing: ["BRAC"] }) });
  has(await chat.type_("/dashboard"), "City Bank is cheapest", "no rates for BRAC Bank right now");
  has(await chat.type_("/history"), "City Bank, student rate, last 10 days");
  has(await chat.type_("/student"), "We last checked these charges in");
  fine(chat);
});
