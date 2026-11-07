(function () {
  'use strict';
  var list = document.querySelector('[data-message-list]');
  function render(messages) {
    list.textContent = '';
    messages.forEach(function (message) {
      var article = document.createElement('article'); article.className = 'message message--' + (message.role === 'user' ? 'user' : 'ai');
      var avatar = document.createElement('div'); avatar.className = 'message__avatar'; avatar.textContent = message.role === 'user' ? 'You' : 'T';
      var body = document.createElement('div'); body.className = 'message__body';
      var meta = document.createElement('div'); meta.className = 'message__meta'; meta.textContent = message.role === 'user' ? 'You' : 'Tolkora';
      var content = document.createElement('p'); content.textContent = message.content || '';
      body.append(meta, content); article.append(avatar, body); list.appendChild(article);
    });
    list.scrollTop = list.scrollHeight;
  }
  window.TolkoraMessageRenderer = { render: render };
}());
