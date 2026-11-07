(function () {
  'use strict';

  var config = window.TOLKORA_CONFIG || {};
  var status = document.querySelector('[data-login-status]');
  var turnstileContainer = document.querySelector('[data-turnstile]');
  var turnstileToken = '';
  var loginButton = document.querySelector('#google-button');

  function showStatus(message, type) {
    if (!status) return;
    status.textContent = message;
    status.dataset.type = type || 'info';
  }

  function renderTurnstile() {
    if (!turnstileContainer || !window.turnstile) {
      showStatus('Security check is loading…', 'info');
      return;
    }
    if (!config.turnstileSiteKey) {
      showStatus('Add your Cloudflare Turnstile site key to js/config.js.', 'warning');
      return;
    }
    window.turnstile.render(turnstileContainer, {
      sitekey: config.turnstileSiteKey,
      theme: 'dark',
      callback: function (token) { turnstileToken = token; showStatus('', 'info'); },
      'expired-callback': function () { turnstileToken = ''; showStatus('Please complete the security check again.', 'warning'); },
      'error-callback': function () { turnstileToken = ''; showStatus('Security check failed. Try again.', 'error'); }
    });
  }

  function handleGoogle(response) {
    if (!turnstileToken) {
      showStatus('Complete the security check first.', 'warning');
      return;
    }
    showStatus('Signing you in…', 'info');
    window.TolkoraApi.csrf().then(function () {
      return window.TolkoraApi.post('/auth/google', {
        id_token: response.credential,
        g_csrf_token: readCookie('g_csrf_token'),
        'cf-turnstile-response': turnstileToken
      });
    }).then(function () {
      window.location.replace('app.html');
    }).catch(function (error) {
      showStatus(error.message, 'error');
      turnstileToken = '';
      if (window.turnstile) window.turnstile.reset();
    });
  }

  function readCookie(name) {
    var prefix = name + '=';
    var item = document.cookie.split('; ').find(function (cookie) { return cookie.indexOf(prefix) === 0; });
    return item ? decodeURIComponent(item.slice(prefix.length)) : '';
  }

  function start() {
    if (!loginButton || !window.google || !config.googleClientId) {
      showStatus('Google Sign-In is not configured yet.', 'warning');
      return;
    }
    window.google.accounts.id.initialize({ client_id: config.googleClientId, callback: handleGoogle, ux_mode: 'popup' });
    window.google.accounts.id.renderButton(loginButton, { theme: 'filled_black', size: 'large', shape: 'pill', width: 360, text: 'continue_with' });
  }

  window.setTimeout(renderTurnstile, 500);
  window.setTimeout(start, 900);
  window.TolkoraLogin = { renderTurnstile: renderTurnstile };
}());
