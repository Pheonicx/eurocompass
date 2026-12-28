## The website

```bash
python -m http.server -d site
```

Open http://localhost:8000. No installation is needed, and it shows the live rates.

## The collectors

You need Python 3.12.

```bash
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
playwright install chromium      # only City Bank needs this
```

Try one bank without saving anything:

```bash
python -c "from collectors import prime; print(prime.get_rate())"
```

`python main.py` does the full run. It changes the files in `exports/` and `history/` on your computer and uploads nothing. Undo it with `git checkout exports history`.

## Settings

Only the warning in `scripts/check_bank_staleness.py` needs these, as environment variables. Never commit them.

| Name | What it is |
|---|---|
| `TELEGRAM_BOT_TOKEN` | The bot's token |
| `TELEGRAM_CHAT_ID` | Who gets the warning |

On GitHub the same values are repository secrets whose names start with `EUROCOMPASS_`.

## The Telegram bot

```bash
cd worker/telegram-worker
npm ci
npx wrangler dev       # try it locally
```

The bot's token is a Cloudflare secret, set with `npx wrangler secret put TELEGRAM_BOT_TOKEN`. `OWNER_ID` is set the same way: it is the chat that gets the morning report. `GITHUB_TOKEN` starts the rate updates at 15:00 and 22:00: a fine-grained token for this repository only, with "Actions: read and write" and nothing else. Without it, the rates are updated only when GitHub runs its own schedule.

Cloudflare puts the bot live by itself when `worker/telegram-worker/` or `site/js/` changes on `main`. It watches `site/js/` because the bot carries a copy of the website's charges and calculations.

## Tests

```bash
node --test "tests/**/*.test.mjs"
pip install pytest && python -m pytest tests/collectors
```

The Node tests need Node 22 and no packages.

## Common changes

- **A charge or a paper changed:** edit `STUDENT_FILE` in `site/js/config.js`, note the source in the comment above it, and set `checked` to this month.
- **A bank changed its website:** fix its file in `collectors/`, and add the case to `tests/collectors/`.
- **A new bank:** copy `collectors/prime.py`, the simplest one, add it to `config/banks.py`, then to `BANKS`, `BANK_PAGES` and `STUDENT_FILE` in `site/js/config.js`.

## Changing this wiki

These pages live in the [`wiki/`](https://github.com/Pheonicx/eurocompass/tree/main/wiki) folder. Change them there: on `main` they are copied here automatically, and an edit made directly in the wiki is overwritten by the next copy. Update the pages and the README in the same pull request as the code. The docs tests fail when a bank, bot command, workflow, file or link in them no longer matches.
