"""Decides whether a freshly read rate may be saved.

The limits come from the banks' own record, July to December 2026: a correct euro rate was never
more than 1.3% away from the middle of the other banks, while the old BRAC sheet that slipped
through in December was 6% away.
"""
from datetime import date, timedelta
from statistics import median

MIN_RATE, MAX_RATE = 100.0, 200.0
MAX_SPREAD = 10.0
MAX_FROM_OTHERS = 0.025
MAX_FROM_LAST = 0.04
MAX_SHEET_AGE_DAYS = 7  # the same limit as in site/js/config.js


def _day(text):
    try:
        return date.fromisoformat(text)
    except (TypeError, ValueError):
        return None


def _pair_problem(buy, sell, max_spread):
    if buy is None or sell is None:
        return "the buying or the selling rate is missing"
    for name, value in (("buying", buy), ("selling", sell)):
        if not MIN_RATE <= value <= MAX_RATE:
            return f"the {name} rate {value} is not between {MIN_RATE:.0f} and {MAX_RATE:.0f}"
    if sell < buy:
        return f"the selling rate {sell} is below the buying rate {buy}"
    if sell - buy > max_spread:
        return f"buying and selling are {sell - buy:.2f} apart"
    return None


def recent(entries, today):
    """The earlier readings that are new enough to compare with."""
    limit = today - timedelta(days=MAX_SHEET_AGE_DAYS)
    return [e for e in entries if (_day(e.get("rate_date")) or date.min) >= limit]


def problem(rate, others, last, today):
    """
    Returns why this rate can't be trusted, or None when it can.

    others: selling rates of the other banks. last: this bank's previous reading, or None.
    """
    found = _pair_problem(rate.get("buy"), rate.get("sell"), MAX_SPREAD)
    if found:
        return found

    sheet, last_sheet = _day(rate.get("rate_date")), _day((last or {}).get("rate_date"))
    if sheet:
        if sheet > today + timedelta(days=1):
            return f"its sheet is dated {sheet}, which is in the future"
        if (today - sheet).days > MAX_SHEET_AGE_DAYS:
            return f"its newest sheet is from {sheet}"
        if last_sheet and last_sheet <= today and sheet < last_sheet:
            return f"its sheet is from {sheet}, older than the one from {last_sheet} we already have"

    sell = rate["sell"]
    if len(others) >= 2:
        middle = median([*others, sell])  # with itself, so one wrong bank can't sink two right ones
        if abs(sell / middle - 1) > MAX_FROM_OTHERS:
            return f"the selling rate {sell} is too far from the other banks' {middle:.2f}"
    elif last and recent([last], today) and abs(sell / last["sell"] - 1) > MAX_FROM_LAST:
        return f"the selling rate {sell} is too far from its last one, {last['sell']}"
    return None


def drop_odd_dollars(rates):
    """The dollar rate is an extra, so a doubtful one is left out without losing the bank's euro rate."""
    sells = [r["usd"]["sell"] for r in rates if r.get("usd")]
    for rate in rates:
        usd = rate.get("usd")
        if not usd:
            continue
        odd = _pair_problem(usd["buy"], usd["sell"], 5.0)
        if not odd and len(sells) >= 3 and abs(usd["sell"] / median(sells) - 1) > MAX_FROM_OTHERS:
            odd = f"{usd['sell']} is too far from the other banks"
        if odd:
            print(f"{rate['bank']}: dollar rate left out, {odd}")
            del rate["usd"]
