# JASEU HAIRGLOW AFFAIR — KOL Registration

React + Vite frontend, Express backend, SQLite (`node:sqlite`, Node ≥ 22.13), dynamic versioned forms, and admin page configuration.

## Admin workflow

Open `/admin`, sign in with `ADMIN_PASSWORD`, then use:

- **Konfigurasi → Isi Form** to add, edit, archive, and reorder fields.
- **Konfigurasi → Banner & Teks** to change the banner, focal point, public copy, and social media accounts.
- **Konfigurasi → Riwayat Versi** to restore an older version into the draft.
- Use the publish button directly in the configuration page to publish an immutable form version.
- **Respons** to review dynamic answers and download a ZIP containing the CSV plus uploaded proof files. File columns in the CSV use relative links into the `bukti/` folder.

Draft changes are not public until published. Existing registrations are migrated to Form Version 1 while the legacy table is retained for rollback safety.

## Local
```
npm install
cp .env.example .env   # fill values (dev .env already generated)
npm run dev            # http://localhost:3000, admin: /admin
```


## Deploy: Hostinger (Node.js Web App) → jaseuhairglowaffair.jaseu.co.id
- Node version: 22.13+ (24 recommended).
- Build command: `npm install && npm run build`  (installs devDependencies, which the build needs)
- Start command: `npm start`  (runs `node server.js`)
- Environment variables: set everything from `.env.example` in the Hostinger panel (or upload `.env`).
  Set `DATA_DIR` to a folder outside the app directory so redeploys keep the DB and uploads.
- Domain: add `jaseuhairglowaffair.jaseu.co.id` as subdomain, point DNS A/CNAME to Hostinger, enable SSL.
- Backup: `DATA_DIR/jaseu.sqlite` and `DATA_DIR/uploads/`.
