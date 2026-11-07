(function () {
  'use strict';
  var list = document.querySelector('[data-conversation-list]'), count = document.querySelector('[data-conversation-count]');
  function render(items) {
    list.textContent = ''; count.textContent = items.length;
    items.forEach(function (item) {
      var button = document.createElement('button'); button.className = 'conversation-item'; button.dataset.id = item.public_id;
      var title = document.createElement('span'); title.textContent = item.title || 'Untitled practice';
      var date = document.createElement('small'); date.textContent = item.updated_at ? new Date(item.updated_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '';
      button.append(title, date); list.appendChild(button);
    });
  }
  function select(id) { var item = window.TolkoraState.get('conversations').find(function (entry) { return entry.public_id === id; }); if (!item) return; window.TolkoraState.set('activeConversation', item); window.dispatchEvent(new CustomEvent('tolkora:conversation-selected', { detail: item })); }
  list.addEventListener('click', function (event) { var button = event.target.closest('[data-id]'); if (button) select(button.dataset.id); });
  window.addEventListener('tolkora:conversation-selected', function (event) { window.TolkoraDom.all('.conversation-item').forEach(function (item) { item.classList.toggle('is-active', item.dataset.id === event.detail.public_id); }); });
  document.addEventListener('tolkora:ready', function () { window.TolkoraConversationService.list().then(function (items) { window.TolkoraState.set('conversations', items || []); render(items || []); if (items && items[0]) select(items[0].public_id); }).catch(function () { window.TolkoraDom.one('[data-toast]').textContent = 'Could not load conversations.'; }); });
  window.TolkoraConversationList = { render: render };
}());
