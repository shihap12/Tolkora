# Decisions

## 2026-11-07: Same-origin deployment

The frontend and API are deployed on one origin. Apache exposes only `frontend/` and `backend/public/`; application source, configuration, migrations, and logs remain outside the web root.

## 2026-11-07: Unverified external API details

Gemini ephemeral-token field names and endpoint behavior must be verified against current official documentation before enabling live calls. Until then, token minting remains explicitly unavailable rather than guessing an API contract.

## 2026-11-07: Gemini ephemeral tokens (Milestone 2)

The current official Gemini Live API ephemeral-token documentation (preview) specifies
`POST https://generativelanguage.googleapis.com/v1beta/auth_tokens` with the
`x-goog-api-key` header and JSON `uses`, `expireTime`, and `newSessionExpireTime`.
Tolkora additionally sends the documented `liveConnectConstraints` restriction:
the configured Live model and `config.responseModalities: ["TEXT"]`, with
`config.inputAudioTranscription.languageCode: "en"`. Tokens are limited to one
use, a five-minute maximum lifetime, and a one-minute new-session window.
The token is only for the browser's direct Live API WebSocket; PHP never proxies
audio. Ephemeral tokens are currently preview, Live API only, and the token name
must be used as the client's temporary API key. Model/API availability and quota
remain external limitations; failures fail closed and refund the reservation.
## Mail and maintenance jobs

Welcome mail is queued with a unique `(user_id, kind)` key. Delivery defaults
to the non-network `log` driver; `MAIL_DRIVER=stub` disables even logging.
Failures remain queued and are retried by a later run. Daily delivery is
limited by `MAIL_DAILY_CAP`, and every maintenance cron uses a named MySQL
`GET_LOCK` to prevent concurrent workers.

## Frontend authentication security

The login page uses the official Google Identity Services browser SDK and Cloudflare
Turnstile. The Turnstile token is sent to `POST /api/v1/auth/google`, where the
backend validates it against Cloudflare's Siteverify endpoint; the browser never
receives the Turnstile secret. Public frontend values belong in
`frontend/js/config.js`, while `GOOGLE_CLIENT_ID` and
`CLOUDFLARE_TURNSTILE_SECRET_KEY` remain deployment configuration.
