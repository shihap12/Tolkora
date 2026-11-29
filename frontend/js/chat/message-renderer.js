/**
 * message-renderer.js (v2.0)
 *
 * Renders conversational dialogue with:
 * - AI cards & User bubbles with distinct visual hierarchy
 * - 🔊 "Listen" button for text-to-speech audio replay
 * - 📋 "Copy" button with instant tactile feedback
 * - Auto-scroll to latest dialogue
 */
(function (global) {
  'use strict';

  var listEl = null;

  function initElements() {
    listEl = document.querySelector('[data-message-list]');
  }

  function speakText(text, buttonEl) {
    if (!text) return;
    if (buttonEl) {
      buttonEl.classList.add('is-playing');
    }
    if (global.TolkoraTTS && typeof global.TolkoraTTS.speak === 'function') {
      try {
        var res = global.TolkoraTTS.speak(text);
        if (res && typeof res.then === 'function') {
          res.then(function () {
            if (buttonEl) buttonEl.classList.remove('is-playing');
          }).catch(function () {
            if (buttonEl) buttonEl.classList.remove('is-playing');
          });
          return;
        }
      } catch (err) {}
      // Listen to tts:end if not a promise
      var cleanup = function () {
        if (buttonEl) buttonEl.classList.remove('is-playing');
        global.removeEventListener('tts:end', cleanup);
        global.removeEventListener('tts:error', cleanup);
      };
      global.addEventListener('tts:end', cleanup);
      global.addEventListener('tts:error', cleanup);
      return;
    }
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      var utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'en-US';
      utterance.rate = 0.95;
      utterance.onend = function () {
        if (buttonEl) buttonEl.classList.remove('is-playing');
      };
      utterance.onerror = function () {
        if (buttonEl) buttonEl.classList.remove('is-playing');
      };
      window.speechSynthesis.speak(utterance);
    }
  }

  function copyText(text, chipEl) {
    if (!navigator.clipboard) return;
    navigator.clipboard.writeText(text).then(function () {
      var prevText = chipEl.textContent;
      chipEl.textContent = '✓ Copied';
      setTimeout(function () {
        chipEl.textContent = prevText;
      }, 1600);
    }).catch(function () {});
  }

  function render(messages) {
    initElements();
    if (!listEl) return;
    listEl.textContent = '';

    var validMessages = Array.isArray(messages) ? messages : [];

    validMessages.forEach(function (msg) {
      var isUser = msg && (msg.role === 'user' || msg.role === 'User' || msg.sender === 'user');
      var article = document.createElement('article');
      article.className = 'message message--' + (isUser ? 'user' : 'ai');

      var avatar = document.createElement('div');
      avatar.className = 'message__avatar';
      avatar.textContent = isUser ? 'You' : '✦';

      var bubble = document.createElement('div');
      bubble.className = 'message__bubble message__body';

      var meta = document.createElement('div');
      meta.className = 'message__meta';

      var roleSpan = document.createElement('span');
      roleSpan.className = 'role';
      roleSpan.textContent = isUser ? 'You' : 'Tolkora';
      meta.appendChild(roleSpan);

      var content = document.createElement('div');
      content.className = 'message__content';
      var p = document.createElement('p');
      p.textContent = msg.content || '';
      if (isUser) {
        p.style.color = '#ffffff';
      }
      content.appendChild(p);

      bubble.append(meta, content);

      // AI Action Bar (Listen & Copy)
      if (!isUser) {
        var actions = document.createElement('div');
        actions.className = 'message__actions';

        var listenChip = document.createElement('button');
        listenChip.type = 'button';
        listenChip.className = 'action-chip';
        listenChip.innerHTML = '🔊 Listen';
        listenChip.title = 'Listen to voice';
        listenChip.addEventListener('click', function () {
          speakText(msg.content, listenChip);
        });

        var copyChip = document.createElement('button');
        copyChip.type = 'button';
        copyChip.className = 'action-chip';
        copyChip.innerHTML = '📋 Copy';
        copyChip.title = 'Copy message';
        copyChip.addEventListener('click', function () {
          copyText(msg.content, copyChip);
        });

        actions.append(listenChip, copyChip);
        bubble.appendChild(actions);
      }

      article.append(avatar, bubble);
      listEl.appendChild(article);
    });

    listEl.scrollTop = listEl.scrollHeight;
  }

  global.TolkoraMessageRenderer = {
    render: render
  };
}(typeof window !== 'undefined' ? window : this));
