(function () {
  'use strict';
  window.TolkoraConversationService = {
    list: function () { return window.TolkoraApi.get('/conversations'); },
    create: function (title) { return window.TolkoraApi.post('/conversations', { title: title, mode: 'text' }); },
    messages: function (id) { return window.TolkoraApi.get('/conversations/' + encodeURIComponent(id) + '/messages'); },
    corrections: function (id) { return window.TolkoraApi.get('/conversations/' + encodeURIComponent(id) + '/corrections'); },
    addMessage: function (id, content, role, source) { return window.TolkoraApi.post('/conversations/' + encodeURIComponent(id) + '/messages', { content: content, role: role || 'user', source: source || 'text' }); }
  };
}());
