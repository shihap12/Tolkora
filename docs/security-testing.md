# External security testing

The PHPUnit security suite covers IDOR, SQL injection, CSRF, Origin checks,
rate limiting and account deletion. External scanners are separate checks.

## OWASP ZAP baseline

Start the application on a disposable HTTPS-capable test host, then run:

```sh
docker run --rm --network host -t ghcr.io/zaproxy/zaproxy:stable \
  zap-baseline.py -t https://tolkora.test -r zap-report.html
```

Review every alert, add authenticated context only on test data, and retain
the report with the release evidence.

## Burp Suite

Configure Burp as the browser proxy, use a disposable test account, exercise
the documented API routes, and run passive analysis first. Active scanning
must never target production without explicit authorization.
