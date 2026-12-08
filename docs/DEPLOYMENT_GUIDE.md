# New Life Pharmacy — Production Deployment Guide (Ubuntu LTS / Hostinger KVM VPS)

This runbook covers a clean, repeatable production deployment of **New Life Pharmacy** (`BN-new-life-pharmacy` API + `FN-new-life-pharmacy` Next.js Web App) on an **Ubuntu 22.04 / 24.04 LTS** VPS (such as Hostinger KVM 2/4+) backed by **MongoDB Atlas** (or a self-hosted MongoDB replica set).

---

## 1. Architecture Overview

```text
Internet (HTTPS :443)
        │
        ▼
   Nginx Reverse Proxy (TLS via Let's Encrypt Certbot)
   ├── https://app.example.com  ──► 127.0.0.1:3001  (Next.js 16 SSR/App Router via PM2 `newlife-web`)
   └── https://api.example.com  ──► 127.0.0.1:3000  (Express 5 ESM API + SSE via PM2 `newlife-api`)
                                          │
                                          ├──► MongoDB Atlas (Replica Set — required for ACID transactions)
                                          ├──► /var/lib/newlife-pharmacy/storage (Persistent Private Files)
                                          ├──► Google Gemini API (OCR / Prescription Scanner)
                                          ├──► Meta Graph API (Multi-Tenant WhatsApp Cloud API + Webhooks)
                                          └──► SMTP Provider (OTP & transactional email)
```

> **MongoDB Replica Set Requirement:** Purchases, sales, returns, stock transfers, cash shifts, payroll payouts, and supplier ledger entries run inside MongoDB multi-document ACID transactions (`runInTransaction`). Standalone MongoDB without replica set enabled **will fail** transactional writes. Use MongoDB Atlas M0/M10+ or a configured replica set.

---

## 2. Initial VPS Provisioning & Hardening

### 2.1 System Update & Non-Root Deploy User
```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y curl git build-essential ufw nginx certbot python3-certbot-nginx fail2ban logrotate

# Create dedicated deploy user
sudo adduser --disabled-password --gecos "" deploy
sudo usermod -aG sudo deploy
sudo mkdir -p /home/deploy/.ssh
sudo cp ~/.ssh/authorized_keys /home/deploy/.ssh/
sudo chown -R deploy:deploy /home/deploy/.ssh
sudo chmod 700 /home/deploy/.ssh && sudo chmod 600 /home/deploy/.ssh/authorized_keys
```

### 2.2 SSH Hardening (`/etc/ssh/sshd_config.d/99-hardening.conf`)
```conf
PermitRootLogin no
PasswordAuthentication no
PubkeyAuthentication yes
MaxAuthTries 3
```
Apply after verifying `deploy` SSH login works in a second terminal:
```bash
sudo sshd -t && sudo systemctl reload ssh
```

### 2.3 UFW Firewall
```bash
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'
sudo ufw enable
sudo ufw status verbose
```
> Ports `3000` and `3001` **must never** be opened in UFW; Nginx proxies them locally over `127.0.0.1`.

### 2.4 Install Node.js 20+ LTS & PM2
```bash
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs
node -v   # Must be >= 20.x
npm -v

sudo npm install -g pm2
```

---

## 3. Directory Layout & Persistent Storage

```bash
sudo mkdir -p /var/www/newlife-pharmacy
sudo mkdir -p /var/lib/newlife-pharmacy/storage
sudo mkdir -p /var/log/newlife-pharmacy
sudo chown -R deploy:deploy /var/www/newlife-pharmacy /var/lib/newlife-pharmacy /var/log/newlife-pharmacy
sudo chmod 750 /var/lib/newlife-pharmacy/storage
```

> Keeping `UPLOAD_DIR=/var/lib/newlife-pharmacy/storage` outside `/var/www/newlife-pharmacy` ensures deployments, git resets, or rollbacks never wipe uploaded prescriptions, receipts, logos, support attachments, or marketplace images.

---

## 4. Clone, Configure & Build Applications

Switch to the `deploy` user:
```bash
su - deploy
cd /var/www/newlife-pharmacy
git clone <BACKEND_REPO_URL> backend
git clone <FRONTEND_REPO_URL> frontend
```

