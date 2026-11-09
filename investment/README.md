This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Investment interface

The responsive German interface shares a sky-blue and white design,
navigation, and footer across all pages. The application fills the viewport
width without an outer card, margins, rounded corners, or a maximum width:

- `/`: landing page and illustrative app preview.
- `/portfolio`: protected personal portfolio, created once per signed-in user
  in Neon. Add individual positions with their quantity and EUR purchase price;
  view per-position and aggregate valuation, unrealized gain/loss, virtual
  savings plans, and the checked transaction chain. New portfolios start empty.
  Signed-out visitors are redirected to `/auth/sign-in`.
- `/markets`: fictional market data, search, category filters and a temporary
  watchlist, with a link to the savings calculator. Watchlist selections reset
  when this view is unmounted; these illustrative market prices are not live.
- `/savings`: interactive savings calculator with monthly deposits, duration
  and assumed effective annual return. Deposits are made at month-end;
  taxes, fees and inflation are excluded. A signed-in user can activate a
  **virtual** monthly savings plan using the calculator's current rate, a
  searched investment and a first execution date. Plans can be paused/resumed.
- `/learn`: expandable introductory investment articles.
- `/auth/sign-in` and `/auth/sign-up`: existing Neon Auth flows.

Reading text uses 18px type and form inputs use 16px; supporting labels use
12–14px with high-contrast dark blue-gray text (`#3f5360`). Secondary labels,
placeholders, and preview captions use the same darker text color rather
than pale gray. Navigation uses 16–17px links and highlights the
active page. At widths up to 1100px it switches to an expandable menu so the
links remain readable instead of shrinking. The illustrative phone preview
keeps its miniature proportions.

Landing-page portfolio previews, market quotes, indices and charts are
illustrative demo data, not live quotes or authenticated user holdings.
The personal portfolio uses provider quotes, clearly labels delayed/cached
prices, and shows unavailable values instead of treating missing quotes as zero.
No brokerage, order execution, deposit, wallet or investment-account
integration is implemented. No real securities or crypto are purchased and
no money is debited.
The calculator is an educational simulation, not a forecast or guarantee.
The named investment providers do not indicate partnerships.

## Portfolio, market data and virtual savings plans

Set the following **server-side** variables in `.env.local` for development
and in the appropriate Vercel environment for deployment. Never use a
`NEXT_PUBLIC_` prefix or commit the keys:

- `TWELVE_DATA_API_KEY`: Twelve Data key for stock/ETF quotes, instrument
  search and currency conversion. A plan that covers the desired US and European
  exchanges is required; exchange availability, rate limits and data delay
  depend on the provider's plan. Missing keys or unsupported exchanges appear
  as errors rather than fictitious prices.
- `COINGECKO_DEMO_API_KEY` (optional): CoinGecko demo key for the public API.
  Crypto search uses CoinGecko IDs rather than assuming tickers are unique.
  CoinGecko rate limits also apply.
- `CRON_SECRET`: random URL-safe secret with at least 16 characters, different
  for each environment. Generate one with
  `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"`.
  It is required to activate or reactivate plans and to authorize cron calls.
  Do not paste the value into source code, logs, or documentation.

The portfolio polls while open every 60 seconds. Server-side quote and FX
caches last up to 55 seconds before refresh; a previously saved quote may be
shown with an explicit warning when an update fails. Twelve Data prices are
converted to EUR, including the correct subunit for instruments quoted in
British pence. The displayed timestamp is the older of the instrument and FX
timestamps. Provider market hours and the subscribed plan can result in delayed
quotes. A virtual savings execution never uses the failed-refresh fallback and
requires a quote no older than 15 minutes for crypto or 72 hours for securities.

Choose a first date in UTC, today or later. Each plan runs monthly on that day;
for a 29th/30th/31st that does not exist in a month, it runs on that month's
last day and returns to the original day later. A paused plan skips paused
months when resumed. Active executions missed during an outage are each
replayed once at the later available price, not at a historical price. The
simulation's duration and assumed return do not become execution settings.

`vercel.json` schedules `/api/cron/savings` daily at 15:00 UTC. On Vercel
Hobby, an invocation can occur any time from 15:00 to 15:59 UTC; Vercel runs
cron only on the production deployment. Local and preview deployments do not
run this schedule automatically. To test them, make an authorized GET request
to the endpoint with `Authorization: Bearer <CRON_SECRET>` from a trusted
environment. Never expose the secret in a URL. An eligible plan created after
the daily invocation is processed by a subsequent invocation.

