# CreditGuard – Technical & Interview Documentation

## 1. Project Introduction & Problem Statement

**CreditGuard – Smart Payment Protection** is a full-stack fintech SaaS application designed to help individuals manage credit card bills, EMI obligations, payment due dates, credit utilization, and healthier credit habits.

### Problem Being Solved
Users with multiple credit cards and EMIs often struggle with scattered due dates, unexpected late fees, and poor visibility into how balances affect their credit utilization. Existing banking apps are siloed per bank and rarely combine cross-card utilization tracking, proactive reminders, and educational AI guidance without asking for sensitive credentials.

### Target Users
- Salaried professionals and students managing 1–5 credit cards or consumer EMIs.
- Individuals looking to build consistent on-time payment habits without sharing banking passwords or card numbers.

---

## 2. System, Frontend & Backend Architecture

- **Frontend (React + Vite + JavaScript + Tailwind CSS v4):**
  - Route-based lazy loading (`React.lazy` + `Suspense`) with manual vendor chunking (`vendor-react`, `vendor-charts`, `vendor-ui`).
  - Centralized `AuthContext` using `HttpOnly` cookies (`withCredentials: true`) and an Axios `401` response interceptor.
  - Responsive `DashboardLayout` featuring a fixed `260px` Deep Navy `Sidebar`, `Navbar` with `NotificationBell`, and mobile slide-over drawer.
- **Backend (Python + FastAPI + SQLAlchemy 2 + PostgreSQL 18):**
  - Layered architecture: `api/` (HTTP routers & dependencies) → `services/` & `ai/` (business logic) → `models/` (SQLAlchemy ORM) → `database/` (session & engine management).
  - Defensive middleware in `main.py` adding `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, production Swagger gating, and a global exception handler that hides internal stack traces.
- **Background Processing (Celery + Celery Beat + Redis 7):**
  - Hourly task `generate_reminders_task` and 15-minute task `process_due_reminders_task` with exponential retry backoff.

---

## 3. Core Workflows

### Authentication Workflow
1. User registers via `POST /api/v1/auth/register` with strong password validation (`8+` chars, upper, lower, digit, symbol).
2. Password is hashed with **Argon2** (`pwdlib[argon2]`) before saving to `users`.
3. Login (`POST /api/v1/auth/login`) verifies the Argon2 hash (returning a generic `401` to prevent email enumeration), mints a signed JWT (`PyJWT`), and sets an `HttpOnly`, `SameSite=lax` cookie.
4. `get_current_user` validates either the `Authorization: Bearer` header or `access_token` cookie and ensures `user.is_active` is `True`.

### Payment Management & Atomic Recording Workflow
1. Payments are created as `PENDING` (or `OVERDUE` if `due_date < today`) using `Decimal` and `NUMERIC(12, 2)`.
2. Marking a payment as paid (`POST /api/v1/payments/{id}/mark-paid`) executes inside a single database transaction using `SELECT ... FOR UPDATE` row-level locking:
   - Rejects duplicate `PAID` or `CANCELLED` transitions with `409 Conflict`.
   - Sets `payment_status = PAID` and `paid_at = UTC now`.
   - Cancels future `SCHEDULED` reminders for that payment.
   - Deducts `payment.amount` from the linked `CreditCard.current_outstanding` (clamped at `0.00`).

### Smart Reminder Workflow
1. `generate_reminders_for_user` reads each active user's `preferred_timezone` and `reminder_days` (`[7, 3, 1, 0]`).
2. Creates `UPCOMING`, `DUE_TODAY`, or `OVERDUE` reminders protected by a database unique constraint `uq_reminders_payment_type_date`.
3. `process_due_reminders` dispatches due reminders to the in-app inbox (`in_app_notifications`) and optional SMTP email.

### AI Assistant Architecture
1. `financial_analyzer.py` aggregates real PostgreSQL metrics using `Decimal`.
2. `recommendation_engine.py` applies transparent utilization thresholds (`<30%`, `30%–50%`, `>50%`).
3. `chat_service.py` enforces Redis-backed per-user rate limiting (`429` when exceeded), strips PII via `build_sanitized_context`, calls the configured `LLM_PROVIDER` (`openai`, `gemini`, `openai_compatible`, or `local`), and falls back seamlessly to a deterministic data-grounded response if an external LLM is unavailable.

---

## 4. Security Considerations

- Argon2 password hashing; plain-text passwords and `hashed_password` are never returned.
- Zero storage of card numbers, CVVs, PINs, OTPs, or banking passwords.
- Strict ownership checks (`user_id == current_user.id`) on all cards, payments, reminders, notifications, and AI conversations.
- SQLAlchemy ORM parameterized queries prevent SQL injection.
- Environment-driven secrets (`.env` git-ignored, `.env.example` placeholders only).

---

## 5. Technical Challenges & Solutions

1. **SQLAlchemy 2.1 + `psycopg2-binary` driver resolution:** Normalized `postgresql://` URLs to `postgresql+psycopg2://` in `connection.py` and escaped `%` for Alembic's `configparser` in `alembic/env.py`.
2. **Alembic `version_num` 32-char limit:** Kept migration revision IDs under 32 characters (`0003_phase5_reminders`, `0004_phase7_ai_chat`).
3. **Preventing duplicate payments & reminders:** Combined `SELECT ... FOR UPDATE` row locking for `mark-paid` with a PostgreSQL unique constraint for reminder deduplication.
4. **Frontend bundle size:** Added `React.lazy` + `Suspense` and `manualChunks` in `vite.config.js`, reducing the entry chunk from `876 kB` to `~20 kB`.

---

## 6. 5-Minute Project Presentation Outline

