# Fabulari: Technical Documentation

## 1. Overview

Fabulari is a full-stack real-time chat application built on the MEAN stack (MongoDB, Express, Angular, Node.js) with Socket.IO for real-time messaging. Users register and log in, join groups and channels through an approval workflow, and chat in real time within channels they belong to.

In Phase 2 the application was taken from the Phase 1 UI scaffold to a working full-stack system:
- The persistence layer was migrated from server-side JSON files to **MongoDB**, accessed through the **native MongoDB Node.js driver** (the assignment spec does not permit Mongoose).
- A complete **request/approval workflow** backend was built for creating groups, creating channels, deleting groups, and for joining existing groups and channels, with super-admin and group-admin permission checks and audit logging.
- The Phase 1 Angular admin panels were wired to the real backend.
- **Real-time chat** was implemented with Socket.IO: channel rooms, live message delivery, join/leave presence notifications, and an admin badge on messages.
- **Group administration** (promote, demote, kick, ban, unban, edit group settings) was implemented end to end.
- Automated **unit, route, and end-to-end tests** were added (see Section 8).

## 2. Git Strategy

This project uses a trunk-based workflow, with all development committed directly to the `main` branch. Since this is a solo project with no parallel workstreams or code reviews to coordinate, feature branches would add overhead without providing meaningful isolation. Working on 'main' keeps the history linear and easy to follow, which suits a single-developer assignment.

Commits are made frequently and in small logical increments, with each commit representing one self-contained, working change (for example, adding a single schema, migrating one route file, or wiring up a connection). This makes it straightforward to trace when a specific feature or bug was introduced, keeps individual diffs small enough to review at a glance, and produces a granular history that clearly documents the development process. To mark milestones between assignment phases, annotated Git tags are used (for example, `phase1-submission`) rather than long-lived branches, and a Git worktree is used to keep a working copy of the Phase 1 submission on disk alongside continued Phase 2 development.

## 3. Functional Requirements

### 3.1 Roles and Accounts

| ID | Requirement |
| ---- | ------------- |
| FR1 | Three roles exist: Regular User, Group Admin, Super Admin |
| FR2 | Exactly one Super Admin exists in the system |
| FR3 | Users self-register; accounts cannot be created directly by an admin |
| FR4 | Users can edit all profile fields except email |
| FR5 | Profiles are private; no public view exists |
| FR6 | A username is optional |
| FR7 | Regular users cannot directly contact the Super Admin |
| FR8 | Super Admin can permanently ban/delete a user, but only in response to a Group Admin's request |
| FR9 | A permanent ban is a soft delete; the account is deactivated and the associated email can never be used again |
| FR10 | Super Admin can view all accounts, including permanently banned ones |

### 3.2 Groups and Group Admins

| ID | Requirement |
| ---- | ------------- |
| FR11 | A group must always have at least one Group Admin |
| FR12 | Groups are created only via: user request -> Super Admin approval |
| FR13 | Groups are deleted only via: Group Admin request -> Super Admin action |
| FR14 | Group Admin can edit group name, description, age limit and colour theme at any time without a request |
| FR15 | A group has a minimum age limit; it does not have a profile picture |
| FR16 | Colour theme set at group level applies to all rooms within it |
| FR17 | Raising a group's age limit automatically removes existing members who no longer meet it |
| FR18 | Users can see all groups regardless of age, but are rejected if they try to join one they don't qualify for |
| FR19 | An existing Group Admin can promote any group member to Group Admin |
| FR20 | If multiple Group Admins exist, any one can demote another (group must have >= 1 Admin) |
| FR21 | A Group Admin can step down only if another admin is promoted first |
| FR22 | No limit on how many groups a single user can administer |
| FR23 | Group Admin can view full member list and banned-user list for their own group only |
| FR24 | Group Admin can remove/kick a member without deleting their account; can also permanently ban a user from their specific group |

### 3.3 Channels / Chat rooms

| ID | Requirement |
| ---- | ------------- |
| FR25 | A group may have zero or unlimited chat rooms |
| FR26 | Regular users propose new channels; Group Admin approves or rejects |
| FR27 | Rejected channel requests must include a reason |
| FR28 | Requests cannot be cancelled once submitted |
| FR29 | Users can view their own pending requests and history of past rejected requests |
| FR30 | Group Admin can edit/rename an existing chat room |
| FR31 | A chat room inherits its parent group's colour theme |

