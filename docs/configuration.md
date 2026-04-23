# Cruze – Configuration Checklist

This document walks through every external service you need to configure.
Complete each section before running the app.

---

## 1. Supabase Setup

### 1.1 Create a project

1. Go to [supabase.com](https://supabase.com) → **New project**
2. Choose a name (e.g. `cruze`), strong database password, region closest to your users
3. Wait ~2 minutes for provisioning

### 1.2 Get your keys

In your project dashboard → **Settings → API**:

| Key               | Where to copy                  | Used in             |
|-------------------|--------------------------------|---------------------|
| **Project URL**   | URL field                      | `SUPABASE_URL` (both backend and frontend) |
| **anon / public** | Project API keys               | `VITE_SUPABASE_ANON_KEY` (frontend only)   |
| **service_role**  | Project API keys (secret!)     | `SUPABASE_SERVICE_KEY` (backend only)      |

> ⚠️ **Never expose the `service_role` key to the browser or frontend.**

### 1.3 Run the migration

In your project dashboard → **SQL Editor** → **New query**:
1. Open `supabase/migrations/001_initial.sql`
2. Paste the entire content
3. Click **Run**
4. Verify: go to **Table Editor** – you should see `profiles`, `trips`, `ride_requests`, `notifications`

### 1.4 Configure Auth

**Settings → Auth → General:**
- **Site URL**: `https://your-vercel-app.vercel.app` (update after Vercel deploy)
- Add to **Redirect URLs**: `https://your-vercel-app.vercel.app/**`
- For local dev, also add: `http://localhost:5173/**`

**Settings → Auth → Email:**
- Enable **Email confirmations**: OFF for local dev, ON for production
- Customize email templates if desired

### 1.5 Verify RLS is active

Run in SQL Editor:
```sql
SELECT tablename, rowsecurity
FROM pg_tables
WHERE schemaname = 'public';
```
All four tables should show `rowsecurity = true`.

---

## 2. Google Maps Setup

### 2.1 Create a Google Cloud project

1. Go to [console.cloud.google.com](https://console.cloud.google.com)
2. Create a new project: **Cruze**
3. Enable billing (Maps API requires a billing account; has a generous free tier)

### 2.2 Enable required APIs

In **APIs & Services → Library**, enable all four:

- [x] **Maps JavaScript API** – renders the map in the browser
- [x] **Places API** – powers the address autocomplete inputs
- [x] **Directions API** – calculates routes for trip detail map
- [x] **Distance Matrix API** – (optional) for future distance calculations

### 2.3 Create API keys

**APIs & Services → Credentials → Create credentials → API key**

Create **two separate keys**:

#### Browser key (used in frontend)
- Name: `Cruze – Browser Key`
- **Application restrictions**: HTTP referrers
  - Add: `https://your-vercel-app.vercel.app/*`
  - Add: `http://localhost:5173/*` (for local dev)
- **API restrictions**: Restrict to:
  - Maps JavaScript API
  - Places API
  - Directions API

#### Server key (used in backend)
- Name: `Cruze – Server Key`
- **Application restrictions**: IP addresses
  - Add your EC2 instance's public IP: `xxx.xxx.xxx.xxx/32`
  - Add `127.0.0.1/32` for local dev
- **API restrictions**: Restrict to:
  - Directions API
  - Distance Matrix API

### 2.4 Add keys to .env files

```
# frontend/.env
VITE_GOOGLE_MAPS_KEY=AIza...your-browser-key...

# backend/.env
GOOGLE_MAPS_API_KEY=AIza...your-server-key...
```

---

## 3. Vercel Setup

### 3.1 Create a Vercel account

Go to [vercel.com](https://vercel.com), sign up with GitHub.

### 3.2 Import project

1. **New Project** → **Import Git Repository** → select `cruze`
2. **Root Directory**: `frontend`
3. **Framework**: Vite (auto-detected)
4. **Build Command**: `npm run build`
5. **Output Directory**: `dist`
6. Click **Deploy** (first deploy will fail without env vars – that's OK)

### 3.3 Set environment variables

In your Vercel project → **Settings → Environment Variables**:

| Name                    | Value                              | Environments      |
|-------------------------|------------------------------------|-------------------|
| `VITE_SUPABASE_URL`     | `https://xxx.supabase.co`          | Production, Preview, Development |
| `VITE_SUPABASE_ANON_KEY`| `eyJ...`                           | Production, Preview, Development |
| `VITE_API_URL`          | `https://api.yourdomain.com`       | Production        |
| `VITE_API_URL`          | `http://localhost:3001`            | Development       |
| `VITE_GOOGLE_MAPS_KEY`  | `AIza...`                          | Production, Preview, Development |

### 3.4 Redeploy

After setting env vars, go to **Deployments** → click the latest → **Redeploy**.

### 3.5 Note your domain

Vercel gives you `https://cruze-xxx.vercel.app`. Add this to:
- Supabase Auth → Site URL
- Supabase Auth → Redirect URLs
- Google Maps browser key → HTTP referrers

---

## 4. AWS EC2 Setup

See [deployment.md](./deployment.md) for full steps.

**Summary checklist:**
- [ ] Launch Ubuntu 22.04 instance (t3.small+)
- [ ] Open ports: 22, 80, 443 (and optionally 3001, 8000 for direct access)
- [ ] Install Docker + Docker Compose
- [ ] Clone repo, create `backend/.env`
- [ ] Run `docker compose up -d --build backend matcher`
- [ ] Install Nginx + Certbot for HTTPS
- [ ] Point `api.yourdomain.com` DNS A record to EC2 IP

---

## 5. GitHub Secrets (for CI/CD)

In your GitHub repo → **Settings → Secrets and variables → Actions → New repository secret**:

| Secret                  | How to get it                               |
|-------------------------|---------------------------------------------|
| `EC2_HOST`              | EC2 Public IPv4 address                     |
| `EC2_USER`              | `ubuntu` (default for Ubuntu AMIs)          |
| `EC2_SSH_KEY`           | Contents of your `.pem` private key file    |
| `SUPABASE_URL`          | Supabase project URL                        |
| `SUPABASE_SERVICE_KEY`  | Supabase service_role key                   |
| `GOOGLE_MAPS_API_KEY`   | Server-side Maps key                        |
| `FRONTEND_URL`          | `https://cruze-xxx.vercel.app`              |
| `VERCEL_TOKEN`          | Vercel dashboard → Settings → Tokens        |
| `VERCEL_ORG_ID`         | `cat frontend/.vercel/project.json`         |
| `VERCEL_PROJECT_ID`     | `cat frontend/.vercel/project.json`         |

**Get Vercel IDs:**
```bash
cd frontend
npx vercel login
npx vercel link
cat .vercel/project.json
# Output: {"projectId":"prj_xxx","orgId":"team_xxx"}
```

---

## 6. AWS S3 Backup Setup

### 6.1 Create S3 bucket

1. Go to [AWS S3 console](https://s3.console.aws.amazon.com)
2. **Create bucket**: `cruze-db-backups`
3. **Region**: same as EC2 (e.g. `us-east-1`)
4. **Block all public access**: ✅ enabled
5. **Versioning**: optional (backups are already time-stamped)

### 6.2 Create IAM user with S3 access

1. **IAM → Users → Create user**: `cruze-backup`
2. **Attach policies** → create inline policy:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "s3:PutObject",
        "s3:GetObject",
        "s3:ListBucket",
        "s3:DeleteObject"
      ],
      "Resource": [
        "arn:aws:s3:::cruze-db-backups",
        "arn:aws:s3:::cruze-db-backups/*"
      ]
    }
  ]
}
```

3. **Create access key** → copy Access Key ID and Secret Access Key
4. On EC2: `aws configure` → enter the credentials

### 6.3 Test backup manually

```bash
export SUPABASE_DB_URL="postgres://postgres:<password>@db.<ref>.supabase.co:5432/postgres"
export BACKUP_S3_BUCKET="cruze-db-backups"
export AWS_REGION="us-east-1"
~/cruze/scripts/backup.sh
```

### 6.4 Schedule daily cron

```bash
crontab -e
# Add:
0 2 * * * SUPABASE_DB_URL="postgres://..." BACKUP_S3_BUCKET="cruze-db-backups" AWS_REGION="us-east-1" /home/ubuntu/cruze/scripts/backup.sh >> /var/log/cruze-backup.log 2>&1
```

---

## 7. Environment Variable Reference

### `backend/.env`

```env
SUPABASE_URL=              # https://xxx.supabase.co
SUPABASE_SERVICE_KEY=      # service_role key (keep secret)
GOOGLE_MAPS_API_KEY=       # server-side key, IP-restricted
MATCHER_URL=               # http://matcher:8000 (Docker) or http://localhost:8000 (local)
FRONTEND_URL=              # https://your-vercel-url.vercel.app (CORS origin)
PORT=3001
NODE_ENV=development       # or production
```

### `frontend/.env`

```env
VITE_SUPABASE_URL=         # https://xxx.supabase.co
VITE_SUPABASE_ANON_KEY=    # anon/public key (safe to expose)
VITE_API_URL=              # http://localhost:3001 or https://api.yourdomain.com
VITE_GOOGLE_MAPS_KEY=      # browser key, HTTP referrer-restricted
```

### `matcher/.env`

```env
PORT=8000
LOG_LEVEL=info
```

---

## 8. Stripe Stubs (Future)

> Stripe is not yet implemented. This section documents how to add payment stubs when ready.

**Planned integration:**
- Drivers set a price per seat when creating a trip
- Riders pay via Stripe Checkout at request time
- Funds held in escrow, released to driver after trip completion

**Required Stripe setup (when ready):**
1. Create Stripe account at [stripe.com](https://stripe.com)
2. Get `STRIPE_SECRET_KEY` (backend) and `STRIPE_PUBLISHABLE_KEY` (frontend)
3. Create a Stripe Connect account for driver payouts
4. Implement `POST /api/trips/:id/checkout` → creates Stripe Checkout Session
5. Add `stripe_payment_intent_id` column to `ride_requests` table
6. Add webhook endpoint to handle `payment_intent.succeeded`

**Stub environment variables (add when implementing):**
```env
STRIPE_SECRET_KEY=sk_test_...
STRIPE_PUBLISHABLE_KEY=pk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
```
