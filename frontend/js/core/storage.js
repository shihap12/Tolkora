(function () {
  'use strict';
  var prefix = 'tolkora.';
  var store = window.localStorage || window.sessionStorage;
  window.TolkoraStorage = {
    get: function (key, fallback) {
      try {
        var value = store.getItem(prefix + key);
        return value === null ? fallback : JSON.parse(value);
      } catch (error) {
        return fallback;
      }
    },
    set: function (key, value) {
      try {
        store.setItem(prefix + key, JSON.stringify(value));
      } catch (error) {}
    },
    remove: function (key) {
      try {
        store.removeItem(prefix + key);
      } catch (error) {}
    }
  };
}());
