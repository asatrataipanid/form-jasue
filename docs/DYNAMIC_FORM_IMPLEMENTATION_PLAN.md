# JASEU Dynamic Form & Page Configuration — Implementation Plan

**Status:** Implemented; partially superseded by [`ADR 002`](adr/002-remove-google-sheets-and-campaign-scheduling.md). Google Sheets synchronization and campaign scheduling must not be reintroduced.
**Audience:** Coding LLMs and maintainers  
**Project:** `form-jasue`  
**Decision record:** [`docs/adr/001-versioned-dynamic-campaign-form.md`](adr/001-versioned-dynamic-campaign-form.md)  
**Vocabulary:** [`GLOSSARY.md`](../GLOSSARY.md)

## 1. Objective

Replace the hard-coded JASEU applicant form with an admin-managed, versioned form builder. Admins must be able to change fields, ordering, validation, banner imagery, and public copy without a deployment, while all historical submissions remain readable and valid against their original form version.

This document is the implementation source of truth. If existing code conflicts with it, preserve production data and follow this plan unless a newer ADR explicitly supersedes it.

## 2. Current State

- React 19 + Vite frontend.
- Express backend in `server.ts`.
- SQLite through `node:sqlite` in `server/db.ts`.
- Shared-password admin session in `server/auth.ts`.
- Hard-coded form and public page in `src/App.tsx`.
- Hard-coded registration columns in `registrations`.
- Hard-coded admin response table and CSV in `src/components/SubmissionsSection.tsx`.
- Static Google Form generator and link settings in `src/components/GFormSyncModal.tsx`.
- Google Sheets sync uses fixed columns in `server/sheets.ts`.
- Applicant screenshot uploads are stored outside the public web root and served through protected admin endpoints.
- There is currently no automated test framework.

## 3. Confirmed Product Decisions

### 3.1 Campaign scope

- Support one active campaign in Version 1.
- Include campaign identifiers in the new model so multiple campaigns can be added later.
- Retain the existing shared-password admin authentication for Version 1.

### 3.2 Supported form elements

Support these controlled field types:

- `short_text`
- `long_text`
- `number`
- `email`
- `phone`
- `url`
- `date`
- `select`
- `radio`
- `checkbox_group`
- `file`
- `content` — informational text or section divider; does not produce an answer

Do not support arbitrary HTML, CSS, JavaScript, conditional visibility, or repeating groups.

### 3.3 Field configuration

Each answer-producing field may configure:

- Stable immutable ID
- Admin-facing key
- Type
- Label
- Help text
- Placeholder where applicable
- Required/optional state
- Ordered options for choice fields
- Type-specific validation
- Archived state

Validation includes:

- Minimum/maximum text length
- Minimum/maximum numeric value
- Email, URL, and phone format
- Choice membership
- Allowed file types
- Per-file size, configurable up to 10 MB

The form schema also contains:

- Exactly one identity field, which must be an active required text-like field
- Zero to five summary field IDs
- Ordered cross-field rules

### 3.4 Cross-field validation

Version 1 supports a `sum_min` rule:

```ts
interface SumMinimumRule {
  id: string;
  type: 'sum_min';
  fieldIds: string[];
  minimum: number;
  label: string;
  failureMessage: string;
  presentation: 'none' | 'progress';
}
```

Use it to model the current Instagram + TikTok minimum follower requirement. When `presentation` is `progress`, the public form displays the calculated total, progress, and eligibility text.

### 3.5 Draft and publishing

- Editing affects a draft only.
- Draft changes are saved explicitly with **Simpan Draft**.
- Warn before navigating away with unsaved changes.
- Preview renders the current draft without publishing it.
- Publish validates the complete draft, creates an immutable version, and atomically marks it active.
- An old version is restored by copying it into the draft. Publishing that draft creates a new version.
- Never mutate a published version.

### 3.6 Historical compatibility

- Seed the current hard-coded form and page as Form Version 1.
- Migrate current registrations without changing IDs, registration codes, statuses, timestamps, filenames, or sheet-sync state.
- A field referenced by a published version or submission is archived, not destructively deleted.
- Keep the legacy `registrations` table during the first release as rollback evidence. Do not write new data to it after migration.

