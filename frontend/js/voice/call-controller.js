(function () {
  'use strict';
  var button = document.querySelector('[data-voice-button]');
  if (!button) return;
  button.addEventListener('click', function () {
    window.TolkoraApi.csrf().then(function () { return window.TolkoraApi.post('/calls/start', { seconds: 60 }); }).then(function () {
      button.textContent = 'Voice practice unavailable';
    }).catch(function (error) {
      button.title = error.message || 'Voice practice is not enabled yet.';
      button.querySelector('small').textContent = 'not enabled';
    });
  });
}());
