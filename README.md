# ReachFlow

ReachFlow is a self-hosted outreach workspace for organizing leads, planning multi-step campaigns, coordinating sender profiles, and managing campaign conversations in one place. It is an independent open-source project and is not affiliated with or endorsed by HeyReach or LinkedIn.

The app combines a Next.js web interface and API with a local SQLite database managed by Prisma. You run it on your own machine or server and control its data and integrations.

## What it can do

- **Manage leads and lists:** add leads manually, import CSV rows, organize prospects into lists, and work with lead details such as company, title, LinkedIn URL, and tags.
- **Configure sender profiles:** maintain sender records, status, time zone, work hours, and daily action limits. Campaigns can use a pool of selected senders.
- **Design campaign sequences:** create campaigns with multiple steps, delays, message variants, conditions, and webhook actions. The campaign engine can process eligible steps in batches and records outreach events.
- **Choose an execution adapter:** use the built-in sandbox simulator for safe local demonstrations, send actions to a webhook you control, or configure the generic authorized API adapter for an API you are permitted to use.
- **Work with conversations:** review campaign conversations in Unibox, organize them, and exercise reply handling. The sandbox can generate simulated replies for testing.
- **Review activity and analytics:** inspect dashboard and campaign progress, sender activity, and recorded outcomes.
- **Connect external tools:** configure workspace webhooks and use the built-in REST and MCP endpoints for supported integration workflows.

## Important integration limits

ReachFlow does **not** include a built-in LinkedIn login, browser automation, or a turnkey connection to personal LinkedIn accounts. Its default sender adapter is `SANDBOX`; campaign actions and replies in that mode are simulated and do not reach real people. The `WEBHOOK` adapter forwards configured actions to an endpoint you control. `OFFICIAL_API` is a generic adapter for a separately authorized API endpoint; it is not a LinkedIn integration by itself. Configure live sending only when you have an authorized provider and comply with that provider's terms and applicable law.

This project is a starting point, not feature parity with HeyReach. In particular, account connection, contact discovery, live social-network messaging, and production-grade multi-user security are not supplied out of the box. Treat this as an experimental self-hosted tool; do not expose it publicly without adding authentication, authorization, and deployment security appropriate to your environment.

## Technology

- Next.js 15 with the App Router and API route handlers
- React 19 and TypeScript
- Prisma ORM with SQLite for local persistence
- Tailwind CSS 4 and Lucide icons
- Sender adapter layer for sandbox, webhook, and generic authorized API workflows

## Requirements

- Node.js 20 or newer
- npm

## Run locally

```bash
git clone https://github.com/kavieshwara/reachflow.git
cd reachflow
npm install
```

Create a `.env` file in the project root:

```dotenv
DATABASE_URL="file:./dev.db"
```

Initialize the local SQLite database and start the development server:

```bash
npx prisma generate
npx prisma db push
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The local database is created under `prisma/` and is ignored by Git. To load the optional sample workspace, run `npm run db:seed` after database initialization.

For a production build, run:

```bash
npm run build
npm run start
```

## Main areas

- `/dashboard` — workspace overview and campaign activity
- `/leads` — lead records and CSV import
- `/senders` — sender profiles, limits, and adapter configuration
- `/campaigns` — campaign list and sequence builder
- `/unibox` — campaign conversation inbox
- `/integrations` — webhook, integration, API, and MCP information
- `/settings` — workspace settings

## Configuration and data

Set `DATABASE_URL` to a Prisma-compatible SQLite connection string. The app stores workspace records, leads, campaigns, sender configuration, events, conversations, and integration settings in the database. Keep `.env` and database files private; never commit credentials or real prospect data. Back up the SQLite database before making schema or deployment changes.

The API routes live under `src/app/api`. The sender adapter contract and implementations are in `src/lib/adapters`. Review those modules before connecting a live external service.

## Contributing

Issues and pull requests are welcome. Please describe the workflow you changed and include relevant setup details. Never include secrets, access tokens, or personal lead data in issues or commits.

## License

No license file is currently included. Until a license is added, the repository should not be assumed to grant permissions beyond those provided by applicable copyright law.
