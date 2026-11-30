<p align="center">
  <img src="./docs/assets/authmoji.png" alt="Authmoji" width="360" />
</p>

<h1 align="center">Authmoji</h1>

<p align="center">
  <strong>Self-hosted emoji two-factor authentication (OTP &amp; TOTP) for your own infrastructure</strong>
</p>

<p align="center">
  <a href="#packages">Packages</a> •
  <a href="#local-development">Local Development</a> •
  <a href="#scripts">Scripts</a> •
  <a href="#releases">Releases</a> •
  <a href="./packages/better-auth/README.md">Plugin Docs</a>
</p>

---

## Packages

### [`@authmoji/better-auth`](./packages/better-auth)

Installable [Better Auth](https://better-auth.com) plugin providing self-hosted emoji-based **OTP**, **TOTP**, tap-grid challenges, backup codes, trusted devices, and account lockout:

```sh
npm install @authmoji/better-auth better-auth
# or
bun add @authmoji/better-auth better-auth
```

See [`packages/better-auth/README.md`](./packages/better-auth/README.md) for setup instructions, OTP/TOTP guides, and API documentation.

### Reference Example App

- [`apps/web`](./apps/web) (`authmoji`): Optional hosted Authmoji Next.js App Router web application and interactive example demonstrating the Authmoji emoji tap-grid UX.

## Prerequisites

- [mise](https://mise.jdx.dev/) (manages Bun canary and Node 24 via `mise.toml`)
- [Docker](https://www.docker.com/) (optional — only needed to run PostgreSQL for the `apps/web` example app via `docker-compose.yml`)

Install the pinned toolchain and workspace dependencies:

```sh
mise install
bun install
```

## Local Development

### Working on `@authmoji/better-auth`

```sh
bun --filter @authmoji/better-auth test
bun --filter @authmoji/better-auth build
bun --filter @authmoji/better-auth typecheck
```

### Running the Optional Reference Web App (`apps/web`)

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
| `bun test`      | Run unit and integration tests across workspaces via Turborepo            |
| `bun lint`      | Lint the codebase with Bun canary's built-in type-aware linter            |
| `bun lint:fix`  | Auto-fix lint issues                                                      |
| `bun fmt`       | Format code (including import and Tailwind class sorting) with Bun canary |
| `bun fmt:check` | Verify formatting without writing changes                                 |
| `bun check`     | Run Bun's native TypeScript checker                                       |
| `bun typecheck` | Run TypeScript (`tsgo`) type checking across workspaces via Turborepo     |
| `bun changeset` | Create a Changeset entry for releasing `@authmoji/*` npm packages         |
| `bun clean`     | Remove build and cache directories (`dist`, `.next`, `.turbo`)            |

Database scripts for `apps/web` (run with `bun --filter authmoji <script>` or from `apps/web`):

| Command       | Description                                         |
| ------------- | --------------------------------------------------- |
| `db:generate` | Generate Drizzle SQL migrations from schema changes |
| `db:migrate`  | Apply pending Drizzle migrations                    |
| `db:push`     | Push schema directly to the database                |
| `db:studio`   | Open Drizzle Studio                                 |
| `db:seed`     | Seed the database with initial data                 |

## Releases

Packages under `@authmoji/*` are versioned with [Changesets](https://github.com/changesets/changesets) and published automatically to npm via `.github/workflows/release.yaml` using **npm Trusted Publishing (OIDC)** with SLSA provenance (no long-lived `NPM_TOKEN` secret required).

1. Run `bun run changeset` and commit the generated `.changeset/*.md` file in your PR.
2. When merged to `main`, the Release workflow opens or updates a `ci: release packages` PR.
3. Merging the release PR builds `@authmoji/*` packages and publishes them to npm with `--provenance` (`scripts/publish-npm.ts`).

## Monorepo Structure

- [`packages/better-auth`](./packages/better-auth) (`@authmoji/better-auth`): Better Auth plugin & standalone emoji OTP/TOTP utilities
- [`apps/web`](./apps/web) (`authmoji`): Optional hosted web app and reference example (Next.js App Router, Drizzle ORM, PostgreSQL)
- [`packages/ui`](./packages/ui) (`@shipworthy/ui`): Shared shadcn/ui component library for `apps/web`
- [`packages/tsconfig`](./packages/tsconfig) (`@shipworthy/tsconfig`): Shared TypeScript 7 configurations

## License

MIT
