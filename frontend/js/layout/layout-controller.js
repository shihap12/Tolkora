/**
 * layout-controller.js (v2.0)
 *
 * Master layout controller for Tolkora:
 * - Desktop collapsible sidebar & corrections drawer
 * - Mobile off-canvas drawers & bottom sheet
 * - Keyboard shortcuts (Ctrl+B, Ctrl+K)
 * - Profile and settings modal management
 */
(function (global) {
  'use strict';

  document.addEventListener('DOMContentLoaded', function () {
    var shell = document.querySelector('[data-app-shell]');
    var sidebar = document.querySelector('[data-sidebar]');
    var correctionsPanel = document.querySelector('[data-corrections-panel]');
    var backdrop = document.querySelector('[data-drawer-backdrop]');

    var toggleSidebarBtn = document.querySelector('[data-toggle-sidebar]');
    var sidebarTrigger = document.querySelector('[data-sidebar-trigger]');
    var toggleCorrectionsBtn = document.querySelector('[data-toggle-corrections]');
    var closeCorrectionsBtn = document.querySelector('[data-close-corrections]');
    var newConvBtn = document.querySelector('[data-new-conversation]');
    var headerNewChatBtn = document.querySelector('[data-header-new-chat]');
    var profileBtn = document.querySelector('[data-profile-button]');
    var settingsModal = document.querySelector('[data-settings-modal]');
    var closeSettingsBtn = document.querySelector('[data-close-settings]');

    function isMobile() {
      return window.innerWidth <= 768;
    }

    function isTablet() {
      return window.innerWidth <= 1024;
    }

    // Toggle Left Sidebar (Desktop, Laptop & Mobile)
    function toggleSidebar() {
      if (isMobile()) {
        var isOpen = sidebar.classList.contains('is-open');
        if (isOpen) {
          sidebar.classList.remove('is-open');
          backdrop.classList.remove('is-active');
        } else {
          sidebar.classList.add('is-open');
          correctionsPanel.classList.remove('is-open');
          backdrop.classList.add('is-active');
        }
      } else {
        shell.classList.toggle('sidebar-collapsed');
      }
    }

    function closeSidebar() {
      if (isMobile()) {
        sidebar.classList.remove('is-open');
        backdrop.classList.remove('is-active');
      } else {
        shell.classList.add('sidebar-collapsed');
      }
    }

    function openSidebar() {
      if (isMobile()) {
        sidebar.classList.add('is-open');
        correctionsPanel.classList.remove('is-open');
        backdrop.classList.add('is-active');
      } else {
        shell.classList.remove('sidebar-collapsed');
      }
    }

    // Toggle Right Corrections Rail / Sheet
    function toggleCorrections() {
      if (isTablet()) {
        var isOpen = correctionsPanel.classList.contains('is-open');
        if (isOpen) {
          correctionsPanel.classList.remove('is-open');
          backdrop.classList.remove('is-active');
        } else {
          correctionsPanel.classList.add('is-open');
          sidebar.classList.remove('is-open');
          backdrop.classList.add('is-active');
        }
      } else {
        shell.classList.toggle('corrections-collapsed');
      }
    }

    function closeCorrections() {
      if (isTablet()) {
        correctionsPanel.classList.remove('is-open');
        backdrop.classList.remove('is-active');
      } else {
        shell.classList.add('corrections-collapsed');
      }
    }

    function closeAllDrawers() {
      if (sidebar) sidebar.classList.remove('is-open');
      if (correctionsPanel) correctionsPanel.classList.remove('is-open');
      if (backdrop) backdrop.classList.remove('is-active');
    }

    if (toggleSidebarBtn) toggleSidebarBtn.addEventListener('click', closeSidebar);
    if (sidebarTrigger) sidebarTrigger.addEventListener('click', toggleSidebar);
    if (toggleCorrectionsBtn) toggleCorrectionsBtn.addEventListener('click', toggleCorrections);
    if (closeCorrectionsBtn) closeCorrectionsBtn.addEventListener('click', closeCorrections);
    if (backdrop) backdrop.addEventListener('click', closeAllDrawers);

    // Profile info population
    function updateProfile(user) {
      if (!user) return;
      var nameEl = document.querySelector('[data-profile-name]');
      var avatarEl = document.querySelector('[data-profile-avatar]');
      var emailEl = document.querySelector('[data-profile-email]');
      if (nameEl) nameEl.textContent = user.name || user.email;
      if (avatarEl) {
        var rawName = (user.name || user.email || '?').trim();
        var initials = rawName.charAt(0).toUpperCase();
        if (rawName.indexOf(' ') !== -1) {
          var parts = rawName.split(/\s+/);
          if (parts[0] && parts[1]) {
            initials = (parts[0].charAt(0) + parts[1].charAt(0)).toUpperCase();
          }
        }
        avatarEl.textContent = initials;
        // Show the Google profile photo when the account has one (falls back to initials)
        var pic = user.picture_url || user.picture;
        if (typeof pic === 'string' && /^https:\/\//i.test(pic)) {
          var img = document.createElement('img');
          img.alt = '';
          img.referrerPolicy = 'no-referrer';
          img.src = pic;
          img.onerror = function () { img.remove(); };
          img.onload = function () { avatarEl.textContent = ''; avatarEl.appendChild(img); };
        }
      }
      if (emailEl && user.email) emailEl.textContent = user.email;
    }

    var cachedUser = global.TolkoraStorage && global.TolkoraStorage.get('user');
    if (cachedUser) updateProfile(cachedUser);

    document.addEventListener('tolkora:ready', function () {
      var user = global.TolkoraState && global.TolkoraState.get('user');
      if (user) {
        updateProfile(user);
        if (global.TolkoraStorage) global.TolkoraStorage.set('user', user);
      }
    });

    // New conversation trigger
    function startNewConversation() {
      if (global.TolkoraState) {
        global.TolkoraState.set('activeConversation', null);
        global.TolkoraState.set('messages', []);
        global.TolkoraState.set('corrections', []);
      }
      var titleEl = document.querySelector('[data-chat-title]');
      var emptyEl = document.querySelector('[data-empty-state]');
      var listEl = document.querySelector('[data-message-list]');
      var corrListEl = document.querySelector('[data-correction-list]');
      var corrCountEl = document.querySelector('[data-correction-count]');
      var headCorrCountEl = document.querySelector('[data-header-correction-count]');

      if (titleEl) titleEl.textContent = 'Where would you like to speak today?';
      if (emptyEl) emptyEl.hidden = false;
      if (listEl) listEl.textContent = '';
      if (corrListEl) {
        corrListEl.innerHTML = '<div class="correction-empty"><span class="icon">✦</span><strong>Gentle Guidance</strong><p>Your spoken practice is active. When grammar or pronunciation nuances can sound more natural, subtle tips will appear here.</p></div>';
      }
      if (corrCountEl) corrCountEl.textContent = '0';
      if (headCorrCountEl) headCorrCountEl.textContent = '0';
      if (isMobile()) closeAllDrawers();
    }

    if (newConvBtn) {
      newConvBtn.addEventListener('click', startNewConversation);
    }
    if (headerNewChatBtn) {
      headerNewChatBtn.addEventListener('click', startNewConversation);
    }

    // Settings Modal
    if (profileBtn && settingsModal) {
      profileBtn.addEventListener('click', function () {
        settingsModal.hidden = false;
      });
    }

    if (closeSettingsBtn && settingsModal) {
      closeSettingsBtn.addEventListener('click', function () {
        settingsModal.hidden = true;
      });
    }

    // Keyboard Shortcuts (Ctrl+B, Ctrl+K)
    document.addEventListener('keydown', function (e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        toggleSidebar();
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (newConvBtn) newConvBtn.click();
      }
    });

    // Close mobile drawers on window resize if expanded
    window.addEventListener('resize', function () {
      if (!isMobile() && sidebar && sidebar.classList.contains('is-open')) {
        closeAllDrawers();
      }
    });
  });
}(typeof window !== 'undefined' ? window : this));
