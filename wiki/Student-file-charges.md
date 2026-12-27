A student file is what a bank opens so you can pay a foreign university and your living costs from Bangladesh. Besides the exchange rate, you usually pay for:

- **Opening the file**, once
- **The SWIFT message** that carries each transfer
- **A remittance fee** for each transfer
- **The bank in the middle**, which passes the money on

The amounts are on the [website](https://eurocompass.pages.dev/#student) and in the bot. They are kept in one place, [`site/js/config.js`](https://github.com/Pheonicx/eurocompass/blob/main/site/js/config.js), and are not repeated here so that they can't disagree.

## How sure each bank's charges are

| Bank | Where they come from |
|---|---|
| BRAC Bank | Documents from the branch, November 2026 |
| Prime Bank | Documents from the branch, November 2026. For two charges the bank gives a range, and we use a figure inside it |
| City Bank | Its published schedule, in force from 1 July 2026. Other banks' charges may come on top |
| EBL | Its published schedule, in force from 1 November 2026. The SWIFT message and the bank in the middle are **our estimates**, because EBL charges its actual cost |
| Sonali Bank | A schedule from November 2021. It leaves out VAT and the bank in the middle, so **the real total is higher** |

City Bank's, EBL's and Sonali Bank's were last checked on 27 December 2026. The website and the bot show the month under each bank's receipt, and the bot reminds the owner when it is over three months ago.

The lists of papers for BRAC Bank and Prime Bank come from the bank. For the other three it is a general list, so ask the branch.

## If your branch says something else

Trust the branch. Type its number over ours on the website, or use "Change charges" in the bot, and the comparison follows.

If a charge here is out of date, [open an issue](https://github.com/Pheonicx/eurocompass/issues) with a link to the bank's document. Please don't post personal or account details.