### 3.7 Public-page configuration

The draft and every published version snapshot contain:

- Banner asset ID
- Horizontal and vertical focal point (`0..100`)
- Banner alt text
- Eyebrow text
- Campaign title
- Description/instructions
- Official Instagram handle and destination URL
- Submit button label
- Consent text
- Success title and message
- Closed-form message

Admins control content, not arbitrary layout or styling.

### 3.8 Campaign availability

Support:

- Manual open/closed state
- Optional `opensAt`
- Optional `closesAt`
- Closed-form message

The server is authoritative. It must reject submissions when the campaign is unavailable even if the client is stale.

### 3.9 Responses

- Keep system-owned registration code, submission time, form version, and statuses: `Pending`, `Reviewed`, `Approved`.
- Main admin table displays the identity answer and up to five configured summary fields.
- Detail view renders every answer according to the submission's form version.
- Search includes registration code, identity value, and safely stringified text-like answers.
- CSV export resolves dynamic headers and answers.

### 3.10 Integrations

- Keep Google Sheets synchronization.
- Use one worksheet and append a new column whenever a previously unseen stable field ID appears.
- Never delete old worksheet columns.
- Retain optional external Google Form URL configuration.
- Remove the static Google Apps Script generator and its UI.

## 4. Non-Goals

Do not add these in this implementation:

- Multiple active campaigns
- Conditional form logic
- Repeating sections
- Rich-text/HTML editing
- Theme/CSS editor
- Multiple admin accounts or roles
- Full audit-log UI
- Automatic migration to an external form service
- Multi-file upload in one field

## 5. Proposed Architecture

### 5.1 Refactoring boundaries

Do not continue growing `src/App.tsx` or `server.ts` as monoliths.

Recommended modules:

```text
shared/
  form-schema.ts
  form-validation.ts
  campaign-types.ts

server/
  app.ts                     # createApp; no listen side effect
  db.ts                      # database facade/bootstrap
  migrations/
  repositories/
    campaigns.ts
    form-versions.ts
    submissions.ts
    assets.ts
    sheet-columns.ts
  routes/
    public-form.ts
    public-submissions.ts
    admin-campaign.ts
    admin-form.ts
    admin-submissions.ts
    admin-assets.ts
    admin-integrations.ts
  services/
    publish-form.ts
    validate-submission.ts
    migrate-legacy.ts
    sheets-sync.ts

src/
  app/
    AdminApp.tsx
    PublicFormApp.tsx
  admin/
    AdminShell.tsx
    responses/
    form-builder/
    page-settings/
    publishing/
    integrations/
    campaign-settings/
  public-form/
    DynamicForm.tsx
    DynamicField.tsx
    RuleProgress.tsx
    SubmissionSuccess.tsx
  api/
  types/
```

`server.ts` should only load environment configuration, create the app, listen, and run safe startup tasks.

### 5.2 Shared schema

Create a discriminated TypeScript union for fields. Keep serialization JSON-safe. Validate all untrusted schema input on the server; TypeScript types alone are insufficient.

Recommended dependencies:

- `zod` for runtime schema and request validation
- `@dnd-kit/core`, `@dnd-kit/sortable`, and `@dnd-kit/utilities` for accessible drag ordering
- `vitest`, `@testing-library/react`, `@testing-library/user-event`, `jsdom`, and `supertest` for tests

If a dependency is rejected, preserve the same validation and keyboard-accessibility requirements with an equivalent implementation.

### 5.3 Field identity

- Generate field IDs once with UUIDs.
- Never derive persistence keys from labels.
- Labels may change between versions.
- Choice options also need stable IDs so renaming an option does not reinterpret historical answers.
- Store answer values by field ID and choice option ID.

## 6. Database Design

Use explicit numbered migrations and a `schema_migrations` table. Run each migration transactionally where SQLite permits it.

### 6.1 Campaigns

