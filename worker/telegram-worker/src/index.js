import { handleUpdate, sendReport } from "./bot.js";
import { SECRET_HEADER } from "./khata.js";
import { UPDATES, timedUpdate } from "./refresh.js";

const DATA_URL =
  "https://raw.githubusercontent.com/Pheonicx/eurocompass/main/exports/latest.json";

const PAGES = {
  "/rates": (data) => data,
  "/summary": (data) => data.summary,
  "/banks": (data) => data.banks,
  "/best": (data) => ({
    generated_at: data.generated_at,
    bank: data.summary?.lowest_sell?.bank ?? null,
    tt_selling: data.summary?.lowest_sell?.value ?? null,
  }),
};

async function loadData() {
  const response = await fetch(DATA_URL);
  if (!response.ok) throw new Error("Unable to load market data.");
  return response.json();
}

async function telegram(request, env) {
  if (request.method !== "POST") return new Response("Telegram Webhook");
  // With TELEGRAM_SECRET set, only Telegram itself can send messages in.
  if (env.TELEGRAM_SECRET && request.headers.get(SECRET_HEADER) !== env.TELEGRAM_SECRET) return new Response("Not allowed", { status: 403 });
  // Telegram repeats an update until it gets a 200, so a failure is logged, not returned.
  try { await handleUpdate(await request.json(), env); } catch (err) { console.error(err); }
  return new Response("OK");
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === "/telegram") return telegram(request, env);
    if (pathname === "/") {
      return new Response("🧭 EuroCompass Cloud\n\nEndpoints\n\n/health\n/rates\n/summary\n/best\n/banks", { headers: { "content-type": "text/plain;charset=UTF-8" } });
    }
    if (pathname === "/health") {
      return Response.json({ project: "EuroCompass", status: "online", version: "3.2.1", service: "Cloudflare Worker", time: new Date().toISOString() });
    }
    if (!Object.hasOwn(PAGES, pathname)) return new Response("404 Not Found", { status: 404 });
    try { return Response.json(PAGES[pathname](await loadData())); }
    catch (err) { return Response.json({ error: "Market data is temporarily unavailable.", detail: String(err) }, { status: 503 }); }
  },
  async scheduled(event, env) {
    if (event.cron === UPDATES) await timedUpdate(env, event.scheduledTime);
    else await sendReport(env, event.scheduledTime);
  },
};
