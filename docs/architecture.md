# TDD Kata: Event Ticket Booking System — Architecture

## Stack Decisions

| Concern | Choice |
|---|---|
| Monorepo | Turborepo |
| Package manager | Bun |
| Backend | Node.js + TypeScript + Express |
| Frontend | Next.js 15 (App Router) + TypeScript |
| Styling | Tailwind CSS + shadcn/ui |
| ORM | Prisma |
| Database (local) | PostgreSQL |
| Database (prod) | Neon (serverless Postgres) |
| Auth | JWT (single token, no refresh) |
| Shared types | `packages/types` |
| Backend tests | Jest + Supertest |
| Frontend tests | Vitest + React Testing Library |

---

## Repository Structure

```
kata/
├── apps/
│   ├── api/                  # Express backend
│   │   ├── src/
│   │   │   ├── routes/       # Route handlers (auth, events, bookings)
│   │   │   ├── middleware/   # auth, error handler, validate
│   │   │   ├── services/     # Business logic (pure functions, easy to test)
│   │   │   ├── prisma/       # Prisma client singleton
│   │   │   └── index.ts      # App entry point
│   │   ├── prisma/
│   │   │   ├── schema.prisma
│   │   │   └── seed.ts       # Seeds admin user
│   │   ├── tests/
│   │   │   ├── auth.test.ts
│   │   │   ├── events.test.ts
│   │   │   └── bookings.test.ts
│   │   ├── jest.config.ts
│   │   └── package.json
│   └── web/                  # Next.js frontend
│       ├── app/
│       │   ├── (auth)/       # login, register pages
│       │   ├── events/       # event list + detail
│       │   ├── bookings/     # my bookings page
│       │   └── admin/        # admin-only pages
│       ├── components/       # shared UI components
│       ├── lib/              # API client, auth helpers
│       └── package.json
├── packages/
│   └── types/                # Shared TypeScript interfaces
│       ├── src/
│       │   ├── user.ts
│       │   ├── event.ts
│       │   └── booking.ts
│       └── package.json
├── turbo.json
└── package.json
```

---

## Database Schema (Prisma)

```prisma
enum Role {
  USER
  ADMIN
}

enum EventCategory {
  CONCERT
  CONFERENCE
  SPORTS
  THEATRE
}

enum BookingStatus {
  CONFIRMED
  CANCELLED
}

model User {
  id        String    @id @default(cuid())
  email     String    @unique
  password  String    // bcrypt hash
  name      String
  role      Role      @default(USER)
  bookings  Booking[]
  createdAt DateTime  @default(now())
}

model Event {
  id             String        @id @default(cuid())
  code           String        @unique
  name           String
  venue          String
  category       EventCategory
  dateTime       DateTime
  ticketPrice    Decimal       @db.Decimal(10, 2)
  seatsAvailable Int
  bookings       Booking[]
  createdAt      DateTime      @default(now())
  updatedAt      DateTime      @updatedAt
}

model Booking {
  id          String        @id @default(cuid())
  user        User          @relation(fields: [userId], references: [id])
  userId      String
  event       Event         @relation(fields: [eventId], references: [id])
  eventId     String
  tickets     Int
  totalPrice  Decimal       @db.Decimal(10, 2)  // price locked at booking time
  status      BookingStatus @default(CONFIRMED)
  bookedAt    DateTime      @default(now())
}
```

---

## API Contract

### Auth
| Method | Path | Auth | Body | Description |
|---|---|---|---|---|
| POST | `/api/auth/register` | — | `{ name, email, password }` | Register user |
| POST | `/api/auth/login` | — | `{ email, password }` | Returns JWT |

