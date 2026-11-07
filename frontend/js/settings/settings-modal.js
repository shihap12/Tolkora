(function () {
  'use strict';
  var modal = document.querySelector('[data-settings-modal]');
  function close() { modal.hidden = true; }
  document.querySelector('[data-profile-button]').addEventListener('click', function () { modal.hidden = false; });
  document.querySelector('[data-close-settings]').addEventListener('click', close);
  modal.addEventListener('click', function (event) { if (event.target === modal) close(); });
  document.querySelector('[data-save-settings]').addEventListener('click', function () {
    var theme = document.querySelector('[data-theme-select]').value;
    window.TolkoraStorage.set('theme', theme);
    window.TolkoraTheme.apply(theme);
    window.TolkoraStorage.set('elevenlabsKey', window.TolkoraElevenLabsKey.get());
    close();
  });
  document.querySelector('[data-delete-account]').addEventListener('click', function () {
    if (!window.confirm('Delete your account and all practice data? This cannot be undone.')) return;
    window.TolkoraApi.csrf().then(function () { return window.TolkoraApi.delete('/account'); }).then(function () { window.location.replace('login.html'); }).catch(function () { window.alert('Account deletion failed. Please try again.'); });
  });
}());
