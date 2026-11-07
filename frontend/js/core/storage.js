(function () {
  'use strict';
  var prefix = 'tolkora.';
  window.TolkoraStorage = {
    get: function (key, fallback) { try { var value = sessionStorage.getItem(prefix + key); return value === null ? fallback : JSON.parse(value); } catch (error) { return fallback; } },
    set: function (key, value) { sessionStorage.setItem(prefix + key, JSON.stringify(value)); },
    remove: function (key) { sessionStorage.removeItem(prefix + key); }
  };
}());
