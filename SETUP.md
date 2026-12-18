# MF DHOTHIS stock website: setup

A website for the shop's stock. It runs in any phone browser and needs no Claude.
Every phone that signs in sees the same stock, kept in your own free Google Firebase account.

## 1. Create the Firebase project (about 10 minutes, on a computer)

1. Go to https://console.firebase.google.com and sign in with the shop's Google account.
2. **Create a project**, name it `mf-dhothis`. You can turn Google Analytics off.
3. **Build > Firestore Database > Create database.** Pick the location **asia-south1 (Mumbai)** and start in **production mode**.
4. Open the **Rules** tab, delete what's there, paste everything from `firestore.rules`,
   put your own email in place of `owner@example.com`, and press **Publish**.
5. **Build > Authentication > Get started > Email/Password**, turn it on, and save.
6. In **Authentication > Users**, press **Add user** for yourself and for each staff member (email and password).
   Add each staff email to the list in the rules too, then press Publish again.
7. **Project settings** (gear icon) > **Your apps** > the web icon `</>`. Name it `stock site`
   (no hosting needed) and register it. Copy the `firebaseConfig` values shown.
8. Paste those values into `firebase-config.js`, in place of the `PASTE_...` text.
9. **Authentication > Settings > Authorized domains**: add your website's address,
   for example `yourname.github.io`.

## 2. Put the website online with GitHub Pages (free)

1. Make a free account at https://github.com and create a new **public** repository named `mf-dhothis`.
2. Upload `index.html`, `firebase-config.js`, `firestore.rules` and this file (**Add file > Upload files**, then **Commit**).
3. **Settings > Pages**: under **Branch**, choose `main` and `/ (root)`, then **Save**.
4. After a minute, the site is at `https://yourname.github.io/mf-dhothis/`. Open it on each phone,
   sign in, and use the browser menu's **Add to Home screen** so it opens like an app.

## Using it

- **Sell:** tap **Scan QR label**. The camera opens live; hold a label inside the box and the item opens.
  Type the count, customer and rate, then save. **Customer return** puts pieces back into stock.
- **Phone camera:** labels printed from this website hold its address, so the phone's own camera app
  opens the item on the website too.
- **Purchase:** a new item gets its own QR. Print its labels as a PDF at 100% / actual size.
- **Stock, Report, Excel:** stock left per item, sales by customer, item and day, and an Excel download.
- If the internet drops, the website keeps working on that phone and saves when it is back online.

## Labels printed from the Claude app

Those labels open the Claude page with the phone camera. Inside this website's **Scan QR label** they still
work, as long as the item has the same number here: enter your items in the same order as in the Claude app
(CP 12 DHOTHI first, so it gets No. 0001). Reprint them from this website for phone-camera scanning.

## Defective stock

- **Mark pieces defective:** open the item in **Sell**, tap **Defective**, type the count and pick the defect.
  They leave sale stock and wait in the **Defective** tab.
- **Customer brings back a faulty piece:** use **Customer return** and tick *These pieces are defective*.
- **Defective tab:** for each item choose **Return to supplier**, **Repaired, back to stock**,
  **Sell as second** (a sale at the lower rate) or **Write off**. Each line shows the Tally entry to make.
- The Excel download has a **Defective** sheet, and the Stock sheet shows defective, returned and written-off pieces.
- **One-time setup:** in Firebase, **Firestore Database > Rules**, change the list to
  `["items", "buys", "sales", "defects"]` and press **Publish**. Until then the rest of the app works as before.