Each cron call processes up to 50 due plans, with at most 24 overdue monthly
executions per plan. `executed`, `failed`, and `remaining` in the response
should be monitored; remaining work continues at the next invocation and can
also be processed by an authorized manual invocation. Failures are recorded
on the affected plan and returned as HTTP 503; Vercel does not immediately
retry failed cron invocations. Provider limits, an unavailable provider, a
stale quote or a damaged chain can delay execution. A successful response or
active plan is not a guarantee of future provider availability.

Positions, purchases, chain blocks and the next plan date are updated in
database transactions. A per-portfolio lock and unique plan/date key prevent
the same scheduled purchase from being recorded twice under overlapping
invocations. The SHA-256 chain detects changes against its saved head and
recomputed positions; a failed check blocks new purchases. It is an internal
audit log, not a public blockchain or a wallet. Without an independently
anchored head, someone with database control can rewrite the entire history
and its head, so it is not tamper-proof against that actor.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Database (Prisma + Neon)

Run all commands below from this `investment` directory, not the repository
root. The independent files in the repository root are not used by this app.

1. Copy `.env.example` to `.env.local` and set `DATABASE_URL` to the pooled
   connection string of the **development** Neon branch. Never commit credentials.
2. Run `bun install` and `bun run db:generate`.
3. Run `bun run db:validate` to validate the schema.
4. Run `bun run db:check` to verify the connection with a read-only `SELECT 1`.

Use the shared client only in server-side code:

```ts
import { getPrisma } from "@/lib/prisma";

const prisma = getPrisma();
```

The client is reused during development reloads. Client Components cannot
import it. The `User` model maps to the app-owned `public."User"` table.
Its ID is the Neon Auth user UUID. It contains name, unique email, email
verification status, avatar URL, creation time and update time.

The migration in `prisma/migrations` creates this table, backfills existing
Neon Auth profiles and installs a trigger on `neon_auth."user"`. Inserts and
updates are mirrored transactionally; deleting an auth user also removes its
app profile. Sync failures abort the auth write instead of silently losing
profile data. Do not edit mirrored fields with `prisma.user.update`; update
profiles through Neon Auth instead. Read profiles with `prisma.user.findUnique`.

Apply migrations to a database with Neon Auth already enabled using
`bunx prisma migrate deploy`; generate the client with `bun run db:generate`.
For CLI migrations, set optional `DIRECT_URL` to a direct (non-pooler)
connection on the same branch. Prisma CLI uses `DIRECT_URL` when provided,
otherwise `DATABASE_URL`. The app always uses `DATABASE_URL`. Both the CLI
and database test scripts load `.env.local` before `.env`; existing process
variables take precedence. Do not use `prisma db push` to replace
this migration: it cannot create the synchronization trigger. Local migration
development/shadow databases also need the `neon_auth."user"` table.

Run `bun run db:test-users` to check existing profile consistency and the
insert/update trigger through Prisma. Test profiles are created in a transaction
that is deliberately rolled back; no test accounts are retained.

The `Portfolio` table has the owner's `User` UUID as its primary key and foreign
key, guaranteeing at most one portfolio per account. It is created lazily on
the first authenticated portfolio visit and persists across logins. Server-side
queries take the owner ID only from `auth.getSession()`, never from request
parameters. Deleting the owner cascades to the portfolio. Apply the personal
portfolio migration before running the app, then regenerate Prisma Client.
Run `bun run db:test-portfolios` to check separate ownership, repeat access,
current database names and cascading deletion in a rolled-back transaction.
After applying the investment migration to **development**, run
`bun run db:test-investments` to exercise fractional purchases, catch-up dates,
user isolation, paused plans and tamper detection in a rolled-back transaction.
These tests use synthetic users and leave no test accounts behind. Do not run
database regression tests against production.

For the optional concurrency check, first verify that `DATABASE_URL` points to
development, then set `INVESTMENT_CONCURRENCY_TEST=development` in the process
environment and run `bun run db:test-investment-concurrency`. This check commits
a synthetic user and a future-dated plan temporarily so two database
transactions can overlap. It deletes the user and cascaded records afterward;
if the process is interrupted, cleanup may need to be performed manually.

`bun run build` generates Prisma Client before building Next.js. Generation
does not connect to the database. On Vercel, keep the Root Directory set to
`investment` and configure `DATABASE_URL` for each required environment before
using database-backed features. Local `.env` values are not deployed
automatically.

## Neon Auth

