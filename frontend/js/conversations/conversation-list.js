(function () {
  'use strict';
  var list = document.querySelector('[data-conversation-list]'), count = document.querySelector('[data-conversation-count]');
  function render(items) {
    if (!list) return;
    list.textContent = ''; 
    if (count) count.textContent = items.length;
    items.forEach(function (item) {
      var button = document.createElement('button'); button.className = 'conversation-item'; button.dataset.id = item.public_id;
      var title = document.createElement('span'); title.className = 'conversation-item__title'; title.textContent = item.title || 'Untitled practice';
      var date = document.createElement('small'); date.className = 'conversation-item__date'; date.textContent = item.updated_at ? new Date(item.updated_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '';
      button.append(title, date); list.appendChild(button);
    });
    // Active state indicator
    var active = window.TolkoraState && window.TolkoraState.get('activeConversation');
    if (active && active.public_id && window.TolkoraDom) {
      window.TolkoraDom.all('.conversation-item').forEach(function (item) {
        item.classList.toggle('is-active', item.dataset.id === active.public_id);
      });
    }
  }

  function select(id) { 
    var item = (window.TolkoraState.get('conversations') || []).find(function (entry) { return entry.public_id === id; }); 
    if (!item) return; 
    window.TolkoraState.set('activeConversation', item);
    if (window.TolkoraStorage) window.TolkoraStorage.set('activeConversation', item);
    window.dispatchEvent(new CustomEvent('tolkora:conversation-selected', { detail: item })); 
  }

  if (list) {
    list.addEventListener('click', function (event) { 
      var button = event.target.closest('[data-id]'); 
      if (button) select(button.dataset.id); 
    });
  }

  window.addEventListener('tolkora:conversation-selected', function (event) { 
    if (window.TolkoraDom) {
      window.TolkoraDom.all('.conversation-item').forEach(function (item) { 
        item.classList.toggle('is-active', item.dataset.id === event.detail.public_id); 
      }); 
    }
  });

  // 1. Instant Optimistic Render on Boot (0ms paint: no white space, no delay!)
  function initFromCache() {
    if (!window.TolkoraStorage) return;
    var cachedList = window.TolkoraStorage.get('conversations', []);
    var cachedActive = window.TolkoraStorage.get('activeConversation', null);

    if (Array.isArray(cachedList) && cachedList.length > 0) {
      window.TolkoraState.set('conversations', cachedList);
      render(cachedList);

      var toSelect = (cachedActive && cachedActive.public_id) ? cachedActive.public_id : cachedList[0].public_id;
      var item = cachedList.find(function (c) { return c.public_id === toSelect; }) || cachedList[0];
      if (item) {
        window.TolkoraState.set('activeConversation', item);
        window.dispatchEvent(new CustomEvent('tolkora:conversation-selected', { detail: item }));
      }
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initFromCache);
  } else {
    initFromCache();
  }

  // 2. Silent Background Synchronization when API is ready
  document.addEventListener('tolkora:ready', function () {
    window.TolkoraConversationService.list().then(function (items) {
      var serverItems = Array.isArray(items) ? items : [];
      var cachedList = window.TolkoraStorage ? window.TolkoraStorage.get('conversations', []) : [];

      // Check if server list is actually different from what we already rendered
      var isSame = serverItems.length === cachedList.length &&
                   serverItems.every(function (item, idx) {
                     return cachedList[idx] && item.public_id === cachedList[idx].public_id && item.title === cachedList[idx].title;
                   });

      if (!isSame) {
        window.TolkoraState.set('conversations', serverItems);
        if (window.TolkoraStorage) window.TolkoraStorage.set('conversations', serverItems);
        render(serverItems);
      }

      var currentActive = window.TolkoraState.get('activeConversation');
      if (currentActive && serverItems.some(function (c) { return c.public_id === currentActive.public_id; })) {
        if (window.TolkoraDom) {
          window.TolkoraDom.all('.conversation-item').forEach(function (el) {
            el.classList.toggle('is-active', el.dataset.id === currentActive.public_id);
          });
        }
      } else if (serverItems.length > 0 && (!currentActive || !serverItems.some(function (c) { return c.public_id === currentActive.public_id; }))) {
        select(serverItems[0].public_id);
      }
    }).catch(function () {});
  });

  window.TolkoraConversationList = { render: render, select: select };
}());