### 4.1 Backend Setup (`BN-new-life-pharmacy`)
```bash
cd /var/www/newlife-pharmacy/backend
npm ci --omit=dev

# Create production env file from template (NEVER commit this file)
cp .env.example .env.production
chmod 600 .env.production
nano .env.production
```
Populate all required variables per [ENVIRONMENT_VARIABLES.md](ENVIRONMENT_VARIABLES.md).
Generate cryptographically strong secrets directly on the server:
```bash
openssl rand -base64 48   # For SESSION_SECRET
openssl rand -base64 48   # For WHATSAPP_ENCRYPTION_KEY
openssl rand -hex 32      # For WHATSAPP_WEBHOOK_VERIFY_TOKEN
```

Seed the initial Super Admin (idempotent; only run once):
```bash
npm run seed:superadmin:prod
```

Import Egyptian reference medicine catalog (if not already populated in Atlas):
```bash
NODE_ENV=production npm run import:catalog
```

### 4.2 Frontend Setup (`FN-new-life-pharmacy`)
```bash
cd /var/www/newlife-pharmacy/frontend
npm ci

# Create production env file (NEVER commit this file)
cp .env.example .env.production
chmod 600 .env.production
nano .env.production
```
> **Important:** `NEXT_PUBLIC_API_URL` is embedded at build time. Always set `.env.production` **before** running `npm run build`.

Build the production Next.js bundle:
```bash
NODE_ENV=production npm run build
```

---

## 5. Process Management with PM2

Use the provided [`ecosystem.config.cjs`](../../BN-new-life-pharmacy/ecosystem.config.cjs) in `/var/www/newlife-pharmacy/backend/`:

```bash
cd /var/www/newlife-pharmacy/backend
pm2 start ecosystem.config.cjs --env production
pm2 save
pm2 startup systemd
# Execute the exact `sudo env PATH=...` command printed by `pm2 startup`
```

Verify both processes are online and healthy:
```bash
pm2 status
curl -fsS http://127.0.0.1:3000/health
curl -fsS http://127.0.0.1:3000/health/ready
curl -fsSI http://127.0.0.1:3001/signin
```

### PM2 Scaling & Scheduler Note
- Default single-VPS configuration runs **1 backend instance** (`instances: 1`) with `SCHEDULER_ENABLED=true`.
- If scaling to multiple backend instances or multiple servers in the future:
  1. Set `SCHEDULER_ENABLED=false` on API instances and run a single dedicated scheduler worker (note: `scheduler.service.js` also uses MongoDB distributed locks, but single-worker scheduling avoids redundant lock contention).
  2. Replace in-memory `express-rate-limit` store with Redis (`rate-limit-redis`) so rate limits are shared across nodes.

### Log Rotation (`/etc/logrotate.d/newlife-pharmacy`)
```conf
/var/log/newlife-pharmacy/*.log {
    daily
    rotate 14
    compress
    delaycompress
    missingok
    notifempty
    copytruncate
}
```

---

## 6. Nginx Reverse Proxy & HTTPS (Certbot)

### 6.1 Backend API Site (`/etc/nginx/sites-available/newlife-api`)
```nginx
server {
    listen 80;
    server_name api.example.com;

    # Match MAX_UPLOAD_MB (10M default) with small multipart overhead
    client_max_body_size 15M;

    # Security headers
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-Frame-Options "DENY" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;

    # Dedicated Server-Sent Events (SSE) location — disable buffering!
    location /notifications/stream {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Connection "";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_buffering off;
        proxy_cache off;
        proxy_read_timeout 3600s;
    }

    # Standard API + Meta WhatsApp Webhook + AI OCR (allow 65s for Gemini OCR)
    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_connect_timeout 10s;
        proxy_send_timeout 65s;
        proxy_read_timeout 65s;
    }
}
```

### 6.2 Frontend Web App Site (`/etc/nginx/sites-available/newlife-web`)
```nginx
server {
    listen 80;
    server_name app.example.com;

    client_max_body_size 15M;

    add_header X-Content-Type-Options "nosniff" always;
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;
    add_header Permissions-Policy "camera=(self), microphone=(), geolocation=()" always;

    # Long-term cache for immutable Next.js hashed assets
    location /_next/static/ {
        proxy_pass http://127.0.0.1:3001;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        expires 365d;
        add_header Cache-Control "public, immutable";
    }

    location / {
        proxy_pass http://127.0.0.1:3001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 65s;
    }
}
```

