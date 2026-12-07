# QuickKart web application

The customer application is a Next.js App Router application with TypeScript. It is the first local-first slice of the system in `spec.md`; the static prototype in the repository root remains available separately.

## Local setup

Requirements: Node.js 20.9 or newer, npm, and Docker Desktop (for PostgreSQL and Redis).

1. Copy `apps/web/.env.example` to `apps/web/.env.local` and replace the session-secret placeholder with a random value. Do not commit `.env.local`.
2. Start local stateful services from the repository root: `docker compose -f infra/compose.yaml up -d`.
3. Install and start the web app: `npm install`, `npm run db:generate`, `npm run db:migrate --workspace @quickkart/web`, `npm run db:seed`, then `npm run dev`.
4. Open `http://localhost:3000`. `GET /api/health` checks PostgreSQL and Redis and returns `503` if either service is unavailable.
5. At checkout, use **Create account** with your full name, mobile number, email, and password. Successful registration signs you in and continues checkout; returning customers can use the adjacent **Sign in** tab with email and password.

The Compose credentials are for loopback-only local development; never reuse them outside a developer workstation. For a production deployment, terminate HTTPS at a trusted edge/reverse proxy, keep the app and data services on private networks, use managed secrets, and replace every local/mock integration with an approved provider.

## Vercel deployment

Create a managed PostgreSQL database (for example, Neon through the Vercel Marketplace) and set its server-side `DATABASE_URL` in the Vercel project's environment variables. Use the production database URL, not the loopback-only URL in `.env.example`; add a separate database URL for Preview deployments if those deployments need persistent accounts. Keep the URL secret.

The API proxy automatically allows Vercel's deployment and production domains. If the site uses a custom domain, set `APP_ORIGIN` to its exact HTTPS origin (for example, `https://shop.example.com`). Add other trusted browser origins to `CORS_ALLOWED_ORIGINS` as a comma-separated list.

The build generates Prisma Client and does not need a database connection. The deployed sign-up and sign-in routes do need a reachable database at runtime. Before directing users to the app, apply the checked-in schema migration with `npm run db:deploy` from the repository root, using the target database's `DATABASE_URL` (for example, in the uncommitted `apps/web/.env.local`). `db:migrate` is for local development.

## Security status

The app sends HSTS and baseline browser security headers in production and redirects requests to HTTPS. Production startup and operational readiness still depend on configuring a trusted proxy, provider credentials, session signing keys, admin MFA/IP allow-lists, monitoring, backups, and migrations. The proxy must overwrite `CF-Connecting-IP` or `X-Real-IP`, the application intentionally ignores the spoofable `X-Forwarded-For` chain, and the origin must not be directly reachable around that proxy. In development, sessions use process-local memory, rate limits fall back to process-local memory when Redis is unavailable, and a missing session secret is generated in memory. Those development values are lost when the server restarts; production continues to require Redis and an explicitly configured session secret.

Customer accounts use email/password sign-up and sign-in; passwords are stored as salted scrypt hashes. Razorpay payments, LLM calls, and SMS are inactive until their provider credentials and endpoints are configured. Payment secrets and card data must remain server-side; card entry must be hosted by Razorpay. The storefront uses seed/demo data when the database is unavailable and does not claim that a real customer account or payment has been created.

The optional catalog assistant uses only the `search_catalog` tool and returns product cards from the catalog. Configure `LLM_API_BASE_URL` as a complete OpenAI-compatible chat-completions endpoint, plus `LLM_API_KEY` and `LLM_MODEL`; the key is server-only. Without LLM settings, the app clearly labels its deterministic catalog-search mode. In local development only, missing/unavailable PostgreSQL and Redis use the sample catalog and a per-process memory rate limit so the assistant remains demonstrable; production still requires PostgreSQL, Redis, and configured provider settings.

Confirmed payments write an SMS notification to the PostgreSQL outbox in the same transaction. Configure `NOTIFICATION_PROVIDER_URL` and `NOTIFICATION_PROVIDER_TOKEN` for a provider endpoint accepting `POST` JSON `{ "channel": "sms", "recipient": "<phone>", "template": "quickkart_order_confirmed", "data": { "orderId": "<public order id>" } }`; it may return `x-provider-message-id`. Schedule `npm run notifications:dispatch --workspace @quickkart/web` to deliver pending notifications. Failed sends retry with backoff and stop after five attempts; no SMS is sent until this adapter is configured.

## Application boundaries

- `src/app`: customer web routes and HTTP API route handlers
- `src/components`: client-side presentation
- `src/lib`: validated server-side adapters and shared security controls
- `prisma`: PostgreSQL schema and demo catalog seed
- `infra/compose.yaml`: loopback-bound local PostgreSQL and Redis

Bootstrap an administrator with `BOOTSTRAP_ADMIN_PHONE`, `BOOTSTRAP_ADMIN_EMAIL`, `BOOTSTRAP_ADMIN_PASSWORD` (at least 12 characters), and `BOOTSTRAP_ADMIN_CONFIRM=CREATE_ADMIN_ACCOUNT`, then run `npm run admin:bootstrap --workspace @quickkart/web`. Enroll administrator MFA before using protected admin operations.

Admin tooling is planned under `apps/admin`; the partner app is explicitly a later phase.