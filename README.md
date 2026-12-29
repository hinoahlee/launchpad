# launchpad 🚀

**A template for production web apps.** Sign-in, billing, file uploads, background jobs, tests and deploys are already
done, so you start with your own feature.

- 📦 **One image.** A Fastify API and a React app in one container, plus a worker. Runs on Render, a VPS, or anything
  that runs containers.
- 🔌 **No accounts needed.** Email, Google, Stripe, S3 and Sentry are optional. Without any, it installs, tests and
  runs on your machine.
- 🧪 **Tested for real.** Unit tests against a real Postgres, browser tests on phone and desktop.

| I want to… | Go to |
|---|---|
| 💻 Run it on my machine | [Develop locally](#-develop-locally) |
| 🌱 Turn it into my own app | [Start a new app](#-start-a-new-app) |
| ☁️ Put it online | [Deploy to Render](docs/deploy-render.md) or [to a VPS](docs/deploy-vps.md) |
| 🔌 Turn on email, Google, files, billing | [Optional services](docs/services.md) |
| 🗺️ Understand the code | [Architecture](docs/architecture.md) |
| ✍️ Add a feature | [Conventions](docs/conventions.md) |

## 🧱 How it fits together

```mermaid
flowchart LR
    U([Browser]) -->|HTTPS| S
    subgraph Image["One container image"]
        S["server<br/>React app + /api"]
        W["worker<br/>background jobs"]
        M["migrate<br/>once per release"]
    end
    S --> DB[(Postgres 17)]
    W --> DB
    M --> DB
    S -.-> B[(S3 bucket)]
    W -.-> B
    W -.-> E[Resend]
    S -.-> X[Stripe · Google · Sentry]
```

Dotted lines are optional services.

| Folder | What's in it |
|---|---|
| `apps/api` | Fastify 5 API, sign-in (Better Auth), job queue and worker |
| `apps/web` | Vite + React 19 app (TanStack Router and Query, Tailwind 4, shadcn/ui) |
| `packages/db` | Drizzle schema and migrations |
| `packages/shared` | The Zod API contract both apps import |
| `e2e` | Playwright tests |
| `infra` | Deploy files for Render and a VPS |

## 💻 Develop locally

**You need:** Git, Node 24, Docker, and pnpm (`npm install -g pnpm`).

```bash
pnpm install
cp apps/api/.env.example apps/api/.env   # PowerShell: Copy-Item apps/api/.env.example apps/api/.env
pnpm db:up        # Postgres on :5433, a file bucket on :9000
pnpm db:migrate   # create the tables
pnpm dev          # http://localhost:5173
```

Sign in at <http://localhost:5173/sign-in> with any email. The code prints in the `pnpm dev` terminal.

| Command | When |
|---|---|
| `pnpm verify` | Before every PR: lint, typecheck, tests |
| `pnpm e2e` | Before a PR that changes the UI or API. First time: `pnpm --filter @launchpad/e2e exec playwright install chromium` |
| `pnpm db:migrate` | When a new migration arrives |

💡 Every variable is explained in [`apps/api/.env.example`](apps/api/.env.example). On Windows, don't install pnpm
through Corepack: it hangs `pnpm dev` on Ctrl+C.

## 🌱 Start a new app

- [ ] Click **Use this template** on GitHub, then clone your new repository.
- [ ] Rename it:

  | What | Where |
  |---|---|
  | Product name | `PRODUCT_NAME` in `packages/shared/src/constants.ts` |
  | Tagline, repository, contact email | `apps/web/src/lib/site/constants.ts` |
  | Landing, privacy and terms pages | `apps/web/src/routes/` |
  | Image, service and domain names | `infra/` |

- [ ] Turn on Dependabot and CodeQL in **Settings → Advanced Security**. Let CodeQL finish once on `main`.
- [ ] Protect `main`. This requires green checks on every PR ([details](.github/rulesets/README.md)):
  ```bash
  gh api -X POST repos/<owner>/<repo>/rulesets --input .github/rulesets/main.json
  ```

The `@launchpad/*` package names and the `launchpad` database are internal. Rename them only if you want to.

## ☁️ Deploy

| | [Render](docs/deploy-render.md) | [VPS](docs/deploy-vps.md) |
|---|---|---|
| Cost | About $20 a month | The server, shared with your other apps |
| Database | Included | [dockgres](https://github.com/hinoahlee/dockgres) on the same server, or any hosted Postgres |
| After a merge to `main` | Deploys by itself | You run `./deploy.sh` |
| You look after | Almost nothing | The server, HTTPS and backups |

Pick **Render** unless you already run a server.

> ⚠️ **Migrations run while the old release is still serving.** Only add things, or remove what no running release
> reads. A rename takes several PRs: add → write both → backfill → read new → drop old.

### What any platform needs

| Need | Details |
|---|---|
| Image | `ghcr.io/<owner>/<repo>:<sha>`, built by CI for each commit on `main`. `linux/amd64`, non-root. |
| Three commands | 1. `node dist/migrate.js`, once per release, first<br>2. `node dist/server.js` (default): the app and `/api` on `$PORT`<br>3. `node dist/worker.js`: jobs, no HTTP. Start it last, and turn off the image's `HEALTHCHECK` for it. |
| Probes | `/api/health` (alive), `/api/ready` (reaches the database), `/api/version` (deployed commit) |
| Database | PostgreSQL 17 as `DATABASE_URL`: a direct connection or a session pooler, never a transaction pooler |
| Settings | `APP_URL`, `BETTER_AUTH_SECRET`, `TRUST_PROXY_HOPS`. A bad value stops the boot and is named in the logs. |
| Proxy | HTTPS, and it appends to `X-Forwarded-For`. `TRUST_PROXY_HOPS` = how many proxies do (Render 2, one on a VPS 1). Too low and visitors share a rate limit; too high and they can fake their IP. |
| Shutdown | `SIGTERM`, then at least 25 s before `SIGKILL` |
| Disk | None. Files go to the bucket, everything else to Postgres. |

Run as many workers as you like. A second server needs a shared rate-limit store first (`apps/api/src/http/rate-limit.ts`).

## 🔧 Operate it

| Situation | Do this |
|---|---|
| Bad release | Revert the PR first, debug after. Or deploy an older SHA: [Render](docs/deploy-render.md#-roll-back), [VPS](docs/deploy-vps.md#-day-to-day). |
| Find an error | Logs are JSON lines on stdout. Search for the `requestId` from the error response or Sentry. |
| Rotate a secret | Add the new value, deploy, then revoke the old one. A new `BETTER_AUTH_SECRET` signs everyone out. |
| Restore data | Render restores into a new database. On a VPS, [your own backups](docs/deploy-vps.md#8-back-up-the-database). Practise it once. |

**Known limits**
- Failed jobs stay in the `jobs` table with `status = 'failed'`. Nothing retries them or alerts you.
- A failed file delete is logged, not retried.

## 📱 Call the API without a browser

Mobile apps and scripts use the session as a bearer token:

```
1. POST /api/auth/email-otp/send-verification-otp   → a code arrives by email
2. POST /api/auth/sign-in/email-otp                 → the token is in the `set-auth-token` header
3. Authorization: Bearer <token>                    → on every request, exactly as received
```

- Send no `Origin` header, and keep the token in the system's secure storage.
- A `401` means the session is gone: sign in again.
- Browsers never get this header. They use the cookie.

---

MIT licensed. See [LICENSE](LICENSE). An app built from this template can use any license, as long as it keeps the MIT
notice for the template's code.
