import json
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from utils import exporter


class LastGoodReadings(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.dir = Path(folder.name)
        patch = mock.patch.object(exporter, "EXPORT_DIR", self.dir)
        patch.start()
        self.addCleanup(patch.stop)

    def export(self, *banks):
        exporter.export_json([{"bank": b, "sell": s, "rate_date": d} for b, s, d in banks], {})
        return json.loads((self.dir / "latest.json").read_text(encoding="utf-8"))

    def test_a_bank_that_fails_keeps_its_last_sheet(self):
        self.assertEqual(self.export(("CITY", 1, "26"), ("BRAC", 1, "26"))["last_good"], [])

        # City fails twice in a row: it stays, with its own date, outside "banks".
        for _ in range(2):
            out = self.export(("BRAC", 2, "27"))
            self.assertEqual([b["bank"] for b in out["banks"]], ["BRAC"])
            self.assertEqual(out["last_good"], [{"bank": "CITY", "sell": 1, "rate_date": "26"}])

        # Once City is read again, the kept copy goes.
        self.assertEqual(self.export(("CITY", 3, "28"), ("BRAC", 3, "28"))["last_good"], [])

    def test_an_unreadable_snapshot_is_ignored(self):
        (self.dir / "latest.json").write_text("not json", encoding="utf-8")
        self.assertEqual(self.export(("BRAC", 1, "26"))["last_good"], [])


if __name__ == "__main__":
    unittest.main()
