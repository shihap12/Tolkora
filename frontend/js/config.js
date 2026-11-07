(function () {
  'use strict';

  window.TOLKORA_CONFIG = Object.freeze({
    apiBase: window.location.pathname.indexOf('/tolkora/') === 0
      ? '/tolkora/backend/public/api/v1'
      : '/api/v1',
    googleClientId: '26353201002-59i742hqqo52jrh7eo02ti1jtfleenao.apps.googleusercontent.com',
    turnstileSiteKey: '0x4AAAAAADqe3-9XyhcMuzgz'
  });
}());
