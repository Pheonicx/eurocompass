// What each screen of the bot says, and the buttons under it. No network here, so it can be tested.
// The sums and the bank facts are the website's own files, so the two can't disagree.
import { BANKS, STUDENT_FILE, HISTORY_DAYS, REF_USD_BDT, CHECK_CHARGES_DAYS } from "../../../site/js/config.js";
import { rankBanks, rateFor, hasStudentRate, studentRate, pastRates, marketGap, forecast, transferCost } from "../../../site/js/calculations.js";
import { taka, euro, day, dayOf, clock, monthOf, listOf, escapeHtml as esc } from "../../../site/js/format.js";
import { SITE, MAX_EXTRAS, stateLink } from "./state.js";

const MEDALS = ["🥇", "🥈", "🥉", "4️⃣", "5️⃣"];
const SIGN = { BDT: "৳", EUR: "€", USD: "$" };
const DAY = 864e5;
const VAT_ON = { charges: "the charges", transfer: "the transfer" };
const whole = (n) => taka(Math.round(n));
const money = (n, currency) => SIGN[currency] + n.toLocaleString("en-IN");
const link = (bank) => `<a href="${esc(bank.sheetUrl)}">${bank.name}</a>`;

const button = (text, action) => ({ text, callback_data: "ec:" + action });
const pick = (on, text, action) => button((on ? "✅ " : "") + text, action);
const inRows = (list, size) => Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size));

// ---- What the screens share

function context(state, data) {
  const rateKind = state.mode === "back" ? "back" : state.kind === "normal" ? "send" : "student", send = state.mode === "send";
  const ranked = rankBanks(data.banks, rateKind), fresh = ranked.filter((b) => !b.outOfDate);
  const rate = (b) => rateFor(b, rateKind);
  const past = (b) => pastRates(b, data.history, rateKind);
  const pastName = (b) => (!send ? "normal buying rate" : past(b).isStudent ? "student rate" : "normal rate");
  const gap = (b) => Math.round(Math.abs(rate(b) - rate(fresh[0])) * state.eur);
  const withHistory = (list) => list.find((b) => !b.outOfDate && forecast(past(b).points)) ?? list[0];
  // The bank being looked at, or a sensible first one.
  const chosen = (list, first = list[0]) => list.find((b) => b.key === state.bank) ?? first;
  return { state, data, rateKind, send, ranked, fresh, rate, past, pastName, gap, withHistory, chosen };
}

const heading = (state, text) => `🧭 <a href="${stateLink(state)}">EuroCompass</a>  <b>${text}</b>`;
const updated = (data) => `${data.saved ? "Saved copy of rates from" : "Rates read"} ${day(data.generatedAt)} at ${clock(data.generatedAt)}, Dhaka time.`;
const rateName = (c) => (!c.send ? "normal rate for euro coming in" : c.rateKind === "student" ? "student rate" : "normal rate");
const deal = (c) => `${c.send ? "Sending" : "Bringing back"} <b>${euro(c.state.eur)}</b>, ${rateName(c)}`;
const noRates = (data) => `⚠️ We have no rates for ${listOf(data.missing)} right now, so this only compares the others.`;
const NO_SHEET = "Every rate sheet we have is out of date, so we can't recommend a bank until a newer one arrives.";

const dealButtons = (c) => [
  [button(`💶 Change amount (${euro(c.state.eur)})`, "ask:eur")],
  [pick(c.send, "Taka to euro", "mode:send"), pick(!c.send, "Euro to taka", "mode:back")],
  ...(c.send ? [[pick(c.state.kind === "student", "Student rate", "kind:student"), pick(c.state.kind === "normal", "Normal rate", "kind:normal")]] : []),
];
const bankButtons = (banks, chosen) => inRows(banks.map((b) => pick(b.key === chosen.key, b.name, "bank:" + b.key)), 3);
const home = [button("⬅️ Dashboard", "view:home")];

// The student file always uses the student rate, whatever the dashboard compares.
const chargesFor = (state, key) => [
  ...STUDENT_FILE[key].charges.map((x) => ({ ...x, amount: state.charges[key]?.[x.id] ?? x.amount })), ...state.extras];
