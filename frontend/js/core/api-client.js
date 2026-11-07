(function () {
  'use strict';

  var csrfToken = null;
  var config = window.TOLKORA_CONFIG || {};

  function request(path, options) {
    var settings = options || {};
    var headers = Object.assign({ Accept: 'application/json' }, settings.headers || {});
    var method = settings.method || 'GET';
    var body = settings.body;
    if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(body);
    }
    if (csrfToken && method !== 'GET') headers['X-CSRF-Token'] = csrfToken;

    return fetch((config.apiBase || '/api/v1') + path, {
      method: method,
      headers: headers,
      body: body,
      credentials: 'same-origin'
    }).then(function (response) {
      return response.json().catch(function () { return {}; }).then(function (data) {
        if (!response.ok || data.ok === false) {
          var error = data.error || {};
          throw new Error(error.message || 'Request failed');
        }
        return data.data;
      });
    });
  }

  window.TolkoraApi = {
    csrf: function () {
      return request('/csrf').then(function (data) {
        csrfToken = data.token;
        return csrfToken;
      });
    },
    post: function (path, body) { return request(path, { method: 'POST', body: body }); }
  };
}());
