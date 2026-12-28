// Starts the job that reads the banks. GitHub skips most of its own scheduled runs, Cloudflare's timer doesn't.
import { call } from "./telegram.js";

// 15:00 and 22:00 in Dhaka, the same as in wrangler.jsonc. Of 154 changes we could time between July and
// December 2026, 136 were out before 15:00 and none came after 22:00.
export const UPDATES = "0 9,16 * * *";
const JOB = "https://api.github.com/repos/Pheonicx/eurocompass/actions/workflows/update_rates.yml/dispatches";
const WARNING_HOUR = 9; // UTC, the first of the two: a broken key is mentioned once a day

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
    await call(env, "sendMessage", { chat_id: env.OWNER_ID, text: "🔑 GitHub no longer accepts the key that starts the rate updates at 3 PM and 10 PM. It has probably expired. Until there is a new one, the rates are updated only when GitHub gets round to it." });
  }
}
