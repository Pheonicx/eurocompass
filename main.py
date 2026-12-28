"""Reads every bank once and updates exports/ and history/. Saving them to GitHub is the workflow's job."""
import sys
from datetime import datetime, timedelta, timezone

from rich.console import Console
from rich.table import Table

from config.banks import BANKS
from utils import collector_status
from utils.checks import drop_odd_dollars, problem, recent
from utils.exporter import export_json, previous_entries
from utils.history import recent_days, recent_dollar_days, save_dollar, save_rate, student_of

console = Console()


def name_of(collector):
    return collector.__name__.split(".")[-1].upper()


def ask(collector):
    """Returns (rate, reason). One bank's trouble never stops the others."""
    try:
        rate = collector.get_rate()
    except Exception as e:
        return None, f"{type(e).__name__}: {e}"
    if rate:
        return rate, None
    reason = getattr(collector, "get_last_error", lambda: None)()
    return None, reason or "The collector found no rate"


def check(outcomes, previous, today):
    """Turns every reading that can't be trusted into a failure."""
    read = {bank: rate for bank, (rate, _) in outcomes.items() if rate}
    checked = {}
    for bank, (rate, reason) in outcomes.items():
        if rate:
            others = [r["sell"] for b, r in read.items() if b != bank and r.get("sell")]
            if len(others) < 2:
                missing = [e for b, e in previous.items() if b != bank and b not in read]
                others += [e["sell"] for e in recent(missing, today)]
            odd = problem(rate, others, previous.get(bank), today)
            if odd:
                rate, reason = None, f"Held back: {odd}"
        checked[bank] = (rate, reason)
    drop_odd_dollars([rate for rate, _ in checked.values() if rate])
    return checked


def show(outcomes):
    table = Table(header_style="bold green")
    for column in ("Bank", "Buy", "Sell", "Student", "Dollar", "Sheet", "Result"):
        table.add_column(column)
    for bank, (rate, reason) in outcomes.items():
        if rate:
            student, usd = student_of(rate), rate.get("usd")
            table.add_row(bank, str(rate["buy"]), str(rate["sell"]), str(student or "-"), str(usd["sell"]) if usd else "-", rate.get("rate_date") or "-", "[green]OK[/green]")
        else:
            table.add_row(bank, "-", "-", "-", "-", "-", "[red]FAILED[/red]")
            console.print(f"{bank}: {reason}", style="red", markup=False)
    console.print(table)


def main():
    now = datetime.now(timezone.utc)
    today = (now + timedelta(hours=6)).date()  # Dhaka
    previous = previous_entries()

    outcomes = check({name_of(c): ask(c) for c in BANKS}, previous, today)
    results = [rate for rate, _ in outcomes.values() if rate]
    show(outcomes)
    collector_status.record(outcomes, now)

    if not results:
        console.print("No bank could be read, so the last rates stay as they are.", style="bold red")
        return 1

    for rate in results:
        rate["read_at"] = now.isoformat()
        save_rate(rate, now)
        save_dollar(rate, now)
    export_json(results, previous, {bank: recent_days(bank, now) for bank in outcomes},
                {bank: recent_dollar_days(bank, now) for bank in outcomes}, now)
    return 0


if __name__ == "__main__":
    sys.exit(main())
