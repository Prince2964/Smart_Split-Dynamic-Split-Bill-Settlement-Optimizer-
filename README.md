# SplitSmart

University submission and deployed expense-sharing application.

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

## Deployment cutover after merging this PR

The folder migration requires hosting settings to change together with the merge. Current production is not changed by opening this PR.

- Vercel: change Root Directory from `frontend` to `FE`; keep Vite, `npm run build`, output `dist`, and access to source files outside the root directory (for `shared`). Keep VITE_API_BASE_URL pointing to the Render service `/api` URL. Redeploy the merged main commit.
- Render: change Root Directory from `backend` to `CE2`; use `npm ci` and `npm start`. Preserve existing environment variables, including MONGODB_URI, JWT_SECRET, FRONTEND_URL and Resend settings. Deploy the merged main commit.
- Confirm login, group loading and password email delivery after both deployments are ready.

Do not upload `.env`, node_modules or build output. Older handoff ZIPs use the old folder paths; do not extract them over this structure.
