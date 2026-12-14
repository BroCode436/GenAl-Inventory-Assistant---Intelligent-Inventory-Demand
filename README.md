# Report Link
https://docs.google.com/document/d/19mZ4gMbBdiq4iyXdii9qlPMgC7BU3I6O/edit?usp=sharing&ouid=102289648158407921834&rtpof=true&sd=true

# Demo Video
https://drive.google.com/file/d/1Nu-RCGaLrKoNuVhpAJCobKV4q93kKiYM/view?usp=sharing

# Deployment Link
https://genal-inventory-assistant.vercel.app/dashboard

# GenAI Inventory Assistant — Intelligent Inventory & Demand Planning

An end-to-end MVP built from the **CA-2 Presentation & Viva** architecture (Team 14):
- **Data Pipeline:** Automatic realistic ERP/sales/supplier seeding + CSV upload with data cleaning, validation, and fallback rules.
- **Time-Series Demand Forecasting:** XGBoost (`XGBRegressor`) with calendar & rolling/lag features + statistical moving-average fallback for short histories.
- **Grounded GenAI Layer:** Conversational assistant with RAG retrieval (`TfidfVectorizer`), database tool-calling (`get_reorder_alerts`, `get_product_forecast`, `get_overstock_report`, `draft_purchase_order`), and optional Gemini / OpenAI API integration (works out-of-the-box in grounded local mode without an API key).
- **Role-Based Security (RBAC):** `Admin`, `Planner`, and `Viewer` roles controlling PO drafting, approval, CSV ingestion, and audit logs.
- **Next.js + Tailwind CSS Dashboard:** Interactive Recharts forecast visualization with confidence bands, KPI cards, PO workflow, CSV pipeline uploader, and live chat panel.

## Running Locally

### 1. Backend (FastAPI + XGBoost)
```powershell
cd backend
.\.venv\Scripts\uvicorn app.main:app --reload --port 8000
```

### 2. Frontend (Next.js + Tailwind CSS)
```powershell
cd frontend
npm run dev
```

Open `http://localhost:3000`. Next.js automatically proxies `/api/*` requests to `http://127.0.0.1:8000`.

### Optional LLM API Configuration
Set environment variables before starting the backend to use Gemini or OpenAI for natural-language synthesis (otherwise the grounded local synthesizer runs automatically):
- `GEMINI_API_KEY=...`
- `OPENAI_API_KEY=...`
- `DATABASE_URL=postgresql://...` (defaults to SQLite `inventory_assistant.db`)

## Running Tests
```powershell
cd backend
.\.venv\Scripts\pytest -v
```

## Deploying to Render (Backend) & Vercel (Frontend)

### 1. Backend on Render
- Connect this repository on Render (or use the included `render.yaml` Blueprint).
- **Root Directory:** `backend`
- **Build Command:** `pip install -r requirements.txt`
- **Start Command:** `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
- **Health Check Path:** `/api/health`
- **Environment Variables:**
  - `GROQ_API_KEY` = your Groq key
  - `GROQ_MODEL` = `openai/gpt-oss-120b`
  - `ALLOWED_ORIGINS` = `https://your-app.vercel.app` (or `*`)
  - `DATABASE_URL` = optional Render PostgreSQL URL (`postgres://` is auto-normalized to `postgresql://`)

### 2. Frontend on Vercel
- Import this repository on Vercel.
- **Root Directory:** `frontend`
- **Framework Preset:** Next.js
- **Environment Variables:**
  - `NEXT_PUBLIC_API_URL` = `https://your-render-service.onrender.com` (no trailing slash)
