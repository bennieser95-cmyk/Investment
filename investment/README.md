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
import it. The initial schema intentionally defines no application models;
no database tables or migrations are created by this setup. Define models
before using model-specific queries. Use a direct (non-pooler) Neon connection
for future schema introspection and migrations.

`bun run build` generates Prisma Client before building Next.js. Generation
does not connect to the database. On Vercel, keep the Root Directory set to
`investment` and configure `DATABASE_URL` for each required environment before
using database-backed features. Local `.env` values are not deployed
automatically.

## Vercel deployment

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
