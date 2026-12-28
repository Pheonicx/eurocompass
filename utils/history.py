"""The record of every bank's rates: history/<BANK>.csv for the euro, history/usd/<BANK>.csv for the dollar."""
import csv
from datetime import datetime, timedelta, timezone
from pathlib import Path

HISTORY_DIR = Path("history")
HEADER = ["Date", "Time", "Currency", "Buy", "Sell", "Student"]
USD_HEADER = HEADER[:-1]
# How much of it goes into exports/latest.json for the website and the bot.
PUBLISHED_DAYS = 30


def student_of(entry):
    student = entry.get("student") or {}
    return student.get("rate", student.get("sell"))


def _path(bank, currency):
    return HISTORY_DIR / "usd" / f"{bank}.csv" if currency == "USD" else HISTORY_DIR / f"{bank}.csv"


def _rows(bank, currency):
    path = _path(bank, currency)
    if not path.exists():
        return []
    with open(path, newline="", encoding="utf-8") as file:
        return [row for row in csv.reader(file) if row and row[0] != "Date"]


def _add(bank, currency, header, values, now):
    """Adds a row when the day or a rate is new. Returns whether it did."""
    now = now or datetime.now(timezone.utc)
    row = [now.strftime("%Y-%m-%d"), now.strftime("%H:%M:%S"), currency, *("" if v is None else str(v) for v in values)]

    rows = _rows(bank, currency)
    if rows and [rows[-1][0], *rows[-1][2:]] == [row[0], *row[2:]]:
        return False

    path = _path(bank, currency)
    path.parent.mkdir(parents=True, exist_ok=True)
    is_new = not path.exists()
    with open(path, "a", newline="", encoding="utf-8") as file:
        writer = csv.writer(file, lineterminator="\n")
        if is_new:
            writer.writerow(header)
        writer.writerow(row)
    return True


def save_rate(rate, now=None):
    return _add(rate["bank"], rate["currency"], HEADER, [rate["buy"], rate["sell"], student_of(rate)], now)


def save_dollar(rate, now=None):
    usd = rate.get("usd")
    return bool(usd) and _add(rate["bank"], "USD", USD_HEADER, [usd["buy"], usd["sell"]], now)


def _last_of_each_day(bank, currency, now):
    since = ((now or datetime.now(timezone.utc)) - timedelta(days=PUBLISHED_DAYS)).strftime("%Y-%m-%d")
    days = {row[0]: row for row in _rows(bank, currency) if row[0] >= since}
    return [days[date] for date in sorted(days)]


def recent_days(bank, now=None):
    """[[date, buy, sell, student or None], ...], the last reading of each recent day."""
    return [[date, float(buy), float(sell), float(student[0]) if student and student[0] else None]
            for date, _, _, buy, sell, *student in _last_of_each_day(bank, "EUR", now)]


def recent_dollar_days(bank, now=None):
    """[[date, buy, sell], ...], the same for the dollar."""
    return [[date, float(buy), float(sell)] for date, _, _, buy, sell in _last_of_each_day(bank, "USD", now)]
