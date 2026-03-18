# TripSlip Deployment Guide
### Prepared for Marcel Copeland — JA Michigan

---

## What is TripSlip?

TripSlip is a digital permission slip and field trip management platform. It has **5 web apps** and **1 API backend**:

| App | Purpose | URL After Deploy |
|-----|---------|-----------------|
| **Landing** | Marketing site, sign-in links | tripslip-landing.pages.dev |
| **Venue** | Venue admins manage experiences & bookings | tripslip-venue.pages.dev |
| **Teacher** | Teachers create trips & share parent links | tripslip-teacher.pages.dev |
| **Parent** | Parents sign permission slips | tripslip-parent.pages.dev |
| **School** | School admins oversee trips & approvals | tripslip-school.pages.dev |
| **API Worker** | Backend API (runs on Cloudflare Workers) | tripslip-api.*.workers.dev |

The database runs on **Supabase** (hosted Postgres).

---

## Step 1: Create the Supabase Database

Supabase is where all the data lives — users, trips, permission slips, venues, etc.

### 1a. Create a Supabase Account
1. Go to [supabase.com](https://supabase.com) and sign up (free tier works to start)
2. Create a new **organization** (e.g., "JA Michigan")

### 1b. Create a New Project
1. Click **"New Project"**
2. Name: **TripSlip**
3. Database password: choose something strong and **save it somewhere safe**
4. Region: **US East (N. Virginia)** — closest to Michigan
5. Click **Create new project** — wait ~2 minutes for it to provision

### 1c. Get Your Project Credentials
Once the project is ready, go to **Settings → API** and copy these values:

| Value | Where to Find It | What It Looks Like |
|-------|------------------|--------------------|
| **Project URL** | Settings → API → Project URL | `https://abcdefg.supabase.co` |
| **Anon Key** | Settings → API → anon public | `eyJhbGci...` (long string) |
| **Service Role Key** | Settings → API → service_role (click "Reveal") | `eyJhbGci...` (long string) |

> **Important:** The Service Role Key is secret — never share it publicly or put it in frontend code.

### 1d. Set Up the Database Schema
1. In your Supabase dashboard, go to **SQL Editor**
2. Click **"New Query"**
3. Open the file `supabase/setup-production.sql` from the TripSlip repo
4. Copy the **entire contents** and paste into the SQL Editor
5. Click **"Run"**

This creates all the tables (trips, permission_slips, venues, teachers, experiences, etc.), security policies, and seed data.

### 1e. Verify It Worked
Go to **Table Editor** in the Supabase dashboard. You should see tables like:
- `trips`
- `permission_slips`
- `venues`
- `experiences`
- `teachers`
- `schools`
- `students`

If you see them, the database is ready.

---

## Step 2: Set Up Cloudflare

Cloudflare hosts the 5 web apps and the API backend.

### 2a. Create a Cloudflare Account
1. Go to [dash.cloudflare.com](https://dash.cloudflare.com) and sign up (free plan works)
2. You do **not** need a domain name — Cloudflare gives you free `.pages.dev` and `.workers.dev` URLs

### 2b. Install Wrangler (Cloudflare's CLI Tool)
On your computer, open a terminal and run:
```bash
npm install -g wrangler
```

Then log in:
```bash
wrangler login
```
This opens a browser window — click "Allow" to authorize.

### 2c. Clone the Repo
```bash
git clone https://github.com/KTTRS/tripslip.git
cd tripslip
npm install
```

### 2d. Update the .env File
Open the `.env` file in the repo root and update these values with your Supabase credentials from Step 1c:

```env
# Replace these with YOUR Supabase project values
VITE_SUPABASE_URL=https://YOUR-PROJECT-ID.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key-here
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key-here
```

Leave the other values as-is — the deploy script handles the rest.

---

## Step 3: Deploy Everything

### 3a. Run the Deploy Script
From the repo root:
```bash
bash scripts/deploy-cloudflare-full.sh
```

This script does everything automatically:
1. **Deploys the API Worker** — uploads the backend to Cloudflare Workers
2. **Sets secrets** — securely stores your Supabase keys in Cloudflare
3. **Builds all 5 apps** — compiles each frontend with the correct URLs
4. **Deploys to Cloudflare Pages** — uploads each app

The whole process takes about 5 minutes.

### 3b. Verify the Deployment
When the script finishes, it prints URLs for each app. Open them in your browser:

- **Landing page:** https://tripslip-landing.pages.dev
- **Venue admin:** https://tripslip-venue.pages.dev
- **Teacher app:** https://tripslip-teacher.pages.dev
- **Parent app:** https://tripslip-parent.pages.dev
- **School admin:** https://tripslip-school.pages.dev

---

## Step 4: Create the First Venue (JA Finance Park)

### 4a. Sign Up as a Venue Admin
1. Go to https://tripslip-venue.pages.dev/signup
2. Enter your email, password, and venue name (e.g., "JA Finance Park")
3. Verify your email if prompted

### 4b. Create an Experience
1. Log in to the venue app
2. Go to **Experiences** → **Create New**
3. Fill in details:
   - **Title:** e.g., "JA Stock Market Challenge"
   - **Description:** what students will do
   - **Duration:** how long (e.g., 120 minutes)
   - **Max Students:** capacity per session
4. Click **Publish** to make it visible to teachers

### 4c. Generate a Shared Link
1. On the experience detail page, copy the **Shared Link**
2. This is the link you send to teachers — any teacher can use it to book a trip

---

## How It Works (The Flow)

Here's what happens when you share a link:

```
Venue creates Experience → Shares link with Teacher
          ↓
Teacher opens link → Enters their info (name, school, date, # students)
          ↓
Teacher gets a Parent Link → Shares with parents (email, text, etc.)
          ↓
Parent opens link → Sees trip details, fills out permission slip, signs
          ↓
Venue sees trip as "Confirmed" with all parent responses
```

### Key Points:
- **One link per experience** — venue shares one link, any teacher can use it
- **One link per class** — teacher shares one parent link, all parents use the same link
- **Each parent gets their own slip** — even though it's the same link, each submission is saved separately
- **Trips auto-confirm** — no manual approval needed
- **Parents see their saved data** — if a parent reopens the link, they see their already-submitted slip

---

## Updating the App

When code changes are made:

```bash
cd tripslip
git pull                                    # Get latest code
bash scripts/deploy-cloudflare-full.sh     # Redeploy everything
```

If database migrations are needed (rare), they'll be in `supabase/migrations/`. Run new ones in the Supabase SQL Editor.

---

## Troubleshooting

| Problem | Solution |
|---------|----------|
| "Safari Can't Connect to Server" | The app is pointing to localhost — redeploy with the deploy script |
| "Something went wrong" on a page | Check the browser console (right-click → Inspect → Console) for the error |
| Login links go to wrong URL | The `.env` file has wrong URLs — update and redeploy |
| "Wrangler not authenticated" | Run `wrangler login` again |
| Database tables missing | Re-run `supabase/setup-production.sql` in the SQL Editor |

---

## Architecture Overview

```
┌─────────────┐     ┌──────────────────┐     ┌──────────────┐
│  Parents     │     │  Cloudflare      │     │  Supabase    │
│  Teachers    │────▶│  Pages (5 apps)  │────▶│  (Database)  │
│  Venue Admin │     │  Worker (API)    │     │  (Auth)      │
└─────────────┘     └──────────────────┘     └──────────────┘
     Browser              Hosting              Data & Auth
```

- **Frontend apps** talk directly to Supabase for most operations (auth, reading data)
- **API Worker** handles special operations (trip cloning, consent submission, shared links)
- **Supabase** stores all data with row-level security (users can only see their own data)

---

## Costs

| Service | Free Tier | Paid |
|---------|-----------|------|
| Supabase | 500MB database, 50K monthly active users | $25/mo (Pro) |
| Cloudflare Pages | Unlimited sites, 500 builds/month | Free |
| Cloudflare Workers | 100K requests/day | $5/mo (unlimited) |

**For JA Michigan's usage, the free tiers should be sufficient to start.**

---

## Support

- **Code repo:** https://github.com/KTTRS/tripslip
- **Supabase dashboard:** https://supabase.com/dashboard
- **Cloudflare dashboard:** https://dash.cloudflare.com

---

*Last updated: March 18, 2026*
