# Security checklist

Status reflects local verification on 2026-11-07. `partial` means the code
exists but production deployment or an external tool has not been verified.

| Area | Status | Implementation/evidence |
|---|---|---|
| Google OAuth verification, signature, claims, stable `sub` | done | `backend/src/Services/GoogleTokenVerifier.php`, unit tests |
| Secure database-backed sessions | done | `backend/src/Core/Session.php`, `SessionHandlerDb.php` |
| CSRF and Origin checks | done | `backend/src/Core/RequestSecurity.php`, integration tests |
| XSS prevention and CSP | partial | `backend/src/Middleware/SecurityHeaders.php`; frontend rendering is placeholder |
| PDO prepared statements | done | `backend/src/Core/Database.php`, repositories, SQLi tests |
| Backend input validation | done | `backend/src/Validators/`, `Request.php`, security tests |
| Authorization and IDOR protection | done | repositories and `tests/Integration/SecurityMariaDbTest.php` |
| Same-origin CORS policy | done | request security middleware |
| HTTPS and HSTS | partial | `deploy/apache-vhost.conf.example`; not tested on a TLS host |
| Environment secrets | done | `.gitignore`, `backend/.env.example` |
| Rate limiting and trusted proxies | done | `RateLimit.php`, `RateLimitTest.php` |
| Security headers | done | `SecurityHeaders.php`, API header verification |
| File upload | not applicable | No uploads in product scope |
| Error handling | partial | Central bootstrap mapping; no separate ErrorHandler class |
| Privacy-safe logging | partial | `Logger.php`; production log review not performed |
| Least-privilege DB and constraints | done | `deploy/grants.sql.example`, schema, MariaDB tests |
| Backups and restore test | pending | Production procedure still needs execution |
| Account linking/recovery | not applicable | Google-only authentication |
| Dependency audit | done | CI and Composer audit passed locally |
| Dependabot/CodeQL | pending | Not configured |
| Server hardening | partial | Example PHP/Apache configs only |
| Monitoring and alerts | partial | Audit events exist; alerting is not configured |
| Security/ZAP/Burp testing | partial | PHPUnit security tests passed; ZAP/Burp not run |
