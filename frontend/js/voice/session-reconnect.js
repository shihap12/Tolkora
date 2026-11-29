/**
 * session-reconnect.js
 *
 * Keeps the Gemini Live voice session alive by renewing the ephemeral token
 * before it expires (~10 minutes is Gemini Live's hard session limit).
 *
 * WHY THIS EXISTS:
 *   Gemini Live WebSocket sessions are hard-capped at ~10 minutes.
 *   After that, the connection drops regardless of activity.
 *   To give the student an uninterrupted conversation, we:
 *     1. Warn the backend 60 s before expiry → backend issues a fresh token
 *        (POST /calls/{id}/renew) and reserves the next quota segment.
 *     2. Transparently reconnect the GeminiLiveClient with the new token.
 *   From the student's perspective the call never stops.
 *
 * Usage:
 *   TolkoraSessionReconnect.start(callId, tokenExpiresAt, onNewToken);
 *   TolkoraSessionReconnect.stop();
 *
 * onNewToken(newToken) is called by this module when a fresh token arrives.
 * The caller (call-controller.js) uses it to reconnect GeminiLiveClient.
 */

(function (global) {
  'use strict';

  var _timer      = null;   // setInterval handle
  var _callId     = null;
  var _onNewToken = null;

  // How many seconds before expiry we request a new token
  var RENEW_BEFORE_EXPIRY_S = 60;

  // ── Event bus helper ──────────────────────────────────────────────────────
  function emit(name, detail) {
    global.dispatchEvent(new CustomEvent(name, { detail: detail || {} }));
    if (global.TolkoraEvents && typeof global.TolkoraEvents.emit === 'function') {
      global.TolkoraEvents.emit(name, detail || {});
    }
  }

  // ── Token renewal ─────────────────────────────────────────────────────────
  function renewToken() {
    if (!_callId) return;

    // Backend endpoint: POST /calls/{id}/renew
    // Requires a CSRF token and a unique Idempotency-Key.
    var idempotencyKey = 'renew-' + _callId + '-' + Date.now();
    var config = window.TOLKORA_CONFIG || {};
    var apiBase = config.apiBase || '/api/v1';

    global.TolkoraApi.csrf()
      .then(function (csrf) {
        return fetch(apiBase + '/calls/' + _callId + '/renew', {
          method:  'POST',
          headers: {
            'Content-Type':    'application/json',
            'X-CSRF-Token':    csrf,
            'Idempotency-Key': idempotencyKey,
          },
          body: JSON.stringify({}),
          credentials: 'same-origin',
        });
      })
      .then(function (res) {
        if (!res.ok) {
          return res.json().then(function (body) {
            throw new Error(body.error ? body.error.code : 'renew_failed');
          });
        }
        return res.json();
      })
      .then(function (body) {
        if (!body.ok || !body.data || !body.data.token) {
          throw new Error('renew_bad_response');
        }

        var newToken     = body.data.token;
        var newExpiresAt = body.data.expires_at; // ISO-8601 string from backend

        emit('session:token_renewed', { callId: _callId, expiresAt: newExpiresAt });

        // Schedule the NEXT renewal for the new token
        scheduleNextRenewal(newExpiresAt);

        // Notify call-controller to reconnect Gemini Live with the new token
        if (typeof _onNewToken === 'function') {
          _onNewToken(newToken, newExpiresAt);
        }
      })
      .catch(function (err) {
        console.error('[SessionReconnect] Token renewal failed:', err.message);
        emit('session:renew_failed', { callId: _callId, error: err.message });
        // Quota / auth errors will not fix themselves: stop retrying
        if (err.message === 'QUOTA_EXCEEDED' || err.message === 'UNAUTHENTICATED') { return; }
        // Retry in 15 s — maybe a transient network error
        _timer = setTimeout(renewToken, 15 * 1000);
      });
  }

  // ── Scheduling ────────────────────────────────────────────────────────────
  /**
   * Schedule the next renewal so it fires RENEW_BEFORE_EXPIRY_S seconds
   * before the token expires.
   * @param {string} expiresAt - ISO-8601 timestamp from backend
   */
  function scheduleNextRenewal(expiresAt) {
    clearTimeout(_timer);

    var expiresMs = new Date(expiresAt).getTime();
    var nowMs     = Date.now();
    var delayMs   = expiresMs - nowMs - (RENEW_BEFORE_EXPIRY_S * 1000);

    if (delayMs < 5000) {
      // Less than 5 s until renewal time — act immediately
      delayMs = 1000;
    }

    console.debug(
      '[SessionReconnect] Next token renewal in',
      Math.round(delayMs / 1000), 's'
    );

    _timer = setTimeout(renewToken, delayMs);
  }

  // ── Public API ────────────────────────────────────────────────────────────
  /**
   * Start watching the session and auto-renewing before expiry.
   *
   * @param {string}   callId       - The call session ID (from /calls/start response)
   * @param {string}   expiresAt    - ISO-8601 token expiry time (from /calls/start)
   * @param {function} onNewToken   - Called with (newToken, newExpiresAt) on each renewal
   */
  function start(callId, expiresAt, onNewToken) {
    stop();   // clear any previous session watcher

    _callId     = callId;
    _onNewToken = onNewToken;

    scheduleNextRenewal(expiresAt);
    emit('session:reconnect_started', { callId: callId });
  }

  /**
   * Stop watching. Call this when the user ends the call.
   */
  function stop() {
    clearTimeout(_timer);
    _timer      = null;
    _callId     = null;
    _onNewToken = null;
  }

  // ── Expose globally ───────────────────────────────────────────────────────
  global.TolkoraSessionReconnect = {
    start: start,
    stop:  stop,
  };

}(window));
