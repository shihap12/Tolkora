/**
 * chat-view.js
 *
 * Manages the message view, auto-scrolling, topic chips, and clear conversation.
 */
(function (global) {
  'use strict';

  var emptyState = null;
  var messageList = null;

  function initElements() {
    emptyState = document.querySelector('[data-empty-state]');
    messageList = document.querySelector('[data-message-list]');
  }

  var ChatView = {
    showEmpty: function (show) {
      initElements();
      if (emptyState) emptyState.hidden = !show;
    },

    scrollToBottom: function () {
      initElements();
      if (messageList) {
        messageList.scrollTop = messageList.scrollHeight;
      }
    },

    clear: function () {
      initElements();
      if (messageList) messageList.textContent = '';
      this.showEmpty(true);
    }
  };

  document.addEventListener('DOMContentLoaded', function () {
    initElements();

    // Clear chat button
    var clearBtn = document.querySelector('[data-clear-chat]');
    if (clearBtn) {
      clearBtn.addEventListener('click', function () {
        var active = global.TolkoraState && global.TolkoraState.get('activeConversation');
        if (!active) return;
        if (confirm('Clear message history for this conversation?')) {
          ChatView.clear();
        }
      });
    }
  });

  global.TolkoraChatView = ChatView;
}(typeof window !== 'undefined' ? window : this));
