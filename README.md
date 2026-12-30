# PaperTrail — Order Tracking & Operations Management System

## 1. Project Overview

PaperTrail is a full-stack order tracking and operations management platform built for document fulfillment workflows (`POLICE_CERT`, `APOSTILLE`, and `FINGERPRINT`). It provides two focused interfaces:

- **Operations Dashboard (`/dashboard` & `/orders/[reference]`):** Internal tool for staff to monitor SLA deadlines, work through **Today's Priority Queue**, filter/search orders, advance stages sequentially, manage holds, and audit immutable order history.
- **Customer Tracking Page (`/track`):** Self-service portal where customers look up order progress using both their order reference and email address, without exposing internal employee names, notes, or raw hold reasons.

---

## 2. Technology Stack

- **Framework:** Next.js (App Router, TypeScript strict mode)
- **Styling & UI:** Tailwind CSS, shadcn/ui-style primitives, Lucide React icons
- **Backend:** Next.js Route Handlers + modular domain/service layer
- **Database & ORM:** SQLite + Prisma ORM (`prisma`, `@prisma/client`)
- **Validation:** Zod
- **Date Handling:** `date-fns` + UTC-safe working-day calendar utilities
- **Testing:** Vitest

---

## 3. Installation Instructions

Prerequisites: **Node.js 20+** and **npm**.

```bash
git clone <your-repo-url>
cd <repo-folder>
cp .env.example .env   # On Windows PowerShell: Copy-Item .env.example .env
```

---

## 4. Quick Start (3 Commands After Cloning)

```bash
npm install
npm run setup
npm run dev
```

To execute the automated test suite:

```bash
npm test
```

> `npm run setup` generates the Prisma client, applies SQLite migrations (`prisma migrate deploy`), and runs the idempotent seed script (`tsx prisma/seed.ts`).

---

## 5. Environment Configuration

Configured via `.env` (see `.env.example`):

```env
DATABASE_URL="file:./dev.db"
```

SQLite stores the database at `prisma/dev.db` (ignored by Git).

---

## 6. Database Setup & Sample-Data Seeding

- Schema: `prisma/schema.prisma` (`Order` and `OrderHistory` with a one-to-many relation and enums `ServiceType`, `OrderStage`, `OrderAction`).
- Source data: `orders.json` (12 assignment orders).
- Seed script: `prisma/seed.ts`
  - Uses `findUnique({ where: { reference } })` so repeated executions are idempotent and never create duplicates or overwrite live operational edits.
  - Wraps each `Order` creation and its initial `IMPORTED` `OrderHistory` event in `prisma.$transaction`.

---

## 7. Business Assumptions

- **Fixed Application Date:** All date and risk calculations read `FIXED_TODAY = "2027-01-11"` (Monday) from `src/config/business.ts` instead of the host machine clock. Changing that single constant updates all SLA calculations.
- **Working Days:** Monday–Friday only. Public holidays are ignored.
- **On-Hold Deadlines:** Placing an order on hold does **not** pause or extend its calculated due date. On-hold orders retain their original SLA due date and risk status.
- **No Authentication:** Operators enter a typed employee name before performing any state-changing action, recorded directly on `OrderHistory`.

---

## 8. Data-Cleaning Decisions

When importing `orders.json` into SQLite:

1. **`PT-1003` email normalization:** `"Mei.Tanaka@Example.com "` is cleaned with `trim().toLowerCase()` to `"mei.tanaka@example.com"`, and recorded in the initial import history description.
2. **`PT-1009` missing hold reason:** `PT-1009` is in `ON_HOLD` stage with `holdReason: null`. The application does **not** fabricate a reason; `holdReason` remains `null`, a data-quality issue is logged in its initial `OrderHistory` entry, and the internal UI surfaces a warning banner.
3. **`PT-1007` and `PT-1008` identical customer/order details:** Both orders for Priya Nair are preserved intact because they carry distinct order references.
4. **Existing holds (`PT-1004`, `PT-1009`):** Both preserve their `heldFrom` stage and original `holdReason` (`"Passport scan unreadable"` for `PT-1004`, `null` for `PT-1009`).

