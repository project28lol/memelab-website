# MemeLab Website — Beginner-Friendly Deployment Guide

This guide walks you through putting your MemeLab website online on **free-tier hosting** with **Cloudflare Pages + D1 + R2** and **Firebase Google Sign-In**, step by step. You do not need to be a programmer.

---

## Important Free-Tier Notes (Read First)

- **Firebase**: Uses only **Firebase Authentication (Google Sign-In)** on the free Spark plan. You do **NOT** need Firebase Storage or Blaze billing.
- **Cloudflare Pages & D1**: Generous free tier with no payment required.
- **Cloudflare R2**: Includes a generous free tier (10 GB storage, 10 million reads/month, 1 million writes/month, zero egress fees). Note: Cloudflare may ask for a payment card during R2 activation to verify your account even when staying inside the $0 free tier.
- **APK Upload Size Limit**: On Cloudflare's Free plan, single HTTP requests routed through Pages Functions/Workers are capped at **100 MB**. Keep release APKs under 100 MB (our backend enforces `MAX_APK_SIZE_BYTES=104857600`). If your APK ever grows beyond 100 MB, upgrade or switch to presigned S3-compatible R2 multipart uploads directly from the browser.

---

## STEP 1: Download & Unzip the Project

1. Download **`memelab-website.zip`**.
2. Right-click the ZIP file and choose **Extract All** (Windows) or double-click (Mac).
3. Open the extracted folder `memelab-website`. You should see `package.json`, `wrangler.toml`, `src/`, `worker/`, `functions/`, `database/`, and `migrations/`.
4. Install **Node.js 22 LTS** from https://nodejs.org if you don't already have it.
5. Open Terminal (Mac) or Command Prompt (Windows) inside the `memelab-website` folder and run:
   ```bash
   npm install
   ```

---

## STEP 2: Create a Free Cloudflare Account

1. Go to https://dash.cloudflare.com/sign-up.
2. Create a free account using your email address.
3. Verify your email address.
4. Log in to Wrangler in your terminal:
   ```bash
   npx wrangler login
   ```
   A browser window opens—click **Allow**.

---

## STEP 3: Create the Cloudflare Pages Project

1. In your Cloudflare Dashboard, click **Workers & Pages** → **Create** → **Pages**.
2. Choose **Upload assets** or connect your **GitHub repository** (recommended for automatic updates):
   - **Project name**: `memelab-website`
   - **Framework preset**: `Vite`
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
3. Alternatively, from your terminal after configuring Steps 4–7:
   ```bash
   npx wrangler pages project create memelab-website --production-branch=main
   ```

---

## STEP 4: Create & Migrate the D1 Database

D1 stores **only** release metadata (version name, version code, notes, release date, checksum, download count, and the R2 object key). APKs are never stored in D1.

1. Run this command to create the database:
   ```bash
   npx wrangler d1 create memelab-releases
   ```
2. Copy the `database_id` printed in the terminal output.
3. Open `wrangler.toml` in a text editor and replace:
   ```toml
   database_id = "REPLACE_WITH_YOUR_D1_DATABASE_ID"
   ```
   with your real `database_id`.
4. Apply the database schema migration:
   ```bash
   npm run db:migrate:remote
   ```
   Confirm by typing `y` when prompted.

---

## STEP 5: Create the Private Cloudflare R2 Bucket

1. In the Cloudflare Dashboard, open **R2 Object Storage** and click **Create bucket**.
2. Name it: `memelab-apks` (must match `bucket_name` in `wrangler.toml`).
3. Leave **Public Access** **DISABLED** (keep the bucket strictly private!). Only your backend API can upload or stream APKs.
4. Or create it via terminal:
   ```bash
   npx wrangler r2 bucket create memelab-apks
   ```
   (Optional preview bucket for testing: `npx wrangler r2 bucket create memelab-apks-preview`)

---

## STEP 6: Configure Firebase Google Authentication

Use your existing MemeLab Firebase project (do **not** delete or alter your Android app inside Firebase).

1. Go to https://console.firebase.google.com and open your MemeLab project.
2. Click **Authentication** → **Sign-in method** → enable **Google**.
3. Click **Authentication** → **Settings** → **Authorized domains** → add:
   - Your Cloudflare Pages URL (e.g., `memelab-website.pages.dev`)
   - Your custom domain (e.g., `yourdomain.com` and `www.yourdomain.com`)