```sql
CREATE TABLE campaigns (
  id                    TEXT PRIMARY KEY,
  slug                  TEXT NOT NULL UNIQUE,
  name                  TEXT NOT NULL,
  draft_schema_json     TEXT NOT NULL,
  draft_page_json       TEXT NOT NULL,
  published_version_id  TEXT,
  manually_open         INTEGER NOT NULL DEFAULT 1,
  opens_at              TEXT,
  closes_at             TEXT,
  external_gform_url    TEXT NOT NULL DEFAULT '',
  created_at            TEXT NOT NULL,
  updated_at            TEXT NOT NULL,
  FOREIGN KEY (published_version_id) REFERENCES form_versions(id)
);
```

The circular foreign-key dependency may require creating `campaigns` first without the FK or adding `published_version_id` after `form_versions`. Choose a migration order SQLite supports; do not disable referential integrity permanently.

### 6.2 Immutable form versions

```sql
CREATE TABLE form_versions (
  id                       TEXT PRIMARY KEY,
  campaign_id              TEXT NOT NULL,
  version_number           INTEGER NOT NULL,
  schema_json              TEXT NOT NULL,
  page_json                TEXT NOT NULL,
  source_version_id        TEXT,
  published_at             TEXT NOT NULL,
  UNIQUE (campaign_id, version_number),
  FOREIGN KEY (campaign_id) REFERENCES campaigns(id),
  FOREIGN KEY (source_version_id) REFERENCES form_versions(id)
);
```

### 6.3 Submissions

```sql
CREATE TABLE submissions (
  id                     TEXT PRIMARY KEY,
  registration_code      TEXT NOT NULL UNIQUE,
  campaign_id            TEXT NOT NULL,
  form_version_id        TEXT NOT NULL,
  identity_value         TEXT NOT NULL,
  answers_json           TEXT NOT NULL,
  status                 TEXT NOT NULL DEFAULT 'Pending'
                         CHECK (status IN ('Pending','Reviewed','Approved')),
  sheet_synced           INTEGER NOT NULL DEFAULT 0,
  created_at             TEXT NOT NULL,
  FOREIGN KEY (campaign_id) REFERENCES campaigns(id),
  FOREIGN KEY (form_version_id) REFERENCES form_versions(id)
);
```

Add indexes for campaign/time, version, status, sync state, identity value, and registration code.

### 6.4 Submission files

```sql
CREATE TABLE submission_files (
  id              TEXT PRIMARY KEY,
  submission_id   TEXT NOT NULL,
  field_id        TEXT NOT NULL,
  stored_name     TEXT NOT NULL UNIQUE,
  original_name   TEXT NOT NULL,
  mime_type       TEXT NOT NULL,
  size_bytes      INTEGER NOT NULL,
  created_at      TEXT NOT NULL,
  UNIQUE (submission_id, field_id),
  FOREIGN KEY (submission_id) REFERENCES submissions(id) ON DELETE CASCADE
);
```

### 6.5 Campaign assets

```sql
CREATE TABLE campaign_assets (
  id              TEXT PRIMARY KEY,
  campaign_id     TEXT NOT NULL,
  kind            TEXT NOT NULL CHECK (kind IN ('banner')),
  stored_name     TEXT NOT NULL UNIQUE,
  original_name   TEXT NOT NULL,
  mime_type       TEXT NOT NULL,
  size_bytes      INTEGER NOT NULL,
  width           INTEGER,
  height          INTEGER,
  created_at      TEXT NOT NULL,
  FOREIGN KEY (campaign_id) REFERENCES campaigns(id)
);
```

Do not delete an asset referenced by any draft or published version. Garbage collection can be a later maintenance task.

### 6.6 Google Sheets column mapping

```sql
CREATE TABLE sheet_columns (
  campaign_id     TEXT NOT NULL,
  field_id        TEXT NOT NULL,
  column_index    INTEGER NOT NULL,
  header_label    TEXT NOT NULL,
  created_at      TEXT NOT NULL,
  PRIMARY KEY (campaign_id, field_id),
  UNIQUE (campaign_id, column_index),
  FOREIGN KEY (campaign_id) REFERENCES campaigns(id)
);
```

System columns use reserved IDs such as `$createdAt`, `$registrationCode`, `$status`, and `$version`.

