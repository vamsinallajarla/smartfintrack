# SmartFinTrack changelog

Every change gets a new version number. The version shows in the app footer (hover it to see what that version changed).
To release: change `APP_VERSION` and `APP_NOTE` in `js/app.js`, raise `APP_BUILD`, change the `?v=` number in `index.html`, and add a line here.

## 1.4 - 7 Dec 2026
- Budgets: every fixed monthly commitment has a **Mark paid** button for payments made from another account (e.g. family) that never reach your ledger. The status turns to "Paid · marked", it counts in "paid / to go", and the Dashboard stops flagging it as missing. **Undo** removes the mark. It applies to the month you are viewing; a ledger match still marks it paid automatically.

## 1.3 - 7 Dec 2026
- Ledger: "Original SMS" now sits on the same line as the account and SMS tags, so each transaction is one row. Click it to open the full SMS below the row.

## 1.2 - 7 Dec 2026
- Compact dashboard: on laptop and desktop screens most cards fit on one screen (overview line, 6 key figures, subscriptions strip, charts, spending / budget / assets). Phones keep the roomy layout.
- Shorter Emergency fund note. To go back to the roomy layout, delete the "v1.2 compact dashboard" block at the end of `css/styles.css`.

## 1.1 - 7 Dec 2026
- Credit card Outstanding now updates from the ledger: card spends add, refunds and card-bill payments subtract.
- Cards track from an "as of" date; Record payment, Add spend and Edit card work from the live figure.
- Ledger Account list and the statement-import account list now include your cards.

## 1.0 - 4 Dec 2026 (first release)
- Bank SMS arrive through the iPhone Shortcut and are added to the ledger automatically (Auto-add on/off button); possible duplicates wait for review.
- Learns categories from your earlier entries (SMS, statement import and Re-categorise "Other").
- Reads credit card, UPI, IMPS/NEFT, ATM, salary, interest and refund SMS; cards matched by last 4 digits.
- Statement import skips transactions already in the ledger (reference number, same day, plus/minus one day).
- Own-account transfers recognised, including masked account numbers and UPI ids.
- Month-to-month carry-forward: a surplus carries forward, a shortfall does not.
- Emergency fund counts anything you named "Emergency" (RD, FD, asset) plus bank balances.
- Ctrl+S no longer downloads the page.
