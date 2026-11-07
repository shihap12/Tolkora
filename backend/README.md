# Tolkora backend

PHP 8.2 no-framework API. The frontend is a sibling directory, not part of
the backend. Apache serves `frontend/` and aliases `/api` to `backend/public`.
Configure `backend/.env`, install Composer dependencies, and run migrations.

## Implemented
- Strict typed PSR-4 core, PDO prepared statements, JSON envelopes, request IDs, secure headers, sessions and CSRF primitives.
- Health/readiness, CSRF, Google authentication, logout, current-user,
  conversation/message/correction CRUD, calls, usage and account deletion.
- InnoDB schema with foreign keys, cascade deletion, quota ledger and
  idempotency protection.
- Cron maintenance jobs and log/stub mail drivers.

## Known limitations
The real Google client ID and Gemini API key must be supplied in `.env`.
Production HTTPS, PHP-FPM capacity, ZAP/Burp scans, backup restore drills and
MySQL 8 execution are not verified on this workstation.

## Verification commands

From `backend/`, install dependencies and run the same checks as CI:

```sh
composer install --no-interaction --prefer-dist
composer validate --strict
composer audit
php bin/migrate
vendor/bin/phpunit
vendor/bin/phpstan analyse
vendor/bin/phpcs --warning-severity=0
```

CI is configured to run these commands against a real MySQL 8 service. Local database, CPU,
RAM, PHP-FPM worker capacity and network limits are not verified by these
commands. For measured mixed traffic, see
[`tests/load/README.md`](tests/load/README.md); do not infer capacity from an
unexecuted or differently configured local run.