## 7. Legacy Migration

Implement this as an idempotent numbered migration/service with tests.

1. Create the default campaign with slug `jaseu-hairglow-affair`.
2. Build a deterministic Version 1 schema matching the current form:
   - Full name
   - Instagram username
   - Instagram followers
   - TikTok username
   - TikTok followers
   - Follow-proof image
   - Consent
   - Combined-follower `sum_min` rule with minimum from existing configuration/environment
3. Seed Version 1 public-page content from the current hard-coded page and current banner.
4. Import `officialIgHandle` and `externalGFormUrl` from the existing `config` table.
5. For every legacy registration:
   - Preserve `id`, `registration_code`, `status`, `sheet_synced`, and `created_at`.
   - Convert fixed columns into `answers_json` using deterministic Version 1 field IDs.
   - Create a `submission_files` row pointing to the existing stored proof file; do not duplicate the file.
   - Set `identity_value` from the legacy full name.
6. Verify source and destination row counts and required file mappings before marking migration complete.
7. Leave the old table untouched and read-only during the first release.
8. Abort startup with a clear error if migration is partial or inconsistent. Never silently skip rows.

## 8. API Contract

Exact response envelopes may follow current conventions, but keep routes cohesive and validate every request.

### 8.1 Public

#### `GET /api/form`

Returns:

- Campaign public metadata
- Availability and closed message
- Published version ID and number
- Form schema
- Public-page configuration
- Short-lived signed submission token bound to the version

The token lets an applicant who already opened a form submit that same version after a new version is published. Use an HMAC signature and expiry. A publish must not invalidate already issued valid tokens. Campaign closure still blocks submission.

#### `GET /api/public/assets/:id`

- Serve banner assets only.
- Set correct content type, caching, and `nosniff` headers.
- Do not expose submission uploads here.

#### `POST /api/submissions`

Use multipart form data:

- `versionId`
- `submissionToken`
- `answers` as JSON
- File parts keyed in a deterministic manner such as `file:<fieldId>`

Server workflow:

1. Apply public rate limiting.
2. Check campaign availability.
3. Verify token and version.
4. Load the immutable version.
5. Reject unknown or archived fields.
6. Perform all field and cross-field validation server-side.
7. Validate file count, declared field, magic bytes, allowed type, and size.
8. Write files with random names and restrictive permissions.
9. Insert submission and file metadata in one logical operation; remove written files if DB insertion fails.
10. Trigger asynchronous Sheets sync.
11. Return the registration receipt without private file URLs.

### 8.2 Admin: draft and publishing

- `GET /api/admin/campaign`
- `PUT /api/admin/campaign/draft`
- `POST /api/admin/campaign/preview` if server normalization is needed; otherwise preview locally from validated draft
- `POST /api/admin/campaign/publish`
- `GET /api/admin/campaign/versions`
- `POST /api/admin/campaign/versions/:id/restore-to-draft`
- `PATCH /api/admin/campaign/availability`

Publishing must be transactional and reject invalid identity fields, invalid summary fields, duplicate IDs, invalid options, impossible limits, broken rules, or missing required page content.

### 8.3 Admin: assets

- `POST /api/admin/assets/banner`
- Optionally `DELETE /api/admin/assets/:id` only when unreferenced

Accept PNG, JPEG, and WebP after magic-byte validation. Cap banner upload size at 10 MB. Store focal point in page configuration, not in the asset row.

### 8.4 Admin: submissions

- `GET /api/admin/submissions` with search, status, page, and page-size parameters
- `GET /api/admin/submissions/:id`
- `PATCH /api/admin/submissions/:id/status`
- `DELETE /api/admin/submissions/:id`
- `GET /api/admin/submissions/:id/files/:fieldId`
- `GET /api/admin/submissions/export.csv`

Deletion removes associated submission files. It must not remove shared campaign assets or form versions.

### 8.5 Admin: Sheets

- `POST /api/admin/sheets/sync`
- `GET /api/admin/sheets/status`

Keep all endpoints behind `requireAdmin`.

## 9. Runtime Validation Rules

