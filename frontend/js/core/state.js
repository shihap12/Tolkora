(function () {
  'use strict';
  var state = { user: null, conversations: [], activeConversation: null, messages: [], corrections: [] };
  var listeners = {};
  window.TolkoraState = {
    get: function (key) { return state[key]; },
    set: function (key, value) { state[key] = value; (listeners[key] || []).forEach(function (fn) { fn(value); }); },
    on: function (key, fn) { (listeners[key] = listeners[key] || []).push(fn); return function () { listeners[key] = listeners[key].filter(function (item) { return item !== fn; }); }; }
  };
}());
