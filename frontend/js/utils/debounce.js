/**
 * debounce.js
 *
 * Debounce helper for throttling rapid input events.
 */
(function (global) {
  'use strict';

  function debounce(func, wait, immediate) {
    var timeout;
    return function () {
      var context = this;
      var args = arguments;
      var later = function () {
        timeout = null;
        if (!immediate) func.apply(context, args);
      };
      var callNow = immediate && !timeout;
      clearTimeout(timeout);
      timeout = setTimeout(later, wait);
      if (callNow) func.apply(context, args);
    };
  }

  global.TolkoraDebounce = debounce;
}(typeof window !== 'undefined' ? window : this));
