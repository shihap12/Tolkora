# Production hardening and recovery

## Deployment

1. Put `frontend/` behind HTTPS and configure Apache using
   `deploy/apache-vhost.conf.example`.
2. Keep `backend/.env` and `backend/storage/` outside the web root.
3. Run `composer dump-autoload -o --classmap-authoritative`.
4. Apply `deploy/php-production.ini.example`, enable OPcache, and size the
   PHP-FPM pool from measured CPU and database capacity.
5. Run `php backend/bin/migrate` from a deployment job, never from a web
   request.
6. Configure cron jobs from `backend/cron/` with least-privilege database
   credentials.

## Backup and restore drill

Use a dedicated backup account and encrypted storage:

```sh
mysqldump --single-transaction --routines --triggers tolkora > tolkora.sql
mysql -e "CREATE DATABASE tolkora_restore CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
mysql tolkora_restore < tolkora.sql
```

Verify row counts, foreign-key checks, migrations, and application readiness
against the restored database. Record the date, operator, duration, and result.
Do not claim backups are tested until this drill has actually been run.
