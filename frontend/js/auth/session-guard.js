(function () {
  'use strict';
  if (!window.TolkoraApi) return;
  var isPreview = window.location.search.indexOf('preview=1') !== -1 ||
                  window.location.protocol === 'file:' ||
                  window.location.port === '8090';

  if (isPreview) {
    // Preview mode for visual audit and design QA
    window.TolkoraState.set('user', { email: 'student@tolkora.com', name: 'Acoustic Student', avatar: 'Talkora.svg' });
    document.dispatchEvent(new CustomEvent('tolkora:ready'));
    return;
  }
  window.TolkoraApi.csrf().then(function () { return window.TolkoraApi.get('/me'); }).then(function (user) {
    window.TolkoraState.set('user', user);
    document.dispatchEvent(new CustomEvent('tolkora:ready'));
  }).catch(function (error) {
    if (error.status === 401 || error.status === 403) window.location.replace('login.html');
    else document.dispatchEvent(new CustomEvent('tolkora:error', { detail: error }));
  });
}());
