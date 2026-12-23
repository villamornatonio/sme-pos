# StorePOS

A responsive POS and inventory management application for a small New Zealand retail store. It uses a light, compact admin interface inspired by the supplied Modia dashboard reference.

## Architecture

- **Next.js App Router + React + TypeScript**: server-rendered application pages and server-only business operations.
- **PostgreSQL + Prisma**: relational data, migrations, historical snapshots, decimal monetary fields, and transactions.
- **Auth.js credentials**: signed JWT sessions with server-checked account status and role.
- **Zod**: all incoming actions and settings are validated on the server.
- **Tailwind CSS + reusable components**: responsive desktop sidebar, tablet-friendly POS, forms, tables and print layouts.
- **Docker Compose**: local hot-reload development with a persistent PostgreSQL volume.

```text
src/
  app/
    (app)/                # Authenticated dashboard and feature routes
    api/                  # Auth, bootstrap and CSV endpoints
    login/, setup/        # Public access entry points
  components/             # Reusable UI and interactive client features
  lib/
    actions/              # Authorised server actions
    auth.ts               # Auth.js configuration
    sales-service.ts      # Atomic checkout and reversals
    money.ts              # Decimal-safe GST calculations
    settings.ts           # Settings contract and defaults
    validation.ts         # Zod schemas
prisma/
  migrations/             # Checked-in PostgreSQL migrations
  schema.prisma
  seed.ts
scripts/
  create-admin.ts
```

## Dependencies

- `next`, `react`, `react-dom`: application runtime.
- `@prisma/client`, `prisma`: typed database access and migration tooling.
- `next-auth`, `bcryptjs`: credentials authentication and secure password hashing.
- `zod`: server-side input validation.
- `lucide-react`: consistent interface icons.
- `recharts`: dashboard/report visualisations.
- `vitest`: unit and database integration tests.

## Local development

Use Node.js 22 for commands run directly on the host. Docker and Vercel use the same major version.

1. Copy the environment file and choose strong local secrets:

   ```bash
   cp .env.example .env
   ```

2. Start PostgreSQL and Next.js:

   ```bash
   ./start
   ```

   The script validates Docker, builds the local app, starts both containers in the background, applies committed migrations, and waits for <http://localhost:3000> to respond. The database volume is persisted between runs.

3. Optionally create development seed data:

   ```bash
   docker compose run --rm app npm run db:seed
   ```

4. Use the credentials from `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD`.

Stop the local containers without deleting the database:

```bash
./stop.sh
```

Without seed data, open `/setup` and provide the `BOOTSTRAP_SECRET` from the server environment. The route disables itself as soon as an administrator exists.

An alternative first-administrator CLI command is available:

```bash
ADMIN_EMAIL=owner@example.com \
ADMIN_NAME="Store Owner" \
ADMIN_PASSWORD="a-long-unique-password" \
npm run admin:create
```

## Database workflow

Create a development migration after changing the schema:

```bash
npm run db:migrate -- --name describe_change
```

Apply committed migrations:

```bash
npm run db:deploy
```

## Bulk restocking

Administrators can open **Inventory** and download the Excel restock template. The workbook includes an `Instructions` sheet and a prefilled `Restock` sheet containing active product names and SKUs. Fill in the quantities received, optionally add unit cost, supplier, reference, notes and date, then upload the `.xlsx` file.

Uploads are limited to 500 rows and 5 MB. All rows and SKUs are validated before inventory changes begin, and the complete upload runs in one PostgreSQL transaction with row-level locks. Any invalid row rolls back the whole batch while stock movements and an audit record are created for successful imports.

## Tests and checks

```bash
npm test
npm run typecheck
npm run lint
npm run build
```

The PostgreSQL integration test covers concurrent stock contention and inventory reversal:

```bash
docker compose run --rm app npx vitest run tests/sales.integration.test.ts
```

## Vercel production with Supabase

1. Create a Supabase PostgreSQL project and obtain both connection strings:
   - `DATABASE_URL`: the Supabase **transaction pooler** URL for the application runtime.
   - `DIRECT_URL`: the Supabase **direct or session-mode** URL for Prisma migrations.

   URL-encode special characters in the database password. For a transaction-pooler URL, retain Supabase's SSL parameter and add `pgbouncer=true` and `connection_limit=1` where appropriate.
2. Add these variables to Vercel for Production, Preview, and Development as required:
   - `DATABASE_URL`
   - `DIRECT_URL`
   - `AUTH_SECRET` (a cryptographically random secret of at least 32 characters)
   - `AUTH_URL` (the canonical production URL, for example `https://pos.example.com`)
   - `APP_URL` (the canonical application URL)
   - `BOOTSTRAP_SECRET` only while browser-based first-admin setup is required
3. Apply migrations to Supabase before enabling traffic:

   ```bash
   DATABASE_URL="<pooled-supabase-url>" \
   DIRECT_URL="<direct-supabase-url>" \
   npm run db:deploy
   ```

4. Use `npm run build` as the Vercel Build Command, or leave Vercel's Next.js preset unchanged. The install step runs `prisma generate` automatically.
5. Deploy normally. Vercel executes Next.js directly; the Docker services and local `.env` are not deployed.
6. Create the first administrator with the CLI or one-time setup route, then remove or rotate `BOOTSTRAP_SECRET`.

The Prisma client remains server-only and uses `DATABASE_URL` at runtime. Production startup intentionally does not run migrations. Apply migrations from a trusted environment before or during deployment, never from arbitrary serverless requests.

## Transaction guarantees

Checkout recalculates every amount from current product and settings records. Product stock decrement, sale items, payment, tax snapshots, and stock movements are committed in one serializable PostgreSQL transaction. An idempotency key prevents duplicate submissions, and an atomic stock predicate blocks concurrent overselling when negative stock is disabled. Cashier discounts are limited by the administrator-configured maximum, while the stored user role remains authoritative on the server. Historical product price/cost/name values are copied to sale items, while refunds and voids retain the original sale and use an atomic status claim plus a unique database constraint to prevent duplicate reversals.
