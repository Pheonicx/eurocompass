// An optional private companion for the bot's owner. It does nothing unless the KHATA service binding,
// OWNER_ID and TELEGRAM_SECRET all exist. index.js has already checked that the update came from Telegram.
export const PREFIX = "k:";
export const SECRET_HEADER = "x-telegram-bot-api-secret-token";

export const isOwner = (env, from, chat) =>
  Boolean(env.KHATA && env.OWNER_ID && env.TELEGRAM_SECRET) && chat?.type === "private" && String(from?.id) === String(env.OWNER_ID);

// true: it dealt with the update. false: it didn't want it. Throws when we can't know.
export async function passOn(env, update) {
  const res = await env.KHATA.fetch("https://khata/telegram", {
    method: "POST", headers: { "content-type": "application/json", [SECRET_HEADER]: env.TELEGRAM_SECRET }, body: JSON.stringify(update),
  });
  if (!res.ok) throw new Error(`Khata answered ${res.status}`);
  const { handled } = await res.json();
  if (typeof handled !== "boolean") throw new Error("Khata gave an unclear answer");
  return handled;
}