const fileCost = (state, bank, usd) => transferCost({ eur: state.eur, rate: studentRate(bank), charges: chargesFor(state, bank.key), vat: state.vat, usd });
const packed = (state, key) => STUDENT_FILE[key].docs.map((_, i) => Boolean((state.papers[key] ?? 0) & (1 << i)));
export function fileBank(state, data) {
  const list = rankBanks(data.banks, "student").filter((b) => STUDENT_FILE[b.key]);
  return { list, bank: list.find((b) => b.key === state.bank) ?? list[0] };
}

function outlook(c, bank) {
  const f = forecast(c.past(bank).points);
  if (!f) return { f, short: "not enough days on record yet", text: `Not enough history at ${bank.name} to look ahead yet.` };
  const end = f.points[f.points.length - 1], by = dayOf(end.date), up = f.direction === "up", helps = c.send ? f.direction === "down" : up;
  if (f.direction === "unclear") return { f, end, short: "no clear direction, pick the day that suits you",
    text: `No clear direction in ${bank.name}'s ${c.pastName(bank)}. By ${by} it could be anywhere from ${taka(end.low, 2)} to ${taka(end.high, 2)}, so pick the day that suits you.` };
  return { f, end, short: `the euro has been ${up ? "climbing" : "falling"}, waiting could ${helps ? "help" : "cost you"}`,
    text: `${bank.name}'s ${c.pastName(bank)} has been ${up ? "climbing" : "falling"}. If that carries on, waiting until ${by} could ${helps ? "save" : "cost"} you about ${whole(Math.abs(f.change) * c.state.eur)}. Rates often break a run like this, so treat it as a hint.` };
}

// ---- The screens