Create one authoritative validation implementation shared where practical but always run it on the server.

Minimum safety limits:

- Maximum 100 fields per form
- Maximum 100 options per choice field
- Maximum label length 150 characters
- Maximum help/placeholder length 500 characters
- Maximum content block length 5,000 characters
- Maximum 10 uploaded files per submission across distinct fields
- Maximum 10 MB per file and 50 MB total multipart body
- Images: PNG, JPEG, WebP
- Documents: PDF

Do not trust MIME type, extension, client validation, field IDs, option IDs, or calculated totals from the browser.

## 10. Frontend Plan

### 10.1 Routing and shell

Keep `/` for applicants and `/admin` for administrators. The current manual route detection may remain temporarily, but split public and admin trees into dedicated components. Do not introduce hidden logo-click authentication as the primary route; `/admin` remains explicit.

Admin navigation:

1. Responses
2. Form Builder
3. Page Appearance
4. Publish & Version History
5. Google Sheets
6. Campaign Settings

### 10.2 Form Builder

Required capabilities:

- Add a supported field type
- Edit field settings
- Duplicate a field with fresh field and option IDs
- Archive a field
- Reorder by drag-and-drop
- Reorder with keyboard-accessible move up/down controls
- Select identity field
- Select up to five summary fields
- Add/edit/remove `sum_min` rules
- Show unsaved-change state
- Save draft
- Preview draft

Do not permit publishing from invalid draft state. Display specific validation errors next to the relevant field and in a summary.

### 10.3 Dynamic public renderer

Render from schema, not hard-coded field names.

Accessibility requirements:

- Every control has a persistent label.
- Radio and checkbox groups use `fieldset` and `legend`.
- Errors are linked with `aria-describedby` and invalid controls use `aria-invalid`.
- File selection uses real buttons/inputs, not clickable `div` elements.
- Required state is communicated in text, not color alone.
- Focus states remain visible.
- Upload previews have useful alt text.
- Progress rules include textual values, not only a colored bar.
- Respect `prefers-reduced-motion`.

The renderer must display the version loaded when the page opened. Do not replace it in the background after a publish.

### 10.4 Banner

- Upload image from admin.
- Provide focal X/Y controls with immediate preview at mobile and desktop aspect ratios.
- Public image uses configured focal point via `object-position`.
- Require alt text before publishing when a banner is present.
- If an image fails, retain a readable title and description fallback.

### 10.5 Responses UI

- Paginate on the server; do not fetch every record indefinitely.
- Table columns come from the active configuration, but each cell resolves against the submission's version.
- If a summary field did not exist in an old version, show `—`.
- Open a semantic, keyboard-operable dialog for full response details.
- Render files through protected endpoints.
- Confirm destructive deletion.
- CSV export is produced server-side to avoid loading all rows into the browser.

## 11. Google Sheets Strategy

Replace the fixed `HEADER` and fixed `toSheetRow` implementation.

1. Reserve system columns first.
2. Resolve a submission's version schema.
3. For each answer-producing field, find or create its `sheet_columns` mapping by stable field ID.
4. Append previously unseen fields to the right side of the worksheet.
5. Keep removed fields and old labels represented; do not shift existing mappings.
6. Update a mapped header label when desired, but never reuse its column for another field.
7. Write values using `RAW` to prevent formula injection.
8. Serialize multi-choice answers as a deterministic joined string.
9. Serialize file answers as protected application URLs and original filenames.
10. Continue retrying unsynced submissions.

Treat schema/header preparation and row append as serialized operations to avoid duplicate column allocation.

## 12. Security and Data Integrity

- Preserve `httpOnly`, `sameSite=strict`, and secure production admin cookies.
- Add same-origin checks to state-changing admin requests where practical.
- Validate all admin draft payloads server-side.
- Never render admin-authored HTML with `dangerouslySetInnerHTML`.
- Keep submission files outside static directories.
- Use random stored filenames and sanitized original filenames.
- Detect image/PDF types from magic bytes.
- Serve submission files with private caching and restrictive content security headers.
- Use transactions for publish and submission DB writes.
- Clean up files after failed writes.
- Do not log answers, credentials, tokens, or uploaded content.
- Continue using parameterized SQL.

