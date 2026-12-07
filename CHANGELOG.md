# SmartFinTrack changelog

Every change gets a new version number. The version shows in the app footer (hover it to see what that version changed).
To release: change `APP_VERSION` and `APP_NOTE` in `js/app.js`, raise `APP_BUILD`, change the `?v=` number in `index.html`, and add a line here.

## 1.13 - 7 Dec 2026
- Glass is more transparent and the borders are thinner and lighter. Text keeps a soft shadow so it stays readable.

## 1.12 - 7 Dec 2026
- Glass panes are more readable over busy wallpapers: stronger tint and blur behind the text, brighter borders, clearer secondary text and menu labels.

## 1.11 - 7 Dec 2026
- Removed the click-to-expand breakdown from the Dashboard cards. They show only their headline figures again; the detail lives in each section.

## 1.10 - 7 Dec 2026
- New **clear liquid-glass** look: near-transparent panes with a thin bright rim, inner highlights and a soft glare that follows the pointer.
- Cards lift on hover.
- Long lines in Recent transactions scroll sideways on hover. Pages fade in softly when you switch (off if your device asks for reduced motion).

## 1.9 - 7 Dec 2026
- The Dashboard's **Balance available** now shows your **bank cash** (it equals your bank balances) when you have card spends not yet paid. Underneath: "₹265 on cards, not yet paid · −₹247 left after paying it". With no unpaid card spends, or in other months and ranges, it works as before.

## 1.8 - 7 Dec 2026
- The Dashboard's **Balance available** card now says how it relates to your bank balance when card spends are involved, e.g. "= bank ₹18 − ₹265 card spends not yet paid". Card spends already count as spent (the bill is still to pay), which is why it can sit below the bank balance.

## 1.7 - 7 Dec 2026
- **Fixed: card spends not reaching the card's outstanding.** A card saved before spend tracking existed had no start date, and the one-time catch-up could run before your cards had loaded from the cloud, so it never ran and the ledger was ignored for that card. The catch-up now runs whenever a card has no start date and counts from the start of today, so today's card spends (like the Blinkit SMS for card ending 3009) are included. Older spends stay out; re-type the Outstanding if the figure is off.
- Editing a card's other details (name, limit, due day) no longer re-sets its start time, which could push earlier entries out of the count. Only typing a different Outstanding does.

## 1.6 - 7 Dec 2026
- A purchase on a **credit card** no longer shows as a Balance available vs bank difference. The card spend is an expense in the ledger but has not left the bank yet, so the Dashboard now adds "on cards, not yet paid" to the comparison (paying the card bill from the bank balances it out). "Mark as adjustment" uses the same figure.
- A card spend whose SMS label has no matching last 4 digits (for example "HDFC card ••1234") is now matched to your only card from that bank, so it adds to that card's outstanding. If you have several cards from one bank, set the entry's Account to the card name (edit ✎).

## 1.5 - 7 Dec 2026
- Transactions now carry a **time of day**. Manual entries default to the current time (editable). Bank SMS use the time printed in the SMS, otherwise the moment the SMS reached the app. Statement imports keep the time when the file's date column has one (many bank files do not; those rows show only the date). Edit any entry to set or change its time.
- The Ledger shows the time next to the date and lists same-day entries newest-first by time. Entries made earlier simply have no time.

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
