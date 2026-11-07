# Tolkora backend

PHP 8.2 no-framework API foundation. Configure `backend/.env`, install Composer dependencies with `composer install`, import `database/schema.sql`, and point Apache `/api` at `backend/public`.

## Implemented
- Strict typed PSR-4 core, PDO prepared statements, JSON envelopes, request IDs, secure headers, sessions and CSRF primitives.
- Health, readiness, CSRF, Google-auth placeholder, logout, current-user, conversation listing/creation and message listing routes.
- InnoDB schema with foreign keys and cascade deletion.

## Known limitations
Google token verification and the login endpoint remain intentionally incomplete;
the login endpoint fails closed with 501 until Google verification is configured.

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

CI runs these commands against a real MySQL 8 service. Local database, CPU,
RAM, PHP-FPM worker capacity and network limits are not verified by these
commands. For measured mixed traffic, see
[`tests/load/README.md`](tests/load/README.md); do not infer capacity from an
unexecuted or differently configured local run.
