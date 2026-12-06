# QuickKart

QuickKart is a grocery storefront and local-first commerce platform. The Next.js application is in `apps/web`; the original static prototype remains at the repository root.

## Run locally

Requirements: Node.js 20.9+, npm, and Docker Desktop.

1. Copy `apps/web/.env.example` to `apps/web/.env.local`; set a random `SESSION_SECRET` of at least 32 characters.
2. Start PostgreSQL and Redis: `docker compose -f infra/compose.yaml up -d`.
3. Install dependencies and initialize the database:

   ```powershell
   npm install
   npm run db:generate
   npm run db:migrate --workspace @quickkart/web
   npm run db:seed
   npm run dev
   ```

4. Open [http://localhost:3000](http://localhost:3000).

At checkout, create an account with full name, mobile number, email, and password. Returning customers can sign in with email and password. Passwords are stored as salted scrypt hashes.

## Integrations

Razorpay, the catalog LLM, and SMS notification delivery require server-side provider configuration. See [`apps/web/README.md`](apps/web/README.md) for details and current limitations. Do not commit `.env.local` or provider credentials.