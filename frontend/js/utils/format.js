/**
 * format.js
 *
 * Formatting utilities for dates, time durations, and strings.
 */
(function (global) {
  'use strict';

  var Format = {
    /**
     * Format seconds into MM:SS.
     * @param {number} totalSeconds
     * @returns {string}
     */
    duration: function (totalSeconds) {
      var sec = Math.max(0, Math.floor(totalSeconds || 0));
      var m = Math.floor(sec / 60);
      var s = sec % 60;
      return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
    },

    /**
     * Format a timestamp into relative time or short date.
     * @param {string|Date} dateInput
     * @returns {string}
     */
    relativeTime: function (dateInput) {
      if (!dateInput) return '';
      var d = new Date(dateInput);
      var now = new Date();
      var diffSec = Math.floor((now - d) / 1000);

      if (diffSec < 60) return 'Just now';
      if (diffSec < 3600) return Math.floor(diffSec / 60) + 'm ago';
      if (diffSec < 86400) return Math.floor(diffSec / 3600) + 'h ago';
      return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    },

    /**
     * Escape HTML special characters to prevent XSS.
     * @param {string} str
     * @returns {string}
     */
    escapeHtml: function (str) {
      if (!str) return '';
      return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }
  };

  global.TolkoraFormat = Format;
}(typeof window !== 'undefined' ? window : this));
