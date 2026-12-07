# Ubuntu Linux & AWS Deployment Guide

This guide covers choosing the right **AWS hosting service** for NovaCart and deploying the full stack:

`Browser → Domain (HTTPS) → Nginx → React Production Build / Node.js Express API → Redis / SQLite`

---

## 1. Recommended AWS Hosting Architecture

Because NovaCart specifically uses **SQLite (persistent local filesystem)**, **Redis**, **Node.js/Express**, and **Nginx with HTTPS/header inspection**, a single Ubuntu Linux virtual machine on AWS is the ideal, lowest-cost, zero-friction choice:

| Option | AWS Service | Recommended Spec | Est. Monthly Cost | Best For |
|---|---|---|---|---|
| **Option A (Recommended)** | **Amazon EC2** | Ubuntu 24.04 LTS, `t3.small` (2 vCPU, 2 GB RAM, 20 GB gp3 EBS) — or `t3.micro` for Free Tier | ~\$15/mo (or \$0 on Free Tier with `t3.micro`) | Full AWS VPC/Security Group control, EBS snapshots, Elastic IP, enterprise AWS familiarity |
| **Option B (Simplest Fixed Billing)** | **Amazon Lightsail** | Ubuntu 24.04 LTS, 2 GB RAM / 1 vCPU / 60 GB SSD plan | \$10/mo flat (bundled static IP + 3 TB bandwidth) | Predictable flat pricing with one-click firewall & static IP |
| **DNS (Once Domain Ready)** | **Amazon Route 53** | Hosted Zone + `A` record pointing to EC2 Elastic IP / Lightsail Static IP | ~\$0.50/mo | Managing your custom domain name |

