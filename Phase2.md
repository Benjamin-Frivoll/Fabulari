# Phase 2

**Name:** Benjamin Sundell Frivoll
**Snumber:** s5491845
**Workshop time:** Thursday 11:00 AM - 12:50 PM

## 1. Overview

Fabulari is a full-stack real-time chat application built on the MEAN stack (MongoDB, Express, Angular, Node.js) with Socket.IO for real-time messaging. Users register and log in, join groups and channels through an approval workflow, and chat in real time within channels they belong to.

In Phase 2 the application was taken from the Phase 1 UI scaffold to a working full-stack system:
- The persistence layer was migrated from server-side JSON files to **MongoDB**, accessed through the **native MongoDB Node.js driver** (the assignment spec does not permit Mongoose).
- A complete **request/approval workflow** backend was built for creating groups, creating channels, deleting groups, and for joining existing groups and channels, with super-admin and group-admin permission checks and audit logging.
- The Phase 1 Angular admin panels were wired to the real backend.
- **Real-time chat** was implemented with Socket.IO: channel rooms, live message delivery, join/leave presence notifications, and an admin badge on messages.
- **Group administration** (promote, demote, kick, ban, unban, edit group settings) was implemented end to end.
- Automated **unit, route, and end-to-end tests** were added (see Section 9).

## 2. Git Strategy

This project uses a trunk-based workflow, with all development committed directly to the 'main' branch. Since this is a solo project with no parallel workstreams or code reviews to coordinate, feature branches would add overhead without providing meaningful isolation. Working on 'main' keeps the history linear and easy to follow, which suits a single-developer assignments.

Commits are made frequently and in small logical increments, with each commit representing one self-contained, working change (for example, adding a single schema, migrating one route file, or wiring up a connection). This makes it straightforward to trace when a specific feature or bug was introduced, keeps individual diffs small enough to review at a glance, and produces a granular history that clearly documents the development process. To mark milestones between assignment phases, annotated Git tags are used (for example, 'phase1-submission') rather than long-lived branches, and a Git worktree is used to keep a working copy of the Phase 1 submission on disk alongside continued Phase 2 development.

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
  "content": "string"
}
```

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

**Components**
- `LoginComponent` - email/password authentication form
- `RegisterComponent` - new account creation form
- `DashboardComponent` - main view after login, layout differs by role
- `ChatRoomComponent` - real time chat view, display chat, user list join/leave notification and admin badge where applicable
- `GroupAdminComponent` - manages view for group admin: member list, channel requests group settings and banned users list
- `SuperAdminComponent` - manages view for super admin: pending group creation requests, audit logs, permanently banned list
- `GroupRequestComponent` - form for user to submit new group creation request
- `ProfileComponent` - user account settings: view email, edit username, edit password, view/leave current group and channel memberships

**Services**
- `AuthService` - handles login/logout, stores current user session
- `UserService` - CRUD operations on users via the backend API
- `GroupService` - CRUD operations on groups
- `ChannelService` - CRUD operations on channels
- `SocketService` - wraps socket.io connection, handles join/leave rooms, sending/receiving messages, and broadcasting join/leave events
- `AuditService` - fetches and filters audit log entries

**Models**
- `user.model.ts`, `group.model.ts`, `channel.model.ts`, `group-request.model.ts`, `channel-request.model.ts`, `audit-log-entry.model.ts`, `group-deletion-request.model.ts` - Typescript interfaces matching the JSON data structure above

**Routes**
- `/login` -> LoginComponent
- `/register` -> RegisterComponent
- `/dashboard` -> DashboardComponent (auth guard)
- `/dashboard/group/:groupId/channel/:channelId` -> ChatRoomComponent(auth guard, group membership guard)
- `/dashboard/group/:groupId/admin` -> GroupAdminComponent (auth guard, group admin guard)
- `/dashboard/group-request` -> GroupRequestComponent (auth guard)
- `/superadmin` -> SuperAdminComponent (auth guard, super admin guard)
- `/profile` -> ProfileComponent (auth guard) 

## 6. Server Endpoints

| Method |	Route |	Description |
|--------|-------|--------------|
| GET | /api/users | View all accounts |
| POST |	/api/register |	Create a new user account |
| POST |	/api/login |	Authenticate user by email/password, return user object/session |
| GET |	/api/users/:id |	Get a single user's profile |
| PUT |	/api/users/:id	| Update a user's own profile (username, password) |
| DELETE |	/api/users/:id |	Super Admin permanently bans a user via soft delete — sets isBanned to true, clears username/password, blocks login (requires prior ban request) |
| POST |	/api/users/:id/ban-request |	Group Admin submits a request to Super Admin to permanently ban a user |
| GET |	/api/groups	| Get all groups |
| GET |	/api/groups/:id	| Get a single group's details |
| PUT	| /api/groups/:id	| Group Admin updates group settings (name, description, age limit, colour) |
| POST	| /api/groups/:id/join |	User requests to join a group (age-checked) |
| POST	| /api/groups/:id/leave	| User leaves a group (blocked if sole admin) |
| PUT	| /api/groups/:id/members/:userId/promote |	Group Admin promotes a member to admin |
| PUT	| /api/groups/:id/members/:userId/demote	| Group Admin demotes another admin |
| POST	| /api/groups/:id/members/:userId/ban	| Group Admin bans a user from this specific group |
| POST	| /api/groups/:id/members/:userId/kick	| Group Admin removes a member without banning |
| POST	| /api/group-requests	| User submits a request to create a new group |
| GET	| /api/group-requests	| Super Admin views all pending group requests |
| PUT	| /api/group-requests/:id |	Super Admin approves/rejects a group request |
| GET	| /api/channels?groupId=:id	| Get all channels for a given group |
| PUT	| /api/channels/:id	| Group Admin edits/renames a channel |
| POST	| /api/channels/:id/leave |	User leaves a channel |
| POST	| /api/channel-requests |	User proposes a new channel |
| GET	| /api/channel-requests |	Group Admin views channel requests for their group |
| PUT	| /api/channel-requests/:id |	Group Admin approves/rejects a channel request (reason required if rejected) |
| GET	| /api/audit-log |	Super Admin fetches audit log entries (filterable by type, sorted by date) |
| POST | /api/groups/:id/delete-request | Group Admin requests deletion of their group |
| PUT | /api/group-deletion-requests/:id | Super Admin approves/rejects a group deletion request |

## 7. Design Documents / Storyboards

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

Clicking reject will prompt a window where you need to formulate a reason for rejecting

### Super Admin View
![Super admin wireframe](./design-docs/superadmin-wireframe.png)

### User Settings View
![Settings wireframe](./design-docs/settings-wireframe.png)

If user tries to leave a group he/she is the only admin in he will get his request to leave automatically rejected. 
Also leaving a group will remove the user from channels which were in that group.




