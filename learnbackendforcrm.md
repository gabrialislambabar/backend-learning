# Backend Learning Guide for Building a CRM

This guide extracts the core backend engineering concepts from this project (`backendPractice`) and connects each one directly to building a real company CRM.

---

## 1. Request Lifecycle & Middleware Order (`server.js`)

In Express, **order defines behavior**. Every incoming HTTP request passes top-to-bottom through `app.use(...)` until a handler sends a response or passes an error forward.

### Current Pipeline in `server.js`
1. **Environment & Database Setup**
   - `require('dotenv').config()` loads `.env` into `process.env`.
   - `connectDB()` initiates the MongoDB connection.
2. **Global Pre-Route Middleware**
   - `logger` (`middleware/logger.js`) — logs method, URL, and origin to `logs/reqLog.log`.
   - `cors(corsOptions)` (`config/corsOptions.js`) — enforces browser origin allowlist.
   - `cookieParser()` — parses `Cookie` headers into `req.cookies`.
   - `express.json()` — parses JSON request bodies into `req.body`.
   - `express.static(...)` — serves static assets from `public/`.
3. **Feature Routes**
   - `app.use("/", require("./routes/root"))`
   - Future CRM routes (`/auth`, `/users`, `/notes`, `/customers`, `/deals`) mount here.
4. **404 Catch-All**
   - `app.all("/{*splat}", ...)` catches any unmatched method/path and responds in HTML, JSON, or plain text based on `req.accepts(...)`.
5. **Centralized Error Handler**
   - `app.use(errorHandler)` (`middleware/errorHandler.js`) has 4 arguments `(err, req, res, next)`. Express only recognizes a function as an error handler when it has all 4 parameters, and it **must be registered last**.

### How This Scales to a CRM
- **Public routes** (e.g., `/auth/login`, `/auth/refresh`, `/health`) sit *before* authentication middleware.
- **Protected CRM routes** (`/users`, `/leads`, `/deals`, `/notes`) sit *after* `verifyJWT` middleware, and sensitive routes add role checks (e.g., `verifyRoles('Admin', 'Manager')`).
- **Express 5 async advantage**: Rejected promises inside `async` route handlers automatically forward to `errorHandler`, keeping controllers clean.

### Practice Task
- Add a `/test` route *below* `app.all("/{*splat}", ...)` temporarily, hit it, and observe why it returns `404`—then move it above the catch-all so it works.

---

## 2. Database Startup & Fail-Fast Behavior (`config/dbConn.js`, `server.js`)

### Patterns Used Here
- **Start listening only after DB connects**:
  `app.listen(...)` is inside `mongoose.connection.once('open', ...)`. That guarantees clients cannot hit endpoints before MongoDB is ready.
- **Fail visibly on startup errors**:
  In `config/dbConn.js`, catching an error sets `process.exitCode = 1` instead of swallowing the failure silently.
- **Connection error logging**:
  `mongoose.connection.on('error', ...)` records database errors to `logs/mongoErrLog.log`.

### How This Scales to a CRM
- Add a `/health` endpoint returning DB state (`mongoose.connection.readyState === 1`).
- Implement **graceful shutdown** on `SIGINT` / `SIGTERM`: stop accepting new HTTP requests (`server.close(...)`), close MongoDB (`await mongoose.connection.close()`), and exit cleanly so in-flight customer/deal updates are never corrupted during restarts.

### Practice Task
- Temporarily break `DATABASE_URI` (or disconnect network) and watch `logs/mongoErrLog.log` and the exit code (`echo $?`). Verify the server does not falsely report running.

---

## 3. Data Modeling & Mongoose Patterns (`models/user.js`, `models/Note.js`)

### Key Concepts From Your Models

| Concept | Example in This Repo | CRM Application |
| :--- | :--- | :--- |
| **References (`ObjectId`)** | `Note.user` references `'User'` | Link `Contact` → `Company`, `Deal` → `Contact` & `Owner (User)`, `Activity` → `Deal` |
| **Timestamps** | `{ timestamps: true }` in `Note.js` | Automatic `createdAt` & `updatedAt` on leads, deals, tickets, and calls |
| **Soft Status Flags** | `active: { type: Boolean, default: true }` in `user.js` | Deactivate reps or archive customers without breaking historical deal references |
| **Array Field Defaults** | `roles: { type: [String], default: ["Employee"] }` | Multi-role RBAC (`Employee`, `Manager`, `Admin`); never put `default` inside `[{ ... }]` if you want the array itself to default |
| **Atomic Counters** | `Counter` collection + `pre('save')` in `Note.js` | Race-safe sequential IDs (`TICKET-500`, `INV-1001`, `DEAL-100`) using `$setOnInsert` + `$inc` |

### Critical Mongoose Gotchas to Remember
1. **Hooks only run on certain operations**:
   `pre('save')` runs on `.save()` and `.create()`, **not** on `insertMany()`, `updateOne()`, or `findByIdAndUpdate()`. Never rely on `pre('save')` for logic that bulk updates might bypass unless you handle both.
2. **Use `.lean()` for read-only endpoints**:
   `await Note.find().lean()` returns plain JS objects instead of heavy Mongoose documents—faster and uses less memory on large CRM tables.