### 3.4 Real Time Chat Behaviour

| ID | Requirement |
| ---- | ------------- |
| FR32 | A user in a room can see a list of all users currently in that room |
| FR33 | Users receive a join/leave notification while present in a room |
| FR34 | A Group Admin is visibly indicated as Admin while chatting in their group |

### 3.5 Moderation and Audit

| ID | Requirement |
| ---- | ------------- |
| FR35 | Super Admin cannot ban a user directly without a prior report/request |
| FR36 | Super Admin cannot self-approve their own moderation actions |
| FR37 | Super Admin has an audit log page, filterable by type and sorted by date |


## 4. Data Structures

Data is stored in MongoDB. Every document has a MongoDB `_id` (an ObjectId); API responses also expose it as a string `id` field for the Angular client. Documents carry `createdAt` / `updatedAt` timestamps (the audit log uses a single `timestamp` field instead, since entries are append-only). Fields that reference other documents (for example `author`, `requestedBy`, `groupId`) store ObjectIds and are resolved to the needed fields when returned to the client.

**User**
```json
{
  "id": "string",
  "email": "string (unique, lowercased)",
  "username": "string",
  "password": "string (bcrypt hash, never returned to the client)",
  "isSuperAdmin": "boolean",
  "groups": ["groupId"],
  "isBanned": "boolean"
}
```

**Group**
```json
{
  "id": "string",
  "name": "string",
  "description": "string",
  "ageLimit": "number",
  "colourTheme": "string",
  "channels": ["channelId"],
  "admins": ["userId"],
  "members": ["userId"],
  "bannedMembers": ["userId"]
}
```

**Channel**
```json
{
  "id": "string",
  "name": "string",
  "groupId": "string",
  "members": ["userId"]
}
```

**Message**
```json
{
  "id": "string",
  "channelId": "string",
  "author": "userId",
  "content": "string",
  "imageData": "string (optional; empty string when the message is text only)"
}
```
A message must carry text, an image, or both.

**GroupRequest** (request to create a brand new group, approved by the Super Admin)
```json
{
  "id": "string",
  "groupName": "string",
  "description": "string",
  "ageLimit": "number",
  "colourTheme": "string",
  "requestedBy": "userId",
  "status": "pending | approved | rejected",
  "reason": "string",
  "approvedGroupId": "string (nullable, set when approved)"
}
```

**GroupDeletionRequest** (Group Admin requests deletion, approved by the Super Admin)
```json
{
  "id": "string",
  "groupId": "string",
  "requestedBy": "userId",
  "status": "pending | approved | rejected",
  "reason": "string"
}
```

**ChannelRequest** (propose a new channel in a group, approved by the Group Admin)
```json
{
  "id": "string",
  "channelName": "string",
  "groupId": "string",
  "requestedBy": "userId",
  "status": "pending | approved | rejected",
  "reason": "string"
}
```

**GroupJoinRequest** (request to join an existing group, approved by the Group Admin)
```json
{
  "id": "string",
  "groupId": "string",
  "requestedBy": "userId",
  "status": "pending | approved | rejected",
  "reason": "string"
}
```

**ChannelJoinRequest** (request to join an existing channel, approved by the Group Admin)
```json
{
  "id": "string",
  "channelId": "string",
  "groupId": "string",
  "requestedBy": "userId",
  "status": "pending | approved | rejected",
  "reason": "string"
}
```

**AuditLogEntry**
```json
{
  "id": "string",
  "type": "string (e.g. 'group_request_approved', 'member_banned', 'group_deleted')",
  "actor": "userId",
  "target": "string (id of the affected group/channel/user, kept as a plain string so it can point at any entity type)",
  "details": "string",
  "timestamp": "ISO date string"
}
```

## 5. Angular Architecture

The client is an Angular 22 standalone-component application using the new `@Service()` decorator and `inject()` function for dependency injection. Models are declared as TypeScript interfaces exported directly from their service files rather than separate model files.