## 13. Implementation Sequence

Implement in vertical slices. Keep the application buildable after every slice.

### Slice 0 — Testability and safety baseline

- Add test dependencies and scripts.
- Refactor Express creation into `server/app.ts` so tests do not listen on a port.
- Make database initialization accept an isolated test path.
- Add smoke tests for current admin authentication and public registration behavior.
- Back up a representative database before testing migration locally.

**Exit criteria:** existing behavior has a runnable regression suite and `npm run lint`, tests, and build pass.

### Slice 1 — Shared schema and database migration

- Add runtime form-schema validation.
- Add migration runner and new tables.
- Seed campaign and immutable Version 1.
- Migrate legacy rows and proof-file metadata idempotently.
- Add migration integrity tests.

**Exit criteria:** migrated data counts and key values match legacy data; old table remains intact.

### Slice 2 — Public form served from Version 1 schema

- Add `GET /api/form`.
- Build dynamic renderer for all initial field types needed by Version 1.
- Submit against immutable version with server validation.
- Keep public UX functionally equivalent to the current form.

**Exit criteria:** the existing campaign works without hard-coded applicant field handling.

### Slice 3 — Complete dynamic submissions and files

- Implement all supported field types.
- Implement generic answer storage and file metadata.
- Implement `sum_min` rules and progress presentation.
- Add token-bound version submission behavior.
- Test invalid, unknown, oversized, and malformed values/files.

**Exit criteria:** every supported field type round-trips through render, submit, storage, and detail retrieval.

### Slice 4 — Draft Form Builder

- Build admin shell and Form Builder.
- Add field editing, options, validation, identity, summary fields, reordering, archive, and duplication.
- Add explicit draft saving, dirty-state warning, and preview.

**Exit criteria:** admin can reproduce Version 1 from the builder and preview it without changing the public form.

### Slice 5 — Publish and version history

- Implement transactional publish.
- Add versions list and restore-to-draft.
- Ensure users holding valid old-version tokens can submit after a new publish.
- Add concurrency protection, such as draft revision numbers or `updatedAt` preconditions, to prevent stale overwrites.

**Exit criteria:** publish, edit, republish, and restore flows preserve historical submissions.

### Slice 6 — Page appearance, banner, and availability

- Implement banner asset upload and serving.
- Add focal-point preview.
- Add editable copy and Instagram settings.
- Add manual and scheduled availability.
- Add closed state and success state.

**Exit criteria:** all approved public-page content changes work without deployment and are versioned.

### Slice 7 — Dynamic admin responses and CSV

- Replace hard-coded registration UI and types.
- Add paginated list, dynamic summary columns, search, detail dialog, file viewing, status changes, deletion, and server CSV.

**Exit criteria:** old and new submissions display correctly even when their schemas differ.

### Slice 8 — Dynamic Google Sheets

- Add stable column mapping.
- Migrate or adopt existing fixed headers without duplicating legacy columns.
- Sync answers from mixed form versions.
- Retain retry behavior and RAW writes.

**Exit criteria:** one worksheet correctly receives old and new versions with stable columns.

### Slice 9 — Cleanup and production hardening

- Remove the Apps Script generator UI and constant.
- Remove obsolete hard-coded form state and endpoints only after all callers migrate.
- Update README and `.env.example`.
- Verify backup and rollback instructions.
- Run accessibility, responsive, migration, security, build, and production smoke checks.

## 14. Testing Requirements

### Unit tests

- Schema validation for every field type
- Cross-field rule evaluation
- Availability calculation and timezone-safe boundaries
- Answer normalization
- Choice option stability
- File signature detection
- Sheet column allocation
- CSV escaping

### Database and migration tests

- Fresh database bootstrap
- Existing database migration
- Re-running migration is a no-op
- Partial/inconsistent migration fails loudly
- Legacy ID/code/status/timestamp preservation
- Form-version immutability
- Publish transaction rollback on failure

### API integration tests

