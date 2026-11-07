# Tolkora backend

PHP 8.2 no-framework API foundation. Configure `backend/.env`, install Composer dependencies with `composer install`, import `database/schema.sql`, and point Apache `/api` at `backend/public`.

## Implemented
- Strict typed PSR-4 core, PDO prepared statements, JSON envelopes, request IDs, secure headers, sessions and CSRF primitives.
- Health, readiness, CSRF, Google-auth placeholder, logout, current-user, conversation listing/creation and message listing routes.
- InnoDB schema with foreign keys and cascade deletion.

## Known limitations
Google token verification, DB-backed session handler, quota/call accounting, rate-limit persistence, remaining CRUD endpoints, migrations beyond the base schema, and automated test infrastructure are intentionally pending. The login endpoint fails closed with 501 until Google verification is configured.
