# CreditGuard – Smart Payment Protection

> **"Never miss a payment. Build healthier credit habits."**

## 1. Project Overview

**CreditGuard** is a full-stack fintech web application that helps users track credit card bills, EMI payments, payment due dates, credit utilization, smart reminders, and educational AI credit insights from one unified SaaS dashboard.

---

## 2. Problem Statement

Many individuals manage multiple credit cards, EMIs, and recurring bills across different banks and due dates. Missing even a single due date leads to late fees, interest penalties, and stress, while high credit utilization often goes unnoticed until statement generation.

---

## 3. Solution

CreditGuard provides a **privacy-first, non-custodial** payment protection platform:
- Users track card limits, billing/due dates, and outstanding balances **without storing full card numbers, CVVs, PINs, OTPs, or banking passwords**.
- Automated background workers (Celery + Redis) generate idempotent reminders before and on due dates.
- Transparent, rule-based financial calculations (`Decimal`) and an AI Financial Assistant turn raw payment records into actionable educational habits.

---

## 4. Main Features

- **Secure Authentication & Profile Management:** Argon2 password hashing (`pwdlib[argon2]`), JWT authentication via `HttpOnly` cookies and Bearer tokens, profile editing, and soft account deactivation.
- **Credit Card Management:** Non-sensitive card tracking, real-time available credit, utilization percentage meters, and safe deactivation.
- **Payment & EMI Tracking:** Create, filter, search, cancel, and atomically mark payments as `PAID` (with `SELECT ... FOR UPDATE` row-level locking and automatic card balance updates).
- **Payment History & Analytics:** Paginated, filterable history with Recharts monthly breakdowns.
- **Smart Reminders & Notifications:** Configurable schedule days (`7, 3, 1, 0`), timezone awareness, deduplication, in-app notification inbox, and optional SMTP email delivery.
- **Credit Insights & AI Assistant:** Rule-based utilization insights, monthly trend charts, and an AI chat workspace with conversation history, per-user Redis rate limiting, and safe fallback responses.

---

## 5. Technology Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 19, Vite 8, JavaScript (no TypeScript), Tailwind CSS v4, React Router DOM, Axios, Recharts, Lucide React |
| **Backend** | Python 3.13, FastAPI, Uvicorn, Pydantic v2, SQLAlchemy 2, Alembic |
| **Database & Cache** | PostgreSQL 18 (`psycopg2-binary`), Redis 7 (`redis`) |
| **Background Tasks** | Celery + Celery Beat |
| **Security** | `pwdlib[argon2]`, PyJWT, `HttpOnly` cookies, CORS, defensive HTTP headers |
| **Testing** | `pytest`, FastAPI `TestClient` (`httpx`) |

---

## 6. System Architecture

```mermaid
flowchart LR
    User["React + Vite Frontend (Port 5173)"] -->|Axios + HttpOnly Cookie / JWT| API["FastAPI Backend (Port 8000)"]
    API -->|SQLAlchemy + Alembic| DB[("PostgreSQL 18: creditguard_db")]
    API -->|Rate Limit + Broker| Redis[("Redis 7 (Port 6380)")]
    API -.->|Optional HTTPS| LLM["External LLM Provider (OpenAI / Gemini / Compatible)"]
    Beat["Celery Beat Scheduler"] -->|Enqueue Tasks| Redis
    Worker["Celery Worker"] -->|Consume & Deliver| Redis
    Worker -->|Read/Write Reminders| DB
```

---

## 7. Database Schema Overview

All monetary amounts use PostgreSQL `NUMERIC(12, 2)` and Python `Decimal`.

| Table | Purpose | Key Constraints / Relationships |
| --- | --- | --- |
| `users` | Registered accounts & soft-active flag | Unique `email` index |
| `credit_cards` | Non-sensitive card limits & balances | `credit_limit > 0`, `0 <= current_outstanding <= credit_limit`, FK `users.id` |
| `payments` | Tracked bills, EMIs, and due dates | `amount > 0`, enums `payment_type_enum`, `payment_status_enum`, FK `users.id`, `credit_cards.id` |
| `reminders` | Scheduled, sent, failed, cancelled alerts | Unique `(payment_id, reminder_type, reminder_date)` for idempotency |
| `notification_preferences` | Per-user channels, lead days, timezone | Unique `user_id` FK |
| `in_app_notifications` | User notification inbox & read status | FK `users.id`, `reminders.id` |
| `ai_conversations` | Saved AI chat threads | FK `users.id` |
| `ai_messages` | User & assistant messages | FK `ai_conversations.id`, `users.id` |

---

## 8. Project Folder Structure

```text
CreditGuard/
├── backend/
│   ├── alembic/
│   │   ├── versions/          # 0001..0004 migrations
│   │   └── env.py
│   ├── app/
│   │   ├── ai/                # Analyzer, recommendation engine, LLM & chat services
│   │   ├── api/               # Modular FastAPI routers (auth, users, cards, payments, dashboard, reminders, notifications, ai, health)
│   │   ├── core/              # Config, Argon2/JWT security, Celery app
│   │   ├── database/          # SQLAlchemy Base, engine, session dependency
│   │   ├── models/            # ORM models
│   │   ├── schemas/           # Pydantic request/response schemas
│   │   ├── services/          # Business logic & financial calculations
│   │   ├── tasks/             # Celery Beat/Worker tasks
│   │   └── main.py            # FastAPI entry point & security middleware
│   ├── tests/                 # 20 automated pytest tests
│   ├── Procfile
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── components/        # ai/, cards/, common/, dashboard/, layout/, payments/, reminders/
│   │   ├── context/           # AuthContext
│   │   ├── layouts/           # DashboardLayout, MainLayout
│   │   ├── pages/             # Lazy-loaded route pages
│   │   ├── services/          # Axios client & modular service wrappers
│   │   ├── utils/             # Currency, date, and monthly grouping helpers
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── package.json
│   ├── vercel.json
│   ├── vite.config.js
│   └── .env.example
├── docs/
│   └── TECHNICAL_DOCUMENTATION.md
├── .gitignore
└── README.md
```