- Admin authentication and authorization
- Draft save validation
- Publish and restore
- Public form fetch
- Submission against current version
- Submission against a previously opened version after republish
- Closed campaign rejection
- File type/size rejection
- Dynamic response detail and CSV
- Mixed-version Sheets sync

### Component tests

- Add/edit/archive/duplicate/reorder fields
- Keyboard reorder controls
- Dirty-state warning
- Identity and summary selection limits
- Draft preview
- Dynamic public field rendering
- Error focus and ARIA linkage
- Banner focal-point preview
- Version history restore

### Manual verification matrix

Verify at widths 375, 768, 1024, and 1440 pixels:

- Public form
- Admin builder
- Response table/detail
- Banner crop
- Upload controls
- Long labels and option values
- Empty states and errors
- Keyboard-only operation
- Reduced-motion mode

## 15. Acceptance Criteria

The feature is complete only when all statements below are true:

1. An authenticated admin can create, configure, reorder, archive, save, preview, and publish supported fields.
2. Publishing creates an immutable version and never changes historical versions.
3. New applicants receive the active version; applicants already filling a valid old version can submit it after republish.
4. Server validation uses the submitted version and rejects client tampering.
5. Existing production registrations and proof files remain accessible with unchanged registration codes and statuses.
6. Historical responses remain readable after fields are renamed, reordered, or archived.
7. Admin can configure the banner, focal point, page copy, Instagram link, consent, submit, success, and closed messages.
8. Manual and scheduled availability are enforced by the server.
9. Admin response lists, details, search, status changes, deletion, and CSV work with mixed versions.
10. Google Sheets uses one worksheet with stable, append-only dynamic field columns.
11. Image/PDF uploads are validated by content, stored privately, and limited according to field/server constraints.
12. The static Google Form Apps Script generator is removed; optional external URL remains.
13. Public and admin controls are keyboard accessible and expose labels, errors, focus, and non-color status cues.
14. Migration, automated tests, TypeScript checking, and production build pass.
15. README documents backup, migration, admin workflow, publishing, rollback, and Google Sheets behavior.

## 16. Commands and Delivery Gate

Add deterministic scripts, preferably:

```json
{
  "scripts": {
    "test": "vitest run",
    "test:watch": "vitest",
    "lint": "tsc --noEmit",
    "build": "vite build && esbuild server.ts --bundle --platform=node --format=esm --packages=external --outfile=server.js"
  }
}
```

Before delivery run:

```bash
npm test
npm run lint
npm run build
```

Also run migration against:

- An empty temporary database
- A copy of a legacy database containing registrations and files

Do not declare completion if migration evidence, mixed-version submission behavior, or file validation remains unverified.

## 17. Rollout and Rollback

### Before deployment

1. Back up `DATA_DIR/jaseu.sqlite` and `DATA_DIR/uploads/`.
2. Record legacy row and file counts.
3. Test migration on a copied data directory.
4. Verify the production Node version supports `node:sqlite`.

### Deployment

1. Deploy code with new migrations.
2. Start once and inspect migration logs.
3. Compare migrated counts.
4. Smoke-test public Version 1, admin login, one test submission, proof viewing, CSV, and Sheets sync.
5. Publish no content changes until the migration smoke test passes.

### Rollback

- Stop the new application.
- Restore the backed-up database and uploads.
- Deploy the prior application version.
- Do not attempt to make the prior version read submissions created only in the new schema.

Plan a maintenance window or temporary form closure if rollback safety requires preventing writes during deployment.

## 18. Instructions for Implementing LLMs

- Read this plan, the ADR, and `GLOSSARY.md` before editing code.
- Inspect the latest repository state; do not assume paths in this plan already exist.
- Preserve user data over implementation convenience.
- Work one implementation slice at a time and keep commits/summaries scoped to that slice.
- Write a failing test before each behavior change where feasible.
- Do not silently reduce the approved field types or versioning guarantees.
- Do not add conditional logic, multiple campaigns, or role management unless a new decision explicitly expands scope.
- Do not drop or rewrite the legacy table in the initial release.
- If a migration or data-model assumption is contradicted by real production data, stop and report the evidence before proceeding.
