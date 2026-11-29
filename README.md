# Dynamic Restaurant Table Reservation and Availability System

**MCA Mini Project — locally verified full-stack application**

This project is a full-stack JavaScript application with a React frontend, an Express/Node.js API, and MongoDB storage. The current implementation includes customer booking and administrator management workflows, with unit, integration, frontend, and browser end-to-end tests.

> **Academic evidence note:** Seeded restaurant records are fictional sample data. The application has been verified locally; it is not claimed to be deployed. Capture your own screenshots from the running application before presenting GUI evidence.

## Final Review materials

The Stage 1 SRM Final Review checklist, report, implementation/design/testing documentation, tools inventory, and screenshot/demo checklist are in [`final-review/`](./final-review/). These are review-stage materials, not the Stage 2 final-submission package.

## Current MVP features

### Customer
- Register and log in.
- Browse, search and filter sample restaurants.
- View restaurant details and table capacities.
- Request table availability for a date, time and party size.
- Reserve an available table.
- View reservations and cancel a confirmed reservation.

### Administrator
- Administrator-only login and protected dashboard.
- Add, edit, deactivate and reactivate restaurants and tables.
- View reservation records and cancel confirmed reservations.

### Reservation rules
- Standard reservation duration: **90 minutes** (configurable in `backend/.env`).
- Start times must align to 15-minute intervals.
- The frontend offers sample booking times from 11:00 to 20:30.
- A table must have enough seats for the selected party size.
- Each table/time interval is claimed in 15-minute blocks. A MongoDB unique index on `(table, slotKey)` prevents two concurrent requests from claiming the same block.
- Availability is checked before showing tables and re-validated when a customer submits a reservation.
- A successful booking receives a booking reference.

The time shown in the browser is converted to UTC before storage. This first academic version assumes users book using their device's local time zone; restaurant-specific time zones and opening hours can be added later.

## Technology stack

- React 19
- Vite 7
- React Router 7
- Node.js 22.12+ (a supported Node.js LTS release is recommended)
- Express 5
- MongoDB with Mongoose 9
- JSON Web Tokens and bcryptjs for basic authentication

Vite currently documents Node.js 20.19+ or 22.12+ as the minimum supported runtime. Use Node.js 24 LTS or a later supported LTS release where possible.

## Project structure

```text
restaurant-reservation-mvp/
├── backend/
│   ├── scripts/seed.js
│   ├── src/
│   │   ├── config/          # Environment and MongoDB connection
│   │   ├── controllers/     # Request handling and business logic
│   │   ├── middleware/      # Authentication and error handling
│   │   ├── models/          # MongoDB/Mongoose models
│   │   ├── routes/          # REST API routes
│   │   ├── utils/           # Booking rules and request validation
│   │   ├── app.js
│   │   └── server.js
│   └── tests/               # Unit and isolated API integration tests
├── frontend/
│   ├── src/
│   │   ├── api/             # API client
│   │   ├── components/      # Shared UI components
│   │   ├── context/         # Authentication state
│   │   ├── pages/           # Application pages
│   │   ├── styles/          # Global styles
│   │   ├── App.jsx
│   │   └── main.jsx
│   └── index.html
├── docs/
└── README.md
```

## Prerequisites

1. Node.js and npm. Check with:
   ```bash
   node -v
   npm -v
   ```
2. A MongoDB database. You can use MongoDB Atlas or a local MongoDB Community Server instance.
3. Visual Studio Code or another code editor.
4. A modern browser.

## Setup on Windows

Open PowerShell or the VS Code terminal in the extracted project folder.

### 1. Configure the backend

```powershell
cd backend
Copy-Item .env.example .env
```

Open `backend/.env` and set:

- `MONGODB_URI`: your MongoDB Atlas connection string or local MongoDB URI.
- `JWT_SECRET`: a private random value of at least 32 characters.
- `CLIENT_ORIGIN`: keep `http://localhost:5173` for local development.
- `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD`: set these to create an admin account when seeding. Use your own strong password; do not share it.

Example local MongoDB URI:

```text
mongodb://127.0.0.1:27017/restaurant_reservation
```

Example Atlas URI format (replace the placeholders with your own values):

```text
mongodb+srv://<db-user>:<db-password>@<cluster-host>/restaurant_reservation?retryWrites=true&w=majority
```

Do not paste your database password into source code or commit the `.env` file to GitHub.

### 2. Install backend packages and seed sample data

```powershell
npm install
npm run seed
```

The seed command adds six fictional restaurants and their tables. If the admin email and password have been configured, it also creates the administrator account. It does not delete existing records.

### 3. Start the backend

Keep the backend terminal open:

```powershell
npm run dev
```

The API should be available at `http://localhost:5000`. Check `http://localhost:5000/api/health` in your browser. The response should contain `"status":"ok"`.

### 4. Configure and start the frontend

