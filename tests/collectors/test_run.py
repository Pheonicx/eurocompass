"""A whole run of main.py with pretend banks, and the rules for what may be saved."""
import json
from datetime import date, datetime, timedelta, timezone
from types import SimpleNamespace

import pytest

import main
from scripts.check_bank_staleness import news
from utils import exporter, history
from utils.checks import problem

TODAY = date(2026, 12, 27)
OTHERS = [136.12, 134.8086, 135.3731, 135.4244]


def rate(bank="BRAC", sell=135.6887, buy=131.7212, day="2026-12-27", **more):
    return {"bank": bank, "currency": "EUR", "buy": buy, "sell": sell, "rate_date": day, **more}


def test_real_rates_pass():
    assert problem(rate(), OTHERS, rate(day="2026-12-26"), TODAY) is None
    assert problem(rate(day=None), OTHERS, None, TODAY) is None


@pytest.mark.parametrize("bad, reason", [
    (rate(sell=143.3802, buy=140.9701, day=None), "too far from the other banks"),  # BRAC, 15 to 27 December
    (rate(sell=143.3802, buy=140.9701, day="2025-10-30"), "its newest sheet is from 2025-10-30"),
    (rate(day="2026-12-24"), "older than the one from 2026-12-26"),
    (rate(day="2027-12-27"), "in the future"),
    (rate(sell=131), "below the buying rate"),
    (rate(sell=360), "not between"),
    (rate(sell=None), "missing"),
])
def test_wrong_rates_are_held_back(bad, reason):
    assert reason in problem(bad, OTHERS, rate(day="2026-12-26"), TODAY)


def test_without_other_banks_the_last_rate_decides():
    last = rate(day="2026-12-26")
    assert "too far from its last one" in problem(rate(sell=143, buy=139), [135], last, TODAY)
    assert problem(rate(sell=138, buy=134), [], last, TODAY) is None
    assert problem(rate(sell=143, buy=139), [], rate(day="2026-11-01"), TODAY) is None  # too long ago to compare


def test_one_wrong_bank_does_not_take_the_others_down():
    outcomes = {b: (rate(b, sell), None) for b, sell in zip("ABCD", OTHERS)} | {"BRAC": (rate(sell=143.4, buy=140), None)}
    checked = main.check(outcomes, {}, TODAY)
    assert [bank for bank, (kept, _) in checked.items() if not kept] == ["BRAC"]


def test_one_wrong_bank_among_three_is_the_only_one_held_back():
    outcomes = {b: (rate(b, sell, sell - 4), None) for b, sell in {"A": 135, "B": 135.4, "C": 143.4}.items()}
    assert [bank for bank, (kept, _) in main.check(outcomes, {}, TODAY).items() if not kept] == ["C"]


def test_an_odd_dollar_rate_only_loses_the_dollar():
    usd = {"A": 125.45, "B": 125.3, "C": 135.4}
    outcomes = {b: (rate(b, 135, usd={"buy": s - 1, "sell": s}), None) for b, s in usd.items()}
    checked = main.check(outcomes, {}, TODAY)
    assert [b for b, (kept, _) in checked.items() if "usd" in kept] == ["A", "B"]


def bank(name, answer):
    def get_rate():
        if isinstance(answer, Exception):
            raise answer
        return answer and {**answer}
    return SimpleNamespace(__name__=f"collectors.{name.lower()}", get_rate=get_rate)


@pytest.fixture
def run(tmp_path, monkeypatch):
    monkeypatch.chdir(tmp_path)
    today = (datetime.now(timezone.utc) + timedelta(hours=6)).date().isoformat()

    def go(**answers):
        monkeypatch.setattr(main, "BANKS", [bank(name, {**a, "bank": name, "rate_date": today} if isinstance(a, dict) else a) for name, a in answers.items()])
        code = main.main()
        read = lambda name: json.loads((tmp_path / "exports" / name).read_text()) if (tmp_path / "exports" / name).exists() else None  # noqa: E731
        return code, read("latest.json"), read("collector_status.json")
    return go


