# Deployment Guide

Complete guide for deploying the Smart WhatsApp AI Canteen Chatbot in a production environment using Docker Compose.

---

## Prerequisites

- A Linux server (Ubuntu 22.04+ recommended) with Docker & Docker Compose installed
- A domain name with DNS pointing to your server
- A free [Google AI Studio](https://aistudio.google.com) API key
- A Meta Developer Account with WhatsApp Cloud API access

---

## Step 1 — Clone the Repository

```bash
git clone https://github.com/YOUR_USERNAME/WhatsappChatbot.git
cd WhatsappChatbot
```

---

## Step 2 — Configure Environment Variables

```bash
cp backend/.env.example backend/.env
nano backend/.env
```

Fill in the following values:

```env
DATABASE_URL=postgresql://postgres:STRONG_PASSWORD@db:5432/canteen_chatbot
SECRET_KEY=GENERATE_WITH: python -c "import secrets; print(secrets.token_hex(32))"
GEMINI_API_KEY=YOUR_GOOGLE_AI_STUDIO_KEY
WHATSAPP_TOKEN=YOUR_META_GRAPH_API_TOKEN
WHATSAPP_PHONE_NUMBER_ID=YOUR_WHATSAPP_PHONE_NUMBER_ID
WHATSAPP_WEBHOOK_VERIFY_TOKEN=ANY_RANDOM_SECRET_STRING
```

Update the PostgreSQL password in `docker-compose.yml` to match.

---

## Step 3 — Build and Start All Services

```bash
docker-compose up --build -d
```

This starts:
- `canteen_db` — PostgreSQL 16
- `canteen_backend` — FastAPI on port 8000
- `canteen_frontend` — React (Nginx) on port 80

Check service health:
```bash
docker-compose ps
docker-compose logs backend --tail=50
```

---

## Step 4 — Initialize Database & Seed Data

```bash
# Run seed script inside the backend container
docker-compose exec backend python scripts/seed_db.py

# Generate RAG PDF documents and index in ChromaDB
docker-compose exec backend python scripts/generate_docs.py
```

---

## Step 5 — Configure Meta WhatsApp Webhook

1. Go to [Meta for Developers](https://developers.facebook.com) → Your App → WhatsApp → Configuration.
2. Set the **Webhook URL** to: `https://YOUR_DOMAIN/api/v1/whatsapp/webhook`
3. Set **Verify Token** to the same value as `WHATSAPP_WEBHOOK_VERIFY_TOKEN` in your `.env`.
4. Subscribe to the `messages` webhook field.

The backend's `GET /api/v1/whatsapp/webhook` endpoint handles the verification challenge automatically.

---

## Step 6 — Access the Admin Dashboard

Open your browser: `http://YOUR_SERVER_IP` or `https://YOUR_DOMAIN`

**Default Login:**
| Field | Value |
|---|---|
| Email | `admin@canteen.com` |
| Password | `admin123` |

> ⚠️ **Change the default password immediately** after first login via the Settings page.

---

## Step 7 — SSL / HTTPS (Production)

Use Nginx as a reverse proxy with Let's Encrypt:

```bash
sudo apt install nginx certbot python3-certbot-nginx

# Create Nginx config
sudo nano /etc/nginx/sites-available/canteen

# Paste:
server {
    server_name YOUR_DOMAIN;

    location /api/ {
        proxy_pass http://localhost:8000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }

    location / {
        proxy_pass http://localhost:80;
    }
}

sudo ln -s /etc/nginx/sites-available/canteen /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx

# Issue SSL certificate
sudo certbot --nginx -d YOUR_DOMAIN
```

---

## Step 8 — Update CORS in Backend

In production, change `allow_origins=["*"]` in `backend/app/main.py` to your actual domain:

```python
allow_origins=["https://YOUR_DOMAIN"],
```

Then rebuild: `docker-compose up --build -d backend`

---

## Maintenance Commands

```bash
# View logs
docker-compose logs -f backend

# Restart a service
docker-compose restart backend

# Stop all services
docker-compose down

# Full reset (WARNING: deletes all data)
docker-compose down -v
```

---

## Running Integration Tests

```bash
docker-compose exec backend python scripts/test_flow.py
```

---

## Future Extensions

The codebase is architected for clean extensibility:

| Extension | Where to Add |
|---|---|
| Online Payments | `backend/app/services/payment_service.py` + new `/payments` router |
| QR-Code Pickup | `backend/app/services/qrcode_service.py` + order endpoint hook |
| Voice Ordering | New `/voice` webhook router + audio-to-text Gemini integration |
| Push Notifications | Extend `notification_service.py` with Firebase FCM |
| Multi-language Support | Add language detection to `agent.py` and translate prompts |
