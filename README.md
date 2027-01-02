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
| `NODE_ENV=production` | Secure cookies |
| `CONTENT_DIR` | Folder with `exams.json` and `mocks/*.json` |
| `DB_FILE` | Database file. Back it up daily: it holds accounts, purchases and results |
| `PORT` | Default 3000 |
| `TRUST_PROXY=1` | Set when the site is behind nginx or a hosting proxy |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | Opens real payments |
| `RAZORPAY_WEBHOOK_SECRET` | Webhook at `/api/webhooks/razorpay`, events `order.paid` and `payment.captured`. Unlocks a mock even if the student closed the page after paying |
| `UPI_ID`, `UPI_NAME` | Payment to your own UPI ID, with the amount in the QR code. You approve each payment on the Admin page |
| `UPI_QR_FILE` | Your own QR picture, used when `UPI_ID` is empty. Default `data/upi-qr.png` |
| `ADMIN_MOBILES` | Comma-separated mobile numbers that can open the Admin page. The server makes these accounts when it starts and saves the first password in `admin-login.txt` beside the database. Nobody can register an admin number on the site |

`VITE_SUPPORT_EMAIL`, `VITE_LEGAL_NAME` and `VITE_ADDRESS` are read when the site is built. The name is in `web/src/brand.js`.

## Sign in with Google

Off until `GOOGLE_CLIENT_ID` is set. Once it is set, every student must sign in with Google. The owner signs in with a Google account listed in `ADMIN_EMAILS` and opens `/admin`. An `ADMIN_MOBILES` account signs in by mobile number and password at `/login/owner`.

1. Open https://console.cloud.google.com and make a project.
2. Under **Google Auth Platform**, fill in the app name and a support email. Choose **External**, then publish the app.
3. Under **Clients**, create a client of type **Web application**.
4. Under **Authorised JavaScript origins**, add `http://localhost`, `http://localhost:3000` and the real address of the site. No redirect address is needed.
5. Copy the **Client ID** into `.env` as `GOOGLE_CLIENT_ID=...` and restart. The client secret is not used: do not store it here.

## The way in

Sign up with Google, choose the exam, take the Day 1 test, then follow the plan. Nobody gets past sign-up without an exam. Papers, payments and results belong to the Google account, so they are the same on every device. The first sitting of a paper is the one that counts. After it the student can practise the same paper again, which changes no rank, estimate or board. The 5 AM test has no practice round. The result and the answers stay open for good, paid or free.

## The full site on Vercel

Vercel runs `api/index.js`, which is the same server with its database on Turso. The exam content and the settings are not on GitHub. They are kept in that database.

1. In the Vercel project, open Storage, create a Turso database in Mumbai, and connect it to the project.
2. In Google Cloud, Credentials, add the site's address to the Authorised JavaScript origins of the client ID.
3. Put `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN` and `ADMIN_EMAILS` in `.env`, then run `npm run publish-site`. Run it again after every change to exams, prices or questions.
4. Redeploy. Do step 2 first: the build cannot check it, and nobody can sign in without it. If the database or the content is missing, `scripts/vercel-build.js` says so and serves the free page from `docs`. If the database does not answer, the build stops and the live site stays as it is.

`TURSO=1 npm test` runs the tests through the same kind of database.

## The daily plan

The shared rules are in `shared/coach.js`, the server side in `server/coach.js`, the pages in `web/src/pages/today.jsx`.

- **5 AM test:** one paper per exam per day, written on the first visit after 4 am. Students who start between 5:00 and 5:15 am (Indian time) get a rank. Answers and ranks open at 5:35, so nobody can pass them on.
- **Gap to the cutoff:** the estimate uses the latest papers, up to about 150 questions, and is shown as a range. Topic practice never moves it.
- **Cutoffs** live in `exams.json` as `cutoff: { year, official, normalised, what, cutoffs, source }`. Leave it out if there is no figure you can point to. Students can always type their own. Update them after each result.
- **Mistakes** come back after 1, 3 and 7 days. Rules give new numbers. A written fact comes back as the same question with its options moved.
- **30 days:** `/proof` shows the average change only after 30 students have finished both tests, whatever it is. Do not promise marks or selection anywhere on the site.

On the fallback page in `docs` the plan runs in the student's browser, from `docs/plan/<exam>.json`. `npm run build:demo` writes these packs: 30 mornings of the 5 AM test for each exam (they start again after that), the day 1 and day 30 tests, topic practice and new versions for returning mistakes. Anyone can read these files, so they use only the public part of the bank and nothing from a paid mock. There is no all-India rank there, because that needs the server.

