(function () {
  'use strict';

  var config = window.TOLKORA_CONFIG || {};
  var status = document.querySelector('[data-login-status]');
  var loginButton = document.querySelector('#google-button');

  function showStatus(message, type) {
    if (!status) return;
    status.textContent = message;
    status.dataset.type = type || 'info';
  }

  function handleGoogle(response) {
    showStatus('Signing you in…', 'info');
    window.TolkoraApi.csrf().then(function () {
      return window.TolkoraApi.post('/auth/google', {
        id_token: response.credential,
        g_csrf_token: readCookie('g_csrf_token')
      });
    }).then(function () {
      window.location.replace('app.html');
    }).catch(function (error) {
      showStatus(error.message || 'Google sign-in failed.', 'error');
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
    window.google.accounts.id.renderButton(loginButton, { theme: 'filled_black', size: 'large', shape: 'rectangular', width: 360, text: 'continue_with', logo_alignment: 'left' });
  }

  window.TolkoraApi.get('/captcha/status').then(function (result) {
    if (!result.verified) {
      window.location.replace('index.html');
      return;
    }
    // If user is already logged in, skip login page directly to app
    return window.TolkoraApi.get('/me').then(function () {
      window.location.replace('app.html');
    }).catch(function () {
      window.setTimeout(start, 900);
    });
  }).catch(function () {
    window.location.replace('index.html');
  });
}());
