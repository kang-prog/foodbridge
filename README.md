# FoodBridge

**FoodBridge** connects verified restaurants with surplus food to nearby NGOs before pickup deadlines expire. Built as a clean, secure, interview-ready full-stack project using **React, TypeScript, Tailwind CSS, Leaflet/OpenStreetMap, Node.js, Express, Socket.IO, Prisma, and PostgreSQL with PostGIS**.

- **Live App:** https://foodbridge-two-omega.vercel.app
- **OpenAPI Docs:** https://foodbridge-two-omega.vercel.app/api/docs
- **Stack on Vercel:** Vercel Services (`client/` Vite SPA + `server/` Docker container) backed by Neon Postgres with PostGIS 3.6

---

## Key Features

- **Role-Based Access Control (`RESTAURANT`, `NGO`, `ADMIN`)**
  - Restaurants post surplus food (title, type, weight, estimated meals, photo, map pin, pickup deadline).
  - NGOs discover nearby available listings on a **list or interactive Leaflet map**, claim a pickup, and mark it **Picked up**.
  - Admins verify/reject partner organizations (`PENDING → VERIFIED / REJECTED`) and monitor live impact statistics and 14-day rescue trends.
- **Distance + Urgency Matching (PostGIS)**
  - Stores coordinates as `geography(Point, 4326)` with **GiST** spatial indexes.
  - Filters via `ST_DWithin` and ranks available food using `60% proximity + 40% pickup urgency`.
- **Zero Double-Claims (Concurrency Safe)**
  - Claims run inside a PostgreSQL transaction using a single atomic conditional `UPDATE ... WHERE status = 'AVAILABLE' AND pickup_deadline > NOW() RETURNING id`.
  - Simultaneous claims return exactly one `200 OK` and one `409 Conflict`.
- **Two-Layer Expiry Enforcement**
  - Authoritative SQL guard (`pickup_deadline > NOW()`) prevents claiming or listing expired food immediately.
  - Periodic background sweep (60s) transitions overdue rows to `EXPIRED` and broadcasts `listing:expired`.
- **Real-Time Updates & Persistent Notifications (Socket.IO)**
  - PostGIS routes `listing:created` alerts only to verified NGOs whose notification radius covers the pickup point.
  - Status changes (`listing:claimed`, `listing:picked_up`, `listing:expired`, `account:verified`) update open dashboards live.
- **Security & API Quality**
  - Layered architecture: `routes → controllers → services → repositories`.
  - `bcryptjs` password hashing (cost 12), short-lived JWT access tokens + rotated SHA-256-hashed HttpOnly refresh cookies.
  - Zod request validation, Helmet, CORS allowlist, rate limiting, `multer` image validation (JPEG/PNG/WebP, 3 MB max), parameterized SQL only, central error handler, and OpenAPI docs at `/api/docs`.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 18, TypeScript, Vite, Tailwind CSS, TanStack Query, Leaflet + OpenStreetMap, Recharts, Socket.IO Client |
| **Backend** | Node.js 20, Express, TypeScript, Socket.IO, Zod, Prisma ORM, `bcryptjs`, JWT, Multer, Swagger UI, Pino |
| **Database** | PostgreSQL 16 + PostGIS 3.4 (GiST spatial indexes, partial indexes, DB `CHECK` constraints) |
| **Testing** | Vitest + Supertest (auth, RBAC, token rotation, concurrent double-claim, expiry sweep) |
| **Deployment** | Docker & Docker Compose (full stack + Nginx) and Vercel (frontend SPA) |

---

## Local Development

### Prerequisites
- Node.js 20+
- Docker Desktop (for PostgreSQL + PostGIS)

### 1. Start PostgreSQL + PostGIS
```bash
docker compose up -d
```

### 2. Configure & Run Backend
```bash
cd server
cp .env.example .env
npm install
npm run prisma:generate
npm run prisma:migrate:deploy
npm run prisma:seed
npm run dev
```
- API: `http://localhost:4000/api/health`
- Interactive OpenAPI Docs: `http://localhost:4000/api/docs`

### 3. Run Frontend
```bash
cd client
npm install
npm run dev
```
- Web App: `http://localhost:5173` (Vite proxies `/api`, `/uploads`, and `/socket.io` to port `4000`)

