# Security checklist

This checklist tracks Appendix A in [BRIEF.md](BRIEF.md). Items marked pending require production configuration or additional integration tests.

| Area | Status | Implementation |
|---|---|---|
| Google OAuth verification and stable `sub` identity | pending | `backend/src/Services/GoogleAuth.php` |
| Secure database-backed sessions | pending | `backend/src/Core/Session.php` |
| CSRF token and origin checks | pending | `backend/src/Middleware/Csrf.php` |
| XSS prevention and CSP | pending | `backend/src/Middleware/SecurityHeaders.php` |
| PDO prepared statements | pending | `backend/src/Core/Database.php` |
| Backend input validation | pending | `backend/src/Validators/` |
| Authorization and IDOR protection | pending | `backend/src/Services/` |
| Same-origin CORS policy | pending | `backend/src/Middleware/` |
| HTTPS and HSTS | pending | `deploy/apache-vhost.conf.example` |
| Environment secrets | done | `.gitignore`, `backend/.env.example` |
| Rate limiting | pending | `backend/src/Middleware/RateLimit.php` |
| Security headers | pending | `backend/src/Middleware/SecurityHeaders.php` |
| No uploads | not applicable | Product scope |
| Error handling | pending | `backend/src/Core/ErrorHandler.php` |
| Privacy-safe logging | pending | `backend/src/Core/Logger.php` |
| Least-privilege database and constraints | pending | `deploy/grants.sql.example`, `backend/database/migrations/` |
| Account recovery/linking | not applicable | Google-only authentication |
| Dependency updates and auditing | pending | `.github/workflows/ci.yml` |
| Server hardening | pending | `deploy/php-production.ini.example` |
| Monitoring and audit events | pending | `backend/src/Repositories/AuditLog.php` |
| Security, ZAP, and Burp tests | pending | `backend/tests/Security/` |
