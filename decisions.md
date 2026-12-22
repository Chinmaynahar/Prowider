# Architecture & Design Decisions (`decisions.md`)

This document outlines the key technical decisions made for the **Prowider – Lead Generation & Automatic Distribution System**, addressing database architecture, concurrency control, fair lead distribution, real-time updates, and webhook security.

---

## 1. Database Choice: PostgreSQL + Prisma ORM

* **Decision:** Use PostgreSQL instead of MongoDB.
* **Rationale:** The core requirements—preventing duplicate enquiries under load, enforcing monthly quotas atomically, and guaranteeing zero partial allocations—map directly to relational ACID transactions, composite unique constraints, and row-level locking (`SELECT ... FOR UPDATE`).

---

## 2. Duplicate Enquiry Prevention

* **Decision:** Enforce uniqueness at the database schema level with a composite unique constraint: `@@unique([mobileNumber, serviceId])` on the `Lead` table.
* **Rationale:** Frontend or application-level `SELECT`-then-`INSERT` checks are vulnerable to race conditions when two identical requests arrive simultaneously. A database-level unique constraint guarantees that only one request succeeds, while concurrent duplicates fail cleanly with PostgreSQL error `P2002` (mapped to HTTP `409 Conflict`).

---

## 3. Concurrency Control & Atomic Lead Distribution

* **Decision:** Create the lead, select providers and update quotas in one PostgreSQL transaction. Lock the service's provider rows in ascending `id` order, then read their current state in a second query.
* **Rationale:**
  * **Prevents quota overruns:** competing transactions wait for the lock, then see the committed counts.
  * **Prevents deadlocks:** a consistent lock order avoids circular waits.
  * **No partial allocations:** if a mandatory provider is ineligible, or three eligible providers cannot be found, the lead is saved as `PENDING_ALLOCATION` with a reason and no assignments.
  * **Safe retries:** retrying locks the lead row and rechecks its status first.

---

## 4. Persistent Fair Rotation

* **Decision:** Store `lastAssignedAt` on `ProviderService` and update it only for rotating (non-mandatory) picks. Sort by `lastAssignedAt ASC NULLS FIRST, id ASC`.
* **Rationale:** Rotation survives restarts and serverless cold starts. Keeping it per service stops mandatory or other-service leads from changing a provider's turn.

---

## 5. Real-Time Dashboard Updates

* **Decision:** Use short-interval client polling (every 2–3 seconds via `SWR`) against `GET /api/dashboard` (with optional Server-Sent Events fallback).
* **Rationale:** Next.js deployed on serverless platforms (like Vercel) has execution timeouts that make persistent in-memory WebSocket servers unreliable without external infrastructure. Polling with `SWR` is stateless, resilient to cold starts, works out of the box on any serverless host, and provides near-instant updates for the dashboard without manual browser refreshes.

---

## 6. Payment Webhook Security & Idempotency

* **Decision:**
  1. **Signature Verification:** Require an `x-webhook-signature` header computed via HMAC-SHA256 over the raw request body using a shared `WEBHOOK_SECRET`, verified with `crypto.timingSafeEqual` to prevent timing attacks.
  2. **Idempotency:** Store every processed webhook's `eventId` in a `PaymentEvent` table with a `@unique` constraint.
* **Rationale:**
  * Subscriptions are never activated by frontend callbacks; only verified server-to-server webhooks can mutate subscription state or reset quotas.
  * If a payment gateway retries the same webhook event, the unique `eventId` check detects the duplicate inside the transaction and ignores it safely, preventing multiple quota resets. A payment also changes state only while `PENDING`, so a second event with a new `eventId` cannot reset the quota again.

---

## 7. Decoupled Notification Delivery & Recovery

* **Decision:** Separate email/notification delivery from the lead allocation database transaction and track delivery state in a `NotificationLog` table (`PENDING`, `SENT`, `FAILED`). The `PENDING` rows are written inside the allocation transaction; sending happens after commit.
* **Rationale:** External email providers can fail or time out. Decoupling notifications ensures a customer's lead is never lost or rolled back due to an email failure. Failed notifications can be retried safely via `POST /api/notifications/retry` without creating duplicate `LeadAssignment` records. Delivery is at least once, so a retry may occasionally resend an email.

---

## 8. Protecting `/test-tools`

* **Decision:** Protect the `/test-tools` UI and its simulation endpoints behind a server-verified passcode (`TEST_TOOLS_PASSCODE`) exchanged for a signed `HttpOnly` cookie that every testing endpoint checks.
* **Rationale:** Evaluators need an easy way to test webhooks and load scenarios without Postman, while ordinary visitors must not be able to trigger fake payments or flood the database.

---

## 9. Schema Overview

* `Service` and `Provider` are linked through `ProviderService`, which holds the mandatory flag and rotation time.
* `Lead` belongs to a `Service` and is unique per mobile number and service.
* `LeadAssignment` links a lead to a provider, unique per pair, and has one `NotificationLog`.
* `Payment` belongs to a `Provider` and has many `PaymentEvent` records.

---

## 10. Monthly Quota

* **Decision:** Track `quotaUsed` with `quotaMonth` (UTC `YYYY-MM`). Usage counts as zero when the month changes. Total leads received is counted from `LeadAssignment`.
* **Assumption:** A successful payment resets `quotaUsed`, as the assignment requires, so a provider who renews mid-month can receive more than 10 leads in that calendar month. The limit of 10 applies per quota cycle.
