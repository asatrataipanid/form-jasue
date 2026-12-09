# JASEU HAIRGLOW AFFAIR — KOL Registration

React + Vite frontend, Express backend, SQLite (`node:sqlite`, Node ≥ 22.13), dynamic versioned forms, admin page configuration, and Google Sheets sync.

## Admin workflow

Open `/admin`, sign in with `ADMIN_PASSWORD`, then use:

- **Form Builder** to add, edit, archive, and reorder fields.
- **Tampilan Halaman** to change the banner, focal point, and public copy.
- **Publikasi & Versi** to publish an immutable form version or restore an older version into the draft.
- **Campaign** to open/close the form or set an optional schedule.
- **Respons** to review dynamic answers, download CSV, and sync Google Sheets.

Draft changes are not public until published. Existing registrations are migrated to Form Version 1 while the legacy table is retained for rollback safety.

## Local
```
npm install
cp .env.example .env   # fill values (dev .env already generated)
npm run dev            # http://localhost:3000, admin: /admin
```

## Google Sheets setup
1. Google Cloud → create a project → enable **Google Sheets API**.
2. IAM → Service Accounts → create one → Keys → add JSON key.
3. Put `client_email` → `GOOGLE_SERVICE_ACCOUNT_EMAIL`, `private_key` → `GOOGLE_PRIVATE_KEY` (in quotes, keep `\n`).
4. Create a spreadsheet, **share it with the service account email as Editor**, put its ID in `GOOGLE_SHEET_ID`
   and the tab name in `GOOGLE_SHEET_NAME`.
New registrations are appended automatically; rows that fail are retried on the next submit / server start. Dynamic fields receive stable, append-only worksheet columns.
Status changes and deletions in the admin panel are NOT pushed back to existing sheet rows.

## Deploy: Hostinger (Node.js Web App) → jaseuhairglowaffair.jaseu.co.id
- Node version: 22.13+ (24 recommended).
- Build command: `npm install && npm run build`  (installs devDependencies, which the build needs)
- Start command: `npm start`  (runs `node server.js`)
- Environment variables: set everything from `.env.example` in the Hostinger panel (or upload `.env`).
  Set `DATA_DIR` to a folder outside the app directory so redeploys keep the DB and uploads.
- Domain: add `jaseuhairglowaffair.jaseu.co.id` as subdomain, point DNS A/CNAME to Hostinger, enable SSL.
- Backup: `DATA_DIR/jaseu.sqlite` and `DATA_DIR/uploads/`.
