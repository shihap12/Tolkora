# TOLKORA — COMPLETE BACKEND BUILD BRIEF (self-contained: everything you need is in this file)

> FIRST STEP FOR THE AGENT: this file is the build brief. Before you create the project's own README.md, move this file to `docs/BRIEF.md` so it is not overwritten, then follow it completely.

You are building the BACKEND of "Tolkora" and creating the full project skeleton. Build it as if it must survive real users, real attackers and real traffic. Read the whole brief before writing code.

## 0. Scope of this job
- Create the ENTIRE folder structure in section 3.
- Implement the BACKEND fully (sections 4–13).
- FRONTEND: create every folder and file listed, but each frontend file is only a placeholder containing a one-line comment describing its single responsibility (index.html/login.html/app.html get a minimal valid HTML skeleton). NO UI, voice, or business logic in the frontend now.
- Do not add features outside this brief. Never invent secrets. Never commit .env.

## 1. Product context
Tolkora lets students practice English with an AI by text chat or live voice calls. A separate non-blocking sidebar shows grammar corrections (text only; it never interferes with the conversation).
- Stack: PHP 8.2+ with NO framework, MySQL 8 (InnoDB, utf8mb4), Apache. Must also run on XAMPP and PHP-FPM. Composer for dependencies.
- Auth: Google Sign-In ONLY. No passwords, no email-verification flow, no account linking, no OTP, no password reset.
- Voice pipeline (for your understanding): the BROWSER connects directly over WebSockets to Gemini Live (the "ear": model gemini-3.5-transcribe-live, response modality TEXT, input transcription enabled) and to ElevenLabs (the "mouth", using the STUDENT's own key, optional). PHP NEVER proxies audio and never handles WebSockets.
- Gemini is paid by the project owner. Therefore PHP must: mint short-lived Gemini tokens, enforce per-student time quotas, and cap total daily spend.
- Users may be minors: collect minimum data, never store audio, support hard deletion.
- Frontend and API are served from ONE domain (same-origin). User-facing text is localized by the frontend, so API errors return stable machine-readable codes plus an English message.

## 2. Non-negotiable engineering rules
- declare(strict_types=1) everywhere, PSR-12, PSR-4 (namespace Tolkora\), typed properties and returns, final classes by default.
- Layers: Controller (parse + validate + respond) -> Service (business logic) -> Repository (ALL SQL, prepared statements only). Controllers never touch the database.
- Constructor injection with a tiny container. No globals, no singletons, no mutable static state.
- One responsibility per file. Comment only where the "why" is not obvious.
- When something is ambiguous, choose the SAFER option and record it in docs/decisions.md.

## 3. Project structure (create exactly this)
```
tolkora/
├── README.md
├── .gitignore
├── .github/workflows/ci.yml
├── docs/
│   ├── BRIEF.md                           (this file, moved here)
│   ├── api.md
│   ├── openapi.yaml
│   ├── architecture.md
│   ├── security-checklist.md
│   └── decisions.md
├── deploy/
│   ├── apache-vhost.conf.example
│   ├── php-session.ini.example
│   ├── php-production.ini.example
│   └── grants.sql.example
│
├── frontend/                              (PLACEHOLDERS ONLY)
│   ├── index.html, login.html, app.html, privacy.html, 404.html
│   ├── partials/
│   │   ├── sidebar-main.html, conversation-item.html, chat-view.html,
│   │   ├── message-user.html, message-ai.html, composer.html, call-panel.html,
│   │   ├── sidebar-corrections.html, correction-card.html, settings-modal.html,
│   │   ├── consent-modal.html, empty-state.html, toast.html
│   ├── css/
│   │   ├── base/        variables.css, themes.css, typography.css, rtl.css
│   │   ├── layout/      app-layout.css, sidebar-main.css, sidebar-corrections.css, chat-area.css
│   │   ├── components/  conversation-list.css, message.css, composer.css, call-panel.css,
│   │   │                correction-card.css, settings-modal.css, toast.css
│   │   └── pages/       landing.css, login.css
│   ├── js/
│   │   ├── main.js, config.js
│   │   ├── core/          api-client.js, api-errors.js, event-bus.js, state.js, partial-loader.js, storage.js
│   │   ├── auth/          google-login.js, session-guard.js, logout.js
│   │   ├── layout/        layout-controller.js, sidebar-main.js, sidebar-corrections.js
│   │   ├── conversations/ conversation-list.js, conversation-service.js, conversation-actions.js
│   │   ├── chat/          chat-view.js, message-renderer.js, composer.js, chat-service.js, typing-indicator.js
│   │   ├── voice/         call-controller.js, mic-capture.js, pcm-worklet.js, gemini-live-client.js,
│   │   │                  brain-client.js, elevenlabs-tts-client.js, fallback-tts.js, audio-player.js,
│   │   │                  interruption-handler.js, session-reconnect.js, call-timer.js
│   │   ├── corrections/   corrections-service.js, corrections-view.js
│   │   ├── settings/      settings-modal.js, theme.js, elevenlabs-key.js
│   │   ├── usage/         usage-meter.js
│   │   └── utils/         dom.js, format.js, debounce.js, uuid.js
│   └── assets/ vendor/ (bootstrap, bootstrap-icons: leave empty), img/
│
└── backend/                               (FULLY IMPLEMENTED)
    ├── public/            index.php, .htaccess        <- the ONLY web-exposed backend folder
    ├── bootstrap/         app.php
    ├── bin/               migrate                      (CLI migration runner)
    ├── config/            app.php, database.php, google.php, gemini.php, session.php, security.php, limits.php
    ├── routes/            api.php
    ├── src/
    │   ├── Core/          Container, Router, Request, Response, Config, Env, Database, Session,
    │   │                  SessionHandlerDb, Logger, ErrorHandler, Ulid, Clock
    │   ├── Middleware/    RequestId, SecurityHeaders, JsonBody, Auth, Csrf, RateLimit
    │   ├── Controllers/   Auth, Me, Conversation, Message, Correction, Call, Usage, Account, Health, Csrf, Chat
    │   ├── Services/      GoogleAuth, GeminiToken, Quota, RateLimiter, Budget, CallLifecycle, Privacy,
    │   │                  Mail, GeminiChat (stub), CorrectionGenerator (stub)
    │   ├── Repositories/  User, Conversation, Message, Correction, CallSession, UsageLedger,
    │   │                  RateLimit, AuditLog, GlobalUsage, Session, MailQueue
    │   ├── Validators/    Auth, Conversation, Message, Correction, Call
    │   ├── Http/          HttpClient (timeouts, retries with jitter, circuit breaker)
    │   └── Exceptions/    Http, Validation, Unauthorized, Forbidden, NotFound, QuotaExceeded, RateLimit
    ├── database/          (NOT web-accessible)
    │   ├── migrations/    001_users.sql ... (one per table)
    │   ├── seeds/dev_seed.sql, schema.sql, README.md
    ├── cron/              settle-orphan-calls.php, reset-monthly-usage.php, purge-old-messages.php,
    │                      cleanup-sessions.php, send-welcome-emails.php
    ├── storage/logs/      (.gitkeep)
    ├── tests/             Unit/, Feature/, Security/, Concurrency/, load/
    ├── composer.json, phpunit.xml, phpstan.neon, phpcs.xml
    ├── .env.example       (every key documented)
    └── .env               (git-ignored)
```

## 4. Architecture
- Flow: public/index.php -> bootstrap/app.php -> Router -> middleware pipeline -> Controller -> Service -> Repository.
- API prefix /api/v1. Generate a request id per request; return it as X-Request-Id; include it in every log line.
- Uniform envelope. Success: {"ok":true,"data":...,"meta":{"request_id":"..."}}. Error: {"ok":false,"error":{"code":"...","message":"...","details":{}},"meta":{...}}.
- One ErrorHandler maps exceptions to HTTP status codes. Never leak stack traces, SQL or file paths to clients; log them server-side.
- No CORS by default (same-origin). Reject cross-origin state-changing requests.
- Stateless app servers: sessions in MySQL, config from env, no local state except logs. Must work with N instances behind a load balancer.
- Keep requests short. No long streaming in PHP.

## 5. Security (built in, not bolted on)
**Exposure**
- Only frontend/ and backend/public/ are web-reachable. Provide deploy/apache-vhost.conf.example (DocumentRoot = frontend, Alias /api -> backend/public) AND .htaccess deny rules as a fallback for shared hosting/XAMPP.
- Write a script (tests/Security/exposure-check.sh) that requests /backend/.env, /backend/database/schema.sql, /backend/config/app.php, /backend/vendor/, /backend/storage/logs/ and asserts 403 or 404.
- Secrets only from .env outside the web root; never logged, never returned. Provide .env.example.

**Headers (SecurityHeaders middleware, config-driven)**
- Strict CSP with no inline scripts: allow 'self', Google Identity Services (accounts.google.com/gsi), wss://generativelanguage.googleapis.com, wss://api.elevenlabs.io, and what Google Sign-In needs. VERIFY the CSP does not break Google Sign-In or microphone use.
- HSTS, X-Content-Type-Options: nosniff, Referrer-Policy, frame-ancestors 'none', Permissions-Policy: microphone=(self).

**Google auth (POST /auth/google)**
- Verify the ID token with google/apiclient: signature, aud (our client id), iss, exp. Require email_verified. Key users by `sub`, never by email. Do NOT use a Google client secret in this flow.
- Redirect mode: compare the g_csrf_token cookie with the body value; reject missing/mismatch. Fetch/callback mode: require a single-use nonce bound to the session.
- Double clicks and concurrent callbacks must create exactly ONE user: users.google_sub UNIQUE + create-or-get via INSERT ... ON DUPLICATE KEY UPDATE inside a transaction. A token/nonce can be used once.
- session_regenerate_id(true) after login. Never trust user data sent by the frontend.

**Sessions**
- Custom DB-backed SessionHandler. Cookie: Secure, HttpOnly, SameSite=Lax (NOT Strict, because of the Google return), session.use_strict_mode=1, strong random id, idle timeout AND absolute lifetime, destroyed on logout. Session id never in a URL or localStorage. Prune expired sessions by cron.

**CSRF**
- GET /csrf issues a per-session token. Every POST/PUT/PATCH/DELETE requires X-CSRF-Token plus an Origin/Host check. No state changes on GET.

**Authorization**
- Default deny. Every conversation/message/correction/call query is scoped by user_id; a foreign resource returns 404 (IDOR protection). Public ids are ULIDs; never expose sequential ids. A role column exists (student|admin) but build NO admin endpoints.

**Validation**
- JSON only; max body 64 KB (configurable); UTF-8 check; allowlist fields; reject unknown fields; enforce types, lengths (message content max 2000 chars, configurable) and ranges. Identifiers in SQL never come from input.

**Database**
- PDO with ERRMODE_EXCEPTION, EMULATE_PREPARES=false, utf8mb4. Least-privilege DB user (document the GRANTs in deploy/grants.sql.example). Never root. Real foreign keys, unique constraints, transactions where needed.

**Rate limiting**
- RateLimit middleware behind a RateLimitStore interface (MySQL implementation; APCu optional). Limits per IP, per user and per route group. Defaults: auth routes 10/min/IP, general API 120/min/user, call start/renew 6/min/user. Return 429 + Retry-After.
- Client IP: honor X-Forwarded-For / CF-Connecting-IP ONLY when the direct peer is inside configured TRUSTED_PROXIES; otherwise use REMOTE_ADDR.

**Outbound HTTP (Gemini)**
- HttpClient with connect and total timeouts, limited retries with jitter on 429/503, and a circuit breaker. The Gemini API key never leaves the server.

**Logging and privacy**
- Structured JSON logs with request_id and user_id. NEVER log tokens, API keys, cookies, session ids, message content or audio.
- audit_log records: logins, logouts, account deletions, quota denials, rate-limit hits.
- Audio is never stored. Messages are purged after the retention period. DELETE /account hard-deletes all of the user's data in one transaction.
- Production hardening docs: expose_php=0, display_errors=0, OPcache enabled, no test/debug files deployed.

## 6. Quota, cost protection and calls (the money-critical part)
- Time is counted in SECONDS, server-side only. Never trust client-reported duration.
- Append-only usage_ledger; balance = SUM(seconds). The monthly allowance is a ledger entry created by the idempotent reset-monthly-usage cron (and on first login).
- POST /calls/start = ONE transaction: SELECT ... FOR UPDATE on the user's quota row -> check balance -> reserve min(balance, max_call_seconds_per_segment) seconds -> create call_session -> mint the Gemini token -> return token + expiry. If minting fails, roll back the reservation.
- POST /calls/{id}/renew: same locking; reserves the next segment inside the same call_session and returns a fresh token (Live sessions are capped around 10 minutes, so the browser reconnects with a new token).
- Idempotency-Key header is REQUIRED on start, renew and end (UNIQUE per user), so retries and double clicks never double-charge.
- POST /calls/{id}/end settles: charge elapsed seconds measured by the SERVER (bounded by what was reserved) and refund the rest.
- Orphaned calls (no end call): settle-orphan-calls cron, after the last token expiry, charges the FULL reserved seconds (safer for cost).
- Global daily budget: atomic counter in global_usage_daily; at the cap, call start returns a clear error code and writes an audit_log entry. Also support a config kill switch (CALLS_ENABLED=false).
- Gemini token (GeminiTokenService): use Gemini's EPHEMERAL TOKEN feature for the Live API: single use, short expiry bounded by the reserved seconds, short new-session window, locked to the configured model and config (response modality TEXT, input transcription enabled, language en). Docs have shown POST /v1beta/auth_tokens with the key in x-goog-api-key and fields uses, expireTime, newSessionExpireTime, liveConnectConstraints. VERIFY against the CURRENT official Gemini docs (endpoint, API version, field names) and record what you found in docs/decisions.md. Do not guess.

## 7. Database (InnoDB, utf8mb4, real foreign keys, indexes for every query path; migrations + `php bin/migrate`)
- users: id, public_id (ULID unique), google_sub (unique), email, name, picture_url, role (student|admin), created_at, last_login_at.
- conversations: id, public_id, user_id (FK cascade), title, mode (text|voice|mixed), created_at, updated_at. Index (user_id, updated_at).
- messages: id, conversation_id (FK cascade), role (user|assistant), source (text|voice), content, created_at. Index (conversation_id, id).
- corrections: id, message_id (FK cascade), original, corrected, explanation, created_at.
- call_sessions: id, public_id, user_id, conversation_id, status (reserved|active|settled|expired|aborted), reserved_seconds, used_seconds, token_expires_at, started_at, ended_at.
- idempotency_keys: user_id, key (unique together), endpoint, response_hash/status, created_at.
- usage_ledger: id, user_id, call_session_id NULL, entry_type (allowance|reserve|settle|refund|adjust), seconds (signed), created_at.
- rate_limits, audit_log, sessions, global_usage_daily, mail_queue (user_id, kind, status, attempts, scheduled_at, sent_at).
- Keyset (cursor) pagination, never OFFSET on big tables. No N+1 queries. Select only the columns needed.

## 8. API (all under /api/v1; document everything in docs/openapi.yaml and docs/api.md)
Fully working, with tests:
- GET /health, GET /health/ready (DB check, no sensitive info), GET /csrf
- POST /auth/google, POST /auth/logout, GET /me
- GET|POST /conversations, GET|PATCH|DELETE /conversations/{id}
- GET|POST /conversations/{id}/messages
- GET|POST /conversations/{id}/corrections (STORE and LIST corrections only; no AI)
- POST /calls/start, POST /calls/{id}/renew, POST /calls/{id}/end
- GET /usage (seconds remaining, allowance, reset date)
- DELETE /account
Stubs returning 501 behind interfaces (decisions pending): POST /chat (text reply from Gemini), POST /corrections/generate.

## 9. Email plumbing (build now, sending stays off by default)
- MailService interface with a "log" driver (default) and an optional driver stub. No real sending without configuration.
- New users are queued for a welcome email. cron/send-welcome-emails.php sends oldest first, at most MAIL_DAILY_CAP per day (default 90, because the free provider plan allows 100/day), marks "sent" ONLY after success, never double-sends (lock + status), retries failures on the next run, throttles requests.

## 10. Cron scripts
All idempotent and safe to run concurrently (use GET_LOCK): settle-orphan-calls, reset-monthly-usage, purge-old-messages, cleanup-sessions, send-welcome-emails.

## 11. Config defaults (config/limits.php and .env.example; the owner can change them later)
free_seconds_per_month = 1800; global_daily_budget_seconds = 36000; message_retention_days = 90; max_message_chars = 2000; max_call_seconds_per_segment = 540; mail_daily_cap = 90; session idle timeout 30 min, absolute lifetime 7 days; rate limits as in section 5.
.env keys (all documented in .env.example): APP_ENV, APP_DEBUG, APP_URL, DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASS, GOOGLE_CLIENT_ID, GEMINI_API_KEY, GEMINI_LIVE_MODEL (default gemini-3.5-transcribe-live), GEMINI_CHAT_MODEL (default gemini-3.5-flash-lite), TRUSTED_PROXIES, SESSION_*, CALLS_ENABLED, MAIL_DRIVER, MAIL_DAILY_CAP, ALLOWED_ORIGIN (empty = same-origin only).
config/gemini.php also holds the default tutor system instruction for the future /chat endpoint: "You are Tolkora, a friendly English conversation partner. Speak simple, natural English. Reply in one or two short sentences. Ask a follow-up question to keep the student talking. Do NOT correct the student's mistakes during the conversation; corrections are shown separately."

## 12. Quality gates (GitHub Actions CI; all must pass)
Tools: PHPUnit (unit + feature against a real test MySQL), PHPStan at max level, PHP_CodeSniffer (PSR-12), composer audit.
Required tests:
- SQL injection attempts on every input; unknown/extra fields rejected; oversized bodies rejected.
- Missing/invalid CSRF; missing/wrong Origin.
- IDOR: user A cannot read, modify or delete user B's resources (404).
- Rate limit returns 429 with Retry-After; spoofed X-Forwarded-For from an untrusted peer is ignored.
- Google token tests: forged, expired, wrong aud, wrong iss and unverified email are rejected; g_csrf_token mismatch rejected.
- Double login callback creates exactly ONE user; session id changes after login; logout destroys the session.
- Concurrency (multi-process): parallel /calls/start requests can NEVER overspend the quota; repeating the same Idempotency-Key never double-charges; end settles correctly; orphan settlement works; the global budget cap is enforced.
- Security headers present; sensitive files unreachable; error responses leak nothing; logs contain no secrets.
- DELETE /account removes the user's rows from every table (verify each table).
Load test (k6 or similar) in tests/load: mixed traffic at 100 concurrent users. Targets (adjustable): p95 < 300 ms for reads, p95 < 500 ms for call start, error rate < 1%. Report REAL numbers and the hardware used. Never claim capacity you did not measure.

## 13. How to work
1. First reply with a SHORT plan, the assumptions you will make and any blocking questions. Then implement in small, reviewable commits.
2. Deliver: working code, migrations, dev seeds, docs/openapi.yaml, docs/api.md, docs/architecture.md (include production notes: composer dump-autoload -o --classmap-authoritative, OPcache, PHP-FPM pool sizing, horizontal scaling), docs/security-checklist.md, docs/decisions.md, deploy examples, README with setup steps for XAMPP and for a Linux server.
3. docs/security-checklist.md must list EVERY item of Appendix A with a status (done / not applicable / pending) and the file where it is implemented.
4. The final report must separate: (a) what the tests VERIFIED, (b) what was NOT verified, (c) load-test numbers, (d) open questions needing my decision.

## APPENDIX A — Security checklist (cover every item)
- Google OAuth: verify ID token; signature; aud; iss; exp; use `sub` as stable id; state (only if an authorization-code flow is used; otherwise N/A); nonce for the callback flow; verify redirect URI; no client secret in the frontend; never trust user data coming from the frontend.
- Sessions: Secure cookies; HttpOnly; SameSite; strong random session id; session_regenerate_id() after login; absolute expiration; idle timeout; destroy on logout; never in LocalStorage; never in URL.
- CSRF: CSRF token; verify on sensitive actions; verify Origin; never change data with GET.
- XSS: never output untrusted HTML; avoid dangerouslySetInnerHTML-style rendering; output encoding; trusted sanitizer if HTML is ever needed; CSP.
- SQL injection: PDO prepared statements; never concatenate user input into SQL; allowlist for any column/table names.
- Input validation: validate everything in the backend; data types; length limits; formats and ranges; reject unknown fields.
- Authorization: RBAC; permission checks in PHP; default deny; IDOR protection; users cannot escalate their own role; admin MFA is N/A (no admin endpoints now).
- CORS: trusted origins only; never `*` with credentials; allowed methods only.
- HTTPS: SSL/TLS; HTTP to HTTPS redirect; HSTS.
- Secrets: environment variables; .env in .gitignore; protect keys; never expose sensitive API keys; rotate keys on leak.
- Rate limiting: login attempts; register attempts (N/A, Google only); OTP/password reset (N/A); API requests; CAPTCHA only on suspicion (Cloudflare Turnstile hook, optional, disabled by default).
- Security headers: CSP; HSTS; X-Content-Type-Options; Referrer-Policy; frame-ancestors.
- File upload: N/A (no uploads in this project).
- Error handling: no PHP errors in production; no stack traces; never reveal database info.
- Logging: log logins and sensitive changes; never log passwords, tokens or session ids.
- Database: no MySQL root in production; least privilege; foreign keys and unique constraints; transactions; periodic backups and a restore test procedure (document it).
- Account linking and account recovery: N/A (single Google provider, no passwords).
- Dependencies: update npm/Composer packages; Dependabot config; CodeQL workflow if the repository supports it.
- Server: update PHP/MySQL/OS; firewall; close unnecessary ports; protect SSH; remove test files from production (document in deploy notes).
- Monitoring: monitor suspicious activity (audit_log + alerts documented).
- Testing: SQL injection, XSS, CSRF, IDOR, authentication and authorization tests; OWASP ZAP baseline scan and Burp (document how to run them).
