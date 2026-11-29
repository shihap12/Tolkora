/**
 * typing-indicator.js
 *
 * Controls the subtle, non-intrusive generation pulse for Tolkora.
 */
(function (global) {
  'use strict';

  var indicator = null;

  function getEl() {
    if (!indicator) {
      indicator = document.querySelector('[data-typing]');
      if (indicator && !indicator.hasAttribute('hidden')) {
        indicator.hidden = true;
      }
    }
    return indicator;
  }

  var TypingIndicator = {
    show: function () {
      var el = getEl();
      if (el) {
        el.hidden = false;
        el.setAttribute('aria-busy', 'true');
      }
    },
    hide: function () {
      var el = getEl();
      if (el) {
        el.hidden = true;
        el.setAttribute('aria-busy', 'false');
      }
    }
  };

  document.addEventListener('DOMContentLoaded', function () {
    TypingIndicator.hide();
  });

  // Listen to global events
  if (global.TolkoraEvents) {
    global.TolkoraEvents.on('chat:thinking:start', function () { TypingIndicator.show(); });
    global.TolkoraEvents.on('chat:thinking:end', function () { TypingIndicator.hide(); });
  }

  global.TolkoraTypingIndicator = TypingIndicator;
}(typeof window !== 'undefined' ? window : this));
