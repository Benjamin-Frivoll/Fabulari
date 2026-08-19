# Phase 1

**Name:** Benjamin Sundell Frivoll
**Snumber:** s5491845
**Workshop time:** Thursday 11:00 AM - 12:50 PM

## 1. Overview

This is a full-Stack real-time chat application using the MEAN stack with Socket.IO for real-time communication. Users can exchange text and image messages, and admin users can manage other users, groups and channels.

In Phase 1, I will focus on developing a good user interface, basic authentication and persistent storage of users, groups and channels to a server-side JSON file.

## 2. Git Strategy

This project uses a feature branch workflow. The 'main' branch always contains a working and stable version of the application, while the different branches will be utilised to implement different features. When the features work as they are supposed to, they will be merged into the main branch.

Commits are made frequently and in small logical increments. This is done to make debugging and finding out where and when a potentially broken function was added easier. It is also better to have multiple commits to make it easier for new developers to get to know the codebase.

## 3. Functional Requirements

### 3.1 Roles and Accounts

| ID | Requirement |
| ---- | ------------- |
| FR1 | Three roles exist: Regular User, Group Admin, Super Admin |
| FR2 | Exactly one Super Admin exists in the system |
| FR3 | Users self-register; accounts cannot be created directly by an admin |
| FR4 | Users can edit all profile fields except mail |
| FR5 | Profiles are private; no public view exists |
| FR6 | A username is optional |
| FR7 | Regular users cannot directly contact the Super Admin |
| FR8 | Super Admin can permanently ban/delete a user, but only in response to a Group Admin's request |
| FR9 | A permanent ban is hard delete; the associated email can never be used again |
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
| FR21 | A Group Admin can step down only if another admin in promoted first |
| FR22 | No limit on how many groups a singe user can administer |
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
| FR31 | A chat room inherits its parent  group's colour theme |

### 3.3 Real Time Chat Behaviour

| ID | Requirement |
| ---- | ------------- |
| FR32 | A user in a room can see a list of all users currently in that room |
| FR33 | Users receive a join/leave notification while present in a room |
| FR34 | A Group Admin is visibly indicated as Admin while chatting in their group |

### 3.4 Moderation and Audit
| ID | Requirement |
| ---- | ------------- |
| FR35 | Super Admin cannot ban a user directly without a prior report/request |
| FR36 | Super Admin cannot self-approve their own moderation actions |
| FR37 | Super Admin has an audit log page, filterable by type and sorted by date |


## 4. Data Structures

**User**
```json
{
  "id": "string (unique)",
  "username": "string",
  "password": "string",
  "role": "string",
  "groups": ["groupId1", "groupId2"]
}
```

**Group**
```json
{
  "id": "string (unique)",
  "name": "string",
  "description": "string",
  "ageLimit": "number",
  "colourTheme": "string",
  "channels": ["channelId1", "channelId2"],
  "admins": ["userId1", "userId2"],
  "members": ["memberId1", "memberId2"],
  "bannedMembers": ["userId3"]
}
```

***GroupRequest***
```json
{
  "id": "string (unique)",
  "groupName": "string",
  "groupId": "string",
  "requestedBy": "userId",
  "status": "string (pending | approved | rejected)",
  "reason": "string"
}
```

**Channel**
```json
{
  "id": "string (unique)",
  "name": "string",
  "groupId": "string",
  "members": ["userId1", "userId2"]
}
```

***ChannelRequest***
```json
{
  "id": "string (unique)",
  "channelName": "string",
  "groupId": "string",
  "requestedBy": "userId",
  "status": "string (pending | approved | rejected)",
  "reason": "string"
}
```

## 5. Angular Architecture

**Components**
- `LoginComponent` - handles username/password authentication
- `DashboardComponent` - main view after login, layout differs by role
- `AdminPanelComponent` - user/group/channel management (admin only)
- `UserListComponent` - displays and manages users
- `GroupListComponent` - displays and manages groups
- `ChannelListComponent` - displays and manages channels

**Services**
- `AuthService` - handles login/logout, stores current user session
- `UserService` - CRUD operations on users via the backend API
- `GroupService` - CRUD operations on groups
- `ChannelService` - CRUD operations on channels

**Models**
- `user.model.ts`, `group.model.ts`, `channel.model.ts` - Typescript interfaces matching the JSON data structure above

**Routes**
- `/login` -> LoginComponent
- `/dashboard` -> DashboardComponent (auth guard)
- `/admin` -> AdminPanelComponent (auth guard, admin role only)

## 6. Server Endpoints

| Method | Route | Description |
|--------|-------|--------------|
| POST | /api/login | Authenticate user, return user object/session |
| GET | /api/users/ | Get all users |
| POST | /api/users | Create a new user |
| PUT | /api/users/:id | Update a user (e.g role change) |
| DELETE | /api/users/:id | Delete a user |
| GET | /api/groups | Get all groups |
| POST | /api/groups | Create a new group |
| DELETE | /api/groups/:id | Delete a group |
| GET | /api/channels | Get all channels |
| POST | /api/channels | Create a new channel |
| DELETE | /api/channels/:id | Delete a channel |

## 7. Design Documents / Storyboards

### Chat Room View
![Chat room wireframe](./design-docs/chatroom-wireframe.png)

### Login View
![Chat room wireframe](./design-docs/login-wireframe.png)

### Register View
![Chat room wireframe](./design-docs/register-wireframe.png)

### Dashboard
![Dashboard wireframe](./design-docs/dashboard-wireframe.png)

Clicking a rejected request's status reveals the rejection reason.

### Group Creation View
![Dashboard wireframe](./design-docs/group-creation-wireframe.png)

### Group Admin View
![Dashboard wireframe](./design-docs/group-admin-wireframe.png)

Clicking reject will prompt a window where you need to formulate a reason for rejecting

### Super Admin View
![Dashboard wireframe](./design-docs/superadmin-wireframe.png)

### User Settings View
![Dashboard wireframe](./design-docs/settings-wireframe.png)

If user tries to leave a group he/she is the only admin in he will get his request to leave automatically rejected. 
Also leaving a group will also remove the channels which were in that group.




