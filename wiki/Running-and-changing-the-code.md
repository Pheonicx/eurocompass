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

`python main.py` does the full run. **It also uploads the results to GitHub**, so it needs the settings below and writes to whichever repository they name. Use your own fork.

## Settings

Copy `.env.example` to `.env`. Never commit `.env`.

| Name | What it is |
|---|---|
| `GITHUB_TOKEN` | A token that may write to the repository |
| `GITHUB_USERNAME`, `GITHUB_REPO` | Which repository to write to |
| `TELEGRAM_BOT_TOKEN` | The bot's token, for the report and the warnings |
| `TELEGRAM_CHAT_ID` | Who gets them |

On GitHub the same values are repository secrets whose names start with `EUROCOMPASS_`.

## The Telegram bot

```bash
cd worker/telegram-worker
npm ci
npx wrangler dev       # try it locally
npx wrangler deploy    # put it live, needs access to the Cloudflare account
```

The bot's token is a Cloudflare secret, set with `npx wrangler secret put TELEGRAM_BOT_TOKEN`.

The bot carries a copy of the website's charges and calculations, so deploy it again when `site/js/` changes.

## Tests

```bash
node --test "tests/site/*.test.mjs"
node --test "tests/bot/*.test.mjs"
node --test "tests/docs/*.test.mjs"
python -m unittest discover -s tests/collectors
```

The Node tests need Node 22 and no packages.

## Common changes

- **A charge or a paper changed:** edit `STUDENT_FILE` in `site/js/config.js` and note the source and its date in the comment above it. Then deploy the bot again.
- **A bank changed its website:** fix its file in `collectors/`, and add the case to `tests/collectors/`.
- **A new bank:** start from `collectors/template.py`, add it to `config/banks.py`, then to `BANKS`, `BANK_PAGES` and `STUDENT_FILE` in `site/js/config.js`.

## Changing this wiki

These pages live in the [`wiki/`](https://github.com/Pheonicx/eurocompass/tree/main/wiki) folder. Change them there: on `main` they are copied here automatically, and an edit made directly in the wiki is overwritten by the next copy. Update the pages and the README in the same pull request as the code. The docs tests fail when a bank, bot command, workflow, file or link in them no longer matches.
