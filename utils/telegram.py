import os

import requests


def send_notification(message):
    """
    Sends plain text. Warnings carry raw error messages, and Telegram refuses a
    formatted message when one of those has a stray underscore or bracket.
    """
    token, chat_id = os.getenv("TELEGRAM_BOT_TOKEN"), os.getenv("TELEGRAM_CHAT_ID")
    if not token or not chat_id:
        raise RuntimeError("TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID must both be set")

    response = requests.post(
        f"https://api.telegram.org/bot{token}/sendMessage",
        json={"chat_id": chat_id, "text": message},
        timeout=20,
    )
    if not response.ok:
        # Not raise_for_status(): its message contains the address, and so the bot's token.
        raise RuntimeError(f"Telegram refused the message: {response.status_code} {response.text}")
