# DaySync — Secure Date-Centric Presentation & Knowledge Management Portal

Zero-cost, serverless presentation & study review portal powered by **React + Vite + Tailwind CSS**, **Cloudflare Pages Functions**, **Cloudflare D1**, **RFC 6238 Google Authenticator TOTP**, and **Google Drive embeddable previews**.

## Key Features
- **Page 1 — Tom & Jerry Credential Gate (`/login`)**: Dark-themed animated login page with reactive cat-and-mouse animations and PBKDF2-SHA256 credential verification.
- **Page 2 — Google-Themed 2-Step TOTP (`/verify-totp`)**: Offline 6-digit Google Authenticator verification (no SMS/cell signal required) with first-time QR code enrollment and post-login Security Settings for re-enrollment.
- **Dual-Role Isolation**:
  - `editor` (`Editor@2026!`) — Create, edit, and delete dated presentations, speaker notes, tags, and related links.
  - `viewer` (`Viewer@2026!`) — Strict read-only presentation delivery for office conference rooms (mutations blocked with `403 Forbidden`).
- **Page 3 — High-Contrast Calendar Workspace (`/`)**:
  - Light-mode UI optimized for bright meeting rooms & office projectors.
  - Today's date highlighted and selected by default.
  - Hovering over populated dates opens a floating preview tooltip listing scheduled topics.
  - Selecting a date opens the embedded Google Drive slide viewer (with **Projector Fullscreen**), resizable **Quick Speaker Notes**, and clickable **Related Topics & Resource Links**.

## Local Development

1. Install dependencies:
   ```bash
   npm install
   ```
2. Run unit tests:
   ```bash
   npm test
   ```
3. Build and start the full-stack Cloudflare Pages + local D1 SQLite server:
   ```bash
   npm run pages:dev
   ```
   Open `http://127.0.0.1:8788` in your browser.

## Linking Your Google Drive (Upload, Rename, Replace, Share, Delete)

Editor accounts can connect their personal Google Drive directly inside the portal:

1. In [Google Cloud Console](https://console.cloud.google.com/apis/credentials), enable the **Google Drive API**.
2. Create an **OAuth 2.0 Client ID** (Web application) and add your Redirect URI:
   - Local dev: `http://127.0.0.1:8788/api/drive/callback`
   - Production: `https://<your-pages-domain>/api/drive/callback`
3. Either set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in Cloudflare Pages Environment Variables (or `.dev.vars` locally), **or** paste them directly into the **Google Drive** modal in Editor Mode.
4. Click **Sign In & Link Google Drive** to upload PPTX/PDF/Docs files, rename or replace file contents in place, toggle link sharing, or delete files directly from DaySync.

## Cloudflare Production Deployment (Zero-Cost Tier)

1. Create a D1 database:
   ```bash
   npx wrangler d1 create presentation-portal-db
   ```
2. Update `database_id` in `wrangler.toml`.
3. Apply schema migration:
   ```bash
   npm run db:migrate:remote
   ```
4. Set a strong `SESSION_SECRET` in Cloudflare Pages → Settings → Environment variables.
5. Connect your Git repository to Cloudflare Pages (build command: `npm run build`, output directory: `dist`) or use the included `.github/workflows/deploy.yml`.
