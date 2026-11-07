(function () {
  'use strict';
  document.querySelector('[data-logout]').addEventListener('click', function () { window.TolkoraApi.csrf().then(function () { return window.TolkoraApi.post('/auth/logout', {}); }).then(function () { window.location.replace('login.html'); }); });
}());