const SCREENS = {
  home(c) {
    const { state, data, fresh, ranked, send } = c, best = fresh[0], worst = fresh[fresh.length - 1], lines = [deal(c), ""];
    if (!best) lines.push(NO_SHEET);
    else {
      lines.push(`🏆 ${link(best)} ${send ? "is cheapest" : "pays most"}`, `<b>${whole(state.eur * c.rate(best))}</b> at ${taka(c.rate(best), 2)} a euro`);
      if (fresh.length > 1) lines.push(c.gap(worst) ? `💰 ${whole(c.gap(worst))} ${send ? "less" : "more"} than ${worst.name}` : "About the same at every bank.");
      const newest = Math.max(...fresh.map((b) => b.sheetDate ?? 0));
      if (best.sheetDate && newest - best.sheetDate >= 2 * 864e5) lines.push(`⚠️ ${best.name}'s newest sheet is from ${day(best.sheetDate)}, older than the others. Ask for today's rate before you decide.`);
      const next = c.withHistory(fresh);
      lines.push("", ...ranked.slice(1).map((b) => b.outOfDate ? `💤 ${b.name}, out of date` : `${MEDALS[ranked.indexOf(b)]} ${b.name}  ${taka(c.rate(b), 2)}${c.gap(b) ? `  (${whole(c.gap(b))} ${send ? "more" : "less"})` : ""}`));
      lines.push("", `🔦 <b>${send ? "Send" : "Exchange"} now or wait?</b> At ${next.name}, ${outlook(c, next).short}.`);
    }
    const { bank } = fileBank(state, data);
    if (send && bank) {
      const done = packed(state, bank.key);
      lines.push(`🎒 <b>Student file at ${bank.name}:</b> ${bank.outOfDate ? "its rate is out of date" : `${whole(fileCost(state, bank, data.usd).total)} with charges${STUDENT_FILE[bank.key].incomplete ? " (some charges missing)" : STUDENT_FILE[bank.key].estimated ? " (partly estimated)" : ""}`}, ${done.filter(Boolean).length} of ${done.length} papers packed.`);
    }
    if (data.missing?.length) lines.push("", noRates(data));
    lines.push("", `<i>${updated(data)} Before bank charges unless it says so.</i>`);
    return { title: "Your dashboard", lines, buttons: [
      ...dealButtons(c),
      [button("⛵ All banks", "view:rates"), button("🌊 Last 10 days", "view:history")],
      [button(send ? "🔦 Send or wait?" : "🔦 Now or wait?", "view:wait"), button("🎒 Student file", "view:student")],
      [button("❓ Questions", "view:questions"), button("🔄 Refresh", "view:home")],
    ], site: true };
  },

  rates(c) {
    const { fresh, ranked, send, data } = c, range = fresh.length > 1 ? Math.abs(c.rate(fresh[fresh.length - 1]) - c.rate(fresh[0])) || 1 : 1;
    const [from, to] = send ? ["🇧🇩", "🇩🇪"] : ["🇩🇪", "🇧🇩"], water = "〰️";
    const lines = [deal(c), "", fresh.length ? `The ${send ? "cheaper the bank's euro" : "more taka a bank pays"}, the further ahead its boat.` : NO_SHEET];
    ranked.forEach((b, i) => {
      const student = c.rateKind === "student" && !hasStudentRate(b);
      const dated = b.sheetDate ? "sheet of " + day(b.sheetDate, b.outOfDate ? { day: "numeric", month: "short", year: "numeric" } : undefined) : "seen " + day(b.readAt);
      const ahead = b.outOfDate ? 0 : Math.round((1 - Math.abs(c.rate(b) - c.rate(fresh[0])) / range) * 6);
      const result = b.outOfDate ? "out of date, not ranked" : i ? (c.gap(b) ? `${whole(c.gap(b))} ${send ? "more" : "less"}` : "about the same") : send ? "cheapest" : "pays most";
      lines.push("", `${b.outOfDate ? "💤" : MEDALS[i]} ${link(b)}  <b>${taka(c.rate(b), 2)}</b>  ${result}`,
        from + water.repeat(ahead) + (b.outOfDate ? "⚓" : "⛵") + water.repeat(6 - ahead) + to,
        `<i>${dated}${student ? `, normal rate: ${b.missed ? "we couldn't read its student rate" : "it lists no student rate"}` : ""}</i>`);
    });
    const where = !send ? "under “TT clean”, on the buying side" : c.rateKind === "student" ? "under “student files” (at Sonali, “TT” selling)" : "under “TT”, on the selling side";
    lines.push("", `Tap a bank's name to open its official rate sheet and look for EUR ${where}.`, `<i>${updated(data)}</i>`);
    return { title: "Today's boat race", lines, buttons: [...dealButtons(c), [button("🔄 Refresh", "view:rates"), ...home]] };
  },

  history(c) {
    const { state, ranked, send } = c, bank = c.chosen(ranked, c.withHistory(ranked)), past = c.past(bank), points = past.points.slice(-HISTORY_DAYS), v = points.map((p) => p.value);
    const min = Math.min(...v), span = Math.max(Math.max(...v) - min, 0.4), best = v.indexOf(send ? min : Math.max(...v));
    const chart = points.map((p, i) => `${dayOf(p.date).padStart(6)} ${p.value.toFixed(2)} ${"▇".repeat(1 + Math.round(((p.value - min) / span) * 9))}${i === best ? " ★" : ""}`);
    const diff = v[v.length - 1] - v[0], size = Math.abs(diff);
    return { title: send ? "Low water, cheap euro" : "High water, better pay", lines: [
      `${link(bank)}, ${c.pastName(bank)}, last ${points.length === 1 ? "day" : points.length + " days"} on record`, "",
      `<pre>${chart.join("\n")}</pre>`, `★ ${send ? "cheapest" : "best"} day`, "",
      bank.outOfDate ? `${bank.name}'s sheet is out of date, so don't read anything into this.`
        : size < 0.005 ? `${bank.name} ended the period exactly where it started.`
        : `A euro at ${bank.name} is ${taka(size, 2)} ${diff < 0 ? "cheaper" : "dearer"} than it was on ${dayOf(points[0].date)}. On ${euro(state.eur)} that's ${whole(size * state.eur)}.`,
      ...(c.rateKind === "student" && !past.isStudent ? [`<i>We don't have enough of ${bank.name}'s past student rates, so this shows the normal rate.</i>`] : []),
    ], buttons: [...bankButtons(ranked, bank), [button("🔦 Look ahead", "view:wait"), ...home]] };
  },

  wait(c) {
    const { state, data, fresh, send } = c, title = send ? "Send now or wait?" : "Exchange now or wait?";
    if (!fresh.length) return { title, lines: ["We need a fresh rate sheet before looking ahead."], buttons: [home] };
    const bank = c.chosen(fresh, c.withHistory(fresh)), { f, end, text } = outlook(c, bank), lines = [`${link(bank)}, ${c.pastName(bank)}`, ""];
    if (f) lines.push(`Now  <b>${taka(f.recent[f.recent.length - 1].value, 2)}</b>`, `By ${dayOf(end.date)}, around  <b>${taka(end.value, 2)}</b>`, `Likely between ${taka(end.low, 2)} and ${taka(end.high, 2)}`, "");
    lines.push(text, "", "<b>Does the bank matter today?</b>");
    const gap = marketGap(data.banks, data.history, c.rateKind);
    if (!gap) lines.push("We need at least two up-to-date banks to tell.");
    else {
      const at = Math.min(9, Math.floor(gap.score / 10));
      const compared = gap.usual === null ? "" : gap.level === "wide" ? ` That gap is wider than the past week's ${taka(gap.usual, 2)}, so comparing pays off more than usual.`
        : gap.level === "narrow" ? ` That gap is narrower than the past week's ${taka(gap.usual, 2)}, so the choice matters less than usual.` : " That's about the same as the past week.";
      lines.push(`hardly ${"▱".repeat(at)}▰${"▱".repeat(9 - at)} a lot`, `Best and worst bank are ${taka(gap.today, 2)} apart, worth ${whole(gap.today * state.eur)} on ${euro(state.eur)}.${compared}`);
    }
    lines.push(`${fresh.length} of ${data.banks.length} banks have an up-to-date sheet.`, "", "<i>This follows a straight line through the last two weeks. It doesn't know about news, holidays or central bank decisions, so don't miss a deadline because of it.</i>");
    return { title, lines, buttons: [...bankButtons(fresh, bank), [button("🌊 Last 10 days", "view:history"), ...home]] };
  },

  student(c) {
    const { state, data } = c, { list, bank } = fileBank(state, data), title = "Your student file";
    if (!bank) return { title, lines: ["We have no student file charges to show right now."], buttons: [home] };
    const file = STUDENT_FILE[bank.key], cost = fileCost(state, bank, data.usd), done = packed(state, bank.key), n = done.filter(Boolean).length;
    const lines = [`<b>${link(bank)}, all in</b>`];
    if (bank.outOfDate) lines.push(`⚠️ The rate below is from an old sheet, so this total is wrong. Ask ${bank.name} for today's rate.`);
    else if (file.caution) lines.push(`⚠️ ${esc(file.caution)}`);
    lines.push("", `You send  <b>${euro(state.eur)}</b>`, `${hasStudentRate(bank) ? "Student rate" : "Normal rate"}  <b>${taka(studentRate(bank), 4)}</b>`, `In taka  <b>${whole(cost.exchange)}</b>`, "");
    for (const x of chargesFor(state, bank.key)) {
      const mine = x.id && state.charges[bank.key]?.[x.id] !== undefined;
      lines.push(`${esc(x.label)}  <b>${money(x.amount, x.currency)}</b>${mine ? " <i>(your number)</i>" : x.note ? ` <i>(${esc(x.note)})</i>` : ""}`);
    }
    if (state.vat.percent) lines.push(`Extra VAT, ${state.vat.percent}% on ${VAT_ON[state.vat.basis]}  <b>${whole(cost.vat)}</b>`);
    if (state.extras.some((x) => x.currency === "USD")) lines.push(`<i>USD costs use ${data.usd ? `${taka(data.usd, 2)} per dollar, the middle of the banks' latest rates` : `a fixed ${taka(REF_USD_BDT, 2)} per dollar`}.</i>`);
    lines.push("", `Total  <b>${whole(cost.total)}</b>`, "", "<b>Next to the others</b>");
    for (const b of list.filter((x) => x !== bank)) {
      const other = STUDENT_FILE[b.key], total = fileCost(state, b, data.usd).total, diff = Math.round(total - cost.total);
      lines.push(`${link(b)}${other.incomplete ? " (fees missing)" : other.estimated ? " (estimate)" : ""}  ${b.outOfDate ? "rate out of date" : bank.outOfDate ? whole(total) : diff ? `${taka(Math.abs(diff))} ${diff > 0 ? "more" : "less"}` : "about the same"}`);
    }
    // Telegram has no mailto: links, but it makes a plain address tappable by itself.
    if (file.contact) lines.push("", `Ask the bank: ${file.contact.href.startsWith("mailto:") ? esc(file.contact.label) : `<a href="${esc(file.contact.href)}">${esc(file.contact.label)}</a>`}`);
    lines.push("", `<i>We last checked these charges in ${monthOf(file.checked)}.</i>`);
    return { title, lines, buttons: [
      ...bankButtons(list, bank),
      [button(`🎒 Papers (${n} of ${done.length})`, "view:papers"), button("✏️ Change charges", "view:charges")],
      [button(`💶 Change amount (${euro(state.eur)})`, "ask:eur")], home] };
  },

  papers(c) {
    const { state, data } = c, { list, bank } = fileBank(state, data), title = "Pack your papers";
    if (!bank) return SCREENS.student(c);
    const docs = STUDENT_FILE[bank.key].docs, done = packed(state, bank.key), n = done.filter(Boolean).length;
    return { title, lines: [
      `For ${link(bank)}. Tap a number when you have that paper.`, "", ...docs.map(([, text], i) => `${done[i] ? "✅" : "⬜"} ${i + 1}. ${esc(text)}`), "",
      n === docs.length ? `🎒 All ${n} papers packed. Off to the branch!` : n ? `${n} of ${docs.length} papers packed` : `${docs.length} papers to pack`,
    ], buttons: [
      ...inRows(docs.map((_, i) => button(`${done[i] ? "✅" : "⬜"} ${i + 1}`, "paper:" + i)), 4),
      ...bankButtons(list, bank), [button("⬅️ Student file", "view:student"), button("🧭 Dashboard", "view:home")]] };
  },

  charges(c) {
    const { state, data } = c, { bank } = fileBank(state, data), title = "Change the charges";
    if (!bank) return SCREENS.student(c);
    const all = chargesFor(state, bank.key);
    return { title, lines: [
      `Did ${link(bank)} quote you something different? Tap a charge and type your number.`, "",
      "Other costs and extra VAT are added at every bank, so the comparison stays fair.", "",
      `Total now  <b>${whole(fileCost(state, bank, data.usd).total)}</b>`,
    ], buttons: [
      ...all.filter((x) => x.id).map((x) => [button(`✏️ ${x.label}: ${money(x.amount, x.currency)}`, "ask:charge:" + x.id)]),
      ...state.extras.map((x, i) => [button(`✖️ Remove ${x.label}: ${money(x.amount, x.currency)}`, "drop:" + i)]),
      ...(state.extras.length < MAX_EXTRAS ? [[button("➕ Add another cost", "ask:extra")]] : []),
      [button(`Extra VAT: ${state.vat.percent}%`, "ask:vat"), button(`VAT on ${VAT_ON[state.vat.basis]}`, "basis")],
      ...(state.charges[bank.key] ? [[button("↩️ Undo my changes", "undo")]] : []),
      [button("⬅️ Student file", "view:student"), button("🧭 Dashboard", "view:home")]] };
  },

  questions() {
    return { title: "Fair questions", lines: [
      "<b>Why is the lowest rate the best one?</b>", "When you send money to Germany you are buying euros, so a lower rate means each euro costs you fewer taka. When you bring euros home it flips, and the highest rate wins.", "",
      "<b>Which rate do you compare?</b>", "You choose. “Student rate” is the special rate some banks give when you send money through a student file. “Normal rate” is the TT rate for any other transfer. Sonali Bank doesn't print a student rate, so we count its normal one and say so. Cash and card rates are different.", "",
      "<b>What happens when a bank's sheet is old?</b>", "Its boat stays tied up, and it can't be ranked or recommended until a newer sheet arrives.", "",
      "<b>Do you move my money?</b>", "No. EuroCompass only compares published rates and isn't connected to any bank. Confirm the final rate with your branch before you sign.", "",
      "<b>How do I use this bot?</b>", "Type an amount, like <code>5000</code>, or tap the buttons. Your latest dashboard stays pinned at the top with your choices in it.", "",
      "<i>Independent, not affiliated with any bank.</i>",
    ], buttons: [[button("🩺 Are the rates fresh?", "view:status"), ...home]] };
  },

  status(c) {
    const { data, fresh } = c;
    return { title: "Are the rates fresh?", lines: [
      `${fresh.length} of ${data.banks.length} banks have an up-to-date sheet.`, "",
      ...data.banks.map((b) => `${b.outOfDate ? "💤" : "🟢"} ${link(b)}  ${b.sheetDate ? "sheet of " + day(b.sheetDate) : "no sheet date"}, read ${day(b.readAt)} at ${clock(b.readAt)}`), "",
      `<i>${updated(data)}</i>`,
    ], buttons: [[button("🔄 Refresh", "view:status"), ...home]] };
  },
};

// Telegram opens the full site inside the app from a web_app button, but allows those only in private chats.
const siteButton = (isPrivate) => (isPrivate ? { text: "🌐 Open the full site here", web_app: { url: SITE } } : { text: "🌐 Open the full site", url: SITE });

export function screen(state, data, { isPrivate = true, owner = false } = {}) {
  const { title, lines, buttons, site } = SCREENS[state.view](context(state, data));
  return { text: [heading(state, title), "", ...lines].join("\n"), buttons: site ? [...buttons, ...(owner ? [[{ text: "📒 Khata", callback_data: "k:home" }]] : []), [siteButton(isPrivate)]] : buttons };
}

// The morning message. It carries no state, so a tap under it opens a new dashboard and the report stays.
export function report(state, data, now) {
  const c = context(state, data), { fresh, send } = c, best = fresh[0], worst = fresh[fresh.length - 1], lines = [], notes = [];
  if (now - Date.parse(data.generatedAt) > DAY) notes.push(`🚨 The rates haven't been updated since ${day(data.generatedAt)} at ${clock(data.generatedAt)}. The automatic update may have stopped.`);
  if (data.missing?.length) notes.push(noRates(data));
  for (const b of c.ranked) {
    if (b.outOfDate) notes.push(`💤 ${b.name} isn't ranked, because its ${b.sheetDate ? "newest sheet is from " + day(b.sheetDate) : "rate is too old"}.`);
    else if (b.late) notes.push(`⚠️ ${b.name} couldn't be read last time, so its rate is ${b.sheetDate ? "from its sheet of " + day(b.sheetDate) : "an earlier one"}.`);
  }
  const unchecked = Object.entries(STUDENT_FILE).filter(([, file]) => now - Date.parse(file.checked) > CHECK_CHARGES_DAYS * DAY).map(([key]) => BANKS[key]);
  if (unchecked.length && day(now, { weekday: "long" }) === "Sunday") notes.push(`🗓 It's time to check the student file charges again for ${listOf(unchecked)}.`);

  lines.push(deal(c), "");
  if (!best) lines.push(NO_SHEET);
  else {
    lines.push(`🏆 ${link(best)} ${send ? "is cheapest" : "pays most"}`, `<b>${whole(state.eur * c.rate(best))}</b> at ${taka(c.rate(best), 2)} a euro`);
    if (fresh.length > 1) lines.push(c.gap(worst) ? `💰 ${whole(c.gap(worst))} ${send ? "less" : "more"} than ${worst.name}` : "About the same at every bank.");
    lines.push("", ...fresh.map((b, i) => `${MEDALS[i]} ${b.name}  ${taka(c.rate(b), 2)}${c.rateKind === "student" && !hasStudentRate(b) ? " (normal rate)" : ""}`));
  }
  if (notes.length) lines.push("", ...notes);
  lines.push("", `<i>${updated(data)} Before bank charges.</i>`);
  return { text: [`🧭 EuroCompass  <b>${day(now, { weekday: "long", day: "numeric", month: "long" })}</b>`, "", ...lines].join("\n"), buttons: [[button("🧭 Open my dashboard", "view:home")]] };
}

// A message that asks for a typed answer. It carries the state, so the answer can be a plain reply.
export function question(state, data, problem = "") {
  const { bank } = fileBank(state, data), id = state.ask.split(":")[1], charge = bank && STUDENT_FILE[bank.key].charges.find((x) => x.id === id);
  const [title, text, hint] = state.ask === "eur" ? ["How many euros?", "Type the amount, like <code>12131</code>.", "Amount in euros"]
    : state.ask === "vat" ? ["Extra VAT", "Type the percentage, like <code>15</code>. Type <code>0</code> for none.", "VAT in percent"]
    : state.ask === "extra" ? ["Another cost", "Type its name and amount, like <code>Courier 500</code> or <code>Health insurance 120 eur</code>. Without a currency it counts as taka.", "Name and amount"]
    : [charge?.label ?? "Charge", `What did ${bank?.name ?? "the bank"} quote you? Type the number in ${charge?.currency === "EUR" ? "euros" : "taka"}, like <code>${charge?.amount || 20}</code>.`, "Amount"];
  return { text: [heading(state, title), ...(problem ? ["", `⚠️ ${problem}`] : []), "", text].join("\n"), hint };
}