3. **Exclude sensitive fields**:
   Always use `.select('-password')` when querying users for responses.
4. **Always check plugin compatibility**:
   `mongoose-sequence@6.0.1` broke on `mongoose@9.13.7` because Mongoose 9 removed callback-style `next()`/`done()` in pre-hooks. Native `async` hooks avoid hidden third-party breakage.

### Practice Tasks
1. Add `unique: true` and `trim: true` to `username` in `models/user.js` and test what MongoDB error code (`11000`) occurs on duplicate inserts.
2. Design a `Customer` schema (`name`, `email`, `phone`, `company`, `status` enum `['Lead', 'Qualified', 'Proposal', 'Won', 'Lost']`, `assignedTo` ref `'User'`, `timestamps: true`).
3. Add a Mongoose index (`customerSchema.index({ assignedTo: 1, status: 1 })`) and understand why indexes keep CRM dashboards fast at 100k+ records.

---

## 4. Security & Configuration Hygiene (`.env`, `config/corsOptions.js`)

### Patterns Used Here
- **Environment isolation (`.env` + `.gitignore`)**:
  Secrets (`DATABASE_URI`) live in `.env`, never committed to Git. Share a `.env.example` with empty values in real team repos.
- **Origin allowlisting (`config/allowedOrigins.js`, `config/corsOptions.js`)**:
  Instead of open `cors()`, only trusted frontend origins are permitted, with `credentials: true` enabled so HTTP-only auth cookies work across origins.
  - Note: `!origin` allows tools like `curl` and Postman; understand when your API should allow or restrict server-to-server requests.

### What a Company CRM Adds on Top
1. **Password Hashing**: Hash passwords with `bcrypt` or `argon2` before storing (`User`). Never compare or store plain-text passwords.
2. **Authentication (Access + Refresh Tokens)**:
   - Short-lived JWT Access Token (sent in `Authorization: Bearer <token>`).
   - Long-lived Refresh Token stored in an `httpOnly`, `secure`, `sameSite` cookie (using `cookie-parser`).
3. **RBAC + Record Ownership**:
   - Role check: Can this user access `/admin/reports`?
   - Ownership check: Can an `Employee` edit a `Deal` assigned to someone else, or only a `Manager`/`Admin`?
4. **Input Validation & Sanitization**:
   - Validate `req.body` schemas (e.g., with `zod` or `joi`) before running DB queries.
   - Never pass raw unvalidated `req.body` directly into `Model.find(req.body)` or `Model.findByIdAndUpdate(id, req.body)` (prevents mass assignment and NoSQL operator injection).

### Practice Task
- Build `POST /users` with `bcrypt` password hashing, duplicate-username detection (`409 Conflict`), and input validation (`400 Bad Request`)—returning user data *without* `password`.

---

## 5. Observability & Error Handling (`middleware/logger.js`, `middleware/errorHandler.js`)

### Patterns Used Here
- **Non-blocking async file logging**: `fs.promises.appendFile` writes request and error logs without freezing the Node event loop.
- **Separated log streams**:
  - `logs/reqLog.log` — HTTP traffic
  - `logs/errLog.log` — application/request errors
  - `logs/mongoErrLog.log` — database connection errors

### How This Scales to a CRM
- **Structured JSON logs**: Easier to search (`userId`, `requestId`, `statusCode`, `durationMs`).
- **Audit logs (critical in CRMs)**: Track business changes in a dedicated `AuditLog` collection (`actor`, `action`, `targetModel`, `targetId`, `before`, `after`, `timestamp`) so managers know who changed a deal value or deleted a customer.

### Practice Task
- Throw a custom error (or reject a promise) inside a test route and trace how it flows from the route → `errorHandler` → `logs/errLog.log`.

---

## 6. Structured Learning Roadmap in This Repo

Work through these milestones in order before starting your full CRM:

- [ ] **Milestone 1 — Basic CRUD (`/users` & `/notes`)**
  - Create `controllers/usersController.js` and `controllers/notesController.js`.
  - Create `routes/userRoutes.js` and `routes/noteRoutes.js` and mount them in `server.js`.
  - Handle proper HTTP status codes: `200`, `201`, `400`, `404`, `409`.
- [ ] **Milestone 2 — Relational Queries & Pagination**
  - Use `.populate('user', 'username')` on notes.
  - Add query params on `GET /notes` (`?completed=false&page=1&limit=10&sort=-createdAt`).
- [ ] **Milestone 3 — Security & Auth**
  - Hash passwords with `bcrypt`.
  - Add `/auth` (`POST /auth`, `GET /auth/refresh`, `POST /auth/logout`) using JWT + `cookie-parser`.
  - Protect `/users` and `/notes` with `verifyJWT` and role/ownership checks.
- [ ] **Milestone 4 — CRM Mini-Module**
  - Add `Customer` and `Deal` models with status transitions (`Lead` → `Qualified` → `Won`/`Lost`).
  - Add MongoDB indexes and an `AuditLog` entry whenever a deal's stage changes.
- [ ] **Milestone 5 — Testing & Reliability**
  - Write integration tests for auth, permissions, and CRUD edge cases.
  - Add graceful shutdown and startup env validation (fail immediately if `DATABASE_URI` or JWT secrets are missing).
