from unittest import mock

import pytest

from utils import telegram


def answer(ok, text="{}"):
    return mock.Mock(ok=ok, status_code=200 if ok else 400, text=text)


@pytest.fixture(autouse=True)
def settings(monkeypatch):
    monkeypatch.setenv("TELEGRAM_BOT_TOKEN", "secret-token")
    monkeypatch.setenv("TELEGRAM_CHAT_ID", "7")


def test_a_raw_error_message_is_sent_as_plain_text():
    text = "Reason: KeyError: 'buy_rate' not in [row"
    with mock.patch.object(telegram.requests, "post", return_value=answer(True)) as post:
        telegram.send_notification(text)
    assert post.call_args.kwargs["json"] == {"chat_id": "7", "text": text}


def test_a_refusal_fails_loudly_without_showing_the_token():
    with mock.patch.object(telegram.requests, "post", return_value=answer(False, "chat not found")):
        with pytest.raises(RuntimeError, match="chat not found") as error:
            telegram.send_notification("hello")
    assert "secret-token" not in str(error.value)