## Passes, past papers, the Deep report and the road to joining

- **Passes** (`shared/pass.js`, `server/road.js`): `pass_price` in `exams.json` puts a 6-month Exam Pass on sale for an exam with 5 or more full mocks. `final_price` with `exam_on: { date, what, time, source }` puts a Final Pass on sale until that day. The owner can change both prices on the Admin page.
- **Past papers** are `CONTENT_DIR/past/*.json`: a free mock with `past: { year, name, of, cutoffs, source, paper }`. The result compares the student's marks with that year's cutoffs.
- **Deep report** (`shared/deep.js`, `web/src/ui/deep.jsx`): every full mock has it, and a pass adds it to the other papers of its exam. Marks, feedback and answers stay free on every paper. After a free paper the server sends only the totals from the report (`peek`). They are always the student's own numbers, so never round them up.
- **Invites**: both students get a credit for one full mock when the friend has answered at least 40% of the Day 1 test. Five friends at most.
- **Road** (`shared/path.js`): the stages from first mock to joining for each exam. It is general advice, so check it against the newest official notice each year.

## Question bank and sharing

Questions live in `CONTENT_DIR/own/*.mjs`, outside git. An exam with `"full_mocks": 2` in `exams.json` sells two mocks, and each student gets a paper of their own.

- One student never gets a question twice, even if its lines or options come in another order.
- The questions and past types fewest students have had go out first. Ten students per question is the target (`SHARED_BY` in `server/questions/index.js`). It is a target, not a promise: when a topic has nothing fresher left, its questions go to more students.
- `npm run check-bank -- <file> --show` checks one bank file. `npm run find-repeats` lists questions that ask the same thing.
- `npm run check-capacity -- <exam id> <students> <mocks each>` plays a class of students through an exam and shows how many share a question. Run it before raising `full_mocks`.
- Restart the server after changing the bank.

## Leaderboard and feedback

- The board covers the last 30 days: up to 70 points for marks and up to 30 for days practised. It needs 3 counted papers.
- Only the first sitting of a paper counts, with at least 40% answered and at least 4 seconds per answer on average.
- Others see a first name and an initial. A student can hide from the board.
- Feedback and progress are sent only to the student they belong to. The rules are in `shared/progress.js`.

## How it fits together

- `shared/engine.js`: section timing, marking and content checks. Used by the server and the preview.
- `server/`: accounts, orders, attempts, results. Answers never leave the server before a paper is submitted.
- `web/src/`: the pages. `themes.js` holds each exam category's colour tag.
- On GitHub Pages, `docs/` only forwards visitors to the real site (`site` in `web/src/brand.js`), to the same page. Vercel serves it as the fallback when the database is not set up.
- `npm run build:demo` makes the open site in `docs/` for GitHub Pages: sign-in is a name kept in the browser, no payments. It holds the exam list and three free sets for every exam, and the names and prices of the paid mocks, never their questions. Set `VITE_SITE_URL` to the address of the real site and sign-in and its cart move there.
- `npm run build:preview` makes a version that runs in one browser with no server. It needs a `content.json` beside it, and it does contain the answers, so never use it as the live site.

A new or changed content file goes live within a few seconds. A paper that fails the checks stays off the site and is listed on the Admin page. Prices come from `price_inr` in `exams.json`, unless the owner set another price on the Admin page.

## Rules worth knowing

- Each exam has three free sets of 25 questions, written once per student by `server/questions/` in the exam's own weightage and kept in the database.
- `CONTENT_DIR/patterns/<exam id>.mjs` holds the types of question past papers asked, as rules that write new ones. Each needs the year, a note and a source link. Every paper mixes 20% of its types from the latest paper, 10% from the one before, 10% from older ones, and 60% our own. `npm run check-patterns` checks them; restart the server after a change.
- `CONTENT_DIR/mocks-original` holds full mocks as first written. `npm run mix-mocks` applies the same mix and writes `CONTENT_DIR/mocks`.
- The first attempt counts for the rank. Later attempts are free practice.
- A rank shows only after 30 students have taken a paper.
- The clock runs on the server and does not pause. A student who lost the internet has 30 minutes after the end to send the paper. After 2 minutes it no longer counts for the rank.
- An exam with `skip_option` in `exams.json` (BPSC) shows "Question not attempted" as the last choice. It scores 0, and a question left unmarked loses `blank_negative`.
- Three or more mocks bought together cost 20% less (`BUNDLE_OFF` in `shared/engine.js`).