### Events
| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/api/events` | Required | List all upcoming events |
| GET | `/api/events/search` | Required | Search by `name`, `venue`, `category`, `dateFrom`, `dateTo`, `priceMin`, `priceMax` (query params) |
| POST | `/api/events` | Admin | Create event |
| PUT | `/api/events/:id` | Admin | Update event |
| DELETE | `/api/events/:id` | Admin | Delete event |
| POST | `/api/events/:id/add-seats` | Admin | `{ seats: number }` |

### Bookings
| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/api/events/:id/book` | Required | `{ tickets: number }` |
| GET | `/api/bookings/me` | Required | Current user's bookings |
| POST | `/api/bookings/:id/cancel` | Required | Cancel own booking |

### Response shape (all endpoints)
```ts
// Success
{ data: T, message?: string }

// Error
{ error: string, details?: unknown }
```

---

## Business Rules

1. **Unique event code** — reject create/update if code already exists on another event.
2. **Ticket count** — must be integer ≥ 1 and ≤ `seatsAvailable`; reject otherwise without changing seats.
3. **No past events** — bookings are rejected if `event.dateTime` ≤ `now()`.
4. **Booking record** — stores user, event, ticket count, total price (locked at booking time), timestamp, status.
5. **Cancellation** — only the booking owner can cancel; only before event starts; sets status to `CANCELLED` and returns seats; double-cancel rejected.

---

## Shared Types Package (`packages/types`)

```ts
// event.ts
export type EventCategory = 'CONCERT' | 'CONFERENCE' | 'SPORTS' | 'THEATRE'

export interface Event {
  id: string
  code: string
  name: string
  venue: string
  category: EventCategory
  dateTime: string   // ISO string
  ticketPrice: string
  seatsAvailable: number
}

// booking.ts
export type BookingStatus = 'CONFIRMED' | 'CANCELLED'

export interface Booking {
  id: string
  eventId: string
  event: Event
  tickets: number
  totalPrice: string
  status: BookingStatus
  bookedAt: string
}

// user.ts
export interface User {
  id: string
  name: string
  email: string
  role: 'USER' | 'ADMIN'
}

export interface AuthResponse {
  token: string
  user: User
}
```

---

## Admin Seeding

`apps/api/prisma/seed.ts` creates one admin user on first run:

```
email: admin@kata.dev
password: Admin1234!
role: ADMIN
```

Run via `bun run db:seed`.

---

## Testing Strategy

### Backend (TDD — Red → Green → Refactor)

Each feature cycle:
1. Write failing test against the service/route
2. Implement minimum code to pass
3. Refactor

Coverage targets:
- `services/` — unit tests (mock Prisma with `jest.mock`)
- `routes/` — integration tests via Supertest against a test DB

Test files mirror `src/`:
```
tests/
  auth.test.ts       # register, login, duplicate email
  events.test.ts     # CRUD, search, seat management, business rule violations
  bookings.test.ts   # book, cancel, edge cases (past event, overbooking, double-cancel)
```

### Frontend

- Vitest + React Testing Library for component logic
- Focus on forms (validation, submission) and state (booking flow)

---

## Turborepo Pipeline (`turbo.json`)

```json
{
  "pipeline": {
    "build": { "dependsOn": ["^build"], "outputs": [".next/**", "dist/**"] },
    "dev":   { "cache": false, "persistent": true },
    "test":  { "dependsOn": ["^build"] },
    "lint":  {}
  }
}
```

---

## Bun Scripts (root `package.json`)

```json
{
  "scripts": {
    "dev":        "turbo run dev",
    "build":      "turbo run build",
    "test":       "turbo run test",
    "lint":       "turbo run lint",
    "db:migrate": "bun --cwd apps/api prisma migrate dev",
    "db:seed":    "bun --cwd apps/api prisma db seed",
    "db:studio":  "bun --cwd apps/api prisma studio"
  }
}
```

---

## Implementation Phases

Each feature below is independently buildable and shippable. Backend features follow TDD (write tests first).

---

### Phase 1 — Scaffold