### 6.3 Enable Sites & Provision Free Let's Encrypt TLS
```bash
sudo ln -s /etc/nginx/sites-available/newlife-api /etc/nginx/sites-enabled/
sudo ln -s /etc/nginx/sites-available/newlife-web /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx

# Ensure DNS A records for app.example.com and api.example.com point to the VPS IP first
sudo certbot --nginx -d app.example.com -d api.example.com --redirect --hsts --staple-ocsp
sudo certbot renew --dry-run
```

---

## 7. Meta WhatsApp Embedded Signup & Webhook Production Configuration

1. In **Meta App Dashboard → WhatsApp → Configuration**:
   - **Webhook Callback URL:** `https://api.example.com/whatsapp/webhook`
   - **Verify Token:** exact value of `WHATSAPP_WEBHOOK_VERIFY_TOKEN`
   - Subscribe to `messages` webhook field.
2. In **Meta App Dashboard → Facebook Login for Business → Settings**:
   - **Allowed Domains for the JavaScript SDK:** `https://app.example.com`
   - **Valid OAuth Redirect URIs:** `https://app.example.com/owner/settings` (and any exact origin/path configured in your Embedded Signup config).
   - Ensure `WHATSAPP_EMBEDDED_SIGNUP_CONFIG_ID` is a **WhatsApp Embedded Signup** configuration with `whatsapp_business_management` and `whatsapp_business_messaging`.

---

## 8. Routine Updates & Zero-Surprise Rollback

### 8.1 Standard Release Procedure
```bash
# 1. Take a pre-deploy database snapshot (see DATABASE_BACKUP_RESTORE.md)
# 2. Record current commit hashes for rollback
cd /var/www/newlife-pharmacy/backend && git rev-parse HEAD
cd /var/www/newlife-pharmacy/frontend && git rev-parse HEAD

# 3. Update & reload backend
cd /var/www/newlife-pharmacy/backend
git pull --ff-only origin main
npm ci --omit=dev
pm2 reload newlife-api

# 4. Update, build & reload frontend
cd /var/www/newlife-pharmacy/frontend
git pull --ff-only origin main
npm ci
NODE_ENV=production npm run build
pm2 reload newlife-web

# 5. Verify health & logs
curl -fsS https://api.example.com/health/ready
pm2 logs --lines 50 --nostream
```

### 8.2 Rollback Procedure
```bash
cd /var/www/newlife-pharmacy/backend
git checkout <PREVIOUS_BACKEND_SHA>
npm ci --omit=dev
pm2 reload newlife-api

cd /var/www/newlife-pharmacy/frontend
git checkout <PREVIOUS_FRONTEND_SHA>
npm ci
NODE_ENV=production npm run build
pm2 reload newlife-web
```

---

## 9. Troubleshooting Quick Reference

| Symptom | First Check | Common Root Cause & Fix |
|---|---|---|
| `/health/ready` returns `503` | `pm2 logs newlife-api` | MongoDB Atlas IP allowlist missing VPS static IP, or `DB_URI` typo. |
| API refuses to start | `pm2 logs newlife-api` | `assertConfig()` failed: `SESSION_SECRET < 32 chars` or `CORS_ORIGINS` unset in production. |
| Browser shows CORS error | Browser DevTools Network | `CORS_ORIGINS` must match exact scheme + host (e.g. `https://app.example.com`, no trailing `/`). |
| NextAuth redirects to `localhost` | `.env.production` in frontend | `NEXTAUTH_URL` missing or stale; update and run `pm2 reload newlife-web`. |
| PDF/receipt downloads timeout (504) | Nginx + `api-error.log` | Ensure `proxy_read_timeout 65s;` in Nginx and `UPLOAD_DIR` permissions (`deploy:deploy`, `750`). |
| Live notifications disconnect | Nginx `/notifications/stream` | Ensure `proxy_buffering off;` and `proxy_read_timeout 3600s;` are configured. |
| WhatsApp OAuth `100:36008` | Backend log `fbtraceId` | Meta `config_id` mismatch or unauthorized domain in Meta App Dashboard → JS SDK Allowed Domains. |
