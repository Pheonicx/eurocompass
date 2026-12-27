import csv
import json
from datetime import datetime, timezone
from pathlib import Path


EXPORT_DIR = Path("exports")


def _ensure_export_dir():
    try:
        EXPORT_DIR.mkdir(exist_ok=True)
    except OSError as e:
        # Non-essential directory creation shouldn't crash the whole
        # module at import time (or the caller) just because the working
        # directory happens to be read-only or restricted -- the actual
        # write below will surface a clear error if it's really needed.
        print(f"WARNING: could not create {EXPORT_DIR}: {e}")


def last_good_readings(results):
    """
    For each bank missing from this run, its entry from the previous
    snapshot. Some banks turn away the machine a run happens to land on,
    and without this their student rate and sheet date would vanish from
    the site until a later run gets through. Each entry keeps its own
    rate_date, so an old sheet still shows as old.
    """
    try:
        previous = json.loads((EXPORT_DIR / "latest.json").read_text(encoding="utf-8"))
        known = {b["bank"]: b for b in previous.get("last_good", []) + previous.get("banks", [])}
    except (OSError, ValueError, KeyError, TypeError, AttributeError):
        return []

    read_now = {r["bank"] for r in results}
    return [entry for bank, entry in known.items() if bank not in read_now]


def export_json(results, summary):
    """
    Export the latest market snapshot to JSON.
    """

    _ensure_export_dir()

    output = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "currency": "EUR",
        "summary": summary,
        "banks": results,
        # Kept apart from "banks" so nothing mistakes these for this run's.
        "last_good": last_good_readings(results),
    }

    output_file = EXPORT_DIR / "latest.json"

    with open(output_file, "w", encoding="utf-8") as file:
        json.dump(output, file, indent=4)


def export_csv(results):
    """
    Export the latest market snapshot to CSV.
    """

    _ensure_export_dir()

    output_file = EXPORT_DIR / "latest.csv"

    with open(output_file, "w", newline="", encoding="utf-8") as file:

        writer = csv.writer(file)

        writer.writerow(
            [
                "Bank",
                "Currency",
                "Buy",
                "Sell",
            ]
        )

        for rate in results:

            writer.writerow(
                [
                    rate["bank"],
                    rate["currency"],
                    rate["buy"],
                    rate["sell"],
                ]
            )