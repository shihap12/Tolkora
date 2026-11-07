(function () {
  'use strict';
  var empty = document.querySelector('[data-empty-state]'), title = document.querySelector('[data-chat-title]'), typing = document.querySelector('[data-typing]');
  function load(conversation) {
    title.textContent = conversation.title || 'Practice conversation'; empty.hidden = true;
    Promise.all([window.TolkoraConversationService.messages(conversation.public_id), window.TolkoraConversationService.corrections(conversation.public_id)]).then(function (result) {
      window.TolkoraState.set('messages', result[0] || []); window.TolkoraState.set('corrections', result[1] || []); window.TolkoraMessageRenderer.render(result[0] || []); window.TolkoraCorrectionsView.render(result[1] || []);
    });
  }
  function send(text) {
    var conversation = window.TolkoraState.get('activeConversation');
    if (!conversation) return window.TolkoraConversationService.create(text.slice(0, 42) || 'New practice').then(function (created) { var items = window.TolkoraState.get('conversations').concat(created); window.TolkoraState.set('conversations', items); window.TolkoraState.set('activeConversation', created); window.TolkoraConversationList.render(items); window.dispatchEvent(new CustomEvent('tolkora:conversation-selected', { detail: created })); return send(text); });
    var messages = window.TolkoraState.get('messages').concat([{ role: 'user', content: text }]); window.TolkoraState.set('messages', messages); window.TolkoraMessageRenderer.render(messages); typing.hidden = false;
    return window.TolkoraConversationService.addMessage(conversation.public_id, text).then(function (message) { var next = window.TolkoraState.get('messages').concat(message); window.TolkoraState.set('messages', next); window.TolkoraMessageRenderer.render(next); }).finally(function () { typing.hidden = true; });
  }
  window.addEventListener('tolkora:conversation-selected', function (event) { load(event.detail); });
  window.TolkoraChatService = { send: send };
}());
