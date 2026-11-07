(function () {
  'use strict';
  if (!window.TolkoraApi) return;
  window.TolkoraApi.csrf().then(function () { return window.TolkoraApi.get('/me'); }).then(function (user) {
    window.TolkoraState.set('user', user);
    document.dispatchEvent(new CustomEvent('tolkora:ready'));
  }).catch(function (error) {
    if (error.status === 401 || error.status === 403) window.location.replace('login.html');
    else document.dispatchEvent(new CustomEvent('tolkora:error', { detail: error }));
  });
}());
