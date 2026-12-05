# KFUPM Mall Hub

**Mall activities, vendor information, and services in one place.**

KFUPM Mall Hub is a web application for students and faculty visiting the KFUPM Mall. It brings mall announcements, student club events, vendor offers, and the match schedule for the mall's central screen into one searchable feed. It also connects visitors with selected mall services: restaurant pickup orders, barbershop appointments, and laundry pickup requests, each with status tracking.

Vendor representatives keep their business information, offerings, and offers up to date and manage incoming requests. Mall administrators manage vendors, publish official content and match schedules, and review club event submissions.

> **Course:** SWE 363 – Web Engineering, Section 02 · **Team 8** · King Fahd University of Petroleum & Minerals
> **Phase 4:** Front-end prototype (React) with mock data stored in the browser.
> **Phase 5:** Back-end REST API with Node.js, Express and MongoDB in [`server/`](./server) — see [Back-end API (Phase 5)](#back-end-api-phase-5).

- **Live website:** [Open KFUPM Mall Hub](https://subtle-profiterole-05f7df.netlify.app)
- **Figma wireframe reference:** [View all 29 reference screens](https://www.figma.com/design/LXZZ5UKtUAEnlxZKBj4dk6/KFUPM-Mall-Hub?node-id=0-1) (exported screens are also in [`design/screens`](./design/screens))

The Figma file contains static desktop wireframes covering the main application flows. The Phase 4 React implementation develops this reference with updated KFUPM-inspired green styling and responsive layouts.

---

## Table of contents

- [Features](#features)
- [Tech stack](#tech-stack)
- [Getting started](#getting-started)
- [Usage](#usage)
- [Back-end API (Phase 5)](#back-end-api-phase-5)
- [Project structure](#project-structure)
- [Team](#team)
- [Contributing workflow](#contributing-workflow)
- [AI usage](#ai-usage)

---

## Features

| User | What they can do |
|---|---|
| **Guest** | Browse the mall feed, search the vendor directory, view vendor profiles |
| **Mall visitor** | Everything a guest can do, plus place restaurant pickup orders, book barber appointments, request laundry pickup, and track requests in My Requests |
| **Club representative** | Submit club events for administrator review and track their status |
| **Vendor representative** | Manage the business profile, open/closed status, offerings, offers, and customer requests |
| **Mall administrator** | Manage vendor accounts and categories, publish announcements and match schedules, assign club permissions, review club events, moderate offers |

The app has 23 screens (S01–S23), matching the wireframes from Phase 3. Open `/screens` in the running app to see all of them with direct links.

## Tech stack

| Tool | Purpose |
|---|---|
| [React 19](https://react.dev/) | UI library |
| [Vite](https://vite.dev/) | Development server and build tool |
| [React Router](https://reactrouter.com/) | Page routing |
| Plain CSS with CSS variables | Styling and responsive layout (class names match the Figma reference) |
| [ESLint](https://eslint.org/) | Code linting |
| [Node.js](https://nodejs.org/) + [Express 5](https://expressjs.com/) | Back-end REST API (`server/`) |
| [MongoDB](https://www.mongodb.com/) (Atlas) + [Mongoose](https://mongoosejs.com/) | Database and schemas |
| [JSON Web Tokens](https://github.com/auth0/node-jsonwebtoken) + [bcrypt](https://github.com/dcodeIO/bcrypt.js) | Login tokens and password hashing |
| [Zod](https://zod.dev/) | Request validation |
| [Vitest](https://vitest.dev/) + [Supertest](https://github.com/ladjs/supertest) | Front-end and API tests |

## Getting started

### Prerequisites

- [Node.js](https://nodejs.org/) 20.19+, 22.12+, or 24+ (includes npm; required by the installed test dependencies)
- Git

### Installation

```bash
# 1. Clone the repository
git clone https://github.com/AbdulrahmanSal/swe363-sec2-team8-phase4.git
cd swe363-sec2-team8-phase4

# 2. Install dependencies
npm install

# 3. (Optional) Create your local environment file
cp .env.example .env

# 4. Start the development server
npm run dev
```

Then open the URL Vite prints (usually http://localhost:5173).

### Environment variables

Phase 4 runs entirely on mock data, so no variables are required. `.env.example` lists the variables the app will use later. Copy it to `.env` and fill in your own values; `.env` is ignored by Git and must never be committed.

### Available scripts

| Command | What it does |
|---|---|
| `npm run dev` | Starts the development server with hot reload |
| `npm run build` | Builds the production version into `dist/` |
| `npm run preview` | Serves the production build locally |
| `npm run lint` | Checks the code with ESLint |
| `npm test` | Runs admin, combined-app, and service-request tests with Vitest |

## Usage

### Demo accounts

All accounts are fictional. The password for every account is `Demo1234`.

| Role | Email | Try this |
|---|---|---|
| Visitor | `visitor@demo.test` | Feed, directory, ordering, booking, laundry, My Requests |
| Visitor + club rep. | `club@demo.test` | Club event submission and tracking |
| Vendor (restaurant) | `v1@demo.test` | Dashboard, requests, profile, offerings, offers |
| Vendor (barber / laundry / store) | `v3@demo.test` / `v4@demo.test` / `v5@demo.test` | Type-specific vendor features |
| Administrator | `admin@demo.test` | All administration screens |

### Example walkthrough: restaurant order

1. Log in as the visitor and open **Directory → Campus Bites → Start pickup order**.
2. Add items, select **Review order**, then **Submit order**.
3. Log in as `v1@demo.test`, open **Requests**, open the order and select **Accept request**, then **Mark Ready for pickup**.
4. Log back in as the visitor and open **My Requests** to see the updated status.

### Public and account walkthroughs

1. Open the feed as a guest. Try each content chip and open a detail modal. Scheduled announcements, scheduled/expired offers and unapproved events must stay hidden.
2. Open **Vendor directory**, search `CAMPUS`, then choose **Restaurants**. Only Campus Bites should remain. Search an unknown name, then choose **Clear filters**.
3. Open each active vendor. Restaurant, barber and laundry profiles have their own service action; the store has no purchase action. Fresh orange juice is labelled unavailable.
4. Open **Login / Sign up → Sign up**. Try a duplicate email, a short password, and mismatched passwords. Correct the inputs and create a visitor account, then return to Login.
5. Sign in as a visitor, open **Account profile**, change the name, then try an invalid current password. Enter a valid new password and save. Email, role and club permission cannot be edited here.
6. Use the labelled **Demo account** selector to switch between visitor, club representative, vendor and admin accounts. Menus must follow the account, including when opening a different role's URL. Use **Reset demo** to restore sample records.

### Other team flows to verify after integration

- **Barber:** visitor → Campus Barber → Book appointment → choose service/date/slot → review/submit → vendor accepts → visitor sees the status. Try a reserved slot and rescheduling.
- **Laundry:** visitor → Fresh Laundry → request pickup → choose service, future time and location → submit → vendor confirms a pickup time → progress through completion.
- **Club event:** club representative submits a future event → administrator reviews/approves → visitor sees it on the feed. Test rejection with a reason and permission revocation.
- **Offers:** vendor creates an active offer → visitor sees it → administrator removes it with a reason → it disappears publicly and the vendor sees the reason.
- **Vendor account:** administrator creates a pending vendor → approves it → vendor can log in. Suspension blocks access and new requests while preserving history.

### Shared components

Open `/components` for live examples. Import individual components from `src/components/common/` or use its `index.js` barrel.

```jsx
import { FormField, ConfirmDialog, DataTable, useToast } from './components/common/index.js'
// FormField: label, name, value, onChange, error, help; as="select" / "textarea".
// ConfirmDialog: open, title, message, requireReason, onConfirm(reason), onClose.
// Return {ok:false, errors} from onConfirm to keep it open with errors.
// DataTable: columns [{key, label, render: row => ...}], rows, rowKey="id".
// useToast() returns a function: toast('Changes saved.'). ToastProvider is already mounted.
```

`Modal` accepts `open`, `title`, `onClose`, `actions`, and children. It traps focus, supports Escape/backdrop dismissal and restores prior focus. `SuccessModal` accepts `detailsTo` or `onViewDetails`. `PageHeader` accepts `id`, `screenName`, `title`, `subtitle`, and `actions`. Filters, badges and empty/error states are shown in the demo.

### Validation

```bash
npm run lint
npm run build
npm test                                  # admin + combined-app + service tests (Vitest)
node scripts/verify-public-content.mjs
```

The resubmission adds tests using the actual App, authentication/data providers, and admin adapter together: restaurant order progress, offering changes with preserved historical prices, club submission and admin approval, private-request access restrictions, and laundry scheduling. Request-service tests also cover held barber slots, reschedule conflicts, unavailable businesses, business-type validation and malformed dates.

The public/account screens were also checked with DOM interaction tests for login, signup, profile, route restrictions, directory filters, feed details and all vendor types. These checks do not verify visual layout. Before submission, test all merged screens in a real browser at 375, 768 and 1440 px, using keyboard navigation and checking modal focus. Confirm that every placeholder screen has been replaced with its owner's implementation.

### Deployment

After all team work is merged, connect the GitHub repository to Netlify, choose the final submission branch, set the build command to `npm run build` and publish directory to `dist`. `netlify.toml` supplies these settings and the single-page-app fallback. Alternatively build locally and drag the **contents of `dist`** into Netlify Drop. `public/_redirects` is copied to the build so refreshing a route such as `/vendor/offers` serves the React app.

Test the live homepage and a direct deep link in a separate browser session. Add the actual live URL and view-only Figma URL at the top of this README. A design reference link is still required even when a separate high-fidelity UI design is skipped.

## Back-end API (Phase 5)

The back-end lives in [`server/`](./server): a REST API built with **Node.js + Express 5**, storing data in **MongoDB** (Atlas or local) through **Mongoose**. It has its own `package.json`, so it is installed and run separately from the React app.

### Back-end setup

**Prerequisites:** Node.js 20.19+ (22 LTS recommended) and a MongoDB database — a free [MongoDB Atlas](https://www.mongodb.com/resources/products/platform/mongodb-atlas-tutorial) cluster or a local `mongod`.

```bash
# 1. From the repository root, install the back-end dependencies
cd server
npm install

# 2. Create your environment file and fill in the values (see the table below)
cp .env.example .env

# 3. Load the Phase 4 demo data into your database (deletes existing data in these collections)
npm run seed

# 4. Start the API (restarts on file changes)
npm run dev
```

The API runs on `http://localhost:5000/api`. Check it with `curl http://localhost:5000/api/health`, which answers `{"status":"ok","database":"connected"}`.

**Atlas checklist:** create a database user, add your IP under *Network Access*, then copy the connection string from *Connect → Drivers* and add the database name before the `?` (for example `.../kfupm-mall?retryWrites=true&w=majority`).

> Deploy the API from the **whole repository** (with `server` as the working directory): it imports the shared status and booking rules from `src/utils/`, so the front end and the API always follow the same rules.

### Back-end environment variables

All variables go in `server/.env`, which Git ignores. **Never commit `.env` or paste the connection string or secret into chats, AI tools or screenshots.**

| Variable | Required | Example | Purpose |
|---|---|---|---|
| `MONGODB_URI` | Yes | `mongodb+srv://<user>:<password>@<cluster>/kfupm-mall?retryWrites=true&w=majority` | MongoDB connection string |
| `JWT_SECRET` | Yes | output of `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` | Signs login tokens (at least 32 characters in production) |
| `JWT_EXPIRES_IN` | No | `1d` (default) | How long a login token stays valid |
| `PORT` | No | `5000` (default) | Port the API listens on |
| `CLIENT_ORIGIN` | No | `http://localhost:5173` (default) | Front-end URL(s) allowed by CORS, comma-separated |
| `NODE_ENV` | No | `development` (default) / `production` | Logging style; `npm run seed` refuses to run in production without `--force` |
| `BCRYPT_ROUNDS` | No | `10` (default) | Password hashing cost |

The front end reads the API address from `VITE_API_URL` in the root `.env` (see the root `.env.example`).

### Phase 5 deployment

Deploy after the public API, front-end integration and teammates’ API branches are merged into the intended submission branch. Use a dedicated Atlas database for the course demo.

1. In [Render](https://render.com/docs/deploy-node-express-app), create a free **Web Service** linked to this GitHub repository and the submission branch. Keep **Root Directory** blank so the build can access both `src/` and `server/`. Set **Build Command** to `npm ci --prefix server` and **Start Command** to `npm start --prefix server`. Choose Node 22 or newer and configure the health check path as `/api/health`.
2. Set `NODE_ENV=production`, `MONGODB_URI`, `JWT_SECRET` and `CLIENT_ORIGIN` in Render. Use the full Netlify origin for `CLIENT_ORIGIN`, like `https://your-site.netlify.app`, without a trailing slash. Use the service’s [outbound IP ranges](https://render.com/docs/outbound-ip-addresses) in the [Atlas IP access list](https://www.mongodb.com/docs/atlas/security/add-ip-address-to-list/) and add your own IP for local seeding.
3. Point a local `server/.env` at the dedicated demo database. From the repository root run `npm ci --prefix server` and then `npm run seed --prefix server` once. Seeding replaces the demo collections, including accounts and requests. See the login page for the seeded demo accounts.
4. Make sure the Render host returns `200` from `/api/health`. In Netlify, configure [a build environment variable](https://docs.netlify.com/build/configure-builds/environment-variables/) named `VITE_API_URL` set to `https://<render-service>.onrender.com/api`. Deploy the same branch using `npm run build` and `dist` as already configured by `netlify.toml`.
5. Verify live guest access to the feed and directory, test a demo login, and refresh both a vendor profile URL and `/profile`. Check one request from each public endpoint. Record the deployed API base URL and final Netlify URL in this README after the live checks succeed.

For a local integration check, start the API with `npm run dev --prefix server` and run `npm run dev` from the repository root in a second terminal. React defaults to `http://localhost:5000/api`. The client and hook live in `src/api/client.js` and `src/hooks/useApi.js`. The session is loaded from `GET /api/auth/me` when a token is present. The public feed, directory and vendor profile are open to guests.

**Public Postman requests:** Import `docs/postman/KFUPM-Mall-Hub-Public.postman_collection.json`. Use the directory response to set `vendorId`, then run **Get vendor profile**. After the shared collection lands, copy the `Public` folder into it and keep the `vendorId` collection variable.

### Back-end scripts (run inside `server/`)

| Command | What it does |
|---|---|
| `npm run dev` | Starts the API and restarts it when a file changes |
| `npm start` | Starts the API (production) |
| `npm run seed` | Resets the database to the Phase 4 demo data (same accounts, password `Demo1234`) |
| `npm test` | Runs the unit and API tests. API tests use an in-memory MongoDB that is downloaded on the first run (about 100 MB); set `MONGODB_TEST_URI=mongodb://127.0.0.1:27017` to use a local server instead. Your real `MONGODB_URI` is never touched |

### Back-end structure

```
server/
├── src/
│   ├── config/        # env.js (reads .env once), db.js (MongoDB connection)
│   ├── models/        # Mongoose schemas, one file per collection; index.js exports them all
│   ├── validators/    # Zod schemas for request bodies, params and queries
│   ├── middleware/    # auth.js (requireAuth, requireRole, requireClubRep), validate.js, errorHandler.js
│   ├── services/      # Business logic (request.service.js)
│   ├── controllers/   # Thin HTTP handlers: read req.valid, call a service, send JSON
│   ├── routes/        # One router per area; routes/index.js mounts them under /api
│   ├── shared/        # rules.js: re-exports the Phase 4 rules from src/utils/ (single source of truth)
│   ├── seed/          # Demo data loader (npm run seed)
│   ├── utils/         # AppError, JWT helpers
│   ├── app.js         # Builds the Express app (used by server.js and the tests)
│   └── server.js      # Entry point: check env, connect to MongoDB, listen
├── tests/             # unit/ (no database) and api/ (supertest + in-memory MongoDB)
├── .env.example
└── package.json
```

**Data model.** One collection per Phase 4 record type: `users`, `vendors`, `categories`, `offerings`, `offers`, `announcements`, `matches`, `events`, `activities`, `requests` and `counters`. Field names match the shapes documented at the top of `src/data/mockData.js`, with these differences:

- `id` is the MongoDB id (a 24-character string). References such as `vendorId`, `visitorId`, `categoryId` and `submittedBy` hold these ids.
- Passwords are stored only as a bcrypt `passwordHash`, which never appears in responses.
- Requests keep their readable number in `code` (`ORD-1001`, `APT-1009`, ...) and restaurant items use `offeringId` instead of `id`.
- All three request types share the `requests` collection (Mongoose discriminators on `type`). A unique index stops two live bookings for the same barber slot, even if both arrive at the same moment.

### Conventions for every endpoint

- **Base URL:** `http://localhost:5000/api`. Bodies are JSON (`Content-Type: application/json`, max 100 KB).
- **Authentication:** log in, then send the token on every protected request as `Authorization: Bearer <token>`.
- **Dates** are ISO 8601 strings in UTC (`2026-12-06T11:00:00.000Z`), the same format as Phase 4. The front end shows them in Riyadh time.
- **Errors** always have this shape. `fields` appears when specific inputs are wrong; its keys match the form field names, like the Phase 4 `errors` objects:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Some fields are missing or not valid.",
    "fields": { "email": "Enter a valid email address, for example name@kfupm.edu.sa." }
  }
}
```

| Status | `code` | When |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Missing or invalid input, malformed JSON or id |
| 401 | `UNAUTHORIZED` / `INVALID_CREDENTIALS` | No token, expired or invalid token, wrong email or password |
| 403 | `FORBIDDEN` | Logged in, but the role is not allowed, or the vendor's business is not active |
| 404 | `NOT_FOUND` | Unknown route or record, or a record that belongs to someone else |
| 409 | `CONFLICT` | Duplicate value (email already registered, slot already booked) or a record changed by someone else at the same moment |
| 413 | `PAYLOAD_TOO_LARGE` | Body over 100 KB |
| 422 | `RULE_VIOLATION` | Valid input that a business rule refuses (vendor closed, item unavailable, status cannot change) |
| 429 | `TOO_MANY_REQUESTS` | More than 20 login/register attempts in 15 minutes from one IP |
| 500 | `INTERNAL_ERROR` | Unexpected server error (details only in the server log) |

### API reference

| Method | Path | Who | Description |
|---|---|---|---|
| GET | `/health` | Anyone | API and database status |
| GET | `/categories` | Anyone | Directory categories sorted by name |
| GET | `/vendors` | Anyone | List active businesses by name, category or type |
| GET | `/vendors/:id` | Anyone | Active business, visible offerings and current offers |
| GET | `/feed` | Anyone | Visible mall content, newest first |
| POST | `/auth/register` | Guest | Create a visitor account |
| POST | `/auth/login` | Guest | Log in and get a token |
| GET | `/auth/me` | Logged in | Current user (and business for vendors) |
| PATCH | `/auth/me` | Logged in | Change display name |
| PATCH | `/auth/me/password` | Logged in | Change password |
| POST | `/requests/orders` | Visitor | Place a restaurant pickup order |
| POST | `/requests/appointments` | Visitor | Book a barber appointment |
| POST | `/requests/laundry` | Visitor | Request a laundry pickup |
| GET | `/requests/barber-slots` | Logged in | A barbershop's slots for one day |
| GET | `/requests` | Logged in | List requests (own / business's / all for admins) |
| GET | `/requests/:id` | Logged in | One request, by id or code |
| PATCH | `/requests/:id/status` | Visitor, vendor | Cancel, accept, reject, advance |
| PATCH | `/requests/:id/reschedule` | Visitor | Move a barber appointment |
| POST | `/events` | Club representative | Submit a club event for admin review |
| GET | `/events/mine` | Visitor | My event submissions with status and reason |
| PATCH | `/events/:id` | Club representative | Edit my event while it is pending |
| DELETE | `/events/:id` | Visitor | Withdraw my event while it is pending |
| GET | `/vendor/profile` | Vendor | My business with its category name |
| PATCH | `/vendor/profile` | Vendor | Edit my business details and weekly hours |
| PATCH | `/vendor/status` | Vendor | Open or close my business for new requests |
| GET | `/vendor/dashboard` | Vendor | Request counts by group and the 5 newest requests |
| GET | `/vendor/offerings` | Vendor | My offerings (menu items or services) |
| POST | `/vendor/offerings` | Vendor | Add an offering |
| PATCH | `/vendor/offerings/:id` | Vendor | Edit an offering or switch its availability |
| DELETE | `/vendor/offerings/:id` | Vendor | Remove an offering (soft remove) |
| GET | `/vendor/offers` | Vendor | My offers with their state |
| POST | `/vendor/offers` | Vendor | Create an offer |
| PATCH | `/vendor/offers/:id` | Vendor | Edit an offer (not once removed) |
| DELETE | `/vendor/offers/:id` | Vendor | Remove my offer |
| GET | `/admin/categories` | Admin | Categories with vendor counts |
| POST | `/admin/categories` | Admin | Add a category (unique name, ignoring case) |
| PATCH | `/admin/categories/:id` | Admin | Rename a category |
| DELETE | `/admin/categories/:id` | Admin | Delete a category no vendor uses |

#### `GET /api/categories`

Returns category IDs and names in alphabetical order. Use the IDs as directory filters.

```bash
curl http://localhost:5000/api/categories
```

```json
{"categories":[{"id":"6752a1f0c2a4b9e1d0a1b201","name":"Restaurants"}]}
```

#### `GET /api/vendors`

Lists active accounts in alphabetical order, including businesses marked closed. Optional filters combine: `search` is a case-insensitive literal substring of the name, `categoryId` is a category's MongoDB ID, and `type` is `restaurant`, `barber`, `laundry` or `store`. Invalid filters return `400`. Vendor entries include their public profile fields and `categoryName`.

```bash
curl 'http://localhost:5000/api/vendors?search=campus&categoryId=6752a1f0c2a4b9e1d0a1b201&type=restaurant'
```

Excerpt of a `200` response:

```json
{"vendors":[{"id":"6752a1f0c2a4b9e1d0a1b202","name":"Campus Bites","type":"restaurant","categoryId":"6752a1f0c2a4b9e1d0a1b201","categoryName":"Restaurants","accountStatus":"active","isOpen":true}]}
```

#### `GET /api/vendors/:id`

Returns an active business with its category, contact information and weekly hours. Its offerings include unavailable items with `available: false`. Removed offerings and offers are omitted. Offers are visible from their start time up to their end time, excluding the end time. An invalid ID returns `400`. A missing or inactive business returns `404`.

```bash
curl http://localhost:5000/api/vendors/6752a1f0c2a4b9e1d0a1b202
```

Excerpt of a `200` response:

```json
{
  "vendor": {"id":"6752a1f0c2a4b9e1d0a1b202","name":"Campus Bites","categoryName":"Restaurants","isOpen":true},
  "offerings": [{"id":"6752a1f0c2a4b9e1d0a1b203","name":"Chicken sandwich","price":15,"available":false}],
  "offers": []
}
```

#### `GET /api/feed`

Filters by `kind=all|announcements|events|offers|matches` (default `all`). Returns published announcements, published screenings that have yet to start, approved events that have yet to end, and active offers from active businesses. Removed records are excluded. Items sort newest first by `date`, which is the publication time for announcements and the start time for other items. Timed items include `start` and, where applicable, `end`. Events include `club` and `location`. Offers include `vendorId` and `vendorName`.

```bash
curl 'http://localhost:5000/api/feed?kind=announcements'
```

```json
{"items":[{"id":"6752a1f0c2a4b9e1d0a1b204","kind":"announcements","title":"Mall hours","text":"The food court opens at 10 a.m.","date":"2026-12-06T07:00:00.000Z"}]}
```

#### `POST /api/auth/register`

Creates a **visitor** account (vendor and admin accounts are created by an administrator, never here; a `role` in the body is ignored). Rules: name required (max 80), valid email not already registered, password of 8–72 characters with at least one letter and one number, `confirm` equal to `password`.

```bash
curl -X POST http://localhost:5000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name":"Omar Saleh","email":"omar@kfupm.edu.sa","password":"Secret123","confirm":"Secret123"}'
```

`201 Created`

```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": { "id": "6752a1f0c2a4b9e1d0a1b2c3", "name": "Omar Saleh", "email": "omar@kfupm.edu.sa", "role": "visitor", "club": "", "createdAt": "2026-12-05T10:00:00.000Z", "updatedAt": "2026-12-05T10:00:00.000Z" }
}
```

Errors: `400` with `fields` (`name`, `email`, `password`, `confirm`), `409` when the email exists.

#### `POST /api/auth/login`

```bash
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"v3@demo.test","password":"Demo1234"}'
```

`200 OK` — vendor representatives also get their business:

```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": "6752a1f0c2a4b9e1d0a1b2d1", "name": "Campus Barber Representative", "email": "v3@demo.test",
    "role": "vendor", "club": "", "vendorId": "6752a1f0c2a4b9e1d0a1b2c7",
    "vendor": { "id": "6752a1f0c2a4b9e1d0a1b2c7", "name": "Campus Barber", "type": "barber", "accountStatus": "active" }
  }
}
```

Errors: `401` `"The email or password is incorrect."` (same message for an unknown email, so accounts cannot be discovered); `403` when the vendor's business is pending, suspended or archived.

#### `GET /api/auth/me` · `PATCH /api/auth/me` · `PATCH /api/auth/me/password`

```bash
curl http://localhost:5000/api/auth/me -H "Authorization: Bearer <token>"
# → 200 { "user": { ... } }

curl -X PATCH http://localhost:5000/api/auth/me -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" -d '{"name":"Ahmed O."}'
# → 200 { "user": { ..., "name": "Ahmed O." } }   (email, role and club cannot be changed here)

curl -X PATCH http://localhost:5000/api/auth/me/password -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" -d '{"current":"Demo1234","password":"NewPass123","confirm":"NewPass123"}'
# → 200 { "message": "Password changed." }   400 with fields.current if the current password is wrong
```

A vendor whose business gets suspended is refused (`403`) on the next request, even with a valid token.

#### Request objects

Every request endpoint returns requests in this shape (the Phase 4 fields plus `code`, `vendor`, `visitor` and `actions`). `actions` lists what the current user can do now, computed by `getActions()` from `src/utils/requestStatus.js`, so the front end can draw the buttons from it.

```json
{
  "id": "6752a1f0c2a4b9e1d0a1b2e9",
  "code": "APT-1008",
  "type": "barber",
  "status": "Pending",
  "vendorId": "6752a1f0c2a4b9e1d0a1b2c7",
  "vendor": { "id": "6752a1f0c2a4b9e1d0a1b2c7", "name": "Campus Barber", "type": "barber", "location": "First floor, Shop 21" },
  "visitorId": "6752a1f0c2a4b9e1d0a1b2c0",
  "visitor": { "id": "6752a1f0c2a4b9e1d0a1b2c0", "name": "Ahmed Al Omar" },
  "serviceId": "6752a1f0c2a4b9e1d0a1b2d8",
  "serviceName": "Haircut",
  "price": 30,
  "slot": "2026-12-06T12:00:00.000Z",
  "history": [{ "status": "Pending", "at": "2026-12-05T10:15:00.000Z", "by": "Ahmed Al Omar", "reason": "" }],
  "createdAt": "2026-12-05T10:15:00.000Z",
  "updatedAt": "2026-12-05T10:15:00.000Z",
  "actions": [
    { "action": "reschedule", "label": "Reschedule", "kind": "primary", "needsReason": false, "needsTime": false, "disabled": false },
    { "action": "cancel", "label": "Cancel request", "kind": "danger", "needsReason": false, "needsTime": false, "disabled": false }
  ]
}
```

Type-specific fields: **restaurant** `items: [{ offeringId, name, price, qty }]`, `total` · **barber** `serviceId`, `serviceName`, `price`, `slot` · **laundry** `serviceId`, `serviceName`, `pickupLocation`, `preferredAt`, `confirmedAt` (set by the vendor), `notes`.

#### `POST /api/requests/orders` (visitor)

Send only menu item ids and quantities; names, prices and the total are taken from the database.

```bash
curl -X POST http://localhost:5000/api/requests/orders -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"vendorId":"<Campus Bites id>","items":[{"offeringId":"<Chicken sandwich id>","qty":2},{"offeringId":"<Veggie wrap id>","qty":1}]}'
```

`201 Created` → `{ "request": { "code": "ORD-1008", "type": "restaurant", "status": "Pending", "items": [{ "offeringId": "...", "name": "Chicken sandwich", "price": 15, "qty": 2 }, { "offeringId": "...", "name": "Veggie wrap", "price": 12, "qty": 1 }], "total": 42, ... } }`

Rules: 1–50 different items, each once, quantity 1–20. `422` if the business is not an active, open restaurant, or an item is removed, unavailable, from another vendor or has no price.

#### `GET /api/requests/barber-slots?vendorId=<id>&date=YYYY-MM-DD`

The day's 30-minute slots inside the barbershop's opening hours (dates are Riyadh dates). A slot is unavailable when it has passed or a Pending/Accepted appointment holds it.

```json
{
  "vendorId": "6752a1f0c2a4b9e1d0a1b2c7",
  "date": "2026-12-06",
  "unavailableReason": "",
  "slots": [
    { "slot": "2026-12-06T07:00:00.000Z", "available": true },
    { "slot": "2026-12-06T11:00:00.000Z", "available": false }
  ]
}
```

`unavailableReason` is non-empty when the shop is closed or inactive (booking will then be refused).

#### `POST /api/requests/appointments` (visitor)

```bash
curl -X POST http://localhost:5000/api/requests/appointments -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"vendorId":"<Campus Barber id>","serviceId":"<Haircut id>","slot":"2026-12-06T12:00:00.000Z"}'
```

`201 Created` → `{ "request": { "code": "APT-1008", "status": "Pending", "slot": "2026-12-06T12:00:00.000Z", ... } }`. The slot is held immediately. `422` with `fields.slot` if the time is outside opening hours, not on the 30-minute grid or in the past; `409` with `fields.slot` if someone else holds it.

#### `POST /api/requests/laundry` (visitor)

```bash
curl -X POST http://localhost:5000/api/requests/laundry -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"vendorId":"<Fresh Laundry id>","serviceId":"<Wash and fold id>","pickupLocation":"Building 22, reception","preferredAt":"2026-12-06T09:00:00.000Z","notes":"Two bags"}'
```

`201 Created` with `confirmedAt: null`. Rules: pickup location 1–120 characters, notes up to 300, preferred time in the future.

#### `GET /api/requests`

Visitors get their own requests, vendors their business's, administrators everyone's. Query parameters (all optional): `type` (`restaurant|barber|laundry`), `status` (e.g. `Pending`, `Ready for pickup`), `group` (`pending|active|completed|closed`), `page` (default 1), `limit` (1–100, default 20), and for admins `vendorId`. Newest first.

```bash
curl "http://localhost:5000/api/requests?group=active&limit=10" -H "Authorization: Bearer <token>"
```

```json
{
  "requests": [ { "code": "LAU-1004", "status": "Cleaning", "...": "..." }, { "code": "APT-1003", "status": "Accepted", "...": "..." } ],
  "page": 1,
  "limit": 10,
  "total": 2,
  "counts": { "pending": 1, "active": 2, "completed": 1, "closed": 0 }
}
```

`counts` feeds the dashboard counters (S09, S12) and ignores the `status`/`group` filters.

#### `GET /api/requests/:id`

`:id` is the MongoDB id or the code (`ORD-1001`, any letter case). Returns `{ "request": { ... } }`. Someone else's request answers `404`, so its existence is not revealed.

#### `PATCH /api/requests/:id/status` (visitor or vendor)

| `action` | Who | Effect | Extra fields |
|---|---|---|---|
| `cancel` | Visitor | → Cancelled (orders only while Pending; appointments before they start; laundry before collection) | — |
| `accept` | Vendor | Pending → Preparing / Accepted / Scheduled | `confirmedAt` (future ISO time) required for laundry |
| `reject` | Vendor | Pending → Rejected | `reason` required |
| `advance` | Vendor | Next status in the type's path (an appointment can be completed only after it starts) | — |
| `vendor-cancel` | Vendor | → Cancelled | `reason` required |

```bash
curl -X PATCH http://localhost:5000/api/requests/LAU-1005/status -H "Authorization: Bearer <vendor token>" \
  -H "Content-Type: application/json" -d '{"action":"accept","confirmedAt":"2026-12-06T13:30:00.000Z"}'
```

`200 OK` → `{ "request": { "code": "LAU-1005", "status": "Scheduled", "confirmedAt": "2026-12-06T13:30:00.000Z", "history": [..., { "status": "Scheduled", "by": "Fresh Laundry Representative", ... }] } }`

Status paths (from `src/utils/requestStatus.js`): restaurant Pending → Preparing → Ready for pickup → Completed; barber Pending → Accepted → Completed; laundry Pending → Scheduled → Collected → Cleaning → Ready → Completed. Completed, Rejected and Cancelled are final. `422` when the action is not allowed now (with `fields.reason` or `fields.confirmedAt` when one is missing); `409` if someone changed the request at the same moment; `403` for administrators (read-only).

#### `PATCH /api/requests/:id/reschedule` (visitor)

```bash
curl -X PATCH http://localhost:5000/api/requests/APT-1003/reschedule -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" -d '{"slot":"2026-12-06T14:00:00.000Z"}'
```

`200 OK`: the old slot is released, the new one held, the status returns to Pending and the history records `"Rescheduled from 6 Dec 2026, 14:00 to 6 Dec 2026, 17:00"`. Same slot errors as booking; `422` once the appointment has started or is final.

#### Club events: `POST /api/events` (club representative)

A club representative is a visitor whose account has a `club` (assigned by an administrator). The event is always for that club: a `club` or `status` sent in the body is ignored. It starts as `pending`; an administrator approves or rejects it through the admin API, and approved events appear in the public feed.

Rules (same messages as the Phase 4 form): title up to 100 characters, description up to 1000, location up to 120, start in the future, end after start.

```bash
curl -X POST http://localhost:5000/api/events -H "Authorization: Bearer <club rep token>" \
  -H "Content-Type: application/json" \
  -d '{"title":"Hackathon kickoff","description":"Team formation and talks.","location":"Central mall area","startAt":"2026-12-09T15:00:00.000Z","endAt":"2026-12-09T17:00:00.000Z"}'
```

`201 Created`

```json
{
  "event": {
    "id": "6752a1f0c2a4b9e1d0a1b3a1", "club": "Computing Club", "submittedBy": "6752a1f0c2a4b9e1d0a1b2c1",
    "title": "Hackathon kickoff", "description": "Team formation and talks.", "location": "Central mall area",
    "startAt": "2026-12-09T15:00:00.000Z", "endAt": "2026-12-09T17:00:00.000Z",
    "status": "pending", "rejectReason": "", "createdAt": "2026-12-05T16:00:00.000Z", "updatedAt": "2026-12-05T16:00:00.000Z"
  }
}
```

Errors: `403` without club representative permission; `400` with `fields` (`title`, `description`, `location`, `startAt`: "The event must start in the future.", `endAt`: "The end time must be after the start time.").

#### `GET /api/events/mine` (visitor)

Every event the user submitted, newest first: `{ "events": [ { ...event, "status": "rejected", "rejectReason": "Please choose a time within mall opening hours." } ] }`. Still works after the club permission is removed, so earlier submissions stay visible.

#### `PATCH /api/events/:id` · `DELETE /api/events/:id`

While an event is still `pending`, its representative can change any of `title`, `description`, `location`, `startAt`, `endAt` (send only the fields that change; the time rules are checked against the final values), or withdraw it.

```bash
curl -X PATCH http://localhost:5000/api/events/<event id> -H "Authorization: Bearer <club rep token>" \
  -H "Content-Type: application/json" -d '{"location":"Food court stage"}'
# → 200 { "event": { ..., "location": "Food court stage", "status": "pending" } }

curl -X DELETE http://localhost:5000/api/events/<event id> -H "Authorization: Bearer <token>"
# → 204 No Content
```

`422` once the event has been approved or rejected (also if the administrator reviews it at the same moment); `404` for someone else's event; `400` for an empty edit or a malformed id.

#### Vendor workspace: `/api/vendor/*` (vendor)

Everything a vendor representative does in their workspace (S12–S16). Only vendor accounts whose business is `active` get in (`403` otherwise), and every route works on **the signed-in vendor's own business**: an offering or offer of another business returns `404`, so a vendor can never read or change someone else's records. The business's requests are listed by `GET /api/requests` (S15) and changed by `PATCH /api/requests/:id/status`. Important changes are written to the activity log (`Business profile updated: Campus Bites`, `Offering removed: Veggie wrap`, ...).

**`GET /api/vendor/profile`** → `200 { "vendor": { ...business, "categoryName": "Restaurants" } }`

**`PATCH /api/vendor/profile`** — any of `name`, `description`, `location`, `email`, `phone` (empty, or `05` followed by 8 digits; spaces are removed) and `weeklyHours` (exactly 7 days, Sunday first, `HH:MM`, closing after opening unless `closed`). `categoryId` and `accountStatus` are refused with `400`: only an administrator changes them.

```bash
curl -X PATCH http://localhost:5000/api/vendor/profile -H "Authorization: Bearer <vendor token>" \
  -H "Content-Type: application/json" -d '{"location":"Ground floor, Shop 14","phone":"050 000 0099"}'
```

`200 OK`

```json
{
  "vendor": {
    "id": "6752a1f0c2a4b9e1d0a1b201", "name": "Campus Bites", "type": "restaurant",
    "categoryId": "6752a1f0c2a4b9e1d0a1b101", "categoryName": "Restaurants",
    "description": "Sandwiches, snacks, and drinks prepared for pickup.", "location": "Ground floor, Shop 14",
    "email": "bites@demo.test", "phone": "0500000099", "isOpen": true, "accountStatus": "active",
    "weeklyHours": [{ "day": "Sunday", "open": "10:00", "close": "22:00", "closed": false }, "... 6 more days"]
  }
}
```

Errors: `400` with the S13 messages in `fields` (`name`: "Business name is required.", `email`: "Enter a valid contact email.", `phone`: "Enter a valid phone number, for example 0500000012."). Hours problems use the key `hours-<index>` that the form shows beside that day, e.g. `"hours-1": "Monday: closing time must be after opening time."`.

**`PATCH /api/vendor/status`** — the open/closed switch. Closing pauses **new** orders, bookings and pickups (they get `422` "... is closed right now, so new requests are paused."); requests already placed keep moving.

```bash
curl -X PATCH http://localhost:5000/api/vendor/status -H "Authorization: Bearer <vendor token>" \
  -H "Content-Type: application/json" -d '{"isOpen":false}'
# → 200 { "vendor": { ..., "isOpen": false } }
```

**`GET /api/vendor/dashboard`** — request counters for my business, grouped with `statusGroup()` like the Phase 4 dashboard, and the 5 newest requests (same shape as `GET /api/requests`).

```json
{
  "vendor": { "id": "6752a1f0c2a4b9e1d0a1b201", "name": "Campus Bites", "type": "restaurant", "isOpen": true },
  "counts": { "pending": 1, "active": 1, "completed": 0, "closed": 0 },
  "recent": [{ "id": "...", "code": "ORD-1002", "status": "Ready for pickup", "total": 12, "visitor": { "id": "...", "name": "Sara Al Ali" }, "actions": [...] }, "... up to 5"]
}
```

**Offerings (S14):** `GET /api/vendor/offerings` (removed ones hidden), `POST /api/vendor/offerings`, `PATCH /api/vendor/offerings/:id` (any field; `{ "available": false }` is the availability switch), `DELETE /api/vendor/offerings/:id`. The price is required (`>= 0`, rounded to halalas) for restaurants and barbers and may be `null` ("price on request") for laundry and stores. DELETE is a **soft remove**: the record stays with `removed: true`, so past orders and bookings keep the name and price they copied.

```bash
curl -X POST http://localhost:5000/api/vendor/offerings -H "Authorization: Bearer <vendor token>" \
  -H "Content-Type: application/json" -d '{"name":"Mint tea","description":"Hot tea with fresh mint.","price":5}'
```

`201 Created`

```json
{
  "offering": {
    "id": "6752a1f0c2a4b9e1d0a1b3c4", "vendorId": "6752a1f0c2a4b9e1d0a1b201", "name": "Mint tea",
    "description": "Hot tea with fresh mint.", "price": 5, "available": true, "removed": false,
    "createdAt": "2026-12-05T16:00:00.000Z", "updatedAt": "2026-12-05T16:00:00.000Z"
  }
}
```

Errors: `400` (`name`: "Offering name is required.", `price`: "Price is required for this business type." / "Enter a price of 0 or more."), `404` for another business's or an already removed offering. `DELETE` answers `200 { "offering": { ..., "removed": true, "available": false } }`.

**Offers (S16):** `GET /api/vendor/offers`, `POST /api/vendor/offers`, `PATCH /api/vendor/offers/:id`, `DELETE /api/vendor/offers/:id`. Every offer comes with a computed `state`: `scheduled` (not started), `active`, `expired` or `removed` (with the administrator's `removedReason`, or "Removed by vendor."). The end must be after the start and in the future. A removed offer can no longer be edited (`422`).

```bash
curl -X POST http://localhost:5000/api/vendor/offers -H "Authorization: Bearer <vendor token>" \
  -H "Content-Type: application/json" \
  -d '{"title":"Weekend combo","description":"Sandwich and juice for one price.","startAt":"2026-12-06T07:00:00.000Z","endAt":"2026-12-12T19:00:00.000Z"}'
```

`201 Created`

```json
{
  "offer": {
    "id": "6752a1f0c2a4b9e1d0a1b3d5", "vendorId": "6752a1f0c2a4b9e1d0a1b201", "title": "Weekend combo",
    "description": "Sandwich and juice for one price.", "startAt": "2026-12-06T07:00:00.000Z", "endAt": "2026-12-12T19:00:00.000Z",
    "removed": false, "removedReason": "", "state": "scheduled",
    "createdAt": "2026-12-05T16:00:00.000Z", "updatedAt": "2026-12-05T16:00:00.000Z"
  }
}
```

Errors: `400` (`title`: "Offer title is required.", `endAt`: "End time must be after the start time." / "The end time must be in the future."), `404` for another business's offer, `422` "An administrator removed this offer, so it can no longer be edited. Reason: ..." when editing a removed offer.

#### Directory categories: `/api/admin/categories` (administrator)

The S19 directory settings. Category names are unique **ignoring case** ("Stores" and "stores" are the same); vendors point at the category id, so a rename shows everywhere at once.

| Request | Response |
|---|---|
| `GET /api/admin/categories` | `200 { "categories": [{ "id": "...", "name": "Barbershops", "vendorCount": 1 }, ...] }` sorted by name |
| `POST /api/admin/categories` `{ "name": "Books" }` | `201 { "category": { "id": "...", "name": "Books", "vendorCount": 0 } }` |
| `PATCH /api/admin/categories/:id` `{ "name": "Shops" }` | `200 { "category": { "id": "...", "name": "Shops", "vendorCount": 1 } }` |
| `DELETE /api/admin/categories/:id` | `204 No Content` |

```bash
curl -X POST http://localhost:5000/api/admin/categories -H "Authorization: Bearer <admin token>" \
  -H "Content-Type: application/json" -d '{"name":"restaurants"}'
```

`409 Conflict`

```json
{ "error": { "code": "CONFLICT", "message": "A category with this name already exists.", "fields": { "name": "A category with this name already exists." } } }
```

Deleting a category that any vendor uses (whatever its account status) answers `422`: "Restaurants cannot be removed while 4 vendors use it. Move those vendors to another category first." Other errors: `400` (`name`: "Category name is required."), `404` for an unknown id.

### Testing with Postman

The shared collection is in [`docs/postman/`](./docs/postman): `KFUPM-Mall-Hub.postman_collection.json` and `KFUPM-Mall-Hub.postman_environment.json`. They hold no secrets: `token` is empty and is filled in when you log in.

1. Start the API (`npm run dev` in `server/`) with demo data (`npm run seed`).
2. In Postman choose **Import** and drop in both files.
3. Pick the **KFUPM Mall Hub (local)** environment in the top-right corner. Change `baseUrl` there to test the deployed API.
4. Send **Auth → Login as vendor** (or **Login as admin**). Its test script saves the token into `{{token}}`, and every other request sends it as `Authorization: Bearer {{token}}`.
5. Send requests one by one, or right-click the collection → **Run collection** to run everything in order: each folder starts with its own login, and requests that create a record save its id (`{{offeringId}}`, `{{offerId}}`, `{{categoryId}}`) for the next ones. Every request has a test that checks the status code.

The runner changes data (it adds, edits and removes records), so run `npm run seed` afterwards to get the demo data back. **Teammates:** add your own folder (Public, Admin, ...) to this collection rather than creating a new one, and never save a real token or the database URI in it.

### Admin API — Ibrahim (Phase 5)

All 22 endpoints below require an **administrator JWT** using the existing login API. Routes are mounted under `/api/admin`; visitors and vendor representatives receive `403`, guests `401`. Input and record errors use the common error format above. The admin module does not implement Khaled's category CRUD or change the shared auth/request models.

Example values: `:id` is a real MongoDB id from a preceding list/create response. `T` means `2030-12-10T12:00:00.000Z`, an illustrative future timestamp, not a literal string to send. Responses below show relevant fields, not every timestamp. Successful POSTs return `201`; other successful calls return `200`.

| Method | Path under `/api/admin` | Example request / query | Example response |
|---|---|---|---|
| GET | `/dashboard` | No body | `{"vendorCounts":{"pending":1,"active":5,"suspended":1,"archived":0},"pendingEvents":1,"requests":{"total":19,"byType":{"restaurant":7,"barber":6,"laundry":6},"byStatus":{"Pending":5},"byTypeAndStatus":{"restaurant":{"Pending":2}}},"activity":[]}` |
| GET | `/activity` | `?limit=10` | `{"activity":[{"id":"...","actor":"Mall Administrator","text":"Approved club event: Meetup","at":"..."}]}` |
| GET | `/vendors` | `?search=Campus&status=active` | `{"vendors":[{"id":"...","name":"Campus Bites","categoryName":"Restaurants","representative":{"id":"...","name":"Representative","email":"v1@demo.test","vendorId":"...","role":"vendor"}}],"categories":[{"id":"...","name":"Restaurants"}]}` |
| POST | `/vendors` | Full example below | `{"vendor":{"id":"...","name":"New shop","accountStatus":"pending","isOpen":false},"representative":{"id":"...","name":"Sample representative","email":"new-vendor@demo.test","role":"vendor","vendorId":"..."}}` |
| PATCH | `/vendors/:id` | `{"name":"Updated shop","location":"Unit 10","representative":"Updated representative"}` | `{"vendor":{"id":"...","name":"Updated shop","location":"Unit 10"}}` |
| PATCH | `/vendors/:id/status` | `{"action":"approve"}` | `{"vendor":{"id":"...","accountStatus":"active"}}` |
| GET | `/announcements` | No body | `{"announcements":[{"id":"...","title":"Notice","message":"Welcome","publishAt":"...","state":"Scheduled","removed":false}]}` |
| POST | `/announcements` | `{"title":"Notice","message":"Welcome","publishAt":"2030-12-10T12:00:00.000Z"}` | `{"announcement":{"id":"...","title":"Notice","state":"Scheduled"}}` |
| PATCH | `/announcements/:id` | `{"message":"Updated notice"}` | `{"announcement":{"id":"...","message":"Updated notice","state":"Scheduled"}}` |
| DELETE | `/announcements/:id` | No body | `{"announcement":{"id":"...","removed":true,"state":"Removed"}}` |
| GET | `/matches` | No body | `{"matches":[{"id":"...","teamA":"A","teamB":"B","state":"Scheduled"}]}` |
| POST | `/matches` | `{"teamA":"A","teamB":"B","location":"Food court","publishAt":"2030-12-09T12:00:00.000Z","matchAt":"2030-12-10T12:00:00.000Z"}` | `{"match":{"id":"...","teamA":"A","teamB":"B","state":"Scheduled"}}` |
| PATCH | `/matches/:id` | `{"location":"Central atrium"}` | `{"match":{"id":"...","location":"Central atrium","state":"Scheduled"}}` |
| DELETE | `/matches/:id` | No body | `{"match":{"id":"...","removed":true,"state":"Removed"}}` |
| GET | `/visitors` | `?search=ahmed` | `{"visitors":[{"id":"...","name":"Ahmed","email":"visitor@demo.test","role":"visitor","club":""}]}` |
| PUT | `/users/:id/club` | `{"club":"Computing Club"}` | `{"user":{"id":"...","role":"visitor","club":"Computing Club"}}` |
| DELETE | `/users/:id/club` | No body | `{"user":{"id":"...","role":"visitor","club":""}}` |
| GET | `/events` | `?status=pending` | `{"events":[{"id":"...","title":"Meetup","club":"Computing Club","status":"pending"}]}` |
| PATCH | `/events/:id` | `{"title":"Updated meetup","location":"Mall atrium"}` | `{"event":{"id":"...","title":"Updated meetup","status":"pending"}}` |
| PATCH | `/events/:id/review` | `{"decision":"reject","reason":"Please clarify the location."}` | `{"event":{"id":"...","status":"rejected","rejectReason":"Please clarify the location."}}` |
| GET | `/offers` | `?vendorId=<id>&state=active` | `{"offers":[{"id":"...","title":"Lunch offer","vendorId":"...","vendorName":"Campus Bites","state":"active"}]}` |
| PATCH | `/offers/:id/remove` | `{"reason":"Promotion details are incomplete."}` | `{"offer":{"id":"...","removed":true,"removedReason":"Promotion details are incomplete."}}` |

Dashboard counts above are illustrative, not a statement about the current database. `requests.byStatus` and `byTypeAndStatus` include every status present in stored requests. Activity defaults to 20 entries and accepts integer limits 1–100; dashboard activity is limited to 10. Search strings are literal, case-insensitive, bounded text (regex characters are escaped).

#### Creating a vendor account

Send this body to `POST /api/admin/vendors`, using an existing category id. The password is a sample for a test account only.

```json
{
  "representative": "Sample representative",
  "loginEmail": "new-vendor@demo.test",
  "password": "Example123",
  "name": "New shop",
  "type": "store",
  "categoryId": "<existing-category-id>",
  "location": "Unit 9",
  "description": "Campus shop",
  "weeklyHours": [
    {"day":"Sunday","open":"10:00","close":"22:00","closed":false},
    {"day":"Monday","open":"10:00","close":"22:00","closed":false},
    {"day":"Tuesday","open":"10:00","close":"22:00","closed":false},
    {"day":"Wednesday","open":"10:00","close":"22:00","closed":false},
    {"day":"Thursday","open":"10:00","close":"22:00","closed":false},
    {"day":"Friday","open":"10:00","close":"22:00","closed":false},
    {"day":"Saturday","open":"10:00","close":"22:00","closed":false}
  ]
}
```

Rules and failure cases:

- New businesses always start pending and closed. Passwords use the registration strength rule and bcrypt's 72-byte limit; hashes and plaintext passwords are never returned. The representative's email must be unique (`409`, `fields.loginEmail`). If account creation fails, the newly-created business is removed again. This compensation supports standalone MongoDB without requiring a replica set; it is not a crash-atomic database transaction.
- Vendor PATCH accepts business fields and the representative display name, never their login email, role or password. Category ids must exist; a business with historical requests cannot change type (`422`). Weekly hours contain exactly seven Sunday-first days; `HH:MM`, close after open unless closed. A supplied phone must be `05` plus eight digits.
- Status actions: approve pending → active; suspend active → suspended; reactivate suspended → active; archive any non-archived business → archived. All other moves are `422`. Compare-and-set protects against concurrent transitions. Suspending/archiving closes new service requests, preserves history, and existing auth middleware rejects the representative's token.
- Announcements and matches are soft removed. Removed content cannot be edited or restored. Publication after match kick-off is `400` (`fields.publishAt`), including PATCH requests that change only one date.
- Only visitors can receive club permissions (`422` for other roles); club names cannot be blank. Revoking changes only the account, preserving submitted event club/name snapshots.
- Only pending events can be edited or reviewed. End must be after start; approval requires a future start (`422`, `fields.startAt`). Rejection needs a non-blank reason (`400`, `fields.reason`). Previously reviewed events remain read-only. Edits and decisions are separate requests: if a decision fails after editing, the UI states that the edits were already saved.
- Offer states are scheduled / active / expired / removed; exact start is active and exact end is expired. Removal requires a reason, preserves the offer, and cannot overwrite a previous removal reason.
- Every successful admin mutation uses server-created activity logging; the browser cannot submit arbitrary audit records. The shared foundation's activity helper is best-effort, not a transactional audit ledger. Reads do not create audit entries.

#### Admin frontend integration and teammate dependencies

`src/api/admin.js` contains one function per endpoint. `useAdminData` loads server collections and aggregates; `AdminWorkspace` no longer reads the Phase 4 localStorage database. Existing admin styles are unchanged. The bridge maps page actions to specific endpoints, handles loading/retry, and preserves field errors. Mutations are not retried automatically; a failed refresh after a successful save is shown separately to avoid duplicate submissions.

Admin requests use the shared API client and API-based AuthContext now merged from `dev`. The client takes the API address from `VITE_API_URL`, sends the current Bearer token, and clears an expired session on `401`. No authentication implementation was duplicated in the admin module.

Vendor-list responses include read-only category choices, so Ibrahim's vendor editor does not require Khaled's category CRUD to be finished. Abdulrahman's `/api/events` backend is now available. The visitor submission screen still needs to use that endpoint for full end-to-end integration. Category management remains Khaled's work and should mount above `/admin` in the shared router.

#### Testing the admin API

```bash
# From the repository root
npm ci
npm test
npm run lint
npm run build

cd server
npm ci
npm test -- tests/unit
# Real MongoDB integration suite (downloads a test mongod on first run)
npm test -- tests/api/admin.test.js
# Or use a MongoDB server you configure privately; helper uses and drops only
# a uniquely-named kfupm_mall_test_* database, never the application's MONGODB_URI:
# MONGODB_TEST_URI=mongodb://127.0.0.1:27017 npm test
```

Verification on 5 December 2026: **59 frontend tests passed**, **111 backend unit/HTTP-contract tests passed**, production build passed, ESLint reported no errors (four existing Fast Refresh warnings). HTTP-contract tests use real Express routing, JWT verification, role checks and validation with mocked model/service boundaries; service-rule tests also mock persistence. These results **do not prove MongoDB persistence**. Real integration testing was blocked by the execution environment: MongoDB 8.2.6 aborted at startup, and MongoDB 7.0.24 reported `open: Operation not permitted`. `server/tests/api/admin.test.js` is provided but must be run against a working MongoDB before merging. No live database, Atlas deployment, Postman run or full browser end-to-end verification is claimed.

For a manual read-only cURL check after logging in privately:

```bash
curl --fail-with-body http://localhost:5000/api/admin/dashboard \
  -H 'Authorization: Bearer <your-admin-token>'
curl --fail-with-body 'http://localhost:5000/api/admin/activity?limit=10' \
  -H 'Authorization: Bearer <your-admin-token>'
```

#### Admin Postman folder

Import [`docs/postman/Ibrahim-Admin.postman_collection.json`](./docs/postman/Ibrahim-Admin.postman_collection.json). It contains an **Admin** folder with all 22 requests and JSON examples. Set `baseUrl`, log in with the existing Auth endpoint, and put the returned admin token in the private `token` variable. Fill the id variables from list/create responses. These requests include real writes: use a test database, not production. No token or database URI is included. Khaled's shared collection was not present, so copy this Admin folder into his collection after it merges; this branch does not create or overwrite his shared file. See [Ibrahim's handoff](./docs/IBRAHIM_PHASE5_HANDOFF.md) for remaining checks.

### Adding a new API area (for teammates)

1. **Model:** use the existing model in `server/src/models/` (all Phase 4 collections are there) or add one and export it from `models/index.js`.
2. **Validator:** add a Zod schema in `server/src/validators/<area>.schemas.js` (reuse `objectId`, `text`, `isoDateTime` from `validators/common.js`).
3. **Service + controller:** put the logic in `services/<area>.service.js`; throw `AppError.notFound(...)`, `AppError.unprocessable(...)` etc. instead of sending errors by hand. The controller only reads `req.valid` and sends JSON.
4. **Route:** create `routes/<area>.routes.js` with `requireAuth`, `requireRole('vendor')`, `requireClubRep` and `validate({ body, params, query })` as needed, then mount it with one line in `routes/index.js`.
5. **Test:** add `server/tests/api/<area>.test.js`; `resetData()` gives each test the demo data and `login('v1@demo.test')` returns ready-to-use auth headers.
6. **Document** the endpoints in this section with an example request and response.

## Project structure

```
├── design/                  # Figma reference: desktop SVGs, mobile SVGs, Phase 3 prototype
├── docs/                    # Admin module notes (integration, status, verification)
├── scripts/                 # Feed boundary check (node scripts/verify-public-content.mjs)
├── tests/                   # Admin module tests (npm test)
├── public/                  # Static files served as-is (favicon)
├── server/                  # Back-end API (Phase 5) — see "Back-end API (Phase 5)" above
├── src/
│   ├── assets/              # Images and icons imported by components
│   ├── components/
│   │   ├── common/          # Reusable UI pieces (buttons, modals, form fields…)
│   │   └── layout/          # Top bar, side menu, demo controls, per-role menus
│   ├── context/             # AuthContext (useAuth) and DataContext (useData)
│   ├── demo/                # Sample data used by Ibrahim's admin tests (not loaded by the app)
│   ├── features/admin/      # Ibrahim's admin module: admin UI, rules, styles, AdminWorkspace connector
│   ├── data/                # Mock data + request/account rules (plain JS, no React)
│   ├── hooks/               # Custom React hooks
│   ├── layouts/             # Page layouts (AppLayout)
│   ├── pages/
│   │   ├── public/          # S01–S05: login, profile, feed, directory, vendor profile
│   │   ├── visitor/         # S06–S11: services, My Requests, request detail, club events
│   │   ├── vendor/          # S12–S16: vendor dashboard and management
│   │   └── admin/           # S17–S23: administration screens
│   ├── styles/              # index.css (theme + content classes), layout.css (frame)
│   ├── utils/               # Status rules, booking slots, date/money formatting, validation
│   ├── routes.jsx           # One list of every screen and its URL
│   ├── App.jsx              # Router setup
│   └── main.jsx             # Entry point
├── .env.example             # Environment variable template
├── AI_USAGE.md              # AI usage declaration
└── README.md
```

## Design reference

The team uses the KFUPM green theme from Ibrahim's design: a white top bar with the "MH" mark, a dark green side menu that changes per role, and white rounded cards on a light green-gray page. Desktop screens are in `design/screens/` (one SVG per screen) and phone layouts in `design/mobile/`. Below 767 px the side menu turns into a slide-out drawer and grids stack into one column.

When building a screen, reuse the class names from `src/styles/index.css` (`panel`, `card`, `metrics`, `chips`, `badge good|warn|bad`, `formgrid`, `errorbox`, `timeline`, `modal`, and so on) instead of writing new CSS. The frame (top bar, side menu, breadcrumb bar) is styled in `src/styles/layout.css`.

The admin screens (S17, S18, S20–S23) live in `src/features/admin/` and `src/pages/admin/` and carry their own `mh-` styles.

## Working with data

**Phase 5: screens load data from the API.** Each area has a module in `src/api/` with one function per endpoint (`auth.js`, `public.js`, `requests.js`, `events.js`), built on `apiFetch` in `src/api/client.js`. Load data with the `useApi` hook and show the server's `fields` errors beside the form inputs:

```jsx
import { listRequests } from '../../api/requests.js'
import useApi from '../../hooks/useApi.js'

const { data, loading, error, reload } = useApi((signal) => listRequests({ type: 'barber' }, signal), [])
```

| Screens | API module |
|---|---|
| S01–S05 (login, profile, feed, directory, vendor profile) | `src/api/auth.js`, `src/api/public.js` |
| S06–S10 (orders, barber booking and reschedule, laundry, My Requests, request detail for visitor and vendor) | `src/api/requests.js` |
| S11 (club events) | `src/api/events.js` |

Screens not yet switched to the API still use the Phase 4 store described below.

**Phase 4 store.** Pages never import mock data directly. Use the two hooks:

```jsx
import { useAuth } from '../../context/AuthContext.jsx'
import { useData } from '../../context/DataContext.jsx'

const { user, role, ownVendor } = useAuth()          // role: 'guest' | 'visitor' | 'vendor' | 'admin'
const { data, update, add, logActivity } = useData() // data.vendors, data.requests, data.offers, ...

update('vendors', ownVendor.id, { isOpen: false })
```

Changes are saved in the browser (`localStorage`), so they survive a refresh. The record shapes are documented at the top of `src/data/mockData.js`; the request status rules are in `src/utils/requestStatus.js`.

## Team

| Member | Student ID | Role | Responsible for |
|---|---|---|---|
| Mohammed Shublaq | 202339150 | Frontend Developer | App shell, routing, shared components, S01–S05 |
| Abdulrahman Maashi | 202356070 | Backend Developer | Mock data, app state, status rules, S06–S11 |
| Khaled Alanazi | 202338530 | QA Tester | S12–S16, S19, testing and accessibility |
| Ibrahim Alrashaid | 202357190 | UI/UX Designer | Figma design, theme, S17–S18, S20–S23 |

## Contributing workflow

1. Pull the latest `dev` branch: `git checkout dev && git pull`
2. Create a branch for your task: `git checkout -b feature/s06-order`
3. Commit small, clear changes from your own GitHub account.
4. Push and open a pull request into `dev`; another member reviews it.
5. `dev` is merged into `main` for the final submission.

## AI usage

See [AI_USAGE.md](./AI_USAGE.md) for the tools used and the files they affected.