### Why NOT AWS Lambda, Amplify, or ECS Fargate?
- **SQLite** stores data in a local file (`novacart.db`) and requires stateful persistent disk storage with single-writer access, which does not fit ephemeral serverless containers.
- **Nginx & TLS/HTTP Header Training** requires direct access to Nginx configuration (`server_tokens`, HSTS, CSP, `X-Frame-Options`, Let's Encrypt certificates) so the trainee can audit and remediate real web server behavior.

### Security Isolation on AWS (CRITICAL!)
Because NovaCart is an **intentionally vulnerable training lab**, lock down your **EC2 Security Group** (or Lightsail Firewall):
- **Port 22 (SSH)**: Allow **only your admin IP**.
- **Ports 80 (HTTP) & 443 (HTTPS)**: Restrict inbound traffic to **your IP + the trainee's IP address(es)** (or use a VPN / Nginx Basic Auth if their IP changes dynamically).
- **Port 4000 (Node.js) & Port 6379 (Redis)**: Keep **CLOSED** to the internet (bind only to `127.0.0.1`).

---

## 2. Ubuntu 24.04 Server Provisioning

SSH into your Ubuntu EC2 / Lightsail instance and install system packages:

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y curl git nginx redis-server sqlite3 certbot python3-certbot-nginx build-essential

# Install Node.js 22 LTS
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs

# Verify versions
node -v
npm -v
redis-server --version
nginx -v
```

Ensure Redis is enabled and bound only to localhost (`127.0.0.1`):
```bash
sudo systemctl enable --now redis-server
redis-cli ping   # Should return PONG
```

---

## 3. Deploy Application Code

```bash
sudo mkdir -p /var/www/novacart
sudo chown -R $USER:$USER /var/www/novacart
git clone https://github.com/nikshops/bug-bount.git /var/www/novacart
cd /var/www/novacart

# Install backend & frontend dependencies
npm run install:all

# Create production backend .env
cp backend/.env.example backend/.env
nano backend/.env
```

Update `backend/.env` for your training server:
```env
NODE_ENV=production
PORT=4000
HOST=127.0.0.1
DATABASE_URL="file:./novacart.db"
JWT_SECRET="replace-with-random-64-char-hex-string"
COOKIE_SECURE=false
FRONTEND_URL="https://YOUR_DOMAIN.com"
REDIS_ENABLED=true
REDIS_HOST=127.0.0.1
REDIS_PORT=6379
```

Initialize SQLite database and build the React production bundle:
```bash
chmod +x deploy/scripts/init-db.sh deploy/scripts/backup-sqlite.sh
./deploy/scripts/init-db.sh
npm run build:frontend
```

---

## 4. Process Management (PM2 or systemd)

### Option A: PM2 (Recommended for Quick Management)
```bash
sudo npm install -g pm2
pm2 start /var/www/novacart/deploy/pm2/ecosystem.config.cjs
pm2 save
pm2 startup   # Run the generated sudo command to auto-start on reboot
```

Check logs and status:
```bash
pm2 status
pm2 logs novacart-api
```

### Option B: systemd Service
```bash
sudo chown -R www-data:www-data /var/www/novacart/backend
sudo cp /var/www/novacart/deploy/systemd/novacart-backend.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now novacart-backend
sudo systemctl status novacart-backend
```

Verify the API responds locally before exposing Nginx:
```bash
curl http://127.0.0.1:4000/api/health
```

---

## 5. Nginx & HTTPS (Let's Encrypt) Configuration

Once you point your domain's DNS `A` record to the EC2 Elastic IP:

```bash
sudo mkdir -p /var/www/certbot
sudo cp /var/www/novacart/deploy/nginx/novacart-https.conf /etc/nginx/sites-available/novacart

# Replace YOUR_DOMAIN.com with your actual domain
sudo sed -i 's/YOUR_DOMAIN.com/lab.yourdomain.com/g' /etc/nginx/sites-available/novacart

sudo ln -sf /etc/nginx/sites-available/novacart /etc/nginx/sites-enabled/novacart
sudo rm -f /etc/nginx/sites-enabled/default
```

### Issue Free SSL Certificate via Certbot
First, if certificates do not yet exist, run Certbot in standalone or temporary HTTP mode:
```bash
sudo certbot certonly --nginx -d lab.yourdomain.com
```
Then validate and reload Nginx:
```bash
sudo nginx -t
sudo systemctl reload nginx
```

Verify automatic certificate renewal:
```bash
sudo certbot renew --dry-run
```

> **Note:** `deploy/nginx/novacart-https.conf` intentionally keeps several HTTP security headers commented out so the trainee can audit them during Level 5. A reference remediated configuration is provided at `deploy/nginx/novacart-hardened.conf`.

---

## 6. Logging & SQLite Backups

### Application Logs
- Express Winston JSON logs: `/var/www/novacart/backend/logs/combined.log` and `error.log`
- Nginx access/error logs: `/var/log/nginx/access.log` and `/var/log/nginx/error.log`
- PM2 logs: `pm2 logs novacart-api`

### Automated Daily SQLite Backups
Schedule `backup-sqlite.sh` via `crontab -e`:
```cron
0 2 * * * /var/www/novacart/deploy/scripts/backup-sqlite.sh >> /var/log/novacart-backup.log 2>&1
```
Backups use `sqlite3 .backup` for safe online consistency and retain 14 days of gzipped archives in `/var/backups/novacart/`.

---

## 7. Troubleshooting Checklist

| Symptom | Check Command | Common Cause & Fix |
|---|---|---|
| `502 Bad Gateway` on `/api/*` | `pm2 status` / `curl 127.0.0.1:4000/api/health` | Backend stopped or bound to wrong port; check `pm2 logs novacart-api` |
| `X-Cache-Store: memory-fallback` | `sudo systemctl status redis-server` | Redis daemon not running; start with `sudo systemctl start redis-server` |
| SQLite `SQLITE_READONLY` error | `ls -la /var/www/novacart/backend/prisma/` | Wrong file owner if using `systemd` (`www-data`); fix with `chown` |
| Refreshing `/products` gives Nginx 404 | Check `try_files $uri $uri/ /index.html;` in Nginx site config | Missing SPA fallback in `location /` |
| Resetting lab database for next trainee | `cd /var/www/novacart && npm run db:reset && redis-cli FLUSHDB` | Restores fresh seeded records and clears cached state |
