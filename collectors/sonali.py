import datetime
import re

import requests

from utils.pdf_utils import (
    download_pdf,
    extract_tables_from_pdf,
    extract_text_from_pdf,
    extract_buy_sell,
    extract_rate_date,
    find_all_currency_token_windows,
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


def euro_from_scanned_text(text):
    """
    Reads (buy, sell) from the public dealing table, whose rows look like
    "135.1106 135.1106 EURO 132.6791 132.5509 132.3906".

    The selling rate is printed twice, and a row only counts when both copies
    match. That also rules out the cash table further down, which prints it
    once and sits beside other currencies (a Kuwaiti dinar rate of 385 was
    once read from there).
    """
    for line in text.splitlines():
        halves = re.split(r"\bEURO\b", line, flags=re.IGNORECASE)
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
            buy, sell = euro_from_scanned_text(text)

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

        if student and is_plausible_student_rate(student, result["buy"], result["sell"]):
            result["student"] = student
        elif student:
            print(f"{result['bank']}: student rate found but looks implausible next to the normal rate, discarding: {student}")

        return result

    except Exception as e:
        print(f"SONALI ERROR: {e}")
        return None


# --- v2.0 multi-currency support --------------------------------------
#
# Everything below is ADDITIVE: get_rate() above is completely untouched
# and still returns exactly what v1.0's main.py expects (EUR only).
# get_rates() reuses the same PDF fetch, generalized to any currency in
# it. Note: Sonali's last-resort text-regex fallback (for when table
# extraction fails entirely) is written specifically for "EURO" and is
# not generalized here — if the table method fails, get_rates() simply
# omits whichever currency couldn't be found via the table, rather than
# guessing with a currency-specific regex that wasn't built for this.

def _print_extraction_diagnostics(pdf_url, tables, text):
    """
    Prints real, concrete diagnostic info when a currency row can't be
    found — instead of guessing at the cause again, this shows exactly
    what pdfplumber actually extracted from the real PDF, so the next
    live run reveals the ground truth rather than another hypothesis.
    Only called on failure, so successful runs stay clean.
    """
    print(f"SONALI DIAGNOSTIC: pdf_url={pdf_url}")
    print(f"SONALI DIAGNOSTIC: extract_tables_from_pdf found {len(tables)} table(s)")

    for i, table in enumerate(tables[:3]):  # cap at 3 tables to keep output readable
        print(f"SONALI DIAGNOSTIC: table {i} has {len(table)} row(s)")
        for row in table[:15]:  # cap at 15 rows per table
            print(f"SONALI DIAGNOSTIC:   row: {row}")

    if not tables:
        preview = text[:1500].replace("\n", " | ")
        print(f"SONALI DIAGNOSTIC: no tables at all — raw text preview: {preview}")


def _to_float(token):
    try:
        return float(token.replace(",", ""))
    except (ValueError, AttributeError):
        return None


def _extract_via_text_fallback(text, currency):
    """
    Fallback for when extract_tables_from_pdf() finds no structured
    tables at all — a confirmed real situation for Sonali's PDFs (their
    line-based table detector finds zero tables despite the PDF clearly
    containing a rate table visually).

    Sonali's real layout, confirmed by direct inspection of an actual
    live PDF via a diagnostic run, places the selling rate TWICE
    (repeated) immediately before the currency label, and the buying
    rate as the first number after it — e.g. the real text reads
    "142.6482 142.6482 EURO 140.0700 139.9331 139.7619", where 142.6482
    is the sell rate (appearing twice) and 140.0700 is the buy rate.

    A currency code can appear more than once in the document for
    unrelated reasons (Sonali's PDFs also have an earlier "cross rates"
    reference section that uses "EUR" merely as a unit label) — this
    disambiguates by requiring the specific repeated-pair signature,
    rather than just taking the first occurrence found.
    """
    matches = find_all_currency_token_windows(text, currency, before=4, after=4)

    for tokens_before, tokens_after in matches:
        if len(tokens_before) < 2:
            continue

        second_last = _to_float(tokens_before[-1])
        third_last = _to_float(tokens_before[-2])

        if second_last is None or third_last is None:
            continue

        # The real signature: the two tokens immediately before the
        # label are (near-)identical — that's the repeated sell rate.
        if abs(second_last - third_last) > 0.01:
            continue

        buy = next((_to_float(t) for t in tokens_after if _to_float(t) is not None), None)
        if buy is None:
            continue

        sell = second_last
        return buy, sell

    return None, None


def get_rates(currencies=("EUR", "USD")):
    """
    Collect rates for multiple currencies from Sonali's daily PDF in a
    single fetch.
    """
    try:
        pdf_bytes = None
        pdf_url = None
        rate_date_hint = None

        for url, candidate_date in _candidate_urls_by_date():
            try:
                pdf_bytes = download_pdf(url, retries=2)
                pdf_url = url
                rate_date_hint = candidate_date.isoformat()
                break
            except requests.RequestException:
                continue

        if pdf_bytes is None:
            pdf_url = get_latest_pdf_from_homepage()
            if pdf_url is None:
                print("SONALI: No PDF found via date pattern or homepage (get_rates).")
                return []
            pdf_bytes = download_pdf(pdf_url)

        text = extract_text_from_pdf(pdf_bytes)
        rate_date = extract_rate_date(text, filename_hint=pdf_url or rate_date_hint)
        tables = extract_tables_from_pdf(pdf_bytes)

        results = []
        any_row_missing = False

        for currency in currencies:
            row = find_currency_row(tables, currency)

            if row is not None:
                buy, sell = extract_buy_sell(row, buy_index=3, sell_index=0)
                if buy is None or sell is None:
                    print(f"SONALI: {currency} row found but values look wrong (get_rates): {row}")
                    any_row_missing = True
                    continue
            else:
                # extract_tables_from_pdf() found no structured tables at
                # all for this document (a confirmed real situation for
                # Sonali) — fall back to scanning the raw text directly.
                buy, sell = _extract_via_text_fallback(text, currency)
                if buy is None or sell is None:
                    print(f"SONALI: {currency} row not found via tables or text fallback (get_rates).")
                    any_row_missing = True
                    continue

            result = {
                "bank": "SONALI",
                "currency": currency,
                "buy": buy,
                "sell": sell,
                "rate_date": rate_date.isoformat() if rate_date else None,
                "is_stale": is_stale(rate_date),
            }

            student = find_student_rate(text, currency)
            if student and is_plausible_student_rate(student, buy, sell):
                result["student"] = student

            results.append(result)

        if any_row_missing:
            _print_extraction_diagnostics(pdf_url, tables, text)

        return results

    except Exception as e:
        print(f"SONALI ERROR (get_rates): {e}")
        return []