---

## 9. API Documentation (Summary)

Interactive Swagger docs are available at `http://127.0.0.1:8000/docs` in development mode.

- **Health:** `GET /`, `GET /health`, `GET /health/database`
- **Auth & Users:** `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `POST /api/v1/auth/logout`, `GET/PUT/DELETE /api/v1/users/me`
- **Cards:** `GET/POST /api/v1/cards/`, `GET/PUT/DELETE /api/v1/cards/{card_id}`
- **Payments & Dashboard:** `GET/POST /api/v1/payments/`, `GET/PUT/DELETE /api/v1/payments/{id}`, `POST /api/v1/payments/{id}/mark-paid`, `GET /api/v1/payments/history`, `GET /api/v1/dashboard/summary`
- **Reminders & Notifications:** `GET/POST /api/v1/reminders/`, `GET /api/v1/reminders/upcoming`, `GET /api/v1/reminders/overdue`, `GET/PUT/DELETE /api/v1/reminders/{id}`, `GET/PUT /api/v1/notifications/preferences`, `GET /api/v1/notifications/`, `PUT /api/v1/notifications/{id}/read`, `PUT /api/v1/notifications/read-all`, `DELETE /api/v1/notifications/clear`
- **AI Assistant:** `POST /api/v1/ai/chat`, `GET /api/v1/ai/insights`, `GET /api/v1/ai/conversations`, `GET/DELETE /api/v1/ai/conversations/{id}`

---

## 10. Installation & Environment Setup (Windows PowerShell)

### Backend Environment (`backend/.env`)

```powershell
Copy-Item backend\.env.example backend\.env
```

Key variables:
- `DATABASE_URL`: `postgresql+psycopg2://postgres:YOUR_PASSWORD@localhost:5432/creditguard_db`
- `JWT_SECRET_KEY`: Random 32+ byte secret
- `COOKIE_SECURE`: `false` locally (`true` in HTTPS production)
- `REDIS_URL`, `CELERY_BROKER_URL`, `CELERY_RESULT_BACKEND`: `redis://localhost:6380/0`
- `LLM_PROVIDER`: `local` (default) or `openai` / `gemini` / `openai_compatible`
- `LLM_API_KEY`: Optional external provider key
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`: Optional SMTP email credentials

### Frontend Environment (`frontend/.env`)

```powershell
Copy-Item frontend\.env.example frontend\.env
```

- `VITE_API_BASE_URL=http://127.0.0.1:8000`

---

## 11. Running the Application Locally

### 1. Backend
```powershell
cd d:\project\CreditGuard\backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
alembic upgrade head
uvicorn app.main:app --reload
```

### 2. Frontend
```powershell
cd d:\project\CreditGuard\frontend
npm install
npm run dev
```

### 3. Redis, Celery Worker & Celery Beat
```powershell
docker run -d --name creditguard-redis -p 6380:6379 --restart unless-stopped redis:7-alpine
```
```powershell
# Terminal A - Worker
cd d:\project\CreditGuard\backend
.\venv\Scripts\Activate.ps1
celery -A app.core.celery_app worker --loglevel=info --pool=solo

# Terminal B - Beat Scheduler
cd d:\project\CreditGuard\backend
.\venv\Scripts\Activate.ps1
celery -A app.core.celery_app beat --loglevel=info
```

---

## 12. Testing Instructions

```powershell
# Backend automated tests (20 tests)
cd d:\project\CreditGuard\backend
.\venv\Scripts\pytest.exe -v

# Frontend production build
cd d:\project\CreditGuard\frontend
npm run build
```

---

## 13. Production Deployment Guide (Reference)

- **Backend (Render / Railway):**
  - Build command: `pip install -r requirements.txt && alembic upgrade head`
  - Start command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT` (see `backend/Procfile`)
  - Set `APP_ENV=production`, `DEBUG=false`, `COOKIE_SECURE=true`, `CORS_ORIGINS=https://your-frontend.vercel.app`, `DATABASE_URL`, `REDIS_URL`, and `JWT_SECRET_KEY`.
- **Frontend (Vercel):**
  - Root directory: `frontend`
  - Build command: `npm run build` | Output directory: `dist`
  - Includes `frontend/vercel.json` for SPA route rewrites.
  - Set `VITE_API_BASE_URL=https://your-backend.onrender.com`.

---

## 14. Screenshots

Add captured screenshots of `Dashboard`, `My Cards`, `Payments`, `Reminders`, `Credit Insights`, and `AI Assistant` here before your final presentation.

---

## 15. Future Improvements

- SMS and Web Push notification channel integrations (interfaces already stubbed in `notification_service.py`).
- Refresh token rotation for extended browser sessions.
- Automated CSV/PDF statement export for payment history.
- Multi-currency support beyond INR.
