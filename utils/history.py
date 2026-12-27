"""The record of every bank's rates: history/<BANK>.csv."""
import csv
from datetime import datetime, timedelta, timezone
from pathlib import Path

HISTORY_DIR = Path("history")
HEADER = ["Date", "Time", "Currency", "Buy", "Sell", "Student"]
# How much of it goes into exports/latest.json for the website and the bot.
PUBLISHED_DAYS = 30


def student_of(entry):
    student = entry.get("student") or {}
    return student.get("rate", student.get("sell"))


def _rows(bank):
    path = HISTORY_DIR / f"{bank}.csv"
    if not path.exists():
        return []
    with open(path, newline="", encoding="utf-8") as file:
        return [row for row in csv.reader(file) if row and row[0] != "Date"]


def save_rate(rate, now=None):
    """Adds a row when the day or a rate is new. Returns whether it did."""
    now = now or datetime.now(timezone.utc)
    student = student_of(rate)
    row = [now.strftime("%Y-%m-%d"), now.strftime("%H:%M:%S"), rate["currency"], str(rate["buy"]), str(rate["sell"]),
           "" if student is None else str(student)]

    rows = _rows(rate["bank"])
    if rows and [rows[-1][0], *rows[-1][2:]] == [row[0], *row[2:]]:
        return False

    HISTORY_DIR.mkdir(parents=True, exist_ok=True)
    path = HISTORY_DIR / f"{rate['bank']}.csv"
    is_new = not path.exists()
    with open(path, "a", newline="", encoding="utf-8") as file:
        writer = csv.writer(file, lineterminator="\n")
        if is_new:
            writer.writerow(HEADER)
        writer.writerow(row)
    return True


def recent_days(bank, now=None):
    """[[date, buy, sell, student or None], ...], the last reading of each recent day."""
    since = ((now or datetime.now(timezone.utc)) - timedelta(days=PUBLISHED_DAYS)).strftime("%Y-%m-%d")
    days = {}
    for date, _, _, buy, sell, *student in _rows(bank):
        if date >= since:
            days[date] = [date, float(buy), float(sell), float(student[0]) if student and student[0] else None]
    return [days[date] for date in sorted(days)]
