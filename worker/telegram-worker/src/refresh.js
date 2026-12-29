// Starts the job that reads the banks. GitHub skips most of its own scheduled runs, Cloudflare's timer doesn't.
import { call } from "./telegram.js";

// 15:00 and 22:00 in Dhaka, the same as in wrangler.jsonc. Of 154 changes we could time between July and
// December 2026, 136 were out before 15:00 and none came after 22:00.
export const UPDATES = "0 9,16 * * *";
const JOB = "https://api.github.com/repos/Pheonicx/eurocompass/actions/workflows/update_rates.yml/dispatches";
const WARNING_HOUR = 9; // UTC, the first of the two: a problem is mentioned once a day

// Returns null when GitHub accepted it, otherwise what went wrong, for the owner to read.
export async function startUpdate(env) {
  const key = env.GITHUB_TOKEN?.trim();
  if (!key) return "The bot has no key for GitHub. In Cloudflare, the worker telegram-worker needs one of the type Secret, named exactly GITHUB_TOKEN.";
  let status;
  try {
    const answer = await fetch(JOB, {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, accept: "application/vnd.github+json", "user-agent": "eurocompass-bot" },
      body: JSON.stringify({ ref: "main" }),
    });
    if (answer.ok) return null;
    status = answer.status;
  } catch (err) { status = String(err).replaceAll(key, "…"); }
  console.error("The update could not be started:", status);
  if (status === 401) return "GitHub doesn't know the key (401). It has expired, or part of it was missed when copying.";
  if (status === 403 || status === 404) return `GitHub knows the key, but it isn't allowed to start updates (${status}). It needs the repository eurocompass and "Actions: Read and write".`;
  return `GitHub couldn't be reached properly (${status}). This usually passes by itself.`;
}

export async function timedUpdate(env, now) {
  const problem = await startUpdate(env);
  if (problem && env.OWNER_ID && new Date(now).getUTCHours() === WARNING_HOUR) {
    await call(env, "sendMessage", { chat_id: env.OWNER_ID, text: `🔑 The rate update at 3 PM could not be started.\n\n${problem}\n\nSend /update to try again.` });
  }
}
