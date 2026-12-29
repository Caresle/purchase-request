# Purchase requests — frontend

React + TypeScript + Vite app for an internal purchase request workflow.
All data goes through one typed client in `src/api/`, with two implementations:

- `http/` calls the Flask API in `apps/api`. Used by `pnpm dev`.
- `mock/` runs in the browser with sample data. Used by the tests and by builds, unless `VITE_API_MODE=http` is set.

```bash
pnpm install
pnpm dev        # http://localhost:5173
pnpm test       # Vitest
pnpm build
```

`pnpm dev` needs the database (`apps/db`) and the API running:

```bash
cd apps/api
flask --app main create-admin   # only the first time, if there are no users
flask --app main run            # http://127.0.0.1:5000
```

To work without a backend, set `VITE_API_MODE=mock` in `.env.development.local`.
