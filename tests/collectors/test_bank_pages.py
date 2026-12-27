"""Run with: python -m unittest discover -s tests/collectors

The snippets are copied from the banks' real pages on 27 December 2026.
"""
import datetime
import os
import sys
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", ".."))

from collectors import brac, city, ebl, sonali  # noqa: E402

NEW = "https://bbplc-website.s3.ap-southeast-1.amazonaws.com/uploads/all/Daily_Exchange_Rate_as_on_Dec_22,_20266b2a3e986ea26.pdf"
OLD = "https://brackweb.s3.ap-southeast-1.amazonaws.com/uploads/all/Daily_Exchange_Rate_as_on_30_Oct_20256902fcc45ae83.pdf"

# The dead 2025 link comes first here on purpose: that is the one the collector used to follow.
BRAC_PAGE = (
    r'\"title\":\"Forex Rates\",\"link\":\"' + OLD + r'\"},'
    r'{\"forex\":{\"id\":1,\"date\":\"22 Dec 2026\",\"file_url\":\"' + NEW + r'\",\"contents\":['
    r'{\"id\":1519,\"currency\":\"USD\",\"buy\":124.3,\"sell\":125.3},'
    r'{\"id\":1520,\"currency\":\"EUR\",\"buy\":131.52,\"sell\":135.4858},'
    r'{\"id\":1521,\"currency\":\"GBP\",\"buy\":157.3967,\"sell\":161.3243}]},\"locale\":\"en\"}'
)
CITY_URL = "https://citybankplc.com/uploads/files//currency_files/17980881124635422.pdf"
CITY_PAGE = (
    r'\"forex_rates_report\":[{\"id\":1,\"title\":\"Daily Exchange Rate Sheet 24-12-2026\",\"file\":\"' + CITY_URL + r'\"},'
    r'{\"id\":2,\"title\":\"Daily Exchange Rate Sheet 23-12-2026\",\"file\":\"https://citybankplc.com/uploads/files//currency_files/17980055957370922.pdf\"}]'
)


class BracPage(unittest.TestCase):
    def test_reads_the_official_date_and_rates(self):
        sheet = brac.read_forex_block(BRAC_PAGE)
        self.assertEqual(sheet["date"], datetime.date(2026, 12, 22))
        self.assertEqual(sheet["pdf_url"], NEW)
        self.assertEqual(sheet["rates"]["EUR"], (131.52, 135.4858))

    def test_without_the_block_the_newest_dated_pdf_wins(self):
        self.assertEqual(brac.newest_pdf_link(f'"{OLD}" "{NEW}"'), (NEW, datetime.date(2026, 12, 22)))
        self.assertEqual(brac.newest_pdf_link(f'"{NEW}" "{OLD}"'), (NEW, datetime.date(2026, 12, 22)))

    def test_no_forex_data(self):
        self.assertIsNone(brac.read_forex_block("<html></html>"))
        self.assertEqual(brac.newest_pdf_link("<html></html>"), (None, None))

    def test_pdf_that_disagrees_with_the_page_is_not_trusted(self):
        self.assertTrue(brac.agrees((131.52, 135.4858), (131.52, 135.4858)))
        self.assertFalse(brac.agrees((140.9701, 143.3802), (131.52, 135.4858)))


class CityPage(unittest.TestCase):
    def test_date_comes_from_the_sheet_title(self):
        self.assertEqual(city.sheet_date_from_page(CITY_PAGE, CITY_URL), datetime.date(2026, 12, 24))

    def test_unknown_sheet_has_no_date(self):
        self.assertIsNone(city.sheet_date_from_page(CITY_PAGE, "https://citybankplc.com/other.pdf"))


class EblPage(unittest.TestCase):
    def test_date_printed_under_the_table(self):
        self.assertEqual(ebl.page_date("GBP 157.41 162.45 As on 27 December, 2026 View More"), datetime.date(2026, 12, 27))
        self.assertIsNone(ebl.page_date("GBP 157.41 162.45"))


class SonaliScan(unittest.TestCase):
    CASH_TABLE = "102.0000 stNGApoRE DOLLAR 97.0000 410.0000 KUWAtfl DTNAR 385.0000\n145.0000 EURo 138.0000 125.0000 USD T.Cs 124.0000"

    def test_repairs_a_badly_scanned_row(self):
        text = "1 35.1 106 1 35.1 1 06 EURO 't32.6791 132.5509 132.3906\n" + self.CASH_TABLE
        self.assertEqual(sonali.euro_from_scanned_text(text), (132.6791, 135.1106))

    def test_reads_a_clean_row(self):
        self.assertEqual(sonali.euro_from_scanned_text("142.6482 142.6482 EURO 140.0700 139.9331 139.7619"), (140.07, 142.6482))

    def test_never_uses_the_cash_table(self):
        self.assertEqual(sonali.euro_from_scanned_text(self.CASH_TABLE), (None, None))

    def test_rejects_a_row_whose_two_selling_rates_differ(self):
        self.assertEqual(sonali.euro_from_scanned_text("135.1106 185.1106 EURO 132.6791"), (None, None))


if __name__ == "__main__":
    unittest.main()
