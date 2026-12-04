# Google OAuth Production Setup & Deployment Migration Guide

This document provides the complete roadmap and step-by-step checklist for transitioning OutReach AI from local development (Direct Gmail App Password fallback) to 100% pure Google OAuth 2.0 once the application is deployed.

---

## 1. Architecture Overview: Local vs. Production

OutReach AI currently supports dual-layer outbound delivery:

| Layer | Local Development (Current) | Production Deployment (Target) |
|---|---|---|
| **Primary Method** | Google OAuth 2.0 (`AUTH XOAUTH2`) | Google OAuth 2.0 (`AUTH XOAUTH2`) |
| **Safety Fallback** | Gmail App Password (`SMTP_PASS`) on Port 587 | Pure OAuth (or optional enterprise SMTP) |
| **Google Cloud Status** | "Testing" (Refresh tokens expire after 7 days) | "In Production" (Permanent refresh tokens) |
| **Candidate Experience** | Works locally with `.env.local` App Password | 1-Click "Connect Gmail" with zero passwords needed |

---

## 2. Why Did Google OAuth Expire in Development?

In personal Google Cloud projects:
1. When you create an OAuth 2.0 Client ID, the project's **OAuth Consent Screen** defaults to **"Testing"** mode.
2. Under Google's security policy, **all refresh tokens issued to "Testing" apps expire after exactly 7 days**.
3. When the 7-day window expires:
   - Google rejects the `AUTH XOAUTH2` handshake.
   - Nodemailer reports `Connection closed unexpectedly` with `command: 'CONN'`.
4. Our system's automatic failover engine catches this failure and routes the dispatch through `SMTP_PASS` on Port 587 in under 1 second.
5. In production, setting the app status to **"In Production"** eliminates the 7-day limit completely so tokens last indefinitely.

---

## 3. Pre-Deployment: Keep Working Safely Today

Until you deploy to production:
- Keep `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=587`, `SMTP_USER`, and `SMTP_PASS` inside your `.env.local`.
- The built-in cooldown engine (`oauthFailedRecentlyAt`) automatically remembers if OAuth has expired and routes all outgoing emails through your App Password instantly in ~1 second.
- You do not need to change anything in Google Cloud Console right now.

---

## 4. Production Deployment Checklist (Perform When Deploying)

Follow this checklist once you have deployed the application to a cloud host (such as Vercel, Railway, AWS or Render):

### Step 1: Update Google Cloud OAuth Consent Screen
1. Open [Google Cloud Console](https://console.cloud.google.com/) and navigate to your project.
2. In the left navigation, select **APIs & Services** -> **OAuth consent screen**.
3. Locate **Publishing status** at the top of the page.
4. Click the **PUBLISH APP** button and confirm.
   > [!NOTE]
   > Setting your app to **In Production** does **not** require Google App Verification for personal use or internal teams. Unverified production apps permit up to 100 authorized users with permanent, non-expiring refresh tokens.

### Step 2: Configure Production Redirect URIs
1. In Google Cloud Console, navigate to **APIs & Services** -> **Credentials**.
2. Click your OAuth 2.0 Client ID under **OAuth 2.0 Client IDs**.
3. Under **Authorized JavaScript origins**, add your live domain:
   ```
   https://your-production-domain.com
   ```
4. Under **Authorized redirect URIs**, add your production OAuth callback URL:
   ```
   https://your-production-domain.com/api/auth/google/callback
   ```
5. Click **Save**.

### Step 3: Update Production Environment Variables
In your hosting platform dashboard (e.g. Vercel Project Settings -> Environment Variables), set:
```bash
# Core URLs
NEXTAUTH_URL=https://your-production-domain.com
NEXTAUTH_SECRET=your_super_secret_production_key

# Google OAuth Credentials (Required)
GOOGLE_CLIENT_ID=your_client_id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your_client_secret
GOOGLE_REDIRECT_URI=https://your-production-domain.com/api/auth/google/callback

# Database (Required)
MONGODB_URI=mongodb+srv://...

# AI Provider Keys (Configure active providers)
COHERE_API_KEY=your_key
OPENROUTER_API_KEY=your_key
GROQ_API_KEY=your_key
GEMINI_API_KEY=your_key
MISTRAL_API_KEY=your_key
```

> [!TIP]
> You can now completely omit `SMTP_USER` and `SMTP_PASS` from your production environment variables.

### Step 4: Re-Authenticate in the Live App
1. Open your live application at `https://your-production-domain.com/settings`.
2. Click **Connect Gmail** (or disconnect and re-connect).
3. Sign into your Google account and grant the `https://www.googleapis.com/auth/gmail.send` scope.
4. A permanent, non-expiring refresh token is saved directly into MongoDB.

### Step 5: Test Outbound Dispatch
1. Go to **Settings** and click **Verify Connection**.
2. Send a test email from the **Contacts / Leads** workspace.
3. Outbound emails will now dispatch over Google OAuth on Port 587/465 in under 1 second without any SMTP App Password.

---

## 5. Troubleshooting & FAQ

### Q1: What if a user revokes permissions from their Google Account?
- Google will return an `invalid_grant` response.
- The user simply navigates to **Settings** and clicks **Connect Gmail** to generate a fresh token with 1 click.

### Q2: What is the daily sending limit with Google OAuth?
- Standard `@gmail.com` accounts: **500 emails per 24-hour rolling window**.
- Google Workspace (custom business domain) accounts: **2,000 emails per 24-hour rolling window**.

### Q3: Why Port 587 with STARTTLS instead of Port 465?
- Port 587 (RFC 6409 standard) uses clear TCP handshake first and then upgrades to TLS.
- Port 465 uses direct SSL which is frequently reset or delayed by residential ISPs and cloud firewalls over IPv6.
- The OutReach AI engine forces IPv4 (`family: 4`) and automatically falls back between both ports for maximum uptime.
