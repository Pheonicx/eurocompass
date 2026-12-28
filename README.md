# EuroCompass

**Find out which Bangladeshi bank sells you a euro for the fewest taka.**

EuroCompass reads the exchange rate sheets of five banks through the day and works out what a transfer to Germany costs at each one. It is made for students who pay for their studies from Bangladesh, and it also works the other way, for bringing euros home.

### [Open eurocompass.pages.dev](https://eurocompass.pages.dev)

[![The EuroCompass front page, showing the cheapest bank and the total in taka](docs/images/home.jpg)](https://eurocompass.pages.dev)

## What you can do with it

- **See today's cheapest bank** for your own amount, at the student rate or the normal rate. Each bank's name opens the official rate sheet, so you can check the number yourself.
- **Look back 10 days** at any bank's student or normal rate.
- **Decide whether to send now or wait**, with an honest range for the coming week.
- **Plan your student file**: each bank's charges, the papers it asks for, and the full cost in taka.
- **Bring euros home**: switch to "Euro to taka" and the ranking flips to the bank that pays most.

The same things work in a Telegram bot, which uses the website's own calculations.

| Today's boat race | Send now or wait? | Student file |
|---|---|---|
| ![Banks as racing boats, cheapest in front](docs/images/rates.jpg) | ![A lighthouse beam showing where the rate could go](docs/images/wait.jpg) | ![A suitcase of papers next to a receipt of charges](docs/images/student.jpg) |

*Screenshots from 27 December 2026. The site shows the current rates.*

## The banks

| Bank | Student rate | Student file charges |
|---|---|---|
| BRAC Bank | Yes | From the bank |
| City Bank | Yes | From the bank's published schedule |
| EBL | Yes | From the bank's published schedule, two are our estimates |
| Prime Bank | Yes | From the bank |
| Sonali Bank | Not published | From a 2021 schedule, some are missing |

EuroCompass is independent and not affiliated with any bank. It never touches your money. Confirm the final rate and charges with your branch before you sign.

## How it works

```mermaid
flowchart LR
    B[Bank sheets] --> C[Collectors<br>on GitHub]
    C --> D[(Saved rates<br>on GitHub)]
    D --> S[Website]
    D --> T[Telegram bot]
```

1. A scheduled job reads each bank's sheet and holds back numbers that can't be right, such as an old sheet or a rate far from the other banks'.
2. It saves the rates in this repository. There is no database.
3. The website and the bot read those files when you open them, so new rates need no redeploy.

Cloudflare's timer starts the job at 15:00 and 22:00 in Dhaka, after the banks have changed their rates. GitHub's own schedule is a backup, because it skips most of its runs. The site always says when it last looked.

## Run it yourself

The website is plain HTML, CSS and JavaScript with no build step:

```bash
git clone https://github.com/Pheonicx/eurocompass.git
cd eurocompass
python -m http.server -d site
```

Then open http://localhost:8000. It shows the live rates from this repository.

The collectors, the bot, settings and tests are covered in [Running and changing the code](https://github.com/Pheonicx/eurocompass/wiki/Running-and-changing-the-code).

## Where things are

| Folder | What is in it |
|---|---|
| `site/` | The website |
| `worker/telegram-worker/` | The Telegram bot |
| `collectors/`, `utils/`, `main.py` | Reading and saving the bank rates |
| `exports/`, `history/` | The latest rates and every past reading |
| `scripts/` | The warning when a bank can't be read |
| `tests/` | Tests |
| `wiki/` | The [project wiki](https://github.com/Pheonicx/eurocompass/wiki), copied there automatically |
| `redirect/` | Forwards the two older web addresses |

## Read more

- [Using the website](https://github.com/Pheonicx/eurocompass/wiki/Using-the-website)
- [Using the Telegram bot](https://github.com/Pheonicx/eurocompass/wiki/Using-the-Telegram-bot)
- [Where the rates come from](https://github.com/Pheonicx/eurocompass/wiki/Where-the-rates-come-from)
- [Student file charges](https://github.com/Pheonicx/eurocompass/wiki/Student-file-charges)
- [How it is built](https://github.com/Pheonicx/eurocompass/wiki/How-it-is-built)
- [Running and changing the code](https://github.com/Pheonicx/eurocompass/wiki/Running-and-changing-the-code)

## License

[MIT](LICENSE). The fonts have their own licenses, listed in [`site/assets/fonts/LICENSES.txt`](site/assets/fonts/LICENSES.txt).