---

## 9. Deadline Calculation Explanation

Implemented in `src/domain/business-calendar.ts` and `src/domain/order-risk.ts`:

- **Service targets:**
  - `POLICE_CERT`: 10 working days
  - `APOSTILLE`: 7 working days
  - `FINGERPRINT`: 3 working days
- **Counting rule:** Day 1 is the first working day (Mon–Fri) strictly **after** `receivedOn`. For example, an order received on Friday or Saturday begins Day 1 on the following Monday.
- **Risk classification (relative to `FIXED_TODAY`):**
  - `DELIVERED`: Stage is `DELIVERED` (never Late or At Risk).
  - `LATE`: Due date is before `FIXED_TODAY` and stage is not `DELIVERED`.
  - `AT_RISK`: Due date is `FIXED_TODAY` or within the next 2 working days (`0 <= workingDaysUntilDue <= 2`) and stage is not `DELIVERED`.
  - `ON_TRACK`: Due in 3 or more working days.

---

## 10. Workflow Rules

Enforced in `src/domain/order-rules.ts` and `src/services/order.service.ts`:

- **Sequential pipeline:** `RECEIVED → DOCS_CHECKED → SUBMITTED → ISSUED → DELIVERED`.
- **Server-side validation:** Every transition endpoint checks rules independently inside `prisma.$transaction`:
  - Rejects skipping stages, moving backward, advancing an `ON_HOLD` order, or modifying a `DELIVERED` order.
  - Putting an order on hold requires a non-empty `reason` and stores the previous stage in `heldFrom`.
  - Releasing from hold restores `heldFrom`, clears `heldFrom` and `holdReason`, and rejects orders not currently `ON_HOLD` or lacking a valid `heldFrom`.
- **Optimistic concurrency:** `Order.version` is incremented on every mutation using an atomic `updateMany({ where: { id, version, stage } })` check; concurrent edits return `409 Conflict` without overwriting.
- **Audit trail:** Every state change writes an immutable `OrderHistory` record in the same database transaction.

---

## 11. API Overview