4. Click the gear icon (**Project settings**) → **General** → scroll to **Your apps** → click **Add app (`</>`) Web** (if you haven't registered a web app yet).
5. Copy the 6 public values shown in `firebaseConfig`:
   - `apiKey`
   - `authDomain`
   - `projectId`
   - `appId`
   - `storageBucket` (optional)
   - `messagingSenderId` (optional)

---

## STEP 7: Configure Environment Variables & Backend Secrets

### A. Frontend Environment Variables (Public, Non-Secret)
In Cloudflare Dashboard → **Workers & Pages** → `memelab-website` → **Settings** → **Variables and Secrets** (add for **Production**):

| Name | Value |
| --- | --- |
| `VITE_FIREBASE_API_KEY` | From Step 6 |
| `VITE_FIREBASE_AUTH_DOMAIN` | From Step 6 (e.g., `your-project.firebaseapp.com`) |
| `VITE_FIREBASE_PROJECT_ID` | From Step 6 |
| `VITE_FIREBASE_APP_ID` | From Step 6 |
| `VITE_FIREBASE_STORAGE_BUCKET` | From Step 6 |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | From Step 6 |

### B. Backend Secrets (Private — Server Only!)
Add these as **Encrypted Secrets** in Cloudflare (NEVER add `VITE_` in front of them):

```bash
npx wrangler pages secret put OWNER_EMAIL --project-name=memelab-website
# Enter: memelabdev@gmail.com

npx wrangler pages secret put FIREBASE_PROJECT_ID --project-name=memelab-website
# Enter: your Firebase projectId from Step 6
```

(Optional) Restrict CORS explicitly to your custom domains:
```bash
npx wrangler pages secret put ALLOWED_ORIGINS --project-name=memelab-website
# Example: https://yourdomain.com,https://www.yourdomain.com
```

### C. Verify Bindings in Cloudflare Dashboard
In **Settings** → **Functions** → **Bindings**, confirm:
- **D1 database binding**: Variable name `DB` → `memelab-releases`
- **R2 bucket binding**: Variable name `APK_BUCKET` → `memelab-apks`

---

## STEP 8: Deploy the Website

From inside `memelab-website`:

```bash
npm run verify
npm run deploy
```

`npm run verify` runs config checks, TypeScript checks, all automated tests, the production build, and checks that no secrets or owner email leaked into the public JS bundle.

`npm run deploy` uploads `dist/` and `functions/` to Cloudflare Pages.

---

## STEP 9: Connect Your Custom Domain

1. In Cloudflare Dashboard → **Workers & Pages** → `memelab-website` → **Custom domains**.
2. Click **Set up a custom domain**.
3. Enter your root domain: `yourdomain.com` and follow the DNS instruction (if your domain DNS is already managed by Cloudflare, it configures automatically with free HTTPS!).
4. Repeat for `www.yourdomain.com`.
5. Wait a few minutes for SSL status to change to **Active**.
6. Remember to add both `yourdomain.com` and `www.yourdomain.com` under **Firebase Console → Authentication → Settings → Authorized domains** (Step 6).

---

## STEP 10: Test the Public Website

Open `https://yourdomain.com` in an incognito browser window and verify:
- Home page loads with the official MemeLab logo and animated smartphone preview.
- Top navigation shows **Home**, **About**, **MemeLab**, **Download** (no Owner or Admin links anywhere!).
- Download page loads cleanly (shows "No published APK yet" until you publish your first build in Step 12).
- `https://yourdomain.com/api/health` returns `{"ok":true,"service":"memelab-api"}`.
- Mobile layout fits cleanly with zero horizontal scrolling.

---

## STEP 11: Log In to the Private Owner Console

1. Manually open `https://yourdomain.com/owner` (this URL is intentionally not linked on the public site).
2. Click **Sign in with Google**.
3. Choose the exact authorized Google account (`OWNER_EMAIL` configured in Step 7).
4. Any other Google account is immediately rejected by the backend with HTTP 403.

---

## STEP 12: Upload and Publish a New APK

1. Inside the Owner Console, click **Upload Release**.
2. Select your signed Android `.apk` file.
3. Fill in:
   - **Version Name** (e.g. `1.0.0`)
   - **Version Code** (unique positive integer matching your Android `build.gradle`, e.g. `1`)
   - **Release Title** (e.g. `MemeLab 1.0 Launch`)
   - **Release Notes** (one bullet per line)
   - **Release Date**
   - **Publication Status**: Start with **Save as Draft** (recommended so uploading never affects live users).
4. Watch the progress bar reach 100% and verify the confirmation message.
5. Open **APK Manager** → click **Publish** on your draft release.
6. Visit `https://yourdomain.com/download` — the live version, size, release notes, SHA-256 checksum, and real APK download button pointing to `/api/download/latest` are now updated automatically!
