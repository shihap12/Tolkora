/**
 * sidebar-corrections.js
 *
 * Handles toggle and reactive updates for the gentle corrections sidebar.
 */
(function (global) {
  'use strict';

  document.addEventListener('DOMContentLoaded', function () {
    var panel = document.querySelector('[data-corrections-panel]');

    if (global.TolkoraEvents) {
      global.TolkoraEvents.on('corrections:updated', function (corrections) {
        if (global.TolkoraCorrectionsView) {
          global.TolkoraCorrectionsView.render(corrections || []);
        }
      });
    }
  });
}(typeof window !== 'undefined' ? window : this));