**Components**
- `Login` - email/password authentication form
- `Register` - new account creation form
- `Dashboard` - main view after login: the user's groups, groups they can request to join, their own pending join requests, the channels of the selected group, and channel actions (enter chat / request to join)
- `ChatRoom` - real-time chat view: message history, live messages, join/leave notifications, member list, and an ADMIN badge on admins' messages
- `GroupAdmin` - group management for a Group Admin: member list with promote/demote/kick/ban, banned-user list with unban, group settings, and the three pending-request queues (group-join, channel-join, channel-create)
- `SuperAdmin` - super-admin view: pending group-creation and group-deletion requests, and the audit log
- `GroupCreate` - form to submit a new-group creation request
- `Profile` - account settings (view email, edit username/password)

**Services**
- `Auth` - login, logout, register, and current-user session (stored in localStorage)
- `Group` - groups, group members, group settings, and member management (promote/demote/kick/ban/unban)
- `Channel` - channels for a group, and channel creation
- `Message` - fetches channel message history over HTTP
- `SocketService` - wraps the Socket.IO connection: connect/identify, join/leave a channel, send a message, and observable streams for incoming messages, presence events, and errors
- `GroupRequest`, `GroupDeletionRequest`, `ChannelRequest`, `GroupJoinRequest`, `ChannelJoinRequest` - the five request/approval workflows (create/list/approve/reject)
- `AuditLog` - fetches and filters audit log entries
- `UserReport` - member-to-member reports requesting a kick or ban (create/list/approve/reject)

**Routes**
- `/login` -> Login
- `/register` -> Register
- `/dashboard` -> Dashboard
- `/group-create` -> GroupCreate
- `/dashboard/group/:groupId/channel/:channelId` -> ChatRoom
- `/dashboard/group/:groupId/admin` -> GroupAdmin
- `/superadmin` -> SuperAdmin
- `/profile` -> Profile
- `''` redirects to `/login`; any unknown path (`**`) also redirects to `/login`

Access control is enforced primarily on the server. On the client, each protected component checks the current user on load (redirecting to `/login` if absent, and the admin views redirect away a user who is not an admin of that group / not the super admin).

## 6. Server Endpoints

The Express API is mounted under `/api`. Because this phase does not implement token/session authentication, sensitive endpoints follow a "trusted actor" pattern: the client sends the acting user's id (as `actor` in the body or query), and the server looks that user up and checks their role/permissions before acting. This is a known limitation, documented in Section 7.

**Authentication**
| Method | Route | Description |
|--------|-------|-------------|
| POST | /api/register | Create a user account (email + password); password is bcrypt-hashed and never returned |
| POST | /api/login | Authenticate by email/password; returns the user object |
| PUT | /api/users/:id | Update a user's own profile (username and/or password) |

