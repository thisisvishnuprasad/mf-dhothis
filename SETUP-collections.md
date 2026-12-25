# MF DHOTHIS collections app: setup

The app shows who owes what for both firms, MF Dhothis and Manju Fabrics. It works like this:

- **Bills** come from Tally on their own. A small sync program on the shop computer sends them to the app.
- **Payments** come from bank statements. You upload one every 15 days and tap which party each payment belongs to.
- **The starting point** is each party's outstanding in Tally at the end of **17 Dec 2026**.

It uses the same Firebase project and login as the payments app (`mf-dhothis-payments`).

---

## 1. Put the website files on GitHub (5 minutes)

Upload these files from the `website` folder to your `mf-dhothis` repository (**Add file > Upload files**, then **Commit**):

| File | What it is |
| --- | --- |
| `collections.html` | the new collections app |
| `collections-core.js` | its calculations (must sit next to it) |
| `index.html` | the stock app, now with a **Firm** choice on the sale screen (replaces the old one) |

**Don't** upload the starting balances file (`MF Dhothis starting balances - private.json`) to GitHub. It holds customer names and dues, and this site is public. Keep it on the shop computer.

**Don't** upload the `tally-sync` folder to GitHub. Once filled in, it holds your password.

## 2. Allow the app in the Firestore rules (2 minutes)

1. Open https://console.firebase.google.com and choose the **mf-dhothis-payments** project.
2. Go to **Firestore Database**, then the **Rules** tab.
3. Inside `match /databases/{database}/documents { … }`, add this block next to what's already there. Put your payments login email in place of `YOUR-LOGIN-EMAIL`.

```
    match /{c}/{id} {
      allow read, write: if request.auth != null
        && request.auth.token.email in ["YOUR-LOGIN-EMAIL"]
        && c in ["col_bills", "col_pays", "col_lines", "col_aliases", "col_settings"];
    }
```

4. Press **Publish**.

## 3. Open the app and load the starting balances (1 minute, only once)

1. Open **https://thisisvishnuprasad.github.io/mf-dhothis/collections.html**.
2. Sign in with the payments login.
3. Go to **Settings**, press **Load starting balances**, and choose the starting balances file on the computer.

Check that the totals for MF Dhothis and Manju Fabrics match Tally at the end of 17 Dec 2026. Parties who have paid in advance appear separately, marked **Advance**.

On a phone, use the browser menu's **Add to Home screen** so the app opens like an app.

## 4. Set up the Tally sync on the shop computer (10 minutes)

1. Copy the `tally-sync` folder to `D:\MF DHOTHIS FILES\tally-sync`.
2. Check Node.js. Open **Command Prompt** and type `node -v`. It must say **v18** or higher. If it says something lower, or "not recognized", install the **LTS** version from https://nodejs.org.
3. In the folder, copy `settings.example.json` and rename the copy to `settings.json`. Open it in Notepad and fill in the payments login **email** and **password**. Save it.
4. Open Tally with **both companies loaded**:
   - Open MF DHOTHIS.
   - Press **F3** (Select Company) and also open MANJU FABRICS.
   - Both must stay open. Closing one is what made the other disappear before.
5. Double-click **`test-sync.bat`**. It only reads Tally and sends nothing. It should list:
   - the open companies
   - the number of sales bills and credit notes since 18 Dec for each firm
6. Double-click **`run-sync.bat`**. This sends the bills.
7. In the app, check **Settings > Bills from Tally**. It shows the time of the run and the number of bills.
8. Double-click **`schedule-hourly.bat`**. From now on the sync runs every hour while the computer is on.

If something goes wrong, the reason is written in `sync-log.txt` in the same folder, and also shows at the top of the app.

## 5. Every 15 days: upload the bank statements

1. In net banking, download each account's statement as **Excel or CSV**, from the last upload date up to today. Overlapping dates are fine: a payment is never counted twice.
2. In the app, open **Bank**, choose the account, and pick the file.
3. Under **Payments to match**, tap the right party for each credit.
   - Once you've confirmed a sender, the same sender is matched on its own next time.
   - Use **Not a party payment** for transfers between your own accounts, loans, and cash deposits.

If a bank's file has unusual columns, the app asks once which columns are the date, narration and credit, and remembers them for that account.

## Good to know

- **Cash, a cheque into another account, discounts and TDS:** open the party in **Outstanding** and use *Record a payment that isn't in a bank statement*.
- **Receipts in Tally don't matter to this app.** It takes payments only from the bank statements and from what you record in it, so nothing is counted twice.
- **A bill edited or deleted in Tally** is changed or removed in the app at the next sync.
- **Bills dated on or before 17 Dec 2026** are already in the starting balance. If one is entered in Tally later, it isn't picked up. Record it in the party's page instead.
- **How ageing works:** payments are set against each party's oldest bills first, the same way the tracker Sheet did.
- **Download Excel** on the Outstanding page gives each firm's list plus every unpaid bill.