| # | Feature | Description |
|---|---|---|
| S1 | Turborepo + Bun workspace | Root `package.json`, `turbo.json`, workspace config |
| S2 | `packages/types` | Shared TS interfaces for User, Event, Booking |
| S3 | `apps/api` boilerplate | Express + TypeScript, folder structure, error handler middleware |
| S4 | Prisma setup | Schema, local DB connection, initial migration |
| S5 | Admin seed | `prisma/seed.ts` creates `admin@kata.dev` with role ADMIN |
| S6 | `apps/web` boilerplate | Next.js 15, Tailwind, shadcn/ui init, color palette wired in |

---

### Phase 2 — Backend Auth

| # | Feature | Endpoints | Tests |
|---|---|---|---|
| A1 | Register | `POST /api/auth/register` | duplicate email, missing fields, password hashed |
| A2 | Login + JWT | `POST /api/auth/login` | wrong password, unknown email, token returned |
| A3 | Auth middleware | — | rejects missing/invalid/expired token, attaches user to request |
| A4 | Role middleware | — | rejects non-admin on admin-only routes |

---

### Phase 3 — Backend Events

| # | Feature | Endpoints | Tests |
|---|---|---|---|
| E1 | List upcoming events | `GET /api/events` | only future events returned, sorted by date |
| E2 | Create event (admin) | `POST /api/events` | duplicate code rejected, all fields validated |
| E3 | Update event (admin) | `PUT /api/events/:id` | code uniqueness still enforced on update |
| E4 | Delete event (admin) | `DELETE /api/events/:id` | 404 on unknown id |
| E5 | Search events | `GET /api/events/search` | each filter param tested independently + combined |
| E6 | Add seats (admin) | `POST /api/events/:id/add-seats` | negative/zero seats rejected |

---

### Phase 4 — Backend Bookings

| # | Feature | Endpoints | Tests |
|---|---|---|---|
| B1 | Book tickets | `POST /api/events/:id/book` | past event blocked, overbooking blocked, seats decremented, price locked |
| B2 | My bookings | `GET /api/bookings/me` | only caller's bookings returned |
| B3 | Cancel booking | `POST /api/bookings/:id/cancel` | only owner can cancel, only before event, seats restored, double-cancel blocked |

---

### Phase 5 — Frontend Auth

| # | Feature | Description |
|---|---|---|
| FA1 | Auth context + token storage | JWT stored in `localStorage`, decoded for role, global auth state |
| FA2 | Register page | Form with name, email, password; redirects to events on success |
| FA3 | Login page | Form with email, password; redirects to events on success |
| FA4 | Protected routes | Redirect unauthenticated users to `/login` |

---

### Phase 6 — Frontend Events

| # | Feature | Description |
|---|---|---|
| FE1 | Events listing page | Cards grid of upcoming events, sold-out + started states shown |
| FE2 | Search & filter bar | Inputs for name, venue, category, date range, price range; calls `GET /api/events/search` on submit |
| FE3 | Book modal | Ticket count picker; disabled when sold out or event started; submits booking |

---

### Phase 7 — Frontend Bookings

| # | Feature | Description |
|---|---|---|
| FB1 | My Bookings page | Lists user's bookings with event details, status badge |
| FB2 | Cancel button | Visible only on cancellable bookings; confirms before calling cancel endpoint |

---

### Phase 8 — Frontend Admin

| # | Feature | Description |
|---|---|---|
| ADM1 | Admin layout + guard | Admin-only section; non-admins redirected away |
| ADM2 | Create event form | All event fields; unique code validated on submit |
| ADM3 | Edit event form | Pre-populated from existing event data |
| ADM4 | Delete event | Confirm dialog before deletion |
| ADM5 | Add seats form | Input for seat count on existing event |

---

### Phase 9 — Polish

| # | Feature | Description |
|---|---|---|
| P1 | Loading states | Skeletons / spinners on all async operations |
| P2 | Error handling | Toast notifications for API errors; error boundaries for page crashes |
| P3 | Client-side validation | Forms mirror server business rules (no round-trip needed for obvious errors) |
| P4 | Responsive layout | Mobile-first pass on all pages |
| P5 | Test coverage pass | Confirm all backend edge cases covered; fill gaps |
