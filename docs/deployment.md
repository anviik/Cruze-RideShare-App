# Cruze – Deployment Guide

## Overview

| Component     | Platform      | URL pattern                        |
|---------------|---------------|------------------------------------|
| Frontend      | Vercel        | https://cruze.vercel.app           |
| Backend API   | AWS EC2       | https://api.yourdomain.com         |
| Matcher       | AWS EC2       | internal (same EC2, port 8000)     |
| Database/Auth | Supabase      | managed (no deployment needed)     |

---

## AWS EC2 Setup

### 1. Launch an EC2 Instance

- **AMI**: Ubuntu Server 22.04 LTS
- **Instance type**: t3.small (2 vCPU, 2 GB RAM) minimum; t3.medium recommended
- **Storage**: 20 GB gp3
- **Security group**: open ports 22 (SSH), 80 (HTTP), 443 (HTTPS), 3001 (API), 8000 (Matcher)

### 2. Connect and install Docker

```bash
ssh -i your-key.pem ubuntu@<EC2_PUBLIC_IP>

# Update packages
sudo apt update && sudo apt upgrade -y

# Install Docker
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker ubuntu
newgrp docker

# Install Docker Compose plugin
sudo apt install -y docker-compose-plugin

# Verify
docker --version
docker compose version
```

### 3. Clone the repo and configure

```bash
git clone https://github.com/your-org/cruze.git ~/cruze
cd ~/cruze

# Create backend .env
cp backend/.env.example backend/.env
nano backend/.env
# Fill in: SUPABASE_URL, SUPABASE_SERVICE_KEY, GOOGLE_MAPS_API_KEY, FRONTEND_URL

# Create matcher .env (usually no changes needed)
cp matcher/.env.example matcher/.env
```

### 4. Start the services

```bash
cd ~/cruze
docker compose up -d --build backend matcher
docker compose ps    # verify both are running
docker compose logs -f backend  # watch logs
```

### 5. Configure Nginx as reverse proxy

```bash
sudo apt install -y nginx certbot python3-certbot-nginx
```

Create `/etc/nginx/sites-available/cruze`:

```nginx
server {
    server_name api.yourdomain.com;

    location / {
        proxy_pass http://localhost:3001;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_connect_timeout 60s;
        proxy_send_timeout 60s;
        proxy_read_timeout 60s;
    }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/cruze /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

### 6. Enable HTTPS with Let's Encrypt

```bash
sudo certbot --nginx -d api.yourdomain.com
# Follow prompts, choose option 2 (redirect HTTP to HTTPS)

# Auto-renewal is set up by certbot; verify:
sudo systemctl status certbot.timer
```

### 7. Set up daily backups

```bash
# Install AWS CLI
sudo apt install -y awscli
aws configure  # enter your IAM credentials

# Add to cron
crontab -e
# Add this line:
0 2 * * * SUPABASE_DB_URL="postgres://..." BACKUP_S3_BUCKET="cruze-db-backups" AWS_REGION="us-east-1" /home/ubuntu/cruze/scripts/backup.sh >> /var/log/cruze-backup.log 2>&1
```

---

## Vercel Deployment (Frontend)

### 1. Push to GitHub

```bash
git add . && git commit -m "Initial deployment" && git push origin main
```

### 2. Create Vercel project

1. Go to [vercel.com](https://vercel.com) → New Project
2. Import from GitHub → select your `cruze` repo
3. **Framework Preset**: Vite
4. **Root Directory**: `frontend`
5. **Build Command**: `npm run build`
6. **Output Directory**: `dist`

### 3. Set environment variables in Vercel dashboard

```
VITE_SUPABASE_URL         = https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY    = your-anon-key
VITE_API_URL              = https://api.yourdomain.com
VITE_GOOGLE_MAPS_KEY      = your-browser-maps-key
```

### 4. Deploy

Click **Deploy** – Vercel will build and publish automatically.
Future pushes to `main` will trigger automatic redeployment.

---

## GitHub Actions Secrets

Add these secrets in **GitHub → Settings → Secrets and variables → Actions**:

| Secret Name            | Description                                |
|------------------------|--------------------------------------------|
| `EC2_HOST`             | EC2 public IP or domain                    |
| `EC2_USER`             | SSH username (usually `ubuntu`)            |
| `EC2_SSH_KEY`          | Private SSH key (the `.pem` file contents) |
| `SUPABASE_URL`         | Your Supabase project URL                  |
| `SUPABASE_SERVICE_KEY` | Supabase service role key (secret!)        |
| `GOOGLE_MAPS_API_KEY`  | Server-side Maps API key                   |
| `FRONTEND_URL`         | Your Vercel frontend URL                   |
| `VERCEL_TOKEN`         | Vercel API token                           |
| `VERCEL_ORG_ID`        | Vercel org/team ID                         |
| `VERCEL_PROJECT_ID`    | Vercel project ID                          |

**Get Vercel IDs:**
```bash
npm i -g vercel
vercel login
cd frontend && vercel link
cat .vercel/project.json  # shows projectId and orgId
```

---

## Security Checklist

- [ ] EC2 Security Group: restrict port 22 to your IP only
- [ ] EC2 Security Group: restrict port 3001/8000 to Nginx or internal only
- [ ] Supabase: rotate keys after initial setup
- [ ] Google Maps: restrict browser key by HTTP referrer (your Vercel domain)
- [ ] Google Maps: restrict server key by IP (your EC2 IP)
- [ ] Backend `FRONTEND_URL` set to exact Vercel domain (no wildcard in production)
- [ ] Supabase RLS enabled on all tables (migration does this automatically)

---

## Monitoring and Logs

```bash
# View service logs
docker compose logs -f backend
docker compose logs -f matcher

# Check service health
curl https://api.yourdomain.com/health
curl http://localhost:8000/health

# View backup logs
tail -f /var/log/cruze-backup.log
```
