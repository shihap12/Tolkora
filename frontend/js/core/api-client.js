(function () {
  'use strict';
  var csrfToken = null;
  var csrfPromise = null;
  var inflightGetRequests = {};
  var config = window.TOLKORA_CONFIG || {};

  function request(path, options) {
    var settings = options || {}, method = settings.method || 'GET', headers = Object.assign({ Accept: 'application/json' }, settings.headers || {});
    var body = settings.body;
    if (body !== undefined) { headers['Content-Type'] = 'application/json'; body = JSON.stringify(body); }
    if (csrfToken && method !== 'GET') headers['X-CSRF-Token'] = csrfToken;

    // Deduplicate concurrent in-flight GET requests to the exact same path
    if (method === 'GET') {
      if (inflightGetRequests[path]) {
        return inflightGetRequests[path];
      }
    }

    var reqPromise = fetch((config.apiBase || '/api/v1') + path, { method: method, headers: headers, body: body, credentials: 'same-origin' }).then(function (response) {
      return response.json().catch(function () { return {}; }).then(function (data) {
        if (!response.ok || data.ok === false) {
          var failure = data.error || {};
          var error = new Error(failure.message || 'Request failed');
          error.code = failure.code;
          error.status = response.status;
          throw error;
        }
        return data.data;
      });
    }).finally(function () {
      if (method === 'GET') {
        delete inflightGetRequests[path];
      }
    });

    if (method === 'GET') {
      inflightGetRequests[path] = reqPromise;
    }

    return reqPromise;
  }

  window.TolkoraApi = {
    csrf: function () {
      if (csrfToken) return Promise.resolve(csrfToken);
      if (csrfPromise) return csrfPromise;
      csrfPromise = request('/csrf').then(function (data) {
        csrfToken = data.token;
        csrfPromise = null;
        return csrfToken;
      }).catch(function (err) {
        csrfPromise = null;
        throw err;
      });
      return csrfPromise;
    },
    getCsrfToken: function () {
      return csrfToken;
    },
    get: function (path) { return request(path); },
    post: function (path, body, headers) { return request(path, { method: 'POST', body: body, headers: headers }); },
    patch: function (path, body, headers) { return request(path, { method: 'PATCH', body: body, headers: headers }); },
    delete: function (path) { return request(path, { method: 'DELETE' }); }
  };
}());
