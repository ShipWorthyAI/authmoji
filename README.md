<p align="center">
  <img src="./apps/web/public/authmoji.png" alt="Authmoji" height="68" />
</p>

<p align="center">
  Two-factor authentication (2FA) using emoji sequences — API and dashboard built as a Turborepo monorepo.
</p>

## Prerequisites

- [mise](https://mise.jdx.dev/) (manages Bun canary and Node 24 via `mise.toml`)
- [Docker](https://www.docker.com/) (for local PostgreSQL via `docker-compose.yml`)

Install the pinned toolchain and workspace dependencies:

```sh
mise install
bun install
```

## Local Development

1. Start PostgreSQL:

   ```sh
   docker compose up -d
   ```

2. Configure environment variables in `apps/web/.env` (or `apps/web/.env.local`).

3. Run Drizzle database migrations:

   ```sh
   bun --filter authmoji db:migrate
   ```

4. Start the development server:

   ```sh
   bun dev
   ```

## Scripts

Run from the repository root:

| Command         | Description                                                               |
| --------------- | ------------------------------------------------------------------------- |
| `bun dev`       | Start all apps in development mode via Turborepo                          |
| `bun build`     | Build all apps and packages via Turborepo                                 |
| `bun lint`      | Lint the codebase with Bun canary's built-in type-aware linter            |
| `bun lint:fix`  | Auto-fix lint issues                                                      |
| `bun fmt`       | Format code (including import and Tailwind class sorting) with Bun canary |
| `bun fmt:check` | Verify formatting without writing changes                                 |
| `bun check`     | Run Bun's native TypeScript checker                                       |
| `bun typecheck` | Run TypeScript (`tsgo`) type checking across workspaces via Turborepo     |
| `bun clean`     | Remove build and cache directories (`.next`, `.turbo`)                    |

Database scripts (run with `bun --filter authmoji <script>` or from `apps/web`):

| Command       | Description                                         |
| ------------- | --------------------------------------------------- |
| `db:generate` | Generate Drizzle SQL migrations from schema changes |
| `db:migrate`  | Apply pending Drizzle migrations                    |
| `db:push`     | Push schema directly to the database                |
| `db:studio`   | Open Drizzle Studio                                 |
| `db:seed`     | Seed the database with initial data                 |

## Monorepo Structure

### Apps & Packages

- [`apps/web`](./apps/web) (`authmoji`): Next.js App Router web application and API
- [`packages/ui`](./packages/ui) (`@shipworthy/ui`): Shared shadcn/ui component library (React 19, Tailwind CSS v4, Radix UI, Lucide icons)
- [`packages/tsconfig`](./packages/tsconfig) (`@shipworthy/tsconfig`): Shared TypeScript 7 configurations

### Tech Stack

- [Bun](https://bun.sh/) canary runtime, package manager, linter (`bun lint`), formatter (`bun fmt`), and checker (`bun check`)
- [mise](https://mise.jdx.dev/) for pinned toolchain management
- [Turborepo](https://turborepo.dev/) for monorepo orchestration and caching
- [Next.js](https://nextjs.org/) App Router & React 19
- [Drizzle ORM](https://orm.drizzle.team/) with PostgreSQL (`postgres`)
- [Tailwind CSS v4](https://tailwindcss.com/) & [shadcn/ui](https://ui.shadcn.com/)
- [TypeScript 7](https://www.typescriptlang.org/) (`tsgo`)
- [Twilio](https://www.twilio.com/) for SMS delivery & [Stripe](https://stripe.com/) for billing

## License

MIT
