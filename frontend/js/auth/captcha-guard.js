(function () {
  'use strict';

  var pendingClass = 'captcha-guard-pending';
  var body = document.body;
  var redirectTarget = 'index.html';

  function redirectToCaptcha() {
    window.location.replace(redirectTarget);
  }

  function allowPage() {
    body.classList.remove(pendingClass);
  }

  if (!window.TolkoraApi) {
    redirectToCaptcha();
    return;
  }

  window.TolkoraApi.get('/captcha/status').then(function (result) {
    if (result && result.verified === true) {
      allowPage();
      return;
    }
    redirectToCaptcha();
  }).catch(function () {
    redirectToCaptcha();
  });
}());