The shared `Components/Navbar.tsx` shows Login and registration links while
signed out, and a profile menu (name, email, sign out) while signed in.
Portfolio links in the navigation, footer and landing page are hidden until
the session is loaded and authenticated. Registration/login with an active
session takes the user to their portfolio; sign-out returns to the landing page.
The forms are available at `/auth/sign-in` and `/auth/sign-up`.

Enable Neon Auth (Better Auth) for the same Neon branch/database used by this
app. Email/password registration must be enabled in the Neon Console.
Set `NEON_AUTH_BASE_URL` to the branch's Auth URL and
`NEON_AUTH_COOKIE_SECRET` to a random secret of at least 32 characters in
the local `.env.local` and in each required Vercel environment. Generate a secret
with `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"`.
Never use a `NEXT_PUBLIC_` prefix for the cookie secret or database URL.

The browser talks to the same-origin `/api/auth/[...path]` proxy. Neon Auth
stores users, credentials (password hashes, not plaintext), and sessions in
the managed `neon_auth` schema in the Neon database. The app-owned `User`
table mirrors profile data only: login email and name are included, but
password hashes, provider credentials and session tokens are never copied.
Neon Auth remains the source of truth for authentication and authorization.
No user data is stored in localStorage. The Prisma schema describes only
app-owned tables; do not use Prisma to alter Neon's managed auth tables.
The migration adds only a synchronization trigger to the managed user table.

Localhost is allowed for development. Use the separate `development` branch
(`br-spring-lake-b940uf5q`) and its Auth URL locally, not the production branch
(`br-little-flower-b9sm662g`). Branching initially copies parent data, including
auth accounts; later writes are isolated. Treat development data as confidential
and never use production accounts for feature tests.
The production origin `https://investment-five-blush.vercel.app` is registered.
Preview deployments need their own non-production database/Auth URLs and
explicitly trusted domains; never reuse production credentials in previews.
For all protected data/actions, validate `auth.getSession()` on the server;
the Navbar's client-side state is not authorization.

Manual checks:
- Signed out: Login and Registrieren appear on the right.
- Register with name, email and a password of at least 8 characters.
- After registration/login: the profile replaces both links.
- Reload: the session and profile persist.
- Sign out from the profile: the auth links return.
- Signed out: no portfolio links are visible, including in the footer and on
  the landing page; opening `/portfolio` directly leads to login.
- Sign in with two different accounts: each gets its own persistent portfolio
  and a `Hallo, <name>!` greeting using its database profile.
- Incorrect credentials and network/session errors display an error.
- In production, unverified sessions cannot access the portfolio and portfolio
  links stay hidden. `/auth/verify-email` accepts an email verification code and
  can resend it. It never stores the email, password or code in localStorage or
  URL parameters. Development mode permits unverified accounts.
- Check the mobile layout and keyboard navigation.

If the browser reports `ERR_CONNECTION_REFUSED`, start the local app with
`bun run dev` and open the URL printed by Next.js (normally
`http://localhost:3000`). A stopped local server cannot proxy requests to Neon.
Invalid credentials are a separate authentication error, not a connection
failure. Run the error handling regression checks with
`node --import tsx --test lib/auth/errors.test.ts`.

## Deploying

### Docker deployment on Vercel

Vercel's beta Container Runtime builds `Dockerfile.vercel` and runs the
resulting Linux/AMD64 image. `vercel.json` selects the `container` framework
and routes HTTP traffic to port 3000. Neon remains the external managed
database and authentication service; no database or credentials are packaged
in the image.

Prerequisites: Node.js 24, Bun 1.3.14, Docker Desktop with a running Linux
engine, and the Vercel CLI (`npm install --global vercel`, then `vercel login`).
On Windows, restart the terminal after installing Docker Desktop so Docker's
CLI and credential helper are on `PATH`.

From this app directory:

```powershell
bun run lint
bun run test
docker build --platform linux/amd64 -f Dockerfile.vercel -t investment:local .
docker run --rm -p 3000:3000 --env-file .env.docker investment:local
```

Create an ignored `.env.docker` containing the real variables
`DATABASE_URL`, `NEON_AUTH_BASE_URL`, `NEON_AUTH_COOKIE_SECRET`,
`TWELVE_DATA_API_KEY` and `CRON_SECRET`, one
`KEY=value` per line without surrounding quotes. Use the **development**
branch for local smoke tests. The app's split `.env` / `.env.local` files
are not loaded into Docker automatically.

