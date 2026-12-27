// Calls to Telegram. A refused call is logged and answered with null, so one failure never stops a reply.
export async function call(env, method, body) {
  try {
    const res = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/${method}`, {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body),
    });
    const answer = await res.json();
    if (answer.ok) return answer.result;
    // Tapping the button you are already on changes nothing, and Telegram calls that an error.
    if (!answer.description?.includes("message is not modified")) console.error(method, answer.error_code, answer.description);
  } catch (err) { console.error(method, String(err).replaceAll(env.TELEGRAM_BOT_TOKEN, "…")); }
  return null;
}