Open a **second** terminal at the project root:

```powershell
cd frontend
Copy-Item .env.example .env
npm install
npm run dev
```

Open the Vite URL shown in the terminal, normally `http://localhost:5173`.

### 5. Sign in

- Create a normal customer account using **Create account**.
- Sign in as admin using the email and password entered in `backend/.env` before running `npm run seed`.
- The admin account is created only by the seed script. Public registration cannot create administrator accounts.

## Run the project from the root (optional)

After installing root, backend and frontend dependencies, you can run both development servers from the project root:

```bash
npm install
npm run dev
```

For the first run, it is easier to follow the separate backend and frontend setup steps above so that configuration and startup errors are easier to identify.

## REST API summary

All routes are under `/api`.

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| GET | `/health` | Public | API health check |
| POST | `/auth/register` | Public | Create customer account |
| POST | `/auth/login` | Public | Log in |
| GET | `/auth/me` | Logged in | Get current user |
| GET | `/restaurants` | Public | List/search restaurants |
| GET | `/restaurants/:id` | Public | Get restaurant and tables |
| GET | `/restaurants/:id/availability` | Public | Find tables for selected time/party size |
| POST | `/restaurants` | Admin | Add restaurant |
| PATCH | `/restaurants/:id` | Admin | Update restaurant details |
| POST | `/restaurants/:id/tables` | Admin | Add table to a restaurant |
| PATCH | `/restaurants/:id/tables/:tableId` | Admin | Update or deactivate a table |
| POST | `/reservations` | Logged in | Create reservation |
| GET | `/reservations/mine` | Logged in | View own reservations |
| PATCH | `/reservations/:id/cancel` | Owner or admin | Cancel reservation |
| GET | `/reservations/admin/all` | Admin | View reservation records |

## Run backend tests

From the backend folder:

```bash
npm test
```

The backend tests include booking-time and request-validation unit tests, plus API integration tests. Integration tests start a temporary MongoDB instance using `mongodb-memory-server`; they do not use the development `.env` database URI.

## Automated testing

Install dependencies in the root, backend and frontend folders before running the relevant commands. The first MongoDB integration/E2E run may download a MongoDB binary for the temporary in-memory test server.

From the project root:

```bash
npm test                 # backend unit + integration, then frontend tests
npm run test:unit         # backend unit and frontend tests
npm run test:integration  # backend API and isolated MongoDB tests
npm run test:e2e          # Playwright browser workflow with isolated MongoDB
npm run test:all          # all of the above
```

For browser tests, install Chromium once from the frontend folder:

```bash
npx playwright install chromium
```

Backend integration tests use a fresh, ephemeral `restaurant_reservation_test` database. The Playwright launcher similarly creates an ephemeral `restaurant_reservation_e2e_test` database, verifies its loopback host and exact database name, and supplies that URI directly to its test-only processes. Both suites fail closed if started with a non-test `NODE_ENV` or a URI outside their expected isolated instance. Test fixtures are disposable; neither suite invokes the development seed script.

The integration suite covers authentication/authorization, restaurant and table endpoints, availability, reservation persistence/history, owner cancellation, same-time and partial overlaps, adjacent non-overlap, cancelled-slot release, and concurrent conflicting requests. Frontend tests cover the customer workflow, native required-field validation, and API error handling. Playwright covers the browser-level registration, login, booking, history, cancellation, and restored availability flow.

## Suggested manual smoke test

1. Register a customer.
2. Open a sample restaurant.
3. Select a future date, 19:00 and 2 guests.
4. Find available tables and reserve one.
5. Open **My bookings** and confirm the reservation appears.
6. Open the same restaurant in another browser session and check the same table/time; it should no longer be offered.
7. Cancel the first reservation.
8. Check availability again.
9. Log in as the administrator, add a sample restaurant and table, and confirm they appear in the customer listing.

Record actual outcomes and screenshots only after you execute these steps.

## Current limitations and production considerations

- Restaurant and table details are sample data; there is no live restaurant integration.
- No real payment processing is included.
- There are no SMS, email or WhatsApp notifications.
- Restaurant opening hours and restaurant-specific time zones are not configurable yet.
- Reservation duration is currently fixed for all restaurants.
- JWT is stored in browser local storage for this student MVP. This is convenient for local learning, but a production deployment should consider secure, HttpOnly cookie-based sessions and additional security review.
- The app should be run locally for development. Production deployment requires separate configuration, HTTPS, secret management, database access controls and further testing.

## Development order

1. Run the application and understand the project structure.
2. Confirm registration/login and the sample restaurant list.
3. Verify availability and reservation creation.
4. Test conflicting bookings and cancellation.
5. Verify admin restaurant/table management.
6. Fix issues, then capture actual screenshots and test results for the MCA report.

Do not report a feature as implemented or tested until you have run it and confirmed its behaviour.
