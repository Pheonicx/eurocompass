"""Warns on Telegram when a bank can't be read any more, and again when it works.

Some banks refuse a run now and then, depending on where GitHub starts it, and the gap between two
runs can be hours. So a warning needs both several misses in a row and a long silence.
exports/alert_state.json remembers what was already said.
"""
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from utils import collector_status  # noqa: E402
from utils.telegram import send_notification  # noqa: E402

ALERT_STATE_FILE = Path("exports/alert_state.json")
MISSES_IN_A_ROW = 3
HOURS_SILENT = 12


def hours_since(timestamp, now):
    return (now - datetime.fromisoformat(timestamp)).total_seconds() / 3600 if timestamp else None


def is_down(entry, now):
    hours = hours_since(entry.get("last_success_at"), now)
    return entry.get("failed_runs", 0) >= MISSES_IN_A_ROW and (hours is None or hours >= HOURS_SILENT)


def news(status, warned, now):
    """Returns (message or None, the banks now warned about)."""
    warned, lines = dict(warned), []
    for bank, entry in status.items():
        if is_down(entry, now) and bank not in warned:
            hours = hours_since(entry.get("last_success_at"), now)
            lines += [f"🚨 {bank} has " + ("never been read." if hours is None else f"not been read for {hours:.0f} hours."), f"Reason: {entry.get('last_failure_reason') or 'unknown'}"]
            warned[bank] = entry.get("last_success_at")
        elif entry.get("last_status") == "ok" and bank in warned:
            lines.append(f"✅ {bank} is being read again.")
            del warned[bank]
    return ("\n".join(["🧭 EuroCompass", "", *lines]) if lines else None), warned


def main():
    try:
        warned = json.loads(ALERT_STATE_FILE.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        warned = {}
    message, now_warned = news(collector_status.load(), warned, datetime.now(timezone.utc))
    if not message:
        print("Nothing new to report.")
        return
    send_notification(message)
    ALERT_STATE_FILE.write_text(json.dumps(now_warned, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
