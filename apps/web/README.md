<div id="top"></div>

<div align="center">
  <a href="https://github.com/ShipWorthyAI/authmoji">
    <img src="./public/authmoji.png" alt="Authmoji" width="200" />
  </a>

  <p align="center">
    Authmoji delivers a robust API and app that helps you verify and secure users with emoji-based two-factor authentication (2FA).
    <br />
    <a href="https://docs.authmoji.com"><strong>Explore the docs »</strong></a>
    <br />
    <br />
    <a href="https://github.com/ShipWorthyAI/authmoji/issues">Report Bug</a>
    ·
    <a href="https://github.com/ShipWorthyAI/authmoji/issues">Request Feature</a>
  </p>
</div>

## About The Project

Authmoji replaces numeric SMS codes with memorable emoji sequences, providing both a developer API and a self-serve dashboard for managing accounts, monitoring auth sequences, and handling billing.

### Built With

- [Next.js](https://nextjs.org/) (App Router)
- [React 19](https://react.dev/)
- [Drizzle ORM](https://orm.drizzle.team/) & PostgreSQL
- [Tailwind CSS v4](https://tailwindcss.com/) & [shadcn/ui](https://ui.shadcn.com/) (`@shipworthy/ui`)
- [TanStack Query](https://tanstack.com/query)
- [Twilio](https://www.twilio.com/) & [Stripe](https://stripe.com/)
- [Bun](https://bun.sh/)

## Getting Started

### Prerequisites

Ensure [mise](https://mise.jdx.dev/) and Docker are installed, then install the toolchain from the repository root:

```sh
mise install
```

### Installation

1. Install workspace dependencies (from the repository root):

   ```sh
   bun install
   ```

2. Start PostgreSQL:

   ```sh
   bun run up
   ```

3. Run Drizzle migrations:

   ```sh
   bun run db:migrate
   ```

4. Start the Next.js development server:

   ```sh
   bun run dev
   ```

### Database Commands

Run from `apps/web` (or via `bun --filter authmoji <script>` from the repo root):

```sh
bun run db:generate  # Generate SQL migrations from Drizzle schema
bun run db:migrate   # Apply pending migrations
bun run db:push      # Push schema directly to PostgreSQL
bun run db:studio    # Open Drizzle Studio
bun run db:seed      # Seed the database
```

### Quality Checks

```sh
bun run typecheck    # TypeScript (tsgo) type check
bun check            # Bun native type check
bun lint             # Bun native type-aware lint
bun fmt              # Bun native formatter
```

## Roadmap

- [ ] Teams
- [ ] PRO subscription

See the [open issues](https://github.com/ShipWorthyAI/authmoji/issues) for a full list of proposed features and known issues.

## Contributing

Contributions are welcome:

1. Fork the project
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a pull request

## License

Distributed under the MIT License.

## Contact

Chris Lott - [@authmoji](https://twitter.com/authmoji) - chris@authmoji.com

Project Link: [https://github.com/ShipWorthyAI/authmoji](https://github.com/ShipWorthyAI/authmoji)
