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

## Remaining migration

Expense editing, invitations, budget controls and payment actions still use the original app. Group details currently show expenses, members, balances and suggested settlements. Real payment processing is not implemented in this React milestone.

## Configuration

See `.env.example`. Keep credentials out of Vite variables: they are public browser configuration. Deployment requires an API URL, the corresponding backend `FRONTEND_URL` CORS setting, and an SPA fallback to `index.html`. The development proxy is not included in production builds.
