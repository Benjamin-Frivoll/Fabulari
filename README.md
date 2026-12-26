# Fabulari

> Where communities meet.

A real-time chat platform built on the MEAN stack. Users register, join groups
and channels through an approval workflow, and chat live in the channels they
belong to, backed by a three-tier permission model and a full audit trail.

![Fabulari chat room](design-docs/channel-chat-view.png)

## Features

- **Real-time messaging** over Socket.IO: channel rooms, live delivery, image attachments, and join/leave presence notifications
- **Three-tier roles** (Regular User, Group Admin, Super Admin) enforced server-side on every sensitive action, not just hidden in the UI
- **Request and approval workflows** for creating groups, creating channels, and joining either, each carrying a rejection reason
- **Two-tier membership gate**: group membership is a prerequisite for channel membership, enforced on both the REST endpoints and the socket handlers
- **Group administration**: promote, demote, kick, ban, unban, plus editable group settings including a minimum age limit
- **User reports**: a member can report another member for a kick or ban, queued for admin review rather than acted on unilaterally
- **Append-only audit log**, filterable by action type, visible to the Super Admin

## Screenshots

**Dashboard**, from a regular user's view. Request states are visible across the
whole join workflow: an approved group request, a channel awaiting approval, and
another group available to request.

![Dashboard](design-docs/dashboard.png)

**Group admin panel**, with pending group joins, channel joins and channel
proposals queued for approval, alongside member management and group settings.

![Group admin panel](design-docs/group-admin.png)

**Super admin panel**, with the filterable append-only audit log.

![Super admin panel](design-docs/super-admin-panel.png)

## Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Angular 22 (standalone components) |
| Backend | Node.js, Express |
| Database | MongoDB via the native Node.js driver |
| Real-time | Socket.IO |
| Testing | Vitest, supertest, mongodb-memory-server, Cypress |

MongoDB is accessed through the official driver rather than an ODM, so the data
layer handles ObjectId casting, string `id` projection and reference resolution
directly.

## Requirements

- Node.js 22.22.3 or later (also 24.15.0+ or 26.0.0+), as required by the Angular CLI
- MongoDB Community Server running locally on the default port

No environment variables are needed. The server connects to
`mongodb://127.0.0.1:27017/chatapp` by default; `MONGO_URI` exists as an
override so the test suite can point at an in-memory instance.

## Quick start

```bash
git clone https://github.com/Benjamin-Frivoll/Fabulari.git
cd Fabulari
```

Backend, on port 3000:

```bash
cd server
npm install
npm run dev
```

Frontend, on port 4200:

```bash
cd client
npm install
npm start
```

Then open http://localhost:4200 and register an account.

### Creating the first Super Admin

Accounts are self-registered and every new account starts as a regular user.
There is no bootstrap path in the application, so the first Super Admin is
promoted directly in the database:

```bash
mongosh "mongodb://127.0.0.1:27017/chatapp" --eval 'db.users.updateOne({email:"you@example.com"},{$set:{isSuperAdmin:true}})'
```

Log out and back in afterwards, since the client caches the user object in
localStorage.

## Testing

```bash
cd server && npm test     # route and integration tests
cd client && npm test     # unit tests
cd client && npm run e2e  # Cypress, requires the app and API running
```

Backend routes are tested with supertest against a throwaway in-memory MongoDB,
so each test seeds its own preconditions and asserts on both the HTTP response
and the resulting database state.

## Project structure

```
client/        Angular application
server/        Express API and Socket.IO server
design-docs/   Wireframes and application screenshots
```

## Known limitations

**No authentication.** Sensitive endpoints use a trusted-actor pattern: the
client sends the acting user's id and the server verifies that user's role and
permissions before acting. The permission logic is real and centralised, but it
trusts the client's claimed identity, so it is not secure against a malicious
client. Replacing this with JWT or session authentication is something to be
implemented next.

**No Super Admin bootstrap**, as described above.

**Hardcoded API base URL.** The client points at `http://127.0.0.1:3000/api` in
each service rather than reading it from Angular's environment configuration.

## Documentation

Full technical documentation, covering the data model, every API endpoint, the
Socket.IO event contract, architecture decisions and test coverage, is in
[ARCHITECTURE.md](ARCHITECTURE.md).

---

Originally built as coursework for 3813ICT at Griffith University, 2026.
