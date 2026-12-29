# 🖥️ Deploy to a VPS

One Linux server, Docker, and a Postgres of your choice. Do the steps in order and tick each box.

```
 1 Server ─► 2 First image ─► 3 Database ─► 4 Settings ─► 5 Deploy ─► 6 HTTPS ─► 7 Services ─► 8 Backups
```

```
            ┌───────────────────── VPS ─────────────────────┐
 browser ──►│ nginx or Caddy ──► 127.0.0.1:3000             │
   HTTPS    │   (certificate)       server ─┐               │
            │                       worker ─┤               │
            │                               ▼               │
            │              A: dockgres on this server       │
            └───────────────────────────────┬───────────────┘
                                            └► B: hosted Postgres (Render, Supabase, …)
```

**Choose the database**

| | A · dockgres, same server | B · hosted |
|---|---|---|
| Cost | None extra | The provider's price |
| Backups | **Yours to run** (step 8) | The provider's; check what your plan keeps |
| Speed | Fastest | Pick a region close to the server |
| If the server dies | Restore from your own backup | The data is safe |

Pick A for side projects and several apps on one server. Pick B when losing a day of data would hurt.

---

## 1. Prepare the server

- [ ] A Linux VPS on **x86-64** (the image isn't built for ARM), with 2 GB of memory or more.
- [ ] [Docker Engine](https://docs.docker.com/engine/install/) with the Compose plugin, 25 or later.
- [ ] A firewall that allows only SSH, 80 and 443.
- [ ] A DNS `A` record from your domain to the server's IP. On Cloudflare, **DNS only** (grey cloud).
- [ ] Your repository on the server:
  ```bash
  git clone https://github.com/<owner>/<repo>.git
  ```
  Only `infra/vps/` is used. For a private repository, add a read-only deploy key, or copy that folder over.

**Check:** `docker compose version` prints a version.

---

## 2. Publish the first image

GitHub Actions builds the image, so the server doesn't have to.

- [ ] Merge anything to `main`. The **CI/CD** workflow publishes `ghcr.io/<owner>/<repo>`.
- [ ] Let the server pull it. Either make the package public (GitHub → **Packages → Package settings**), or sign in
  once on the server with a classic token that has only `read:packages`:
  ```bash
  docker login ghcr.io -u <github user>
  ```

**Check:** `docker pull ghcr.io/<owner>/<repo>:main` works on the server.

---

## 3. Get a database

### A · dockgres on the same server

- [ ] Install [dockgres](https://github.com/hinoahlee/dockgres) once per server:
  ```bash
  git clone https://github.com/hinoahlee/dockgres.git
  ```
  ```bash
  cd dockgres && cp .env.example .env
  ```
  Set a strong `POSTGRES_PASSWORD` in `.env`, then:
  ```bash
  docker compose up -d
  ```
- [ ] Create this app's database. Use lowercase letters, digits and `_`:
  ```bash
  ./scripts/add-app.sh myapp
  ```
- [ ] Copy the **`DATABASE_URL_INTERNAL`** value it prints. The other one points at `localhost`, which inside a
  container is the container itself.

### B · Hosted Postgres

Any PostgreSQL 17 works. Three rules:

1. **Connect directly, or through a session pooler.** Never a transaction pooler: the worker listens for jobs on a
   connection that has to stay open.
2. **Encrypt it.** End the URL with `?sslmode=require`.
3. **Limit who can connect** to the server's IP address, where the provider allows it.

| Provider | URL to copy | Also |
|---|---|---|
| **Render** | **External** Database URL | Add the server's IP to the database's inbound IP rules |
| **Supabase** | **Session pooler** (port 5432). The direct URL also works if the server has IPv6. **Not** port 6543. | Turn off the **Data API**: the app doesn't use it, and it can expose tables in the `public` schema |
| Others | The direct or "unpooled" URL | |

If the password contains `@`, `/`, `#` or `%`, percent-encode it in the URL.

---

## 4. Write the settings

- [ ] On the server:
  ```bash
  cd <repo>/infra/vps
  ```
  ```bash
  cp .env.example .env && chmod 600 .env
  ```
- [ ] Edit `.env`:

  | Variable | Value |
  |---|---|
  | `IMAGE` | `ghcr.io/<owner>/<repo>`, lowercase, no tag |
  | `COMPOSE_FILE` | **A:** keep the line. **B:** delete it. |
  | `DATABASE_URL` | from step 3 |
  | `APP_URL` | `https://<domain>` |
  | `BETTER_AUTH_SECRET` | the output of `openssl rand -base64 32` |
  | `HOST_PORT` | a free port, if another app already uses 3000 |

- [ ] A second app on the same server also needs its own `name:` in `compose.yml`.

Leave the optional services empty for now.

---

## 5. Deploy

- [ ] Run:
  ```bash
  ./deploy.sh
  ```

It pulls the newest image from `main`, applies migrations, starts the server, waits until it's ready, then starts the
worker. If a migration fails, it stops there and the old version keeps running.

**Check:** `curl http://127.0.0.1:3000/api/ready` returns `{"status":"ok"}`.

---

## 6. Add HTTPS

Use one of the two. Each is one proxy in front of the app, which is what `TRUST_PROXY_HOPS=1` means.

<details open>
<summary><b>nginx</b>, if the server already runs it</summary>

- [ ] Create `/etc/nginx/sites-available/<domain>`:
  ```nginx
  server {
      listen 80;
      listen [::]:80;
      server_name <domain>;

      location / {
          proxy_pass http://127.0.0.1:3000;
          proxy_http_version 1.1;
          proxy_set_header Host $host;
          proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
          proxy_set_header X-Forwarded-Proto $scheme;
      }
  }
  ```
- [ ] Turn it on:
  ```bash
  sudo ln -s /etc/nginx/sites-available/<domain> /etc/nginx/sites-enabled/
  ```
  ```bash
  sudo nginx -t && sudo systemctl reload nginx
  ```
- [ ] Get a certificate. [Certbot](https://certbot.eff.org) edits the file and renews by itself:
  ```bash
  sudo certbot --nginx -d <domain>
  ```
</details>

<details>
<summary><b>Caddy</b>, for a new server</summary>

- [ ] [Install Caddy](https://caddyserver.com/docs/install), then put this in `/etc/caddy/Caddyfile`:
  ```caddy
  <domain> {
      reverse_proxy 127.0.0.1:3000
  }
  ```
- [ ] Reload it. It gets and renews the certificate by itself:
  ```bash
  sudo systemctl reload caddy
  ```
</details>

**Check:** `https://<domain>/api/version` returns the newest commit on `main`.

---

## 7. Turn on services

Follow [services.md](services.md). **Email comes first**: without it (or Google) nobody can sign in.

- [ ] Add the values to `infra/vps/.env`.
- [ ] Restart with them, on the version that's already running (`grep TAG .env` shows it):
  ```bash
  ./deploy.sh <sha>
  ```

---

## 8. Back up the database

**B · hosted:** find out how far back your plan can restore, then practise one restore.

**A · dockgres** makes no backups, so set them up now.

- [ ] Create the folder:
  ```bash
  mkdir -p ~/backups
  ```
- [ ] Run `crontab -e` and add one line. It keeps the last seven nights:
  ```cron
  15 3 * * * docker exec postgres pg_dump -U postgres -Fc myapp > ~/backups/myapp.tmp && mv ~/backups/myapp.tmp ~/backups/myapp-$(date +\%u).dump
  ```
- [ ] Copy `~/backups` **off the server** every night, for example with [rclone](https://rclone.org) to a private
  bucket. A backup on the same disk dies with it.
- [ ] Practise a restore into a spare database, now and after big changes:
  ```bash
  docker exec postgres createdb -U postgres restore_check
  ```
  ```bash
  docker exec -i postgres pg_restore -U postgres -d restore_check < ~/backups/myapp-1.dump
  ```
  ```bash
  docker exec postgres psql -U postgres -d restore_check -c "select count(*) from users"
  ```
  ```bash
  docker exec postgres dropdb -U postgres restore_check
  ```

---

## 🔁 Day to day

Run these in `infra/vps`.

| To… | Run |
|---|---|
| Deploy the newest `main` | `./deploy.sh` |
| Roll back, or deploy one commit | `./deploy.sh <full sha>` |
| See the running version | `grep TAG .env` |
| Follow the logs | `docker compose logs -f server worker` |
| Free disk space from old images | `docker image prune -a --filter "until=720h"` |

- A deploy replaces the server container, so expect a few seconds of `502`.
- Merging doesn't deploy by itself here. From your machine: `ssh <server> '<repo>/infra/vps/deploy.sh'`.
- A rollback doesn't undo migrations, which is why they must work with the previous release.
- Run `git pull` when `infra/vps/` changes in the repository.

---

## ❓ Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `Invalid environment variables` | A value is missing or wrong; the message names it | Fix `.env`, deploy again |
| `network shared-pg … could not be found` | dockgres isn't running, or the database is hosted | Start dockgres, or delete `COMPOSE_FILE` |
| `getaddrinfo ENOTFOUND postgres` | The app isn't on dockgres's network | Put the `COMPOSE_FILE` line back |
| `connect ECONNREFUSED 127.0.0.1:5432` | `DATABASE_URL` points at `localhost` | Use the `DATABASE_URL_INTERNAL` value |
| `ENETUNREACH` with Supabase | The direct URL needs IPv6 | Use the session pooler |
| `denied` when pulling | The package is private | Step 2 |
| `port is already allocated` | Another app uses the port | Change `HOST_PORT`, and the port in the proxy |
| `502` from the proxy | The server isn't running, or the port differs | `docker compose ps`, then `HOST_PORT` |
| Everyone hits one rate limit | The proxy doesn't send `X-Forwarded-For`, or a second proxy is in front | Step 6; count the proxies in `TRUST_PROXY_HOPS` |
