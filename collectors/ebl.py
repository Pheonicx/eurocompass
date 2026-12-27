import datetime
import re

from bs4 import BeautifulSoup
from utils import http_client
from utils.pdf_utils import (
    download_pdf,
    extract_text_from_pdf,
    extract_rate_date,
    find_student_rate,
    is_plausible_student_rate,
    is_stale,
    parse_date_loose,
    to_float,
)

# EBL's dated rate-sheet PDF, confirmed to follow a predictable filename
# pattern: Exchange_Rate_{day}_{Month}_{year}.pdf. Used only to pull the
# student-file rate and rate date — EBL's normal buy/sell already comes
# reliably from the HTML page below, so this is a pure bonus: if it
# fails for any reason, EBL's core rate is completely unaffected.
PDF_URL_PATTERN = "https://www.ebl.com.bd/assets/other/exchange/Exchange_Rate_{day}_{month}_{year}.pdf"


RATE_PAGE = "https://www.ebl.com.bd/forexrate"

# Long enough to reach the last sheet over a weekend with a holiday next to it.
STUDENT_SHEET_DAYS = 6


def page_date(text):
    """The rate page prints "As on 27 December, 2026" under its table."""
    match = re.search(r"As on\s+(\d{1,2})\s+([A-Za-z]+),?\s+(\d{4})", text)
    return parse_date_loose(" ".join(match.groups())) if match else None


def usd_from_rows(rows):
    for row in rows:
        cells = [cell.text.strip() for cell in row.find_all("td")]
        if len(cells) >= 3 and cells[0] == "USD":
            buy, sell = to_float(cells[1]), to_float(cells[2])
            return {"buy": buy, "sell": sell} if buy and sell else None
    return None


def _today_dhaka():
    now_utc = datetime.datetime.now(datetime.timezone.utc)
    return (now_utc + datetime.timedelta(hours=6)).date()


def _get_student_and_date(normal_buy, normal_sell):
    today = _today_dhaka()

    for days_back in range(STUDENT_SHEET_DAYS):
        d = today - datetime.timedelta(days=days_back)
        url = PDF_URL_PATTERN.format(day=d.day, month=d.strftime("%B"), year=d.year)

        try:
            pdf_bytes = download_pdf(url, retries=2)
        except Exception:
            continue

        text = extract_text_from_pdf(pdf_bytes)
        rate_date = extract_rate_date(text, filename_hint=url)
        student = find_student_rate(text, "EUR")

        extras = {"source_url": url}
        if rate_date:
            extras["rate_date"] = rate_date.isoformat()
            extras["is_stale"] = is_stale(rate_date)
        if student and is_plausible_student_rate(student, normal_buy, normal_sell):
            extras["student"] = student

        return extras

    return {}


def get_rate():
    url = RATE_PAGE

    response = http_client.get(url)

    if response is None:
        return None

    soup = BeautifulSoup(response.text, "html.parser")

    rows = soup.find_all("tr")
    usd = usd_from_rows(rows)

    for row in rows:
        cells = row.find_all("td")

        if len(cells) >= 3:
            currency = cells[0].text.strip()

            if currency == "EUR":
                buying = cells[1].text.strip()
                selling = cells[2].text.strip()

                result = {
                    "bank": "EBL",
                    "currency": "EUR",
                    "buy": float(buying),
                    "sell": float(selling),
                    "source_url": RATE_PAGE,
                }

                if usd:
                    result["usd"] = usd

                # Replaced below by the PDF's own date when the PDF can be read.
                shown = page_date(soup.get_text(" "))
                if shown:
                    result["rate_date"] = shown.isoformat()
                    result["is_stale"] = is_stale(shown)

                try:
                    extras = _get_student_and_date(result["buy"], result["sell"])
                    result.update(extras)
                except Exception as e:
                    print(f"EBL: student-rate/date bonus fetch failed (core rate unaffected): {e}")

                return result

    return None
