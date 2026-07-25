# Smart WhatsApp AI Chatbot for Food Pre-Booking System

[![FastAPI](https://img.shields.io/badge/FastAPI-0.110-009688?style=flat-square&logo=fastapi)](https://fastapi.tiangolo.com)
[![React](https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react)](https://react.dev)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-336791?style=flat-square&logo=postgresql)](https://postgresql.org)
[![Google Gemini](https://img.shields.io/badge/Gemini-AI-4285F4?style=flat-square&logo=google)](https://deepmind.google/technologies/gemini)

> A **production-grade**, AI-powered WhatsApp chatbot that lets university students pre-book canteen food before their scheduled break. Reduces queuing, estimates waiting times, optimises pickup slots, and gives administrators a real-time analytics dashboard.

---

## ✨ Features

### Student Features (WhatsApp Chat)
| Feature | Details |
|---|---|
| 🍔 Browse Menu | View all open stalls and available dishes |
| 📅 Pre-Book Food | Order food ahead for a scheduled pickup slot |
| ⏱️ Slot Optimization | Auto-suggest less crowded pickup times |
| 📋 Track Order | Check real-time queue position & waiting time |
| 📜 Order History | Review past 5 pre-booking records |
| 🔍 Food Search | Search dish availability by keyword |
| 💡 Recommendations | Popular foods, veggie options, trending combos |
| 📌 Canteen FAQ | Refund policy, opening hours via RAG |

### Admin Dashboard Features
| Feature | Details |
|---|---|
| 📊 Analytics | Daily/weekly/monthly sales, peak hours, popular items |
| 🏪 Stall Manager | Add stalls, toggle open/closed in real time |
| 🍽️ Menu Manager | CRUD dishes, toggle stock, set prep times |
| 📋 Orders Board | Accept, Prepare, Ready, Collect orders with one click |
| 👥 Student Accounts | View registered students, suspend/activate accounts |
| 📱 WA Simulator | Built-in chatbot tester — no real phone needed |
| 📥 Export CSV | Download reports for external processing |

---

## 🏗️ Architecture

```
WhatsApp Message
       │
       ▼
┌─────────────────────────────────────────┐
│           AI Agent Router               │
│  ┌────────────────────────────────────┐ │
│  │  Local Handler (Greetings / Help)  │ │  ← No API call
│  └────────────────────────────────────┘ │
│  ┌────────────────────────────────────┐ │
│  │  Intent Detection  (Gemini JSON)   │ │  ← Gemini only if needed
│  └────────────────────────────────────┘ │
└──────┬──────────────────────────────────┘
       │
  ┌────┴──────────┐
  │               │
  ▼               ▼
SQL Query      Gemini Call
(Menu, Orders, (Entity Extract,
 Analytics,     RAG FAQ,
 History)       Recommendation)
  │               │
  └──────┬────────┘
         ▼
   Backend Services
   (Queue, Slots, EWT)
         │
         ▼
    PostgreSQL DB
```

---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| Backend API | FastAPI + Python 3.12 |
| Frontend | React 18 + Vite + Material UI |
| Database | PostgreSQL 16 + SQLAlchemy ORM |
| AI Model | Google Gemini Flash Lite (`gemini-flash-lite-latest`) |
| Vector DB | ChromaDB (for RAG/FAQ) |
| Authentication | JWT (python-jose) + bcrypt |
| Queue Management | Python `heapq` |
| Notifications | Meta WhatsApp Cloud API |
| Deployment | Docker + Docker Compose |

---

## 🚀 Quick Start (Local Development)

### Prerequisites
- Python 3.12+
- Node.js 20+
- PostgreSQL 16 running locally
- A free [Google AI Studio](https://aistudio.google.com) API key

### 1. Clone & Setup Backend

```bash
cd backend

# Create and activate a virtual environment
python -m venv venv
venv\Scripts\activate       # Windows
# source venv/bin/activate  # macOS/Linux

# Install dependencies
pip install -r requirements.txt

# Copy and edit environment file
copy .env.example .env
# Edit .env → set your DATABASE_URL and GEMINI_API_KEY
```

### 2. Initialize Database & Seed Sample Data

```bash
# Inside backend/ directory, with venv activated:
python -c "from app.database.connection import init_db; init_db(); print('DB tables created')"

python scripts/seed_db.py
```

### 3. Generate RAG PDF Documents & Index Them

```bash
python scripts/generate_docs.py
```

### 4. Start the FastAPI Server

```bash
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

The API is now live at **http://localhost:8000**
Interactive API docs: **http://localhost:8000/docs**

### 5. Setup & Start the Frontend Dashboard

```bash
cd ../frontend
npm install
npm run dev
```

Dashboard is now live at **http://localhost:3000**

### Default Admin Login
| Field | Value |
|---|---|
| Email | `admin@canteen.com` |
| Password | `admin123` |

---

## 🤖 WhatsApp Simulator (No Phone Needed)

1. Open the dashboard → click **WhatsApp Simulator** in the sidebar.
2. Select a student profile (e.g., John Doe — `+15550199999`).
3. Type any natural language command into the chat input.

**Example commands to try:**
```
hi
help
show me the menu
do you have burgers?
book 2 chicken burgers for tomorrow at 12:15
what is my order status?
what is the refund policy?
recommend me something popular
```

---

## 🧪 Run Integration Tests

```bash
cd backend

# Ensure DB is seeded before running tests
python scripts/test_flow.py
```

---

## 🐳 Docker Deployment

```bash
# From project root
docker-compose up --build -d
```

All services start automatically:
| Service | URL |
|---|---|
| Backend API | http://localhost:8000 |
| Admin Dashboard | http://localhost:80 |
| PostgreSQL | localhost:5432 |

> See [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) for full production setup guide.

---

## 📁 Project Structure

```
WhatsappChatbot/
├── backend/
│   ├── app/
│   │   ├── ai/
│   │   │   ├── agent.py          # AI Agent Router
│   │   │   └── rag/
│   │   │       └── rag_engine.py # ChromaDB vector search
│   │   ├── api/routers/          # FastAPI route handlers
│   │   ├── core/
│   │   │   ├── config.py         # All settings & env vars
│   │   │   └── security.py       # JWT + bcrypt
│   │   ├── database/
│   │   │   ├── models.py         # SQLAlchemy models
│   │   │   └── connection.py     # DB engine & session
│   │   ├── prompts/              # External Gemini prompt templates
│   │   ├── repositories/         # DB query layer
│   │   └── services/             # Business logic
│   │       ├── queue_service.py  # heapq priority queue
│   │       ├── slot_service.py   # Slot optimization
│   │       └── order_service.py  # Order lifecycle
│   └── scripts/
│       ├── seed_db.py            # Sample data seeder
│       ├── generate_docs.py      # RAG PDF generator + indexer
│       └── test_flow.py          # Integration tests
├── frontend/
│   └── src/
│       ├── pages/                # React dashboard pages
│       └── components/           # Reusable UI components
├── docker-compose.yml
└── README.md
```

---

## 🔑 Environment Variables

See [`.env.example`](backend/.env.example) for a full list. Key variables:

| Variable | Description |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `SECRET_KEY` | JWT signing secret |
| `GEMINI_API_KEY` | Google AI Studio API key |
| `GEMINI_MODEL` | AI model name (default: `gemini-flash-lite-latest`) |
| `WHATSAPP_TOKEN` | Meta Graph API bearer token |
| `WHATSAPP_PHONE_NUMBER_ID` | Your WhatsApp Business phone number ID |
| `WHATSAPP_WEBHOOK_VERIFY_TOKEN` | Meta webhook verification secret |

> 💡 **Tip**: If `GEMINI_API_KEY` is not set, the chatbot automatically switches to **fallback mode** — using regex-based intent detection and keyword-based FAQ answers. All database operations continue to work normally.

---

## 📄 License

MIT License — Free to use for educational and portfolio purposes.
