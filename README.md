# HelpDesk — Ticketing / Support System (v2)

A full MERN + JWT helpdesk application: ticket lifecycle, agent assignment, SLA timers with breach detection, and threaded replies (with internal agent-only notes). Real-time updates via Socket.io.

## Stack

- **MongoDB** + Mongoose — tickets, comments, users, auto-incrementing ticket numbers
- **Express** — REST API, JWT auth, role-based access control (customer / agent / admin)
- **React** (Vite) — SPA frontend with React Router, Axios, Socket.io client
- **JWT** — stateless auth, tokens stored client-side
- **node-cron** — background job that flags SLA breaches every minute
- **Socket.io** — live ticket/comment/SLA-breach updates across connected clients

## Features

- **Ticket lifecycle**: `open → in_progress → on_hold → resolved → closed`, plus `reopened` (auto-triggers when a customer replies to a resolved ticket, or manually).
- **Assignment**: agents/admins assign tickets to any agent; unassigned queue filter; auto-moves `open → in_progress` on assignment.
- **SLA timers**: response and resolution due dates computed from priority at creation (configurable in `.env`, minutes). Live status is one of `on-track / at-risk / breached / met`. A cron job checks every minute and permanently flags breaches + emits a socket alert, even if no one has the ticket open.
- **Threaded replies**: unlimited-depth comment threads per ticket, plus **internal notes** visible to staff only. First agent reply is tracked automatically to satisfy the response SLA.
- **Role-based views**: customers only see their own tickets; agents/admins see everything and get a dashboard with SLA breach counts.
- **Full history log** per ticket (created, assigned, status changed, priority changed → SLA recalculated, first response, SLA breaches).

## Project Structure

```
helpdesk-system/
├── backend/
│   ├── config/db.js
│   ├── models/          # User, Ticket, Comment, Counter
│   ├── middleware/       # auth (JWT), errorHandler
│   ├── controllers/      # auth, user, ticket, comment
│   ├── routes/
│   ├── utils/            # slaCalculator, generateToken, seed
│   ├── jobs/slaChecker.js # cron: flags SLA breaches every minute
│   └── server.js
├── frontend/
│   └── src/
│       ├── api/axios.js       # JWT-attached axios instance
│       ├── context/AuthContext.jsx
│       ├── hooks/useSocket.js
│       ├── components/        # Navbar, Badges, TicketCard, CommentThread, PrivateRoute
│       └── pages/              # Login, Register, TicketList, TicketDetail, CreateTicket, Dashboard, AdminUsers
└── docker-compose.yml
```

## Quick Start

### Option A — Docker Compose (easiest)

Requires Docker + Docker Compose installed locally.

```bash
cd helpdesk-system
docker compose up --build
```

- Frontend: http://localhost:5173
- Backend API: http://localhost:5000/api
- MongoDB: mongodb://localhost:27017/helpdesk

Then seed demo data (run once, in a separate terminal):

```bash
docker compose exec backend npm run seed
```

### Option B — Run locally (Node + MongoDB installed)

**1. Start MongoDB** (locally installed, or point `MONGO_URI` at Atlas):

```bash
mongod --dbpath /path/to/data
```

**2. Backend**

```bash
cd backend
cp .env.example .env      # edit JWT_SECRET, MONGO_URI as needed
npm install
npm run seed               # optional: creates demo users + tickets
npm run dev                 # nodemon, http://localhost:5000
```

**3. Frontend**

```bash
cd frontend
cp .env.example .env
npm install
npm run dev                 # http://localhost:5173
```

### Demo accounts (after running `npm run seed`)

All passwords: `password123`

| Role     | Email                  |
|----------|-------------------------|
| Admin    | admin@helpdesk.test     |
| Agent    | sam@helpdesk.test       |
| Agent    | priya@helpdesk.test     |
| Customer | jordan@example.test     |
| Customer | riley@example.test      |

## Configuring SLA targets

Edit `backend/.env` — targets are in **minutes** per priority:

```
SLA_URGENT_RESPONSE=15      SLA_URGENT_RESOLUTION=240
SLA_HIGH_RESPONSE=30        SLA_HIGH_RESOLUTION=480
SLA_MEDIUM_RESPONSE=120     SLA_MEDIUM_RESOLUTION=1440
SLA_LOW_RESPONSE=480        SLA_LOW_RESOLUTION=4320
```

Due dates are calculated once at ticket creation. Changing priority on an existing ticket recalculates both due dates (anchored to the original creation time) and logs it in the ticket history.

## API Reference (summary)

All routes except `/auth/register` and `/auth/login` require `Authorization: Bearer <token>`.

| Method | Route | Access | Description |
|---|---|---|---|
| POST | `/api/auth/register` | Public | Create a customer account |
| POST | `/api/auth/login` | Public | Log in, returns JWT |
| GET | `/api/auth/me` | Private | Current user profile |
| GET | `/api/users?role=agent` | agent/admin | List users (for assignment dropdown) |
| POST | `/api/users` | admin | Create agent/admin account |
| PUT | `/api/users/:id` | admin | Update role / active status |
| POST | `/api/tickets` | Private | Create ticket (SLA due dates computed) |
| GET | `/api/tickets` | Private | List tickets (role-scoped, filterable: status, priority, assignedTo, category, search, unassigned, breached) |
| GET | `/api/tickets/:id` | Private | Ticket detail + live SLA status |
| PATCH | `/api/tickets/:id` | agent/admin | Update priority/category/tags/subject (recalculates SLA on priority change) |
| PATCH | `/api/tickets/:id/status` | Private | Lifecycle transition (customers limited to reopen/close their own) |
| PATCH | `/api/tickets/:id/assign` | agent/admin | Assign/unassign an agent |
| GET | `/api/tickets/stats/overview` | agent/admin | Dashboard counts + SLA breach stats |
| DELETE | `/api/tickets/:id` | admin | Delete ticket + its comments |
| GET | `/api/tickets/:ticketId/comments` | Private | Threaded comments (internal notes hidden from customers) |
| POST | `/api/tickets/:ticketId/comments` | Private | Add comment/reply (`parent`, `isInternalNote`) |
| PUT | `/api/comments/:id` | Private | Edit own comment |
| DELETE | `/api/comments/:id` | Private | Delete own comment (or admin) |

## Notes & next steps

- Passwords are hashed with bcrypt; JWTs expire per `JWT_EXPIRES_IN`.
- Rate limiting (`express-rate-limit`) and `helmet` are applied globally.
- File attachments have schema support (`ticket.attachments`, `comment.attachments`) but no upload endpoint is wired up yet — add S3/multer if needed.
- Email notifications aren't included; the Socket.io events (`ticket:created`, `ticket:updated`, `comment:created`, `sla:breach`) are good hooks for adding them.
- For production, set `NODE_ENV=production`, use a strong `JWT_SECRET`, and run the frontend as a static build (`npm run build`) behind a proper web server or CDN.
