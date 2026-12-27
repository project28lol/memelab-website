# Troubleshooting Guide

## "Firebase Authentication setup required" on `/owner`
- Ensure `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, and `VITE_FIREBASE_APP_ID` are set in Cloudflare Pages Environment Variables (and redeploy so Vite embeds them during `npm run build`).
- Ensure `OWNER_EMAIL` and `FIREBASE_PROJECT_ID` are set as **encrypted backend secrets**.

## `auth/unauthorized-domain` during Google Sign-In
- Open Firebase Console → **Authentication** → **Settings** → **Authorized domains**.
- Add your exact hostname (e.g., `memelab-website.pages.dev`, `yourdomain.com`, `www.yourdomain.com`).

## "This account is not authorized to access the owner console" (HTTP 403)
- Confirm you signed in with the exact verified Google account matching your Cloudflare secret `OWNER_EMAIL`.
- Check for accidental trailing spaces or typos in `OWNER_EMAIL`.

## "Release database binding is not configured" (HTTP 503)
- Verify Cloudflare Pages → **Settings** → **Functions** → **Bindings** has a D1 binding named exactly `DB` pointing to `memelab-releases`.
- Confirm you ran `npm run db:migrate:remote` against that database.

## "APK storage bucket binding is not configured" (HTTP 503)
- Verify Cloudflare Pages → **Settings** → **Functions** → **Bindings** has an R2 binding named exactly `APK_BUCKET` pointing to `memelab-apks`.

## APK upload fails with "APK file exceeds maximum upload limit"
- Cloudflare's Free plan caps single Worker/Pages Function request bodies at 100 MB.
- Check if your APK uses ABI splits or R8 shrinking in Android Gradle (`minifyEnabled true`, `shrinkResources true`) to keep the release APK compact and under 100 MB.

## `/api/download/latest` returns 404
- This is expected when no release has been published yet. Uploading a draft does **not** publish it automatically—click **Publish** in **APK Manager**.

## "A release with this version code already exists" (HTTP 409)
- Each release must have a unique positive `versionCode` matching your Android `versionCode`. Increase it by 1 for each new release.
