(function () {
  'use strict';

  window.TOLKORA_CONFIG = Object.freeze({
    apiBase: window.location.pathname.indexOf('/tolkora/') === 0
      ? '/tolkora/backend/public/api/v1'
      : '/api/v1',
    googleClientId: '26353201002-udbbpit0r58bl4saj0k141lk2b9cepfl.apps.googleusercontent.com',
    turnstileSiteKey: '0x4AAAAAADqe3-9XyhcMuzgz'
  });
}());
