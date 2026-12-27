```mermaid
flowchart LR
    B[Five banks' rate sheets] --> C[Python collectors<br>on GitHub Actions]
    C --> D[(exports/latest.json<br>history/*.csv)]
    D --> S[Website<br>Cloudflare Pages]
    D --> T[Telegram bot<br>Cloudflare Worker]
    D --> R[Morning report<br>and warnings]
```

Everything runs on free plans. There is no server and no database: the repository holds the data.

## Reading the rates

`main.py` runs one collector per bank from `collectors/`. Most sheets are PDFs. City Bank's page needs a real browser, so the job uses Playwright for it. `utils/rate_validator.py` rejects numbers that can't be right.

| File | What it holds |
|---|---|
| `exports/latest.json` | The newest reading of each bank. A bank that failed this time is kept under `last_good` with its own date |
| `history/<BANK>.csv` | Every reading: date, time (UTC), currency, buy, sell |
| `exports/collector_status.json` | When each bank last worked, and why it failed |

## The website

Plain HTML, CSS and JavaScript modules in `site/`, with no build step. It fetches the data files from GitHub on every visit.

| File | Job |
|---|---|
| `site/js/config.js` | Banks, charges, papers, and the limits for old rates |
| `site/js/calculations.js` | Every sum |
| `site/js/dataLoader.js` | Reads the data files |
| `site/js/main.js`, `charts.js`, `student.js` | Fill in the page |
| `site/styles.css`, `phone.css` | The look, with `phone.css` on top up to 860px wide |

## The Telegram bot

A Cloudflare Worker in `worker/telegram-worker/`. It imports the website's `config.js`, `calculations.js`, `dataLoader.js` and `format.js`, so the two can't give different answers. The older `telegram_bot/bot.py` is not used.

The worker also answers `/health`, `/rates`, `/summary`, `/best` and `/banks` as JSON at [telegram-worker.eurocompass.workers.dev](https://telegram-worker.eurocompass.workers.dev).

## What runs by itself

| Workflow | When | What it does |
|---|---|---|
| `update_rates.yml` | Scheduled hourly | Reads the banks, saves the rates, and warns on Telegram when a bank has not been read for over 3 hours |
| `daily_report.yml` | Scheduled for 09:00 in Dhaka | Sends the morning report on Telegram |
| `checks.yml` | When code changes | Runs the tests and tries every bank without saving |
| `wiki.yml` | When `wiki/` changes on `main` | Copies these pages to the wiki |
| `deploy_pages.yml` | When `redirect/` changes | Updates the page that forwards the old GitHub address |
| `update_v2_rates.yml`, `test_v2_*.yml` | Hourly, and by hand | Belong to `v2-dev`, an unfinished second version that is not live |

Cloudflare publishes the website when `site/` changes on `main`, and the bot when `worker/telegram-worker/` or `site/js/` does. Both are set up in Cloudflare, not in a workflow here.

## Web addresses

The site is [eurocompass.pages.dev](https://eurocompass.pages.dev). Two older addresses, on `github.io` and `workers.dev`, only forward there.