def test_a_run_saves_everything_and_a_failed_bank_keeps_its_last_sheet(run):
    good = rate(student={"rate": 134.6721}, usd={"buy": 124.45, "sell": 125.45})
    code, latest, status = run(BRAC=good, CITY=rate())
    assert code == 0
    assert latest["usd"] == {"buy": 124.45, "sell": 125.45, "banks": 1}
    assert [day[1:] for day in latest["history"]["BRAC"]] == [[131.7212, 135.6887, 134.6721]]
    assert latest["last_good"] == []

    for misses in (1, 2):
        code, latest, status = run(BRAC=ValueError("no table"), CITY=rate())
        assert code == 0
        assert [b["bank"] for b in latest["banks"]] == ["CITY"]
        assert [(b["bank"], b["student"]) for b in latest["last_good"]] == [("BRAC", {"rate": 134.6721})]
        assert latest["usd"]["sell"] == 125.45
        assert len(latest["history"]["BRAC"]) == 1
        assert status["BRAC"]["failed_runs"] == misses
        assert status["BRAC"]["last_failure_reason"] == "ValueError: no table"

    _, latest, status = run(BRAC=good, CITY=rate())
    assert latest["last_good"] == [] and status["BRAC"]["failed_runs"] == 0


def test_a_run_without_any_bank_fails_and_leaves_the_rates_alone(run):
    _, before, _ = run(BRAC=rate())
    code, after, status = run(BRAC=None)
    assert code == 1
    assert after == before
    assert status["BRAC"]["last_status"] == "failed"


def test_history_grows_only_when_something_changed(tmp_path, monkeypatch):
    monkeypatch.setattr(history, "HISTORY_DIR", tmp_path)
    (tmp_path / "BRAC.csv").write_text("Date,Time,Currency,Buy,Sell\n2026-10-01,05:00:00,EUR,1,2\n2026-12-26,05:00:00,EUR,131,135\n")
    at = lambda day, hour: datetime(2026, 12, day, hour, tzinfo=timezone.utc)  # noqa: E731
    new = rate(student={"rate": 134.5})
    assert [history.save_rate(new, at(27, 5)), history.save_rate(new, at(27, 6)), history.save_rate({**new, "sell": 135.7}, at(27, 7)), history.save_rate({**new, "sell": 135.7}, at(28, 5))] == [True, False, True, True]
    assert history.recent_days("BRAC", at(28, 6)) == [["2026-12-26", 131.0, 135.0, None], ["2026-12-27", 131.7212, 135.7, 134.5], ["2026-12-28", 131.7212, 135.7, 134.5]]


def test_each_banks_dollar_rate_is_kept_and_published(run, tmp_path, monkeypatch):
    dollar = {"buy": 124.45, "sell": 125.45}
    _, latest, _ = run(BRAC=rate(usd=dollar), CITY=rate("CITY"))
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    assert latest["usd_history"] == {"BRAC": [[today, 124.45, 125.45]], "CITY": []}
    assert latest["history"]["BRAC"][-1][:3] == [today, 131.7212, 135.6887]  # the euro's record stays its own

    _, latest, _ = run(BRAC=rate(usd={**dollar, "sell": 125.6}), CITY=None)
    assert latest["usd_history"]["BRAC"] == [[today, 124.45, 125.6]]


def test_an_unreadable_snapshot_is_ignored(tmp_path, monkeypatch):
    monkeypatch.setattr(exporter, "EXPORT_DIR", tmp_path)
    (tmp_path / "latest.json").write_text("not json")
    assert exporter.previous_entries() == {}


NOW = datetime(2026, 12, 27, 12, tzinfo=timezone.utc)


def status(hours, misses):
    return {"CITY": {"last_success_at": (NOW - timedelta(hours=hours)).isoformat(), "failed_runs": misses, "last_status": "failed" if misses else "ok", "last_failure_reason": "no list"}}


def test_the_warning_needs_several_misses_and_a_long_silence():
    assert news(status(5, 9), {}, NOW)[0] is None
    assert news(status(30, 1), {}, NOW)[0] is None
    message, warned = news(status(30, 3), {}, NOW)
    assert "CITY has not been read for 30 hours" in message and "no list" in message
    assert news(status(33, 4), warned, NOW)[0] is None  # said once
    message, warned = news(status(0, 0), warned, NOW)
    assert "CITY is being read again" in message and warned == {}
