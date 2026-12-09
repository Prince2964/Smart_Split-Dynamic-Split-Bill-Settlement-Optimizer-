# SplitSmart

SplitSmart is a full-stack expense-sharing application for trips, households and other groups. It helps members record shared expenses, track budgets, see who owes whom, and keep a clear record of repayments.

**Live website: [Open SplitSmart](https://smart-split-beryl.vercel.app/)**

## What you can do

- Create an account, log in, change your password, or request a password-reset email.
- Create groups and invite members through invitations or a shareable link.
- Record expenses with a payer, category and participants; split costs equally or enter custom amounts.
- Set overall and category budgets, and track spending against them.
- Manage recurring expenses and view group balances and settlement history.
- Save a UPI ID and use a recipient's payment link or QR code to pay through a UPI app.
- Submit a payment request for the recipient to confirm or reject.
- Use the responsive React interface on desktop and mobile.

## How it works

1. Sign up or log in, then create or join a group.
2. Add the people sharing expenses and optionally set a budget.
3. Record who paid each expense and how it should be divided.
4. Check the calculated balances and suggested settlements to see who owes whom.
5. Pay the recipient, submit the payment request, and wait for the recipient to confirm receipt. Confirmed payments update the group's balances.

For example, if one member pays ₹900 for three people sharing equally, each person's share is ₹300. The other two members each owe the payer ₹300.

**Payment confirmation is manual:** opening a UPI link or scanning a QR code does not automatically mark a payment as paid. SplitSmart does not process money through Razorpay or verify bank transactions.

## Technology

| Layer | Tools |
| --- | --- |
| Frontend | React, Vite, React Router, Tailwind CSS, Axios |
| Backend | Node.js, Express, MVC organization |
| Database | MongoDB Atlas with Mongoose |
| Authentication | JWT and bcrypt password hashing |
| Email | Resend for invitations and password recovery |
| Hosting | Vercel frontend and Render backend |
| Tests | Vitest, React Testing Library and Node.js test runner |

## Repository structure

| Folder | Contents |
| --- | --- |
| CE1 | Original HTML, CSS and JavaScript interface, plus a backend API snapshot and shared ledger |
| CE2 | Active Express/MongoDB backend, organized into models, controllers, routes, middleware and services |
| FE | Active React frontend, including category, invitation, password recovery and polishing fixes |
| shared | Common ledger used by CE2 and FE |

CE1 preserves the vanilla interface with the current API snapshot; it is not a claim of an exact historical evaluation commit. CE2 is the maintained production backend. Payment requests still require recipient approval; social login is deferred.

## Local development

1. In CE2, run `npm ci`, copy `.env.example` to `.env`, supply your own credentials, then `npm start` (port 3000).
2. In FE, run `npm ci` then `npm run dev`. Vite proxies `/api` to port 3000. Set CE2 FRONTEND_URL to `http://127.0.0.1:5173`.
3. For CE1, run `node CE1/scripts/preview.js` from the repository root and open http://127.0.0.1:5500. Its API defaults to port 3000 locally. Use either CE2 or the CE1/backend snapshot, not both on the same port.

## Verification

Run `npm test` in CE2 and FE, then `npm run build` in FE. Backend tests use a disposable database. Production password email delivery requires configured Resend credentials and a separate delivery check.

## Deployment configuration

The university folder structure uses the following hosting settings. If a service still points to the old folder name, update it before redeploying.

- Vercel: change Root Directory from `frontend` to `FE`; keep Vite, `npm run build`, output `dist`, and access to source files outside the root directory (for `shared`). Keep VITE_API_BASE_URL pointing to the Render service `/api` URL. Redeploy the merged main commit.
- Render: change Root Directory from `backend` to `CE2`; use `npm ci` and `npm start`. Preserve existing environment variables, including MONGODB_URI, JWT_SECRET, FRONTEND_URL and Resend settings. Deploy the merged main commit.
- Confirm login, group loading and password email delivery after both deployments are ready.

Do not upload `.env`, node_modules or build output. Older handoff ZIPs use the old folder paths; do not extract them over this structure.
