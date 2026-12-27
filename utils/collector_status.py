"""exports/collector_status.json: when each bank last worked, and why it failed."""
import json
from datetime import datetime, timezone
from pathlib import Path

STATUS_FILE = Path("exports/collector_status.json")


def load():
    try:
        return json.loads(STATUS_FILE.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}


def record(outcomes, now=None):
    """outcomes: {bank: (rate, reason)}, where exactly one of the two is None."""
    status, now = load(), (now or datetime.now(timezone.utc)).isoformat()
    for bank, (rate, reason) in outcomes.items():
        entry = status.setdefault(bank, {"last_success_at": None})
        entry["last_checked_at"] = now
        entry["last_status"] = "ok" if rate else "failed"
        entry["last_failure_reason"] = reason
        # Failed runs since the last success, for the Telegram warning.
        entry["failed_runs"] = 0 if rate else entry.get("failed_runs", 0) + 1
        if rate:
            entry.update(last_success_at=now, last_buy=rate["buy"], last_sell=rate["sell"])
    STATUS_FILE.parent.mkdir(parents=True, exist_ok=True)
    STATUS_FILE.write_text(json.dumps(status, indent=2) + "\n", encoding="utf-8")
