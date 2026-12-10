# ADR 001: Use an immutable, versioned dynamic campaign form

- **Status:** Accepted, with Google Sheets and scheduling portions superseded by ADR 002
- **Date:** 2026-04-27

## Context

The current applicant form, validation, SQLite columns, admin table, CSV export, and Google Sheets columns are hard-coded. Administrators need to change form fields, ordering, validation, banner imagery, and page copy without a deployment. Historical submissions must remain readable after later edits.

## Decision

1. Keep one active campaign in the first release, while including `campaign_id` in storage for future expansion.
2. Store an editable draft separately from immutable published versions.
3. Every publish creates a new version containing both the form schema and public-page configuration.
4. Tie every submission to the exact version used to render and validate it.
5. Store answers by stable field ID rather than by mutable label.
6. Archive fields that have historical answers instead of destructively deleting them.
7. Keep registration code, submission time, version, and curation status as system-owned fields.
8. Preserve the combined-followers requirement as a configurable cross-field minimum-sum rule.
9. Keep Google Sheets as one worksheet. Append newly introduced fields as new stable columns; do not delete historical columns.
10. Migrate the existing form and registrations into Version 1 without dropping the legacy table during the initial release.

## Consequences

- Draft and published state are explicit.
- Old submissions remain meaningful even after labels, ordering, and validation change.
- Publishing and migration require transactions and strict schema validation.
- Admin response rendering, CSV, and Sheets must resolve answers against each submission's version.
- File assets referenced by historical versions cannot be removed while still in use.
- The existing static Google Form Apps Script generator will be retired because it cannot reliably represent the dynamic schema.

## Out of scope for Version 1

- Multiple simultaneously active campaigns
- Conditional field visibility
- Repeating field groups
- Arbitrary admin HTML, CSS, or JavaScript
- Multiple admin accounts, roles, or an audit-log UI
