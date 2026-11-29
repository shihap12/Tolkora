/**
 * sidebar-main.js
 *
 * Handles mobile toggle, conversation search, and active states for the main sidebar.
 */
(function (global) {
  'use strict';

  document.addEventListener('DOMContentLoaded', function () {
    var sidebar = document.querySelector('[data-sidebar]');
    var mobileMenuBtn = document.querySelector('[data-mobile-menu]');

    if (mobileMenuBtn && sidebar) {
      mobileMenuBtn.addEventListener('click', function () {
        sidebar.classList.toggle('is-open');
      });

      // Close sidebar when clicking outside on mobile
      document.addEventListener('click', function (e) {
        if (sidebar.classList.contains('is-open') &&
            !sidebar.contains(e.target) &&
            !mobileMenuBtn.contains(e.target)) {
          sidebar.classList.remove('is-open');
        }
      });
    }

    // Close mobile sidebar on conversation select
    global.addEventListener('tolkora:conversation-selected', function () {
      if (sidebar && sidebar.classList.contains('is-open')) {
        sidebar.classList.remove('is-open');
      }
    });
  });
}(typeof window !== 'undefined' ? window : this));
