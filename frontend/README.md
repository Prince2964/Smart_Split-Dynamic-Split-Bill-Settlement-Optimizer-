# SplitSmart React frontend

Start the existing API with `npm start` from `backend`, then run `npm install` and `npm run dev` from this directory. Open http://127.0.0.1:5173 and use your existing account. Vite forwards `/api` to port 3000. The original HTML app remains available separately on port 5500.

Validation: `npm test` and `npm run build`.

## Implemented syllabus coverage

- React components, conditional rendering, lists and stable keys.
- useEffect with request cancellation, Axios, loading/error/retry states.
- BrowserRouter, nested layout routes, group route parameters and protected routes.
- AuthContext and GroupsContext for shared state.
- Tailwind responsive layouts and reusable form/card components.
- Login, registration validation, JWT session restoration and logout.
- Express API integration for dashboard, group listing, group details and group creation.

## Phase 2: group controls

Group pages now support adding, editing and deleting expenses, equal/custom splits, participant selection and notes. The group admin and expense creator can edit/delete an expense; all members can add expenses. Admins can edit overall/category budgets, invite by email or reusable link, and remove members whose balances are settled. The server enforces permissions.

Household expenses support weekly/monthly/yearly recurrence. Saving records the first expense immediately. The next occurrence must be after the first expense date; “Record next occurrence” creates a due occurrence on demand, with duplicate protection on the server. It is not an automatic scheduled charge.

The Invitations page shows incoming/sent invitations and accepts or declines pending email invitations. `/join?token=...` accepts reusable links. `/invitation.html?token=...` is also supported so existing email URLs work when `FRONTEND_URL` points to the React deployment. Authentication preserves the invitation destination. Email delivery still requires the existing Resend configuration; no real emails were sent during Phase 2 verification.

## Phase 3: settlements and payment history (superseded by Phase 4 approval rules below)

The group settlement plan now records full or partial payments already made outside SplitSmart. The payer, recipient, or group admin can record a suggested transfer; unrelated members cannot. The amount must be positive, have at most two decimal places, and not exceed the suggested transfer. Successful records refresh balances and appear in payment history with payer, recipient, amount, recording date and recorder.

The API validates each request against the current ledger version inside a MongoDB transaction. Stale balances require a refresh. A request ID prevents repeated submissions from creating duplicate payments. Unconfirmed requests remain in sessionStorage, scoped to the account and group, so a lost response can be retried with the same ID even after a reload in the same tab. Resolve that pending request before recording another payment. Do not clear browser storage while resolving an uncertain request; inspect payment history if the tab/storage was lost.

Older paid markers are shown separately as unverified and do not affect balances. Payment history is retained when expenses change. These records do not move money or verify bank transactions. Payment processor integration remains for Phase 4.

Phase 3 requires both frontend and backend updates. Restart the local backend after applying it, or deploy the backend changes to Render along with the frontend changes to Vercel. No schema migration or new dependencies are required.

## Phase 4: direct UPI and recipient approval

This phase uses direct UPI and manual recipient confirmation, not Razorpay. It requires no gateway credentials or gateway service. QR codes and UPI links point to a real recipient; they are not simulated test payments. Use disposable records without actually paying when testing the approval workflow.

1. Each member saves their own UPI ID using **Your UPI ID** in the sidebar. Format is checked, but bank validity and ownership are not verified. The ID is visible to current group members and can be removed by saving a blank value.
2. The payer opens **Pay [recipient]** in a group's settlement plan, chooses a full or partial amount and scans the QR or opens a UPI app. Check the bank-verified name and amount in that app. On desktop use a phone to scan; if deep linking is unsupported, enter the displayed UPI ID manually. SplitSmart never asks for a UPI PIN.
3. After paying, the payer submits **I have paid**, optionally with a transaction reference. This creates a pending request and does not change balances. A reference is only a payer claim, not bank verification.
4. The recipient refreshes the group, opens **Review payment**, checks their bank/UPI history and confirms receipt or rejects. Only the recipient can do this, including when the admin is a different person. Confirmation adds exactly one ledger payment; rejection adds none.

Only one pending request per payer per group is allowed. Do not pay again while waiting for confirmation. Submission retries reuse a request ID, including after a reload in the same tab. Confirmation/rejection retries are also idempotent. Expense changes after submission do not erase a payment the recipient actually received; confirmation may result in a credit if the expense balance changed. Pending payments must be reviewed before removing their participants.

Historical Phase 3 payments retain their effects and are labelled as recorded before approvals. Old paid markers remain unverified. The old immediate `/settlements/paid` endpoint returns 410 so old clients cannot bypass recipient confirmation. Update both backend and React frontend together. Old HTML clients no longer support settlement recording.

Run `npm install` in frontend for the new `qrcode` dependency, then restart the backend and frontend. Existing MongoDB records need no manual migration: requests are a new embedded array. Never upload `.env`. Local port 3000 may belong to another project: in separate PowerShell terminals use `$env:PORT='3002'; npm start` from backend and `$env:API_PROXY_TARGET='http://127.0.0.1:3002'; npm run dev` from frontend when needed.

QR images are generated locally using [node-qrcode](https://github.com/soldair/node-qrcode); no UPI details are sent to a remote QR service. Links follow the [NPCI UPI linking specification](https://www.labnol.org/files/linking.pdf). Returning from a UPI app is never treated as payment success.

For isolated browser testing, run the backend preview script with `PREVIEW_PORT=3001` and `PREVIEW_FRONTEND_URL=http://127.0.0.1:5174`, then run Vite with `API_PROXY_TARGET=http://127.0.0.1:3001` and `npm run dev -- --port 5174`. These environment settings are optional and must be scoped to the test processes. The preview database is disposable and never connects to Atlas.

## Configuration

See `.env.example`. Keep credentials out of Vite variables: they are public browser configuration. Deployment requires an API URL, the corresponding backend `FRONTEND_URL` CORS setting, and an SPA fallback to `index.html`. The development proxy is not included in production builds.
