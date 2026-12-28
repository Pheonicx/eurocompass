Every rate comes from the bank's own published exchange rate sheet or rate page. Tap a bank's name on the website to open it and check.

| Bank | Rate page |
|---|---|
| BRAC Bank | [bracbank.com](https://www.bracbank.com/en/treasury/foreign-exchange) |
| City Bank | [citybankplc.com](https://www.citybankplc.com/exchange-rates) |
| EBL | [ebl.com.bd](https://www.ebl.com.bd/forexrate) |
| Prime Bank | [primebank.com.bd](https://www.primebank.com.bd/exchange-rate) |
| Sonali Bank | [sonalibank.com.bd](https://www.sonalibank.com.bd/) |

## Which number is used

| You choose | We use |
|---|---|
| Taka to euro, student rate | The rate for student files. Sonali Bank doesn't publish one, so its normal rate is used and the page says so |
| Taka to euro, normal rate | TT selling |
| Euro to taka | TT buying |

## How often

Cloudflare's timer starts a reading at 15:00 and at 22:00 in Dhaka. Most banks change their rates between 10:00 and 15:00, and we have not seen a change after 22:00. GitHub's own schedule adds a few readings in between, but it skips most of its runs. The site shows the time of the last reading, in Dhaka time.

## When a rate is not trusted

A reading is held back, and the bank's last good one stays, when:

- it is outside ৳100 to ৳200, selling is below buying, or the two are more than ৳10 apart
- its sheet is more than 7 days old, or older than the sheet we already have
- it is more than 2.5% away from the middle of the other banks. Correct rates in our record were never more than 1.3% away

Besides that:

- A bank is not ranked if we haven't managed to read it for more than 4 days, or if its sheet is more than 7 days old.
- If the cheapest bank's sheet is at least two days older than the newest one, the page tells you to ask for today's rate.

## When a bank is missing

Some bank websites turn away the computer a run happens to land on. City Bank and EBL do this most often. The last sheet that was read is kept with its own date, and a later run usually gets through.

## A known mistake

From 15 to 27 December 2026 an old BRAC Bank sheet, from October 2025, was read as if it were current. The cause is fixed. The wrong readings have been taken out of the history file, and the checks above would now stop such a sheet.
