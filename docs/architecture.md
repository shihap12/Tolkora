# Architecture

Requests enter through `backend/public/index.php`, which boots configuration and dependencies, dispatches through the router and middleware, and calls controllers. Controllers validate transport input; services own business rules; repositories are the only layer allowed to execute SQL.

The application is stateless between requests. Sessions and rate-limit state are stored in MySQL so multiple PHP-FPM instances can share them. Logs are structured JSON and must not contain credentials, cookies, session identifiers, message content, or audio.

Scheduled maintenance runs from `backend/cron`. Each script takes a MySQL
`GET_LOCK` named for that job and releases it in a `finally` block, so
overlapping scheduler invocations are harmless. The mail worker claims the
oldest queued welcome message, increments its attempt count durably, sends
through the configured `MailService` driver, and marks it sent only after a
successful send. The default `log` driver never contacts an email provider.

## Production

Run `composer dump-autoload -o --classmap-authoritative`, enable OPcache, use a PHP-FPM pool sized for measured CPU and database capacity, and terminate TLS at the load balancer or Apache. Run migrations from a controlled deployment job. Back up MySQL and perform a documented restore test before relying on backups.
