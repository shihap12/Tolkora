For a fresh database, configure `DB_*` in `.env`, then run:

```sh
php bin/migrate
```

This applies the ordered files in `database/migrations/` and records each
applied filename in `migrations`. CI uses a real MySQL 8 service and runs this
command before PHPUnit. `mysql < schema.sql` remains a manual bootstrap
alternative when the migration runner is not available.
