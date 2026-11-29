/**
 * call-timer.js
 *
 * Keeps track of call duration and remaining quota countdown.
 */
(function (global) {
  'use strict';

  var intervalId = null;
  var elapsedSeconds = 0;
  var timerEl = null;

  function updateDisplay() {
    if (!timerEl) timerEl = document.querySelector('[data-call-timer]');
    if (timerEl && global.TolkoraFormat) {
      timerEl.textContent = global.TolkoraFormat.duration(elapsedSeconds);
    }
  }

  var CallTimer = {
    start: function () {
      this.stop();
      elapsedSeconds = 0;
      updateDisplay();

      intervalId = setInterval(function () {
        elapsedSeconds++;
        updateDisplay();
        if (global.TolkoraEvents) {
          global.TolkoraEvents.emit('call:timer:tick', { elapsed: elapsedSeconds });
        }
      }, 1000);
    },

    stop: function () {
      if (intervalId) {
        clearInterval(intervalId);
        intervalId = null;
      }
      return elapsedSeconds;
    },

    getElapsed: function () {
      return elapsedSeconds;
    }
  };

  global.TolkoraCallTimer = CallTimer;
}(typeof window !== 'undefined' ? window : this));
