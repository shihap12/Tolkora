# Decisions

## 2026-11-07: Same-origin deployment

The frontend and API are deployed on one origin. Apache exposes only `frontend/` and `backend/public/`; application source, configuration, migrations, and logs remain outside the web root.

## 2026-11-07: Unverified external API details

Gemini ephemeral-token field names and endpoint behavior must be verified against current official documentation before enabling live calls. Until then, token minting remains explicitly unavailable rather than guessing an API contract.
