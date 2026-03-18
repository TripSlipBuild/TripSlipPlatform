#!/bin/bash
set -e

echo "TripSlip - Full Cloudflare Deployment (API Worker + Frontend Apps)"
echo "================================================================="
echo ""

# Check wrangler
if ! command -v wrangler &> /dev/null; then
  echo "Wrangler CLI not installed. Installing..."
  npm install -g wrangler
fi

# Check login
if ! wrangler whoami > /dev/null 2>&1; then
  echo "Not logged in to Cloudflare. Running: wrangler login"
  wrangler login
fi

echo "Logged in to Cloudflare"
echo ""

# Get required env vars
SUPABASE_URL="${VITE_SUPABASE_URL:-https://yvzpgbhinxibebgeevcu.supabase.co}"
SUPABASE_ANON_KEY="${VITE_SUPABASE_ANON_KEY}"
SUPABASE_SERVICE_KEY="${SUPABASE_SERVICE_ROLE_KEY}"

if [ -z "$SUPABASE_ANON_KEY" ] || [ -z "$SUPABASE_SERVICE_KEY" ]; then
  echo "Loading .env file..."
  if [ -f .env ]; then
    export $(grep -v '^#' .env | xargs)
    SUPABASE_URL="${VITE_SUPABASE_URL:-$SUPABASE_URL}"
    SUPABASE_ANON_KEY="${VITE_SUPABASE_ANON_KEY:-$SUPABASE_ANON_KEY}"
    SUPABASE_SERVICE_KEY="${SUPABASE_SERVICE_ROLE_KEY:-$SUPABASE_SERVICE_KEY}"
  fi
fi

# ─── Step 1: Deploy API Worker ───
echo "Step 1: Deploying API Worker..."
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
cd workers/api
npm install

# Set secrets
echo "$SUPABASE_URL" | wrangler secret put SUPABASE_URL 2>/dev/null || true
echo "$SUPABASE_SERVICE_KEY" | wrangler secret put SUPABASE_SERVICE_ROLE_KEY 2>/dev/null || true

# Deploy
wrangler deploy
cd ../..

# Get the worker URL - use env var if already set, otherwise try multiple methods
if [ -n "$WORKER_URL" ]; then
  echo "Using WORKER_URL from environment: $WORKER_URL"
else
WORKER_URL=""

# Method 1: Parse from wrangler deployments
WORKER_URL=$(wrangler deployments list --json 2>/dev/null | grep -o 'https://tripslip-api[^"]*\.workers\.dev' | head -1 || echo "")

# Method 2: Use wrangler whoami to get the subdomain
if [ -z "$WORKER_URL" ] || [ "$WORKER_URL" = "https://tripslip-api." ]; then
  SUBDOMAIN=$(wrangler whoami 2>&1 | grep -o '[a-zA-Z0-9_-]*\.workers\.dev' | head -1 || echo "")
  if [ -n "$SUBDOMAIN" ]; then
    WORKER_URL="https://tripslip-api.${SUBDOMAIN}"
  fi
fi

# Method 3: Try to get the routes from wrangler
if [ -z "$WORKER_URL" ] || [ "$WORKER_URL" = "https://tripslip-api." ]; then
  WORKER_URL=$(cd workers/api && wrangler deploy --dry-run 2>&1 | grep -o 'https://tripslip-api[^"]*\.workers\.dev' | head -1 || echo "")
  cd ../.. 2>/dev/null
fi

# Method 4: Prompt user if all else fails
if [ -z "$WORKER_URL" ] || [ "$WORKER_URL" = "https://tripslip-api." ]; then
  echo ""
  echo "Could not auto-detect Worker URL."
  echo "Check your Cloudflare dashboard → Workers & Pages → tripslip-api for the URL."
  echo "It should look like: https://tripslip-api.<something>.workers.dev"
  read -p "Enter your Worker URL: " WORKER_URL
fi
fi

echo ""
echo "API Worker deployed at: $WORKER_URL"
echo ""

# ─── Step 2: Build and Deploy Frontend Apps ───
echo "Step 2: Building and deploying frontend apps..."
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

deploy_app() {
  local app_name=$1
  echo "Building $app_name..."

  cd "apps/$app_name"

  VITE_SUPABASE_URL="$SUPABASE_URL" \
  VITE_SUPABASE_ANON_KEY="$SUPABASE_ANON_KEY" \
  VITE_API_URL="$WORKER_URL" \
  VITE_LANDING_APP_URL="https://tripslip-landing.pages.dev" \
  VITE_VENUE_APP_URL="https://tripslip-venue.pages.dev" \
  VITE_TEACHER_APP_URL="https://tripslip-teacher.pages.dev" \
  VITE_PARENT_APP_URL="https://tripslip-parent.pages.dev" \
  VITE_SCHOOL_APP_URL="https://tripslip-school.pages.dev" \
  npm run build

  echo "Deploying $app_name to Cloudflare Pages..."
  wrangler pages deploy dist \
    --project-name="tripslip-$app_name" \
    --branch=main

  cd ../..
  echo "$app_name deployed!"
  echo ""
}

deploy_app "landing"
deploy_app "venue"
deploy_app "teacher"
deploy_app "parent"
deploy_app "school"

echo "================================================================="
echo "Deployment complete!"
echo ""
echo "API Worker: $WORKER_URL"
echo "Landing:    https://tripslip-landing.pages.dev"
echo "Venue:      https://tripslip-venue.pages.dev"
echo "Teacher:    https://tripslip-teacher.pages.dev"
echo "Parent:     https://tripslip-parent.pages.dev"
echo "School:     https://tripslip-school.pages.dev"
echo ""
echo "All apps point to the API Worker for backend calls."
echo ""
