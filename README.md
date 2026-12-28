# Paanch Baje, mock test website

Students buy a mock paper, book a slot, sit it in a full-screen exam window, and get marks with explanations.

## Run it

Needs Node 22.13 or newer. The same commands work on Windows, Mac and Linux.

1. Copy `.env.example` to a new file named `.env`. It holds the settings.
2. `npm install`
3. `npm run dev`, then open http://localhost:3000. Pages rebuild when you save a file: reload the browser to see the change.

`npm run build` and then `npm start` run it without watching for changes. `npm test` runs the tests. `npm run check-content` lists papers that are not fit to go live.

The mock papers are not in this repository, because they hold the answers. Keep them in a private folder on the server and point `CONTENT_DIR` at it. `fixtures/` has one small sample paper to try the site with.

## Settings (environment variables, or lines in `.env`)

| Name | What it does |
|---|---|
| `NODE_ENV=production` | Secure cookies, and test payments are refused |
| `CONTENT_DIR` | Folder with `exams.json` and `mocks/*.json` |
| `DB_FILE` | Database file. Back it up daily: it holds accounts, purchases and results |
| `PORT` | Default 3000 |
| `TRUST_PROXY=1` | Set when the site is behind nginx or a hosting proxy |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | Opens real payments |
| `RAZORPAY_WEBHOOK_SECRET` | Webhook at `/api/webhooks/razorpay`, events `order.paid` and `payment.captured`. Unlocks a mock even if the student closed the page after paying |
| `TEST_PAYMENTS=1` | Orders complete without money. Only outside production |
| `ADMIN_MOBILES` | Comma-separated mobile numbers that can open the Sales page. Register these accounts before opening the site, since numbers are not checked by OTP |

`VITE_SUPPORT_EMAIL`, `VITE_LEGAL_NAME` and `VITE_ADDRESS` are read when the site is built. The name is in `web/src/brand.js`.

## How it fits together

- `shared/engine.js`: section timing, marking and content checks. Used by the server and the preview.
- `server/`: accounts, orders, attempts, results. Answers never leave the server before a paper is submitted.
- `web/src/`: the pages. `themes.js` and `ui/scenes.jsx` hold each exam category's look.
- `npm run build:demo` makes the public demo in `docs/` for GitHub Pages. It holds the exam list and the free sample from `fixtures/` only, and refuses any paid paper.
- `npm run build:preview` makes a version that runs in one browser with no server. It needs a `content.json` beside it, and it does contain the answers, so never use it as the live site.

A new or changed content file goes live within a few seconds. A paper that fails the checks stays off the site and is listed on the Sales page. Prices come from `price_inr` in `exams.json`.

## Rules worth knowing

- The first attempt counts for the rank. Later attempts are free practice.
- A rank shows only after 30 students have taken a paper.
- The clock runs on the server and does not pause. A student who lost the internet has 30 minutes after the end to send the paper. After 2 minutes it no longer counts for the rank.
- An exam with `skip_option` in `exams.json` (BPSC) shows "Question not attempted" as the last choice. It scores 0, and a question left unmarked loses `blank_negative`.
- Three or more mocks bought together cost 20% less (`BUNDLE_OFF` in `shared/engine.js`).
