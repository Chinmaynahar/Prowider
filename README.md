# Prowider

Lead generation and automatic distribution. Next.js, PostgreSQL, Prisma.

## Local setup

1. `npm install`
2. Copy `.env.example` to `.env` and fill in the values. Without a pooler, use the same URL for `DATABASE_URL` and `DIRECT_URL`.
3. `npx prisma migrate dev --name init`
4. `npx prisma db seed`
5. `npm run dev`

Commit the generated `prisma/migrations` folder.

## Deploy (Vercel)

Add the four variables from `.env.example`, set the build command to `npx prisma migrate deploy && npm run build`, deploy, then run `npx prisma db seed` once against the production database.

## API

| Endpoint | Auth | Body | Responses |
|---|---|---|---|
| POST /api/leads | public | customerName, mobileNumber, city, serviceId, description | 201, 400, 409, 500 |
| GET /api/dashboard | public | query: q, service, p1..p8 | 200 |
| POST /api/subscribe | public | providerId, amount | 201, 400 |
| POST /api/webhook/payment-success | `x-webhook-signature` (HMAC-SHA256 hex of raw body) | eventId, paymentId, status | 200, 400, 401, 404 |
| POST /api/leads/retry-pending | cookie | none | 200, 401 |
| POST /api/notifications/retry | cookie | none | 200, 401 |
| POST /api/test-tools/login | passcode | passcode | 200, 401 |
| GET, POST /api/test-tools/state | cookie | POST: providerId | 200, 401 |
| POST /api/test-tools/simulate | cookie | type, providerId, last | 200, 400, 401 |

## Design

See [decisions.md](decisions.md) for database design, distribution, concurrency and webhook security. The assignment says customers submit "without selecting any Service" but lists Service Type as a field; this build keeps the dropdown. The dashboard is public and shows customer details, as the assignment uses a common testing dashboard.
