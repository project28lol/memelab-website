# Security Architecture & Protections

## 1. Private Owner Authentication (Zero Service Account Keys)
- Owner access is protected by **Firebase Google Sign-In** on the client and **cryptographic RS256 ID token verification** on the backend (`worker/auth.ts`).
- Tokens are verified using Google's public JWKS certificates (`securetoken@system.gserviceaccount.com`) via Web Crypto (`crypto.subtle`) — no private service account keys are needed or stored anywhere.
- Every `/api/auth/*` and `/api/owner/*` route verifies:
  - Signature validity against matching RSA `kid` (`RS256` only; rejects algorithm downgrades)
  - Exact issuer (`https://securetoken.google.com/<FIREBASE_PROJECT_ID>`)
  - Exact audience (`<FIREBASE_PROJECT_ID>`)
  - Non-empty subject, valid `exp`, `iat`, and `auth_time`
  - Sign-in provider is `google.com`
  - `email_verified === true`
  - Constant-time exact lowercase match against backend secret `OWNER_EMAIL`
- The owner email address is **never** hardcoded in public frontend source files, HTML, robots.txt, or public API responses.

## 2. Database & Storage Isolation
- All SQL statements in `worker/releases.ts` use **parameterized bindings** (`?`).
- D1 stores **metadata only** — never APK binaries.
- Database constraints (`CHECK` + partial unique index `idx_releases_single_published`) guarantee at most **one** release can be marked `is_published = 1`, even under concurrent publish requests.
- Private Cloudflare R2 bucket (`APK_BUCKET`) has **no public access**. APKs are streamed exclusively via `/api/download/latest` with `Content-Type: application/vnd.android.package-archive`, `Content-Disposition: attachment`, and `X-Content-Type-Options: nosniff`.

## 3. Safe Upload & Replacement Guarantees
- Every uploaded APK is validated for:
  - `.apk` extension and path-traversal character rejection
  - Allowed APK/ZIP MIME types
  - Non-empty size and `MAX_APK_SIZE_BYTES` ceiling
  - ZIP/APK archive magic bytes (`PK\x03\x04`, `PK\x05\x06`, or `PK\x07\x08`)
- SHA-256 checksums are computed server-side and verified with `bucket.head()` after upload.
- Draft uploads **never** overwrite the active published release.
- Replacing an APK uploads and verifies the new object **before** swapping the D1 pointer and deleting the previous object.
- Deleting the currently published release is blocked by the API (`CANNOT_DELETE_PUBLISHED`).

## 4. Browser & Transport Headers
Configured in `public/_headers` and `worker/security.ts`:
- `Content-Security-Policy` restricting scripts, frames, and connections to trusted self + Google/Firebase endpoints
- `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `Permissions-Policy`
- Strict CORS origin checks — wildcard `Access-Control-Allow-Origin: *` is never emitted on authenticated routes.
