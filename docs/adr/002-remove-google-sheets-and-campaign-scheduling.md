# ADR 002: Remove Google Sheets and campaign scheduling

- **Status:** Accepted
- **Date:** 2026-04-27
- **Supersedes:** ADR 001 decisions concerning Google Sheets synchronization and campaign availability scheduling

## Decision

1. Remove Google Sheets synchronization, configuration, credentials, API routes, and admin controls.
2. Remove campaign opening/closing schedules and manual availability controls.
3. Keep the public form continuously available.
4. Keep CSV download as the supported data-export mechanism.
5. Keep legacy database columns/tables only where required for safe compatibility with existing local or production databases; new application behavior must not use them.

## Reason

The administration flow should focus on responses and form/page configuration. Google Sheets and scheduling add navigation and operational complexity that are no longer required.
