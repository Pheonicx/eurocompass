# Rates only ever come from the public page and the PDFs it links to.
import re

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
    parse_date_loose,
    usd_from_tables,
)

EXCHANGE_RATES_PAGE = "https://www.citybankplc.com/exchange-rates"

# The links aren't <a> tags: they sit in the page as data, newest first.
PDF_LINK = re.compile(r"https://citybankplc\.com/uploads/files/+currency_files/[^\s\"'\\]+\.pdf")

_last_error = None


def get_last_error():
    """Why the last get_rate() returned None."""
    return _last_error


def _fail(reason):
    global _last_error
    _last_error = reason
    print(f"CITY: {reason}")
    return None


def sheet_date_from_page(html, pdf_url):
    """
    City's PDF names are just numbers, and the first date inside the PDF is
    from an old notice (31 Dec 2024), not the sheet's own. The list on the
    page titles every sheet with its real date, so read it from there.
    """
    text = html.replace('\\"', '"').replace("\\/", "/")
    match = re.search(r'"title":"([^"]*)","file":"' + re.escape(pdf_url) + '"', text)
    return parse_date_loose(match.group(1)) if match else None


def _newest_sheet():
    """
    Returns (pdf_url, sheet_date), or None. A plain request gets an empty
    shell, so a real browser has to run the page. The list can take over a
    minute to appear.
    """
    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        return _fail("playwright not installed")

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(args=["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu"])
            try:
                page = browser.new_page(viewport={"width": 1366, "height": 900})
                page.goto(EXCHANGE_RATES_PAGE, timeout=60000, wait_until="domcontentloaded")
                for attempt in range(60):  # two minutes, with a fresh start halfway
                    if attempt == 30:
                        page.reload(timeout=60000, wait_until="domcontentloaded")
                    html = page.content()
                    found = PDF_LINK.search(html)
                    if found:
                        return found.group(0), sheet_date_from_page(html, found.group(0))
                    page.wait_for_timeout(2000)
                return _fail("the list of rate sheets never appeared on the page")
            finally:
                browser.close()
    except Exception as e:
        return _fail(f"the browser failed: {e}")


def get_rate():
    """
    Collect the EUR exchange rate from City Bank.

    Returns:
        dict | None
    """
    sheet = _newest_sheet()
    if sheet is None:
        return None
    pdf_url, sheet_date = sheet

    try:
        pdf_bytes = download_pdf(pdf_url)
        text = extract_text_from_pdf(pdf_bytes)
        tables = extract_tables_from_pdf(pdf_bytes)
    except Exception as e:
        return _fail(f"found a sheet but couldn't read it: {e}")

    row = find_currency_row(tables, "EUR")
    if row is None:
        return _fail("the sheet has no EUR row")

    # Same columns as Prime: selling first, "TT Clean" buying at index 3.
    buy, sell = extract_buy_sell(row, buy_index=3, sell_index=0)
    if buy is None or sell is None:
        return _fail(f"the EUR row looks wrong: {row}")

    rate_date = sheet_date or extract_rate_date(text, filename_hint=pdf_url)
    result = {
        "bank": "CITY",
        "currency": "EUR",
        "buy": buy,
        "sell": sell,
        "rate_date": rate_date.isoformat() if rate_date else None,
        "is_stale": is_stale(rate_date),
        "source_url": pdf_url,
    }

    student = find_student_rate(text, "EUR")
    if student and is_plausible_student_rate(student, buy, sell):
        result["student"] = student
    elif student:
        print(f"CITY: student rate looks implausible next to the normal rate, left out: {student}")

    usd = usd_from_tables(tables)
    if usd:
        result["usd"] = usd
    return result