The multi-stage build installs from the frozen Bun lockfile, generates
Prisma Client and builds Next.js standalone output without database access
or secrets. Auth and Prisma clients initialize lazily on the first access.
The final image runs as a non-root user and includes static/public assets.
The startup preflight validates database and auth configuration; it never
applies migrations. Missing investment API keys or cron configuration are
reported by the affected feature rather than preventing the entire app from
starting. `.dockerignore` excludes env files,
local dependencies, generated output and Vercel credentials. The repository's
`.vercelignore` also excludes secrets from CLI uploads and explicitly includes
`.dockerignore`, which Vercel otherwise excludes by default.

For deployment, keep the existing Vercel project's Root Directory at
`investment` and configure the production variables described below.
Link and deploy from the **repository root**, since Vercel applies that
Root Directory to the uploaded repository:

```powershell
vercel link --yes --project investment
vercel deploy --prod --skip-domain
# After smoke-testing the deployment URL:
vercel promote <deployment-url>
```

**Before deploying a schema change**, run `node scripts/check-production-env.mjs`
and `bun run db:deploy` from this app directory in a trusted release environment
with the correct production variables already injected. Both commands must
succeed before deploying. Do not put secrets in Docker `ARG`/`ENV` instructions
or pass them as build arguments. Container builds deliberately do not run
`build:production`; unlike the previous native Next.js deployment, they cannot
apply database migrations. Git-triggered container deployments likewise need
an explicit migration/release step before rollout. Never reset a production
database or use `db push` as a substitute.

Vercel variables marked Secret cannot be downloaded with `vercel env pull`;
the CLI writes `[SENSITIVE]` placeholders. Do not use those placeholders as
runtime configuration or replace existing production secrets with local ones.

### V1 production configuration

1. In Vercel set Root Directory to `investment`, Production Branch to `main`
   and the Container framework. Configure the production environment and
   apply committed migrations through the release step above before deployment.
   For a native (non-container) build, `bun run build:production` still applies
   migrations before generating Prisma Client and building Next.js.
   Migration failures must stop deployment; no `db push`, reset or automatic rollback.
   A preflight rejects missing variables, localhost URLs, mismatched Neon
   database/Auth branches, disabled TLS and placeholder cookie secrets without
   printing credentials. If migration errors mention `localhost:5432`, check
   **both** `DATABASE_URL` and `DIRECT_URL` in Vercel: `DIRECT_URL` takes
   precedence for migrations. Remove it when unused, or use the direct URL
   for the same production branch.
   Next.js bundling and file tracing are explicitly rooted in this application
   so unrelated root-level tooling and lockfiles do not affect deployments.
2. Set `DATABASE_URL`, `NEON_AUTH_BASE_URL`, `NEON_AUTH_COOKIE_SECRET`,
   `TWELVE_DATA_API_KEY` and `CRON_SECRET`
   in **Production**, pointing to Neon's `production` branch. Use a separate
   random cookie secret per environment. Optionally add `DIRECT_URL` for
   migrations and `COINGECKO_DEMO_API_KEY` for CoinGecko. Local env files are
   ignored by Git and never deployed. Verify the cron status and provider
   coverage after configuring these values.
3. In [Neon Console](https://console.neon.tech), select project **Investment**,
   branch **production**, then **Settings → Better Auth**. Under email/password
   authentication enable **Require email verification** and choose verification
   codes (**OTP**). Enable sending verification on signup/signin if these
   switches are shown. Save. Existing unverified users must verify too; the
   production app does not grandfather old sessions.
4. On the production branch configure **Custom SMTP provider** with your own
   host, port, username, password and sender. Do not commit SMTP credentials.
   Neon's shared sender is development-only/rate-limited; V1's OTP UI supports
   both senders, but reliable production delivery needs your own provider.
   Only enable OAuth when your own production provider credentials and a UI
   are configured; V1 exposes email/password authentication only.
5. Keep localhost available on **development**. Once local envs point there,
   disable **Allow Localhost** on production in the Console (optional until
   that local cutover is complete). Do not add wildcard trusted origins.
6. Review backup and availability requirements before real financial data:
   the current Free plan has **6 hours PITR** and no scheduled snapshots.
   Longer retention/backup schedules and different compute settings require
   a plan review. No paid upgrade is performed by this release.
7. Run `bun run lint`, `bun run test`, then `bun run build`.
   Database regression tests perform
   rolled-back writes and should run against development only.
8. After deployment smoke-test signup, email arrival, invalid/expired OTP,
   resend, verification, login/logout, reload, anonymous portfolio redirects
   and two-user isolation on the production domain. A successful build alone
   does not verify SMTP delivery or the Neon verification toggle.