All endpoints validate inputs with Zod and return `{ ok: true, data }` or `{ ok: false, error: { code, message } }`.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/orders` | List orders with stage, risk, search, sort, and pagination |
| `GET` | `/api/orders/[reference]` | Fetch single order details and history |
| `GET` | `/api/orders/[reference]/history` | Fetch immutable order history timeline |
| `PATCH` | `/api/orders/[reference]/advance` | Advance order to the next sequential stage |
| `PATCH` | `/api/orders/[reference]/hold` | Place order on hold with mandatory reason |
| `PATCH` | `/api/orders/[reference]/release` | Release order from hold back to `heldFrom` |
| `POST` | `/api/track` | Customer lookup requiring matching reference + normalized email |
| `GET` | `/api/dashboard/stats` | Live aggregate dashboard counts from SQLite |
| `GET` | `/api/dashboard/priorities` | Top 10 recommended orders + separated blocked list |

---

## 12. Testing Strategy

Automated unit tests live in `tests/` and run with Vitest (`npm test`):

- `tests/business-calendar.test.ts`: Working-day checks, Friday-to-Monday transitions, weekend skipping, service target deadlines, and elapsed working days.
- `tests/order-risk.test.ts`: Late, due today, +1/+2/+3 working day thresholds, delivered exemptions, and held-order deadline retention.
- `tests/workflow-rules.test.ts`: Sequential advances, skip/backward rejection, delivered/held guards, mandatory hold reason, valid/invalid hold releases, and email normalization.
- `tests/priority-scoring.test.ts`: Scoring weights, tie-breakers, delivered exclusion, blocked `ON_HOLD` separation, missing hold-reason flagging, and Top 10 limit enforcement.

---

## 13. Part 2: Priority Algorithm Explanation

**Scoring logic:** Open, non-held orders earn points for deadline risk (`+100` Late, `+60` At Risk), customer urgency (`+30` if `neededBy` is within 2 calendar days, `+15` within 5 days), and stage stagnation (`+25` if waiting over 5 working days in the current stage, `+15` over 3 days). Results sort by highest score, earliest due date, and oldest received date, capped at the top 10. Delivered orders are excluded; `ON_HOLD` orders are shown separately in a Blocked list because they cannot advance until unblocked.

**Limitations:** Weights are static heuristics that treat all customers, authorities, and service complexities equally. The queue ignores operator capacity, authority submission cutoff times, and downstream effort required to unblock held orders.

**Questions for the operations lead:**
1. Which stage transitions depend on external authority turnaround versus internal review?
2. How should `neededBy` overrides compete with contractual SLA targets?
3. Should aging `ON_HOLD` orders surface for daily customer follow-up rather than sitting in a separate blocked list?
4. Do different staff specialize by service (e.g., Fingerprinting vs. Apostille)?

---

## 14. New Technology Learned: Prisma

Prisma was used as the relational ORM over SQLite (`prisma/schema.prisma`, generated migrations in `prisma/migrations/`, typed queries, relational `Order` ↔ `OrderHistory`, and `prisma.$transaction` for atomic updates + optimistic concurrency).

## 15. How Prisma Was Learned

> **[YOUR INPUT NEEDED]:** Describe the resources you used to learn Prisma (e.g., Prisma docs, schema/migration tutorials, hands-on experimentation while building this project).

## 16. One Thing About Prisma That Was Confusing

> **[YOUR INPUT NEEDED]:** Note one concept you personally found confusing (e.g., relative `file:./dev.db` path resolution in SQLite, `package.json#prisma` seed deprecation warnings, or optimistic concurrency patterns with `updateMany` vs. `update`).

## 17. How AI Was Used

AI coding assistance was used to scaffold the Next.js application, design the Prisma schema and domain/service architecture, implement the UI components, API routes, and Vitest test suites, and draft initial documentation.

> **[YOUR INPUT NEEDED]:** Review and add any notes on how you prompted, reviewed, or iterated with AI during your workflow.

## 18. What AI Generated and What Was Manually Verified

- **AI-generated:** Prisma schema, seed script, working-day calendar, risk engine, workflow validators, priority scoring engine, API endpoints, React UI components, and Vitest unit tests.
- **Verified in execution:** Prisma migrations, idempotent seeding of all 12 orders, Vitest unit test runs, TypeScript compilation, production build, and live API/UI checks.

> **[YOUR INPUT NEEDED]:** Confirm which parts you personally inspected, tested in the browser, or adjusted.

## 19. One AI-Generated Mistake That Was Corrected

> **[YOUR INPUT NEEDED]:** Record a specific issue you caught and fixed while reviewing or testing (for example, adjusting relative imports in `prisma/seed.ts` when executed via `tsx`, or verifying UTC date-only handling vs. local timezone shifts).

## 20. Unfinished Features

- Creating new orders directly via an operations UI form (orders are currently seeded from `orders.json`).
- Automated end-to-end browser tests (Playwright) in addition to unit tests and API verification.
- Configurable public-holiday calendar table.

## 21. What Would Be Improved Next

- Add role/operator sign-in instead of typed employee names for stronger audit attribution.
- Add customer email/SMS notifications when an order moves to `ON_HOLD` or `ISSUED`/`DELIVERED`.
- Add integration tests running against an ephemeral SQLite test database for every API route.
- Support creating and editing `neededBy` dates with audit history tracking.

## 22. Approximate Development Time

> **[YOUR INPUT NEEDED]:** Enter your actual total time spent reviewing, building, testing, and verifying the assignment.
#   P a p e r T r a i l  
 