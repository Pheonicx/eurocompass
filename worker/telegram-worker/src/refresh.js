// Starts the job that reads the banks. GitHub skips most of its own scheduled runs, Cloudflare's timer doesn't.
import { call } from "./telegram.js";

export const HOURLY = "10 * * * *"; // the same as in wrangler.jsonc
const JOB = "https://api.github.com/repos/Pheonicx/eurocompass/actions/workflows/update_rates.yml/dispatches";
const WARNING_HOUR = 4; // UTC, 10 in the morning in Dhaka: a broken key is mentioned once a day, not every hour

export async function startUpdate(env, now) {
  if (!env.GITHUB_TOKEN) return; // GitHub's own schedule still runs
  let status;
  try {
    const answer = await fetch(JOB, {
      method: "POST",
      headers: { authorization: `Bearer ${env.GITHUB_TOKEN}`, accept: "application/vnd.github+json", "user-agent": "eurocompass-bot" },
      body: JSON.stringify({ ref: "main" }),
    });
    if (answer.ok) return;
    status = answer.status;
  } catch (err) { status = String(err); }
  console.error("The update could not be started:", status);
  const refused = [401, 403, 404].includes(status);
  if (refused && env.OWNER_ID && new Date(now).getUTCHours() === WARNING_HOUR) {
    await call(env, "sendMessage", { chat_id: env.OWNER_ID, text: "🔑 GitHub no longer accepts the key that starts the hourly rate updates. It has probably expired. Until there is a new one, the rates are updated only a few times a day." });
  }
}
