import datetime
import re

import requests

from utils.pdf_utils import (
    download_pdf,
    extract_tables_from_pdf,
    extract_text_from_pdf,
    extract_buy_sell,
    extract_rate_date,
    find_currency_row,
    find_student_rate,
    is_plausible_student_rate,
    is_stale,
)

HOME_URL = "https://www.sonalibank.com.bd/"

# Confirmed by inspecting Sonali's actual published PDFs across many
# months (Jan/Apr/Jun/Sep/Dec examples all fit): the URL is fully
# predictable from the date. Constructing it directly is far more
# reliable than scraping the homepage for a link, which breaks the
# moment Sonali redesigns their homepage layout.
PDF_URL_PATTERN = "https://www.sonalibank.com.bd/upload/fxrate-{day:02d}-{month:02d}-{year}.pdf"


def _today_dhaka():
    now_utc = datetime.datetime.now(datetime.timezone.utc)
    return (now_utc + datetime.timedelta(hours=6)).date()


def _candidate_urls_by_date():
    """
    Try today's date first, then yesterday's, in case the bank hasn't
    published today's sheet yet (common before their morning cutoff, or
    on a day the office was closed). Each candidate is paired with the
    date it corresponds to, so a fallback hit is correctly labeled as
    stale rather than mistaken for today's rate.
    """
    today = _today_dhaka()
    candidates = []
    for days_back in (0, 1, 2):
        d = today - datetime.timedelta(days=days_back)
        url = PDF_URL_PATTERN.format(day=d.day, month=d.month, year=d.year)
        candidates.append((url, d))
    return candidates


def get_latest_pdf_from_homepage():
    """
    Fallback discovery method: scrape the homepage for a PDF link.
    Only used if none of the predictable date-based URLs work — e.g.
    Sonali changes their upload path convention entirely.
    """
    response = requests.get(HOME_URL, timeout=20)
    response.raise_for_status()
    html = response.text

    match = re.search(
        r'href="(/upload/[^"]+?\.pdf)"',
        html,
        re.IGNORECASE,
    )

    if not match:
        return None

    return HOME_URL.rstrip("/") + match.group(1)


# Characters the scan's text layer often puts in place of a digit.
_SCAN_DIGITS = (("'t", "1"), ("'l", "1"), ("O", "0"), ("o", "0"), ("l", "1"), ("I", "1"), (",", "."))


def _four_decimal_numbers(fragment):
    """
    Sonali prints every rate with four decimals. The scan scatters spaces
    inside numbers ("1 35.1 106"), so join everything and cut after four.
    """
    for wrong, right in _SCAN_DIGITS:
        fragment = fragment.replace(wrong, right)
    return [float(n) for n in re.findall(r"\d{1,3}\.\d{4}", re.sub(r"\s+", "", fragment))]


EURO, DOLLAR = r"\bEURO\b", r"\bU\.?\s?S\.?\s?D[O0]L\S*"


def rate_from_scanned_text(text, label=EURO):
    """
    Reads (buy, sell) from the public dealing table, whose rows look like
    "135.1106 135.1106 EURO 132.6791 132.5509 132.3906".

    The selling rate is printed twice, and a row only counts when both copies
    match. That also rules out the cash table further down, which prints it
    once and sits beside other currencies (a Kuwaiti dinar rate of 385 was
    once read from there).
    """
    for line in text.splitlines():
        halves = re.split(label, line, flags=re.IGNORECASE)
        if len(halves) != 2:
            continue
        selling, buying = (_four_decimal_numbers(half) for half in halves)
        if len(selling) != 2 or selling[0] != selling[1] or not buying:
            continue
        buy, sell = buying[0], selling[0]
        if 50 <= buy < sell and sell - buy < 10:
            return buy, sell
    return None, None


def get_rate():
    """
    Collect EUR exchange rate from Sonali Bank.
    """

    try:

        pdf_bytes = None
        pdf_url = None
        rate_date_hint = None

        # 1. Try the predictable date-based URL for today, then a couple
        #    of days back, before falling back to homepage scraping.
        for url, candidate_date in _candidate_urls_by_date():
            try:
                pdf_bytes = download_pdf(url, retries=2)
                pdf_url = url
                rate_date_hint = candidate_date.isoformat()
                break
            except requests.RequestException:
                continue

        # 2. Last resort: scrape the homepage for whatever link is there.
        if pdf_bytes is None:
            pdf_url = get_latest_pdf_from_homepage()
            if pdf_url is None:
                print("SONALI: No PDF found via date pattern or homepage.")
                return None
            pdf_bytes = download_pdf(pdf_url)

        text = extract_text_from_pdf(pdf_bytes)
        rate_date = extract_rate_date(text, filename_hint=pdf_url or rate_date_hint)
        student = find_student_rate(text, "EUR")

        # Sonali's table spells the currency out as "EURO" rather than the
        # ISO code "EUR" — find_currency_row now checks both, so this
        # should reliably succeed instead of falling through to the text
        # fallback below on every single run.
        tables = extract_tables_from_pdf(pdf_bytes)
        row = find_currency_row(tables, "EUR")

        buy = sell = None

        if row:
            buy, sell = extract_buy_sell(row, buy_index=3, sell_index=0)
            if buy is None or sell is None:
                print(f"SONALI: EUR row found but values look wrong: {row}")

        if buy is None or sell is None:
            buy, sell = rate_from_scanned_text(text)

            if buy is None:
                print("SONALI: no trustworthy EURO row found.")
                return None

        result = {
            "bank": "SONALI",
            "currency": "EUR",
            "buy": buy,
            "sell": sell,
            "rate_date": rate_date.isoformat() if rate_date else None,
            "is_stale": is_stale(rate_date),
            "source_url": pdf_url,
        }

        usd_buy, usd_sell = rate_from_scanned_text(text, DOLLAR)
        if usd_buy:
            result["usd"] = {"buy": usd_buy, "sell": usd_sell}

        if student and is_plausible_student_rate(student, result["buy"], result["sell"]):
            result["student"] = student
        elif student:
            print(f"{result['bank']}: student rate found but looks implausible next to the normal rate, discarding: {student}")

        return result

    except Exception as e:
        print(f"SONALI ERROR: {e}")
        return None
