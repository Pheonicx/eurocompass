```mermaid
flowchart LR
    B[Bank sheets] --> C[Collectors<br>on GitHub]
    C --> D[(Saved rates<br>on GitHub)]
    D --> S[Website]
    D --> T[Telegram bot]
```

Everything runs on free plans. There is no server and no database: the repository holds the data.

## Reading the rates

`main.py` runs one collector per bank from `collectors/`. Most sheets are PDFs. City Bank's page needs a real browser, so the job uses Playwright for it. `utils/checks.py` holds back numbers that can't be right.

| File | What it holds |
|---|---|
| `exports/latest.json` | All the website and the bot need: the newest reading of each bank, the last 30 days (euro under `history`, dollar under `usd_history`), and the banks' middle dollar rate under `usd`. A bank that failed this time is kept under `last_good` with its own date |
| `history/<BANK>.csv` | The full record: date, time (UTC), currency, buy, sell, student rate. A row is added when the day or a rate is new. Student rates start in July 2026 |
| `history/usd/<BANK>.csv` | The same for each bank's dollar rate, without the student rate |
| `exports/collector_status.json` | When each bank last worked, and why it failed |

## The website

Plain HTML, CSS and JavaScript modules in `site/`, with no build step. It fetches `exports/latest.json` from GitHub on every visit.

| File | Job |
|---|---|
| `site/js/config.js` | Banks, charges, papers, and the limits for old rates |
| `site/js/calculations.js` | Every sum |
| `site/js/dataLoader.js` | Reads the published rates |
| `site/js/main.js`, `charts.js`, `student.js` | Fill in the page |
| `site/styles.css`, `phone.css` | The look, with `phone.css` on top up to 860px wide |

## The Telegram bot

A Cloudflare Worker in `worker/telegram-worker/`. It imports the website's `config.js`, `calculations.js`, `dataLoader.js` and `format.js`, so the two can't give different answers.

Cloudflare's timer wakes it at 09:00 in Dhaka to send the owner the morning report. The report also says when a bank is missing, when the rates have not been updated for a day, and on Sundays when the student file charges were last checked over three months ago.

The worker also answers `/health`, `/rates`, `/summary`, `/best` and `/banks` as JSON at [telegram-worker.eurocompass.workers.dev](https://telegram-worker.eurocompass.workers.dev).

## What runs by itself

| Workflow | When | What it does |
|---|---|---|
| `update_rates.yml` | 15:00 and 22:00 Dhaka time, started by the bot's timer (`src/refresh.js`), with GitHub's own schedule as a backup | Reads the banks, saves everything in one commit, and warns on Telegram when a bank has failed 3 times in a row and for over 12 hours. The run fails when no bank could be read or the rates could not be saved |
| `checks.yml` | When code changes | Runs every test, builds the bot, and does a full run without saving |
| `wiki.yml` | When `wiki/` changes on `main` | Copies these pages to the wiki |
| `deploy_pages.yml` | When `redirect/` changes | Updates the page that forwards the old GitHub address |

Cloudflare publishes the website when `site/` changes on `main`, and the bot when `worker/telegram-worker/` or `site/js/` does. Both are set up in Cloudflare, not in a workflow here.

## Web addresses

The site is [eurocompass.pages.dev](https://eurocompass.pages.dev). Two older addresses, on `github.io` and `workers.dev`, only forward there.
