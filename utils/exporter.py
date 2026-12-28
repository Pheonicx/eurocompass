"""Writes exports/latest.json, the one file the website and the bot read."""
import json
import re
from datetime import datetime, timezone
from pathlib import Path
from statistics import mean, median

EXPORT_DIR = Path("exports")


def previous_entries():
    """{bank: entry} from the last snapshot, including banks that had failed by then."""
    try:
        previous = json.loads((EXPORT_DIR / "latest.json").read_text(encoding="utf-8"))
        return {b["bank"]: b for b in previous.get("last_good", []) + previous.get("banks", [])}
    except (OSError, ValueError, KeyError, TypeError, AttributeError):
        return {}


def summarise(results):
    if not results:
        return None

    def extreme(pick, field):
        bank = pick(results, key=lambda r: r[field])
        return {"bank": bank["bank"], "value": bank[field]}

    return {
        "banks_processed": len(results),
        "lowest_buy": extreme(min, "buy"),
        "highest_buy": extreme(max, "buy"),
        "lowest_sell": extreme(min, "sell"),
        "highest_sell": extreme(max, "sell"),
        "average_buy": round(mean(r["buy"] for r in results), 4),
        "average_sell": round(mean(r["sell"] for r in results), 4),
    }


def dollar(entries):
    """The middle bank's dollar rate, so one odd sheet can't move it. None when no bank gave one."""
    rates = [e["usd"] for e in entries if e.get("usd")]
    if not rates:
        return None
    return {"buy": round(median(r["buy"] for r in rates), 4), "sell": round(median(r["sell"] for r in rates), 4), "banks": len(rates)}


def export_json(results, previous, history, usd_history, now=None):
    """
    previous: previous_entries(). Some banks turn away the machine a run happens to land on, and
    without the older entry their student rate and sheet date would vanish until a later run gets
    through. Each keeps its own rate_date, so an old sheet still shows as old.
    """
    read_now = {r["bank"] for r in results}
    output = {
        "generated_at": (now or datetime.now(timezone.utc)).isoformat(),
        "currency": "EUR",
        "summary": summarise(results),
        "usd": dollar(results) or dollar(previous.values()),
        "banks": results,
        # Kept apart from "banks" so nothing mistakes these for this run's.
        "last_good": [entry for bank, entry in previous.items() if bank not in read_now],
        # {bank: [[date, buy, sell, student or null], ...]}
        "history": history,
        # {bank: [[date, buy, sell], ...]}
        "usd_history": usd_history,
    }
    text = json.dumps(output, indent=2)
    text = re.sub(r"\[\s+(\"[\d-]+\",[^\[\]{}]*?)\s+\]", lambda m: "[" + re.sub(r"\s+", " ", m[1]) + "]", text)  # one day per line
    EXPORT_DIR.mkdir(parents=True, exist_ok=True)
    (EXPORT_DIR / "latest.json").write_text(text + "\n", encoding="utf-8")
