# 🔌 Optional services

Each one is off until you set its variables. Do any, in any order.

| Service | Turns on | Without it |
|---|---|---|
| ✉️ [Resend](#email) | Sign-in codes by email, bounce tracking | **Nobody can sign in with an email code in production** |
| 🔑 [Google](#google-sign-in) | "Sign in with Google" | Email codes only |
| 🪣 [S3-compatible bucket](#files) | File uploads | Uploads are off |
| 💳 [Stripe](#billing) | The Pro plan | Billing is off |
| 🐞 [Sentry](#errors) | Error tracking, API and web | Errors only in the logs |

**Where the variables go**

| Platform | Set them in | Then |
|---|---|---|
| Render | the service named below (web or worker), **Save only** | run the **Deploy to Render** workflow |
| VPS | `infra/vps/.env` (web and worker share it) | `./deploy.sh <running sha>` |
| Local | `apps/api/.env`, with sandbox accounts and their own keys | restart `pnpm dev` |

`<domain>` is your site's address. Every variable is explained in [`apps/api/.env.example`](../apps/api/.env.example).

## Email

Resend. Set this up before launch, unless everyone signs in with Google: production never logs sign-in codes.

- [ ] Verify a sending domain. A subdomain (`mail.example.com`) keeps its reputation apart.
- [ ] Create a **Sending access** key for that domain only.
- [ ] Worker: set the first two together. One alone stops the boot.

  | Variable | Value |
  |---|---|
  | `RESEND_API_KEY` | the key |
  | `EMAIL_FROM` | `My App <hello@mail.example.com>` |
  | `EMAIL_REPLY_TO` | an inbox you read (optional) |

- [ ] Add a webhook to `https://<domain>/api/webhooks/resend` for `email.bounced` and `email.complained`.
- [ ] Web: `RESEND_WEBHOOK_SECRET` = its signing secret. Addresses that bounce or complain get no more email.

**Check:** sign in on the live site with an email code.

## Google sign-in

- [ ] Google Cloud → a project → **Google Auth Platform**. Fill in **Branding**, with links to `/privacy` and `/terms`.
- [ ] **Audience**: External, then **Publish app**. In "Testing", only listed users can sign in.
- [ ] **Clients** → a new **Web application** client. Redirect URI: `https://<domain>/api/auth/callback/google`.
- [ ] Web: `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`. Both or neither.

**Check:** the sign-in page shows the Google button, and it works.

## Files

Any S3-compatible bucket: Cloudflare R2, AWS S3, and so on. Locally, `pnpm db:up` starts one for you.

- [ ] Create a **private** bucket, and a key that can read and write only that bucket.
- [ ] Set the bucket's CORS policy, so browsers can upload to it:
  ```json
  [{"AllowedOrigins":["https://<domain>"],"AllowedMethods":["PUT","GET"],"AllowedHeaders":["Content-Type"],"ExposeHeaders":["ETag"],"MaxAgeSeconds":3600}]
  ```
- [ ] Web **and** worker (the worker deletes files):

  | Variable | Value |
  |---|---|
  | `S3_ENDPOINT` | R2: `https://<account id>.r2.cloudflarestorage.com`. AWS: leave empty. |
  | `S3_REGION` | R2: leave unset. AWS: the region, e.g. `us-east-1`. |
  | `S3_BUCKET` | the bucket's name |
  | `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | the key. On AWS, a role can replace it. |

**Check:** upload a file on the account page. If it fails, look in the browser console:

| Error | Cause |
|---|---|
| CSP | `S3_ENDPOINT` is wrong |
| CORS | The policy's origin doesn't match the site exactly |

## Billing

Stripe. Do it all in a sandbox first, then again with live keys at launch.

- [ ] A product with one **monthly** price.
- [ ] A **restricted key**. Write: Customers, Checkout Sessions, Customer portal. Read: Subscriptions, Prices.
- [ ] Turn on the **Customer Portal**.
- [ ] **Billing → Revenue recovery**: cancel the subscription when the retries run out. A customer whose payment
  failed keeps Pro for as long as Stripe says `past_due`, so without this they keep it forever.
- [ ] Web: `STRIPE_API_KEY` = the key, `STRIPE_PRICE_ID` = the price. Both or neither.
- [ ] Add a webhook to `https://<domain>/api/webhooks/stripe` for the events in
  [`SYNC_EVENTS`](../apps/api/src/features/billing/webhook/constants.ts).
- [ ] Web: `STRIPE_WEBHOOK_SECRET` = its signing secret.

**Check:** upgrade on the live site. The account page shows Pro.

## Errors

Sentry, with one project for the API and one for the web app.

- [ ] Web and worker: `SENTRY_DSN` = the API project's DSN.
- [ ] The web app's settings are baked in when CI builds the image, so they go in GitHub, not on the platform:
  ```bash
  gh variable set SENTRY_DSN_WEB
  ```
  ```bash
  gh variable set SENTRY_ORG
  ```
  ```bash
  gh variable set SENTRY_PROJECT_WEB
  ```
  ```bash
  gh secret set SENTRY_AUTH_TOKEN
  ```
  Each command asks for its value. The token uploads source maps.
- [ ] Merge something to `main` to build an image with them.
- [ ] Add an uptime monitor on `https://<domain>/api/ready`.
