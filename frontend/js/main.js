(function () {
  'use strict';

  var config = window.TOLKORA_CONFIG || {};
  var widget = document.querySelector('[data-captcha-widget]');
  var status = document.querySelector('[data-captcha-status]');

  function setStatus(message, type) {
    status.textContent = message;
    status.dataset.type = type || 'info';
  }

  function verify(token) {
    setStatus('Verifying your access…', 'info');
    // Ensure fresh CSRF token is bound to the active session before verifying
    window.TolkoraApi.csrf().then(function (csrf) {
      return window.TolkoraApi.post('/captcha/verify', {
        'cf-turnstile-response': token
      }, {
        'X-CSRF-Token': csrf
      });
    }).then(function () {
      // Check if user is already logged in
      return window.TolkoraApi.get('/me').then(function () {
        window.location.replace('app.html');
      }).catch(function () {
        window.location.replace('login.html');
      });
    }).catch(function (error) {
      setStatus(error.message || 'The security check failed. Please try again.', 'error');
      if (window.turnstile) window.turnstile.reset();
    });
  }

  function render() {
    if (!window.turnstile) {
      setStatus('Security check is still loading…', 'info');
      window.setTimeout(render, 400);
      return;
    }
    if (!config.turnstileSiteKey) {
      setStatus('Turnstile is not configured.', 'error');
      return;
    }
    window.turnstile.render(widget, {
      sitekey: config.turnstileSiteKey,
      theme: 'light',
      callback: verify,
      'expired-callback': function () { setStatus('The check expired. Please complete it again.', 'error'); },
      'error-callback': function () { setStatus('The security check failed. Please retry.', 'error'); }
    });
    setStatus('Complete the check below to continue.', 'info');
  }

  function checkExistingAccess() {
    if (!window.TolkoraApi) return;
    window.TolkoraApi.get('/captcha/status').then(function (res) {
      if (res && res.verified) {
        return window.TolkoraApi.get('/me').then(function () {
          window.location.replace('app.html');
        }).catch(function () {
          window.location.replace('login.html');
        });
      }
    }).catch(function () {});
  }

  checkExistingAccess();
  window.setTimeout(render, 300);
}());
