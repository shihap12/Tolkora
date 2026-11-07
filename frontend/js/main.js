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
    window.TolkoraApi.csrf().then(function () {
      return window.TolkoraApi.post('/captcha/verify', { 'cf-turnstile-response': token });
    }).then(function () {
      document.querySelector('.captcha-gateway').classList.add('captcha-gateway--success');
      window.setTimeout(function () { window.location.replace('login.html'); }, 1400);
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

  window.setTimeout(render, 300);
}());