1. **0:00–0:45 (Problem & Vision):** Introduce CreditGuard ("Never miss a payment. Build healthier credit habits.") and why non-custodial tracking avoids sharing sensitive banking credentials.
2. **0:45–1:45 (Architecture):** Show the 3-tier architecture (React/Vite + FastAPI + PostgreSQL 18 + Celery/Redis).
3. **1:45–3:15 (Live Demo):**
   - Register/Login (`HttpOnly` cookie session).
   - Dashboard KPIs & Recharts utilization chart.
   - Add a Credit Card & linked Bill → Click **Mark Paid** → Show atomic card balance & utilization drop.
   - Show Reminders, Notification Inbox, and Credit Insights.
   - Ask the AI Assistant *"Why is my credit utilization high?"* and show real-data grounding.
4. **3:15–4:15 (Engineering Highlights):** Discuss `Decimal` precision, `SELECT ... FOR UPDATE` atomicity, idempotent Celery Beat reminders, and Redis rate limiting.
5. **4:15–5:00 (Security & Future Scope):** Highlight Argon2, data isolation, educational-only AI disclaimer, and future SMS/Push channels.

---

## 7. 20 Technical Interview Questions & Answers

1. **Why did you choose FastAPI over Flask or Django?**
   FastAPI provides native Pydantic v2 validation, automatic OpenAPI docs, dependency injection (`Depends(get_db)`, `Depends(get_current_user)`), and high performance for JSON APIs.
2. **How do you prevent floating-point errors in financial calculations?**
   All currency values use Python's `Decimal` with `ROUND_HALF_UP` quantization (`finance_service.py`) and PostgreSQL `NUMERIC(12, 2)` columns.
3. **How does `mark-paid` guarantee consistency under concurrent requests?**
   `mark_payment_paid` wraps the payment status update, reminder cancellation, and credit card balance deduction in one transaction using `.with_for_update()` row-level locks.
4. **Why use Argon2 instead of bcrypt?**
   Argon2 (via `pwdlib[argon2]`) is memory-hard, resistant to GPU/ASIC cracking, and recommended by OWASP for modern password storage.
5. **How do you protect against email enumeration on login?**
   `POST /api/v1/auth/login` returns the exact same `401 Invalid email or password.` response whether the email does not exist or the password is wrong.
6. **How is the JWT stored on the frontend and why?**
   The backend sets an `HttpOnly`, `SameSite=lax` cookie (`access_token`) on login and Axios sends `withCredentials: true`, avoiding `localStorage` XSS token theft while preserving sessions on refresh.
7. **How is multi-tenant user data isolation enforced?**
   Every query in `card_service`, `payment_service`, `reminder_service`, and `chat_service` filters by `user_id == current_user.id` and returns `404` for unauthorized IDs.
8. **Why soft-deactivate users and cards instead of hard deleting?**
   Soft deactivation (`is_active = False`) preserves historical payment and audit records while blocking future logins or active card usage.
9. **How do you prevent duplicate reminders when Celery Beat runs repeatedly?**
   `generate_reminders_for_user` checks existing `(payment_id, reminder_type, reminder_date)` rows and is backed by the database unique constraint `uq_reminders_payment_type_date`.
10. **How does CreditGuard handle user timezones for reminders?**
    `NotificationPreference.preferred_timezone` validates IANA timezones via Python's `zoneinfo.ZoneInfo` and converts 09:00 AM local reminder dates to UTC.
11. **Why run Celery with `--pool=solo` on Windows?**
    Celery's default `prefork` pool is not supported natively on Windows; `--pool=solo` executes tasks reliably in local Windows development.
12. **How does the AI Assistant avoid hallucinating user balances?**
    `financial_analyzer.py` computes exact `Decimal` metrics from PostgreSQL first, and `prompt_templates.py` injects only that sanitized JSON summary into the prompt.
13. **What happens if the external LLM API is down or unconfigured?**
    `llm_service.py` catches timeouts/HTTP errors and returns `None`, triggering `_build_fallback_answer` in `chat_service.py` so users still receive accurate, data-grounded answers.
14. **How is AI chat rate limiting implemented?**
    `check_rate_limit` uses atomic Redis `INCR` + `EXPIRE 60` per `user_id` (returning HTTP `429`), with an automatic in-memory sliding-window fallback if Redis is unavailable.
15. **Does CreditGuard calculate official credit scores?**
    No. `CreditInsights.jsx` and the AI Assistant explicitly state that utilization bands and consistency metrics are educational indicators, not official bureau scores.
16. **How did you optimize the React production bundle?**
    Using `React.lazy` + `Suspense` route splitting in `App.jsx` and `manualChunks` in `vite.config.js`, reducing the entry JS chunk from `876 kB` to `~20 kB`.
17. **How are schema changes managed safely?**
    Through versioned Alembic migrations (`0001` through `0004`) with `upgrade()` and `downgrade()` functions, rather than `create_all()` in production.
18. **How do you prevent leaking stack traces in production?**
    `main.py` registers a global `@app.exception_handler(Exception)` returning a generic `500` JSON body, disables `/docs` when `APP_ENV=production`, and logs only exception class names.
19. **How is zero-credit-limit division handled?**
    `calculate_utilization_percentage` explicitly checks `if credit_limit <= Decimal("0"): return Decimal("0.00")`.
20. **How would you scale this architecture for production?**
    Run multiple Uvicorn workers behind Nginx/Render, keep Redis as the shared rate-limit/Celery broker, run dedicated Celery Worker/Beat containers, enable `COOKIE_SECURE=true` over HTTPS, and use managed PostgreSQL with connection pooling.
