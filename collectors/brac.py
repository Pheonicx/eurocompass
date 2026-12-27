import re

from utils import http_client
from utils.pdf_utils import (
    download_pdf,
    extract_tables_from_pdf,
    extract_text_from_pdf,
    extract_buy_sell,
    extract_buy_sell_by_repetition,
    find_currency_row,
    find_student_rate,
    is_plausible_student_rate,
    is_stale,
    parse_date_loose,
    to_float,
)

TREASURY_URL = "https://www.bracbank.com/en/treasury/foreign-exchange"


# How far the PDF may sit from the rates printed on BRAC's own page before we
# stop trusting it. Both are published for the same day, so they should match.
MAX_PDF_DIFFERENCE = 0.5

_PDF_LINK = re.compile(r'https://[^\s"\'\\)]+?Daily_Exchange_Rate[^\s"\'\\)]+?\.pdf')


def _date_from_filename(url):
    """Handles both of BRAC's styles: "as_on_30_Oct_2025..." and "as_on_Dec_22,_2026..."."""
    match = re.search(r"as_on_([A-Za-z]{3,9})_(\d{1,2}),?_(\d{4})", url)
    if match:
        month, day, year = match.groups()
        return parse_date_loose(f"{day} {month} {year}")
    match = re.search(r"as_on_(\d{1,2})_([A-Za-z]{3,9})_(\d{4})", url)
    return parse_date_loose(" ".join(match.groups())) if match else None


def newest_pdf_link(html):
    """
    The page can carry several rate-sheet links, including a leftover one
    from October 2025. Always follow the most recent.
    """
    dated = [(_date_from_filename(url), url) for url in set(_PDF_LINK.findall(html))]
    dated = [(date, url) for date, url in dated if date]
    if not dated:
        return None, None
    date, url = max(dated)
    return url, date


def read_forex_block(html):
    """
    BRAC's page embeds the day's official sheet as data: its date, the PDF
    link and the rates. Returns None when that block isn't there.
    """
    text = html.replace('\\"', '"')
    head = re.search(r'"forex":\{[^{}\[]*?"date":"([^"]+)"[^{}\[]*?"file_url":"([^"]+)"[^{}\[]*?"contents":\[(.*?)\]', text, re.S)
    if not head:
        return None
    rates = {
        currency: (float(buy), float(sell))
        for currency, buy, sell in re.findall(r'"currency":"([A-Z]{3})","buy":([0-9.]+),"sell":([0-9.]+)', head.group(3))
    }
    return {"date": parse_date_loose(head.group(1)), "pdf_url": head.group(2), "rates": rates}


def agrees(pdf_rate, page_rate):
    return all(abs(a - b) <= MAX_PDF_DIFFERENCE for a, b in zip(pdf_rate, page_rate))


def _numbers_from_eur_line(text):
    """
    Finds the line of text starting at "EUR" and pulls out every
    plausible-looking decimal number on it. Kept separate from row
    parsing since BRAC's table is dense enough that pdfplumber's column
    boundaries aren't fully reliable — working from the flat list of
    numbers on the EUR line and letting the repetition pattern decide
    which are buy/sell has proven more robust in practice than trusting
    fixed positions.
    """
    match = re.search(r"EUR\b(.{0,150})", text)
    if not match:
        return []
    return [to_float(n) for n in re.findall(r"-?[0-9][0-9,]*\.[0-9]+", match.group(1))]


def _extract_eur_buy_sell(row, text):
    """
    Tries three strategies in order of reliability, verified against
    BRAC's actual PDF structure:
      1. Repetition pattern across the EUR row's own cells (most
         reliable — BRAC repeats identical TT rates across 2-3 columns).
      2. Repetition pattern across the raw EUR text line (same idea,
         used when table extraction doesn't cleanly split into a row).
      3. Fixed-index fallback as a last resort.
    """
    if row:
        row_numbers = [to_float(c) for c in row]
        buy, sell = extract_buy_sell_by_repetition(row_numbers)
        if buy is not None:
            return buy, sell

    line_numbers = _numbers_from_eur_line(text)
    buy, sell = extract_buy_sell_by_repetition(line_numbers)
    if buy is not None:
        return buy, sell

    if row:
        return extract_buy_sell(row, buy_index=3, sell_index=0)

    return None, None


def _read_pdf(pdf_url):
    """Returns (buy, sell, student) from a rate sheet, or None."""
    pdf_bytes = download_pdf(pdf_url)
    text = extract_text_from_pdf(pdf_bytes)
    row = find_currency_row(extract_tables_from_pdf(pdf_bytes), "EUR")
    buy, sell = _extract_eur_buy_sell(row, text)
    if buy is None or sell is None:
        return None
    return buy, sell, find_student_rate(text, "EUR")


def _collect():
    response = http_client.get(TREASURY_URL, timeout=20)
    if response is None:
        return None

    sheet = read_forex_block(response.text)
    page_rate = sheet["rates"].get("EUR") if sheet else None
    if sheet:
        pdf_url, rate_date = sheet["pdf_url"], sheet["date"]
    else:
        pdf_url, rate_date = newest_pdf_link(response.text)

    pdf = None
    if pdf_url:
        try:
            pdf = _read_pdf(pdf_url)
        except Exception as e:
            print(f"BRAC: couldn't read the PDF: {e}")

    if pdf and page_rate and not agrees(pdf[:2], page_rate):
        print(f"BRAC: PDF says {pdf[:2]} but the page says {page_rate}, using the page.")
        pdf = None

    if pdf:
        buy, sell, student = pdf
    elif page_rate:
        (buy, sell), student = page_rate, None
    else:
        return None

    result = {
        "bank": "BRAC",
        "currency": "EUR",
        "buy": buy,
        "sell": sell,
        "rate_date": rate_date.isoformat() if rate_date else None,
        "is_stale": is_stale(rate_date),
        "source_url": pdf_url or TREASURY_URL,
    }

    if sheet and "USD" in sheet["rates"]:
        buy_usd, sell_usd = sheet["rates"]["USD"]
        result["usd"] = {"buy": buy_usd, "sell": sell_usd}

    if student and is_plausible_student_rate(student, buy, sell):
        result["student"] = student
    elif student:
        print(f"BRAC: student rate found but looks implausible next to the normal rate, discarding: {student}")

    return result


def get_rate():
    """
    Collect EUR exchange rate from BRAC Bank.

    Returns:
        dict | None
    """

    try:
        result = _collect()

        if result is not None:
            return result

        print("BRAC: EUR data not found on the page or in the PDF.")
        return None

    except Exception as e:
        print(f"BRAC ERROR: {e}")
        return None
