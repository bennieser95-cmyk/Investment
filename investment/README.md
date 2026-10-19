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
  in Neon. The greeting reads the current name from the mirrored `User` table.
  New portfolios start empty with zero balances, without shared demo holdings.
  Signed-out visitors are redirected to `/auth/sign-in`.
- `/markets`: fictional market data, search, category filters and a temporary
  watchlist. Watchlist selections reset when this view is unmounted.
- `/savings`: interactive savings calculator with monthly deposits, duration
  and assumed effective annual return. Deposits are made at month-end;
  taxes, fees and inflation are excluded. No real savings plan is created.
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
The personal portfolio does not yet support adding holdings. No brokerage,
order execution, deposit or investment-account integration is implemented.
The calculator is an educational simulation, not a forecast or guarantee.
The named investment providers do not indicate partnerships.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Database (Prisma + Neon)

Run all commands below from this `investment` directory, not the repository
root. The independent files in the repository root are not used by this app.

1. Copy `.env.example` to `.env` and set `DATABASE_URL` to the pooled connection
   string from the Neon dashboard. Never commit credentials.
2. Run `bun install` and `bun run db:generate`.
3. Run `bun run db:validate` to validate the schema.
4. Run `bun run db:check` to verify the connection with a read-only `SELECT 1`.

Use the shared client only in server-side code:

```ts
import { prisma } from "@/lib/prisma";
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
For CLI migrations, use a direct (non-pooler) Neon connection, for example by
setting `DATABASE_URL` for that command. Do not use `prisma db push` to replace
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

Localhost is allowed by the current Neon Auth configuration. Add production
and preview origins explicitly to Neon Auth's trusted domains before deploying;
the existing `https://investment-five-blush.vercel.app` origin is registered.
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
- Check the mobile layout and keyboard navigation.

If the browser reports `ERR_CONNECTION_REFUSED`, start the local app with
`bun run dev` and open the URL printed by Next.js (normally
`http://localhost:3000`). A stopped local server cannot proxy requests to Neon.
Invalid credentials are a separate authentication error, not a connection
failure. Run the error handling regression checks with
`node --import tsx --test lib/auth/errors.test.ts`.

## Deploying

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
