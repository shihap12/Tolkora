(function () {
  'use strict';
  document.addEventListener('tolkora:ready', function () { var user = window.TolkoraState.get('user'); document.querySelector('[data-profile-name]').textContent = user.name || user.email; document.querySelector('[data-profile-avatar]').textContent = window.TolkoraDom.initials(user.name || user.email); });
  document.querySelector('[data-new-conversation]').addEventListener('click', function () { window.TolkoraState.set('activeConversation', null); document.querySelector('[data-chat-title]').textContent = 'Start a new conversation'; document.querySelector('[data-empty-state]').hidden = false; document.querySelector('[data-message-list]').textContent = ''; });
  document.querySelector('[data-mobile-menu]').addEventListener('click', function () { document.querySelector('[data-sidebar]').classList.toggle('is-open'); });
  document.querySelector('[data-clear-chat]').addEventListener('click', function () { document.querySelector('[data-message-list]').textContent = ''; document.querySelector('[data-empty-state]').hidden = false; });
}());