### Seeded Demo Accounts
Password for all demo accounts: **`FoodBridge123!`**

| Role | Email | Status |
| :--- | :--- | :--- |
| Admin | `admin@foodbridge.org` | VERIFIED |
| Restaurant | `spicegarden@demo.foodbridge.org` | VERIFIED |
| Restaurant | `crumb@demo.foodbridge.org` | VERIFIED |
| Restaurant | `harborcafe@demo.foodbridge.org` | PENDING |
| NGO | `hope@demo.foodbridge.org` | VERIFIED |
| NGO | `seva@demo.foodbridge.org` | VERIFIED |
| NGO | `brightmeals@demo.foodbridge.org` | PENDING |

---

## Running Tests

Create a dedicated test database with PostGIS once, migrate it, and run Vitest:

```bash
docker exec -it foodbridge-db psql -U foodbridge -c "CREATE DATABASE foodbridge_test;"
cd server
DATABASE_URL="postgresql://foodbridge:foodbridge_dev@localhost:5433/foodbridge_test?schema=public" npx prisma migrate deploy
npm test
```

---

## Deployment

### Option A: Full-Stack Docker Compose (Recommended for Socket.IO + Uploads + Expiry Job)
Runs **PostGIS DB**, **Express + Socket.IO API**, and **Nginx-served React SPA** together:

```bash
docker compose -f docker-compose.prod.yml up --build -d
```
- Web app: `http://localhost:8080`
- API health: `http://localhost:4000/api/health`
- Optional seed inside running container:
  ```bash
  docker compose -f docker-compose.prod.yml exec api npm run prisma:seed
  ```
> Set strong `POSTGRES_PASSWORD`, `JWT_ACCESS_SECRET` (32+ chars), `CORS_ORIGIN`, and `COOKIE_SECURE=true` (when served over HTTPS) in your production environment.

### Option B: Frontend on Vercel + Dockerized Backend / Managed PostGIS
1. Deploy the backend container (`server/Dockerfile`) to a container host (Render, Railway, Fly.io, or a VPS) connected to a PostgreSQL + PostGIS database (e.g., Neon, Supabase, or Docker PostGIS).
   - Set `CORS_ORIGIN` to your Vercel domain (e.g., `https://foodbridge.vercel.app`).
   - Set `COOKIE_SECURE=true` and `COOKIE_SAME_SITE=none` when frontend and backend are on different domains over HTTPS.
2. Deploy `client/` to Vercel:
   - Root Directory: `client`
   - Framework Preset: `Vite`
   - Environment Variable: `VITE_API_ORIGIN=https://your-backend-domain.com`
   - `client/vercel.json` handles SPA client-side route rewrites automatically.

---

## Project Structure

```text
food_bridebg/
├── docker-compose.yml          # Local PostgreSQL + PostGIS
├── docker-compose.prod.yml     # Full-stack db + api + web (Nginx)
├── server/
│   ├── Dockerfile
│   ├── prisma/                 # Schema, PostGIS SQL migration, seed.ts
│   └── src/
│       ├── config/             # env (Zod), db (Prisma), logger (Pino)
│       ├── middlewares/        # auth, validate, rateLimit, upload, errorHandler
│       ├── routes/             # Thin Express routers
│       ├── controllers/        # HTTP handlers
│       ├── services/           # Business rules & event orchestration
│       ├── repositories/       # Prisma + parameterized PostGIS raw SQL
│       ├── realtime/           # Socket.IO JWT auth & room emitters
│       ├── jobs/               # Periodic listing expiry sweep
│       ├── docs/               # OpenAPI 3.0 specification
│       └── tests/              # Auth, concurrency claim & expiry integration tests
└── client/
    ├── Dockerfile
    ├── nginx.conf
    ├── vercel.json
    └── src/
        ├── api/                # Fetch client with silent refresh rotation
        ├── context/            # AuthContext & SocketContext (live toasts)
        ├── components/         # UI primitives, Navbar, ListingCard, Leaflet map
        └── pages/              # Landing, Login, Register, Role dashboards
```

---

## License

MIT
