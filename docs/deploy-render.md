# 🚀 Deploy to Render

From zero to a live site. Do the steps in order and tick each box.

```
 1 First image ─► 2 Blueprint ─► 3 Domain ─► 4 Connect GitHub ─► 5 Services ─► 6 Launch
```

**Time:** about an hour, plus DNS. **Cost:** about $20 a month ($7 web, $7 worker, $6 Postgres).

```
merge to main ─► GitHub Actions ─► image on GHCR
                       │
                       └─ deploy hooks ─► Render
                                            ├─ web service   1st: migrate, then start
                                            ├─ worker        2nd: once the web serves the new commit
                                            └─ Postgres 17
```

**You need:** the repository [set up](../README.md#-start-a-new-app), a [Render](https://render.com) account and a domain.

---

## 1. Publish the first image

Render pulls an image when it creates the services, so one must exist first.

- [ ] In [`infra/render/render.yaml`](../infra/render/render.yaml), replace every `launchpad` name and
  `noahlee.xyz` address with yours:

  | Key | Value |
  |---|---|
  | `image.url` (twice) | `ghcr.io/<owner>/<repo>:main`, lowercase |
  | `name` (web, worker, database) | your names. `fromDatabase.name` must match the database. |
  | `databaseName`, `user` | your names. **They can't change later.** |
  | `region` (three times) | the one nearest your users. **It can't change later.** |
  | `domains`, `APP_URL` | your domain, and `https://<domain>` |

- [ ] Merge it to `main`. The **CI/CD** workflow publishes the image and skips the deploy for now.
- [ ] GitHub → **Packages** → your package → **Package settings → Change visibility → Public**, so Render can pull it.

  <details>
  <summary>Keeping the package private</summary>

  1. GitHub → **Settings → Developer settings → Personal access tokens → Tokens (classic)**: a token with only
     `read:packages`.
  2. Render → **Workspace Settings → Registry Credentials**: add it with the name `ghcr`.
  3. In `render.yaml`, under both `image:` keys, next to `url`:
     ```yaml
     creds:
       fromRegistryCreds:
         name: ghcr
     ```
  </details>

**Check:** the package page lists a `main` tag.

---

## 2. Create the services

- [ ] Render → **New → Blueprint** → your repository, with the path `infra/render/render.yaml`.
- [ ] It asks for the optional services' values. **Leave them all empty**; step 5 fills them in.
- [ ] Apply. Render creates the web service, the worker and Postgres, and generates `BETTER_AUTH_SECRET`.

**Check:** `https://<web service>.onrender.com/api/ready` returns `{"status":"ok"}`. If the worker failed because it
started before the tables existed, step 4 redeploys it.

---

## 3. Point the domain at it

- [ ] At your DNS provider, add a `CNAME` from your domain to the web service's `onrender.com` host.
- [ ] On Cloudflare, use **DNS only** (grey cloud). The orange cloud adds a proxy that `TRUST_PROXY_HOPS=2` doesn't
  count, and visitors would then share rate limits.
- [ ] Render → web service → **Settings → Custom Domains**: wait for "Verified" and the certificate.

**Check:** `https://<domain>/api/ready` returns `{"status":"ok"}`.

---

## 4. Let GitHub deploy

- [ ] GitHub → **Settings → Environments → New environment** → `production`. Under **Deployment branches**, allow
  `main` only.
- [ ] In Render, copy the **Deploy Hook** from each service's **Settings**. Then store both. Each command asks for its
  value:
  ```bash
  gh secret set RENDER_DEPLOY_HOOK_URL --env production
  ```
  ```bash
  gh secret set RENDER_WORKER_DEPLOY_HOOK_URL --env production
  ```
- [ ] Add the site's address as a **repository** variable, not an environment one. Without it the deploy is skipped.
  ```bash
  gh variable set RENDER_URL --body https://<domain>
  ```
- [ ] Test it. Use the full SHA of the newest commit on `main`:
  ```bash
  gh workflow run deploy-render.yml --ref main -f sha=<sha>
  ```

**Check:** the workflow is green, `https://<domain>/api/version` returns that SHA, and the worker's **Events** in
Render show a successful deploy.

From now on, every merge to `main` deploys.

> 🔒 **Deploy only through GitHub.** Render's own **Manual Deploy** skips the web-then-worker order.

---

## 5. Turn on services

Follow [services.md](services.md). **Email comes first**: without it (or Google) nobody can sign in.

- [ ] Save each change with **Save only**.
- [ ] Then run the deploy command from step 4 again.

---

## 6. Before launch

- [ ] Sign up on the live site and try the main journey.
- [ ] Put a real `contactEmail` in `apps/web/src/lib/site/constants.ts`.
- [ ] Write your own `/privacy` and `/terms`. Say that deleting an account deletes its Stripe customer, and cancels the
  subscription at once without a refund.
- [ ] Practise a restore: Render → database → **Recovery** restores into a **new** database.

🎉 Live. Day-to-day running is in the README, under [Operate it](../README.md#-operate-it).

---

## ⏪ Roll back

Run the deploy command from step 4 with an older SHA. It redeploys that image and builds nothing. The database stays
as it is, which is why migrations must work with the previous release.

---

## ❓ Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| Render can't pull the image | The package is private, or the URL isn't lowercase | Step 1 |
| `Invalid environment variables` in the logs | A value is missing or wrong; the message names it | Fix it, **Save only**, deploy |
| `set RESEND_API_KEY and EMAIL_FROM together` | Only one of the two is set | Set both, or delete both |
| The deploy job is skipped | `RENDER_URL` is missing, or was added to the environment | Step 4: a repository variable |
| `Render answered HTTP 4xx` | A wrong or regenerated deploy hook | Step 4: copy it again |
| The workflow times out after 16 minutes | The new version never became ready | Web service → **Events** and **Logs** |
| Everyone hits one rate limit | The Cloudflare proxy is on | Step 3: grey cloud |
| No sign-in email arrives | Email is off, or the worker isn't running | [services.md](services.md#email), then the worker's logs |
