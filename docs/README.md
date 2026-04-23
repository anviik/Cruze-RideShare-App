# Cruze – Campus Carpooling Platform

> Connect students for affordable, reliable campus commutes.

---

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                        Browser / Mobile                      │
│                  React + Vite + Tailwind CSS                 │
│                   (Vercel – cruze.vercel.app)                │
└───────────────────────┬─────────────────────────────────────┘
                        │  HTTPS / REST
                        ▼
┌─────────────────────────────────────────────────────────────┐
│                  Node.js + Express API                       │
│                    (AWS EC2, port 3001)                      │
│  • JWT auth via Supabase                                     │
│  • Google Maps (distance/duration)                          │
│  • Calls matcher service for ranked results                  │
└────────────────┬────────────────┬───────────────────────────┘
                 │ Supabase SDK   │ HTTP /rank
                 ▼                ▼
┌──────────────────────┐  ┌───────────────────────────────────┐
│  Supabase (managed)  │  │   Python FastAPI Matcher           │
│  • PostgreSQL        │  │   (AWS EC2, port 8000)             │
│  • Auth (JWT)        │  │   • Haversine distance             │
│  • Row Level Security│  │   • Pickup & detour scoring        │
│  • Realtime          │  │   • Deterministic ranking          │
└──────────────────────┘  └───────────────────────────────────┘
```

---

## Tech Stack

| Layer      | Technology                                  |
|------------|---------------------------------------------|
| Frontend   | React 18, Vite, Tailwind CSS, React Router  |
| Backend    | Node.js 20, Express, @supabase/supabase-js  |
| Matcher    | Python 3.11, FastAPI, Pydantic, Uvicorn     |
| Database   | Supabase (PostgreSQL 15)                    |
| Auth       | Supabase Auth (JWT, email/password)         |
| Maps       | Google Maps JS API + Places + Directions    |
| Testing    | Vitest, Supertest/Jest, Pytest              |
| CI/CD      | GitHub Actions                              |
| Deployment | Vercel (frontend), AWS EC2 + Docker (APIs)  |
| Backups    | pg_dump → AWS S3 (daily cron)               |

---

## Project Structure

```
cruze/
├── frontend/              # React + Vite SPA
│   ├── src/
│   │   ├── components/    # Reusable UI (Navbar, TripCard, MapView, …)
│   │   ├── contexts/      # AuthContext
│   │   ├── hooks/         # useNotifications, useGoogleMaps
│   │   ├── lib/           # supabase.js, api.js
│   │   └── pages/         # Landing, Login, Driver/Rider dashboards, …
│   ├── Dockerfile
│   └── nginx.conf
│
├── backend/               # Node.js + Express REST API
│   ├── routes/            # me, trips, requests, history, notifications
│   ├── middleware/        # auth.js (JWT verification)
│   ├── lib/               # supabase.js, maps.js, notifications.js
│   └── __tests__/         # Supertest integration tests
│
├── matcher/               # Python FastAPI ranking microservice
│   ├── main.py
│   └── tests/             # Pytest unit + endpoint tests
│
├── supabase/
│   └── migrations/        # 001_initial.sql (tables, RLS, triggers)
│
├── .github/
│   └── workflows/         # ci.yml, deploy.yml
│
├── scripts/
│   └── backup.sh          # pg_dump → S3 backup script
│
├── docs/                  # This directory
└── docker-compose.yml
```

---

## Local Development

### Prerequisites

- Node.js 20+
- Python 3.11+ and pip
- Docker + Docker Compose
- A Supabase project (free tier works)
- A Google Maps API key (or skip for limited functionality)

### 1 – Clone and configure

```bash
git clone https://github.com/your-org/cruze.git
cd cruze

# Backend
cp backend/.env.example backend/.env
# Edit backend/.env with your Supabase and Maps keys

# Frontend
cp frontend/.env.example frontend/.env
# Edit frontend/.env with your Supabase anon key and Maps key

# Matcher (no secrets needed)
cp matcher/.env.example matcher/.env
```

### 2 – Run the Supabase migration

In your Supabase project dashboard → SQL Editor, paste and run:

```
supabase/migrations/001_initial.sql
```

Or use the Supabase CLI:

```bash
npx supabase db push
```

### 3 – Start everything with Docker Compose

```bash
docker compose up --build
```

| Service  | URL                      |
|----------|--------------------------|
| Frontend | http://localhost:5173    |
| Backend  | http://localhost:3001    |
| Matcher  | http://localhost:8000    |

### 4 – Development (without Docker)

```bash
# Terminal 1 – Matcher
cd matcher && pip install -r requirements.txt
uvicorn main:app --reload --port 8000

# Terminal 2 – Backend
cd backend && npm install
cp .env.example .env   # fill in values
npm run dev

# Terminal 3 – Frontend
cd frontend && npm install
cp .env.example .env   # fill in values
npm run dev
```

---

## Running Tests

```bash
# Backend (Jest + Supertest)
cd backend && npm test

# Frontend (Vitest)
cd frontend && npm test

# Matcher (Pytest)
cd matcher && pytest tests/ -v
```

---

## API Overview

All endpoints require `Authorization: Bearer <supabase_jwt>` unless noted.

### Profile
| Method | Path          | Description                    |
|--------|---------------|--------------------------------|
| GET    | /api/me       | Get current user's profile     |
| PUT    | /api/me       | Update profile (name, phone)   |

### Trips
| Method | Path                     | Description                          |
|--------|--------------------------|--------------------------------------|
| POST   | /api/trips               | Driver creates a trip                |
| GET    | /api/trips               | Search open trips (radius filter)    |
| GET    | /api/trips/ranked        | Ranked trips via matcher service     |
| GET    | /api/trips/:id           | Trip detail with requests            |
| PUT    | /api/trips/:id           | Driver updates/cancels trip          |
| POST   | /api/trips/:id/request   | Rider requests a seat                |

### Requests
| Method | Path                        | Description           |
|--------|-----------------------------|-----------------------|
| POST   | /api/requests/:id/accept    | Driver accepts request |
| POST   | /api/requests/:id/deny      | Driver denies request  |
| POST   | /api/requests/:id/cancel    | Rider cancels request  |

### History
| Method | Path                  | Description              |
|--------|-----------------------|--------------------------|
| GET    | /api/rider/history    | Rider's request history  |
| GET    | /api/driver/history   | Driver's trip history    |

### Notifications
| Method | Path                           | Description             |
|--------|--------------------------------|-------------------------|
| GET    | /api/notifications             | List notifications      |
| POST   | /api/notifications/:id/read    | Mark one as read        |
| POST   | /api/notifications/read-all    | Mark all as read        |

---

## Demo Script

### As a Driver
1. Sign up at `/signup` → choose **Driver** on onboarding
2. Click **Create Trip** → fill in from/to (use autocomplete), date/time, seats
3. Your trip appears on the dashboard
4. When a rider requests a seat, you'll see it under **Pending Requests**
5. Click **Accept** – their seat is confirmed, trip seat count decrements

### As a Rider
1. Sign up with a different email → choose **Rider**
2. On the Rider Dashboard, enter a **From** location (must select from dropdown)
3. Optionally filter by date and radius → click **Search Trips**
4. Trips appear ranked by match quality, with a map showing pickup locations
5. Click **Request Ride** → confirm in the modal
6. Check **Notifications** for the driver's response
7. See full history under **History**
