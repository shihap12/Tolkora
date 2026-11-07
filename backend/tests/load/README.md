# Mixed traffic load test

The test mixes the public health/readiness endpoints and the session-backed
CSRF endpoint (3:2:1). It reports the measured request count, HTTP/transport
errors, p95 latency, PHP memory, PHP version, OS and CPU count. These are
measurements of one run, not a capacity claim.

## PHP/curl fallback (Windows/XAMPP and Linux)

Start the backend first:

```powershell
cd backend
copy .env.example .env
php -S 127.0.0.1:8080 -t public
```

In another terminal, run:

```powershell
php backend/tests/load/mixed_traffic.php --url=http://127.0.0.1:8080 --requests=300 --concurrency=20
```

Use `--timeout=10` to change the per-request timeout. The command exits
non-zero if any request fails, which makes it suitable for automation.
`ext-curl` must be enabled. For a database-backed readiness test, configure
the `.env` database and run `php backend/bin/migrate` before starting PHP.

## k6 (optional)

If k6 is installed, an equivalent script can be added/run against the same
`--url` target. This repository does not claim k6 results unless a k6 run is
actually performed and its output is recorded. The PHP command above is the
portable, checked-in alternative.

## Limits and interpretation

No load test was run as part of local implementation unless its output is
explicitly pasted into a release report. Local CPU, RAM, PHP-FPM worker count,
network, MySQL storage and OS scheduling limits are therefore **unverified**.
Do not compare this result with the brief's targets without recording the
machine, PHP/web-server configuration, database configuration and exact
command. Increase concurrency gradually and never run this against production
without approval.

## Recorded local run

On 2026-11-07, using Windows 11, 12 reported CPU cores, PHP 8.2.12,
MariaDB 10.4, and the PHP development server, 60 requests at concurrency 10
reported p95 **1664.49 ms** and **0.00%** errors. This is not a production
capacity claim and is not comparable to the brief's PHP-FPM target.
