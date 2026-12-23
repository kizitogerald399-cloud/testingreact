# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.

## Backend and Supabase

The browser calls the Express API; the API connects to Supabase PostgreSQL using
the server-side `DATABASE_URL`. Do not put a database URL or Supabase service-role
key in a `VITE_` variable or frontend code.

For local development, leave `VITE_API_URL` unset: Vite proxies `/api` requests
to `http://localhost:5000`. Configure the backend's `.env` with:

- `DATABASE_URL`: the Supabase PostgreSQL connection string
- `JWT_SECRET`: a strong secret used to sign login tokens
- `PORT=5000`
- `FRONTEND_URL=http://localhost:5173`

For a deployed frontend, set `VITE_API_URL` to the backend's public origin (for
example, `https://api.example.com`) and set the backend's `FRONTEND_URL` to the
frontend's public origin. The backend must be deployed and reachable from the
browser.