**Groups and membership**
| Method | Route | Description |
|--------|-------|-------------|
| GET | /api/groups | List all groups |
| GET | /api/groups/:id | Get a single group |
| POST | /api/groups | Super Admin creates a group directly |
| GET | /api/groups/:id/members | Group Admin: member list (with per-group admin flag) and banned-user list, resolved to emails |
| PATCH | /api/groups/:id | Group Admin updates group settings (name, description, age limit, colour) |
| POST | /api/groups/:id/promote | Group Admin promotes a member to admin |
| POST | /api/groups/:id/demote | Group Admin demotes an admin (the group must keep at least one admin) |
| POST | /api/groups/:id/kick | Group Admin removes a member (also removed from the group's channels) |
| POST | /api/groups/:id/ban | Group Admin bans a member from this group |
| POST | /api/groups/:id/unban | Group Admin lifts a group ban |

**Channels and messages**
| Method | Route | Description |
|--------|-------|-------------|
| GET | /api/channels?groupId=:id | List channels in a group |
| POST | /api/channels | Group Admin creates a channel directly |
| GET | /api/messages?channelId=:id&actor=:userId | Message history for a channel (channel member or group admin only) |

**Request / approval workflows**
| Method | Route | Description |
|--------|-------|-------------|
| POST | /api/group-requests | User requests the creation of a new group |
| GET | /api/group-requests | List group-creation requests (Super Admin: all; user: own) |
| PATCH | /api/group-requests/:id/approve | Super Admin approves, creating the group |
| PATCH | /api/group-requests/:id/reject | Super Admin rejects |
| POST | /api/group-deletion-requests | Group Admin requests deletion of their group |
| GET | /api/group-deletion-requests | List deletion requests |
| PATCH | /api/group-deletion-requests/:id/approve | Super Admin approves; cascades deletion of channels, pending requests, and memberships |
| PATCH | /api/group-deletion-requests/:id/reject | Super Admin rejects |
| POST | /api/channel-requests | Group member proposes a new channel |
| GET | /api/channel-requests | List channel-creation requests (admins see their groups') |
| PATCH | /api/channel-requests/:id/approve | Group Admin approves, creating the channel |
| PATCH | /api/channel-requests/:id/reject | Group Admin rejects |
| POST | /api/group-join-requests | A non-member requests to join an existing group |
| GET | /api/group-join-requests | List group-join requests |
| PATCH | /api/group-join-requests/:id/approve | Group Admin approves, adding the user to the group |
| PATCH | /api/group-join-requests/:id/reject | Group Admin rejects |
| POST | /api/channel-join-requests | A group member requests to join an existing channel |
| GET | /api/channel-join-requests | List channel-join requests |
| PATCH | /api/channel-join-requests/:id/approve | Group Admin approves, adding the user to the channel |
| PATCH | /api/channel-join-requests/:id/reject | Group Admin rejects |

**Audit log**
| Method | Route | Description |
|--------|-------|-------------|
| GET | /api/audit-log | Super Admin fetches audit entries (filterable by type, sorted newest first) |
| GET | /api/audit-log/types | Distinct entry types, for the filter dropdown |

### 6.1 Socket.IO events

Real-time chat runs over Socket.IO on the same HTTP server. Identity is established once, in a connection middleware: the client sends its user id in the connection handshake (`auth.userId`), and the server resolves the user and attaches it to the socket before any event is handled, which avoids a race between identifying and the first action.

| Direction | Event | Purpose |
|-----------|-------|---------|
| client -> server | join-channel | Join a channel's room (server verifies channel membership or group-admin access) |
| client -> server | send-message | Persist a message and broadcast it (`{ channelId, content, imageData }`) |
| client -> server | leave-channel | Leave a channel's room |
| server -> room | new-message | A new message, delivered to everyone in the room (sender included) |
| server -> room | presence | Join/leave notification text for the other members of the room |
| server -> client | error-message | A problem with the last action (e.g. not a channel member) |

## 7. Key Architecture Decisions

**MongoDB via the native driver.** Persistence uses MongoDB accessed through the official `mongodb` Node.js driver. The data layer exposes a single shared connection (`connectDB` / `getDb`), and small helpers handle the things an ODM would normally provide: casting string ids to ObjectIds, adding a string `id` alongside `_id` for the client, and resolving referenced documents (the equivalent of a populate) for list responses.

**Trusted-actor authorization (known limitation).** This phase does not implement JWT or session authentication. Instead, the client sends the acting user's id with sensitive requests and the server verifies that user's role and permissions server-side on every such endpoint. This keeps the permission logic real and centralized, but it trusts the client's claimed identity, so it is not secure against a malicious client. Proper authentication is the natural next step.

**Two-tier membership.** Access is gated at two levels. A user must be an approved member of a group before they can request to join a channel within it, and must be an approved channel member (or the group's admin) before they can read or post in that channel. This is enforced on both the REST endpoints and the Socket.IO handlers (defense in depth).

**Defense in depth and auditing.** Every sensitive action re-checks permissions on the server regardless of what the UI allows, and group/channel/request lifecycle actions are written to an append-only audit log that the Super Admin can review and filter.

**Images are carried on the message, not uploaded separately.** There is no upload endpoint and no file storage. An image is passed as a string on the `send-message` socket event and persisted on the message document itself, and a
message is valid if it has text, an image, or both. This keeps the data path simple with no storage layer to configure, at the cost of bounded image size and heavier history responses, since image bytes come back with every fetch. Object
storage with a URL reference on the message would be the production approach.

## 8. Testing

The application is tested at three levels: backend route (integration) tests, frontend unit tests, and an end-to-end test driving the real browser against the full stack.

### 8.1 Methodology

**Backend route tests** use Vitest with `supertest` to fire real HTTP requests at the Express app, and `mongodb-memory-server` to run each test against a throwaway in-memory MongoDB. The app is refactored so `index.js` exports the Express app and only binds a port when run directly, which lets the tests import the app without starting a live server. Each test seeds the preconditions it needs (users, groups, channels) directly in the in-memory database, exercises the real endpoint over HTTP, and asserts on both the response and the resulting database state. The database is wiped between tests so each one is independent.

**Frontend unit tests** use Vitest with the Angular `TestBed`. Every service and every component has at least a creation test verifying it constructs with its dependencies wired (via `provideHttpClient` / `provideHttpClientTesting`, a router, and a stub `ActivatedRoute`); the `Auth` service additionally has an HTTP test asserting it calls the correct endpoint.

**End-to-end testing** uses Cypress. One happy-path spec registers a new user, follows the redirect to the login page, logs in, and asserts the dashboard loads with its real data. This runs against the real Angular app, Express API, and MongoDB together.

### 8.2 Test coverage

| Area | Framework | Files | Tests | What is verified |
|------|-----------|-------|-------|------------------|
| Auth routes | Vitest + supertest | auth.test.js | 4 | Register (incl. email lowercasing, no password returned, duplicate rejected), login success and wrong-password rejection |
| Group routes | Vitest + supertest | groups.test.js | 7 | List, 404 on missing, super-admin create, non-admin rejected, member list with admin flag, promote, last-admin demote guard |
| Channel routes | Vitest + supertest | channels.test.js | 3 | List by group, admin creates channel, non-admin rejected |
| Message routes | Vitest + supertest | messages.test.js | 3 | Member access returns history, non-member rejected, missing params rejected |
| Group-create requests | Vitest + supertest | groupRequests.test.js | 3 | Create pending, super-admin approve creates group + member, non-super approve rejected |
| Channel-create requests | Vitest + supertest | channelRequests.test.js | 3 | Member creates pending, admin approve creates channel, non-admin approve rejected |
| Group-deletion requests | Vitest + supertest | groupDeletionRequest.test.js | 2 | Admin requests deletion, super-admin approve cascades (group + channels removed) |
| Group-join requests | Vitest + supertest | groupJoinRequests.test.js | 3 | Non-member requests, existing member rejected, admin approve adds member |
| Channel-join requests | Vitest + supertest | channelJoinRequests.test.js | 3 | Member requests, non-group-member blocked (two-tier gate), admin approve adds channel member |
| Audit log | Vitest + supertest | auditLog.test.js | 2 | Regular user denied, super-admin receives the log |
| Angular services | Vitest + TestBed | *.spec.ts (11 services) | 12 | Each service constructs; Auth also verifies its login HTTP call |
| Angular components | Vitest + TestBed | *.spec.ts (9 components + App) | 10 | Each component constructs with its dependencies |
| End-to-end | Cypress | auth.cy.ts | 1 | Register -> redirect to login -> login -> dashboard loads |

Backend: 33 tests across 10 route modules. Frontend: 22 unit tests. End-to-end: 1 full-stack flow.

Backend tests run with `npm test` in `server/`; frontend unit tests with `npm test` in `client/`; the Cypress e2e with `npm run e2e` (with the app and API running).

## 9. Design Documents / Storyboards

### Chat Room View
![Chat room wireframe](./design-docs/chatroom-wireframe.png)

### Login View
![Login wireframe](./design-docs/login-wireframe.png)

### Register View
![Register wireframe](./design-docs/register-wireframe.png)

### Dashboard
![Dashboard wireframe](./design-docs/dashboard-wireframe.png)

Clicking a rejected request's status reveals the rejection reason.

### Group Creation View
![Group creation wireframe](./design-docs/group-creation-wireframe.png)

### Group Admin View
![Group admin wireframe](./design-docs/group-admin-wireframe.png)

Rejecting a request opens a dialog that requires a reason.

### Super Admin View
![Super admin wireframe](./design-docs/superadmin-wireframe.png)

### User Settings View
![Settings wireframe](./design-docs/settings-wireframe.png)

If user tries to leave a group he/she is the only admin in he/she will get his request to leave automatically rejected. 
Also leaving a group will remove the user from channels which were in that group.
