/**
 * chat-service.js
 *
 * Coordinates conversation loading and message sending using POST /api/v1/chat.
 */
(function (global) {
  'use strict';

  var empty = null;
  var title = null;

  function initElements() {
    empty = document.querySelector('[data-empty-state]');
    title = document.querySelector('[data-chat-title]');
  }

  var currentLoadedId = null;

  function load(conversation) {
    if (!conversation || !conversation.public_id) return;
    initElements();
    if (title) title.textContent = conversation.title || 'Practice conversation';

    var msgKey = 'msgs_' + conversation.public_id;
    var corrKey = 'corrs_' + conversation.public_id;

    // 1. Instant 0ms Cache Paint: If we haven't rendered this conversation yet, paint it immediately!
    var cachedMsgs = global.TolkoraStorage ? global.TolkoraStorage.get(msgKey) : null;
    var cachedCorrs = global.TolkoraStorage ? global.TolkoraStorage.get(corrKey) : null;

    if (currentLoadedId !== conversation.public_id) {
      currentLoadedId = conversation.public_id;
      if (Array.isArray(cachedMsgs) && cachedMsgs.length > 0) {
        global.TolkoraState.set('messages', cachedMsgs);
        if (global.TolkoraMessageRenderer) global.TolkoraMessageRenderer.render(cachedMsgs);
        if (empty) empty.hidden = true;
      }
      if (Array.isArray(cachedCorrs)) {
        global.TolkoraState.set('corrections', cachedCorrs);
        if (global.TolkoraCorrectionsView) global.TolkoraCorrectionsView.render(cachedCorrs);
      }
    }

    // 2. Silent Network Sync: Compare and update ONLY if server has new/different messages
    Promise.all([
      global.TolkoraConversationService.messages(conversation.public_id).catch(function () { return []; }),
      global.TolkoraConversationService.corrections(conversation.public_id).catch(function () { return []; })
    ]).then(function (result) {
      var serverMessages = result[0] || [];
      var serverCorrections = result[1] || [];

      // Save to storage cache
      if (global.TolkoraStorage) {
        global.TolkoraStorage.set(msgKey, serverMessages);
        global.TolkoraStorage.set(corrKey, serverCorrections);
      }

      // Check if messages actually changed to prevent DOM repaint flicker
      var renderedMessages = global.TolkoraState.get('messages') || [];
      var isMessagesSame = renderedMessages.length === serverMessages.length &&
                           serverMessages.every(function (m, idx) {
                             return renderedMessages[idx] &&
                                    m.content === renderedMessages[idx].content &&
                                    m.role === renderedMessages[idx].role;
                           });

      if (!isMessagesSame) {
        global.TolkoraState.set('messages', serverMessages);
        if (global.TolkoraMessageRenderer) {
          global.TolkoraMessageRenderer.render(serverMessages);
        }
      }

      var renderedCorrs = global.TolkoraState.get('corrections') || [];
      var isCorrsSame = renderedCorrs.length === serverCorrections.length;
      if (!isCorrsSame) {
        global.TolkoraState.set('corrections', serverCorrections);
        if (global.TolkoraCorrectionsView) {
          global.TolkoraCorrectionsView.render(serverCorrections);
        }
      }

      if (global.TolkoraChatView) {
        global.TolkoraChatView.showEmpty(serverMessages.length === 0);
        if (!isMessagesSame) {
          global.TolkoraChatView.scrollToBottom();
        }
      }
    }).catch(function (err) {
      if (global.TolkoraApiErrors) global.TolkoraApiErrors.handle(err);
    });
  }

  function send(text, titleOverride, source) {
    if (!text || !text.trim()) return Promise.resolve();
    var cleanText = text.trim();
    initElements();

    // Immediately hide empty state (0ms) so scenario cards vanish right away
    if (empty) empty.hidden = true;

    var conversation = global.TolkoraState.get('activeConversation');

    // If no active conversation, create one first
    if (!conversation) {
      var autoTitle = titleOverride || (cleanText.length > 40 ? cleanText.slice(0, 37) + '...' : cleanText);
      if (title) title.textContent = autoTitle;

      return global.TolkoraConversationService.create(autoTitle).then(function (created) {
        var items = (global.TolkoraState.get('conversations') || []).concat([created]);
        global.TolkoraState.set('conversations', items);
        global.TolkoraState.set('activeConversation', created);
        if (global.TolkoraConversationList) {
          global.TolkoraConversationList.render(items);
        }
        // Do NOT dispatch tolkora:conversation-selected here because load() would fetch empty []
        // and reset empty.hidden = false. Directly send the message for the new conversation:
        return send(cleanText, titleOverride, source);
      });
    }

    // Hide empty state and show user message immediately
    if (empty) empty.hidden = true;
    var currentMessages = global.TolkoraState.get('messages') || [];
    var tempUserMsg = { role: 'user', content: cleanText, created_at: new Date().toISOString() };
    var updatedMessages = currentMessages.concat([tempUserMsg]);

    global.TolkoraState.set('messages', updatedMessages);
    if (global.TolkoraMessageRenderer) {
      global.TolkoraMessageRenderer.render(updatedMessages);
    }
    if (global.TolkoraChatView) {
      global.TolkoraChatView.scrollToBottom();
    }

    // Cache user message in storage immediately
    if (global.TolkoraStorage && conversation && conversation.public_id) {
      global.TolkoraStorage.set('msgs_' + conversation.public_id, updatedMessages);
    }

    // Start thinking animation
    if (global.TolkoraEvents) {
      global.TolkoraEvents.emit('chat:thinking:start');
    }

    // Call POST /api/v1/chat
    var payload = { conversation_id: conversation.public_id, message: cleanText };
    if (source === 'voice') payload.source = 'voice'; // voice calls use their own AI models and limits
    return global.TolkoraApi.post('/chat', payload).then(function (data) {
      var aiMessage = (data && data.message) || { role: 'assistant', content: data.reply };
      var withAi = (global.TolkoraState.get('messages') || []).concat([aiMessage]);
      global.TolkoraState.set('messages', withAi);

      if (global.TolkoraMessageRenderer) {
        global.TolkoraMessageRenderer.render(withAi);
      }
      if (global.TolkoraChatView) {
        global.TolkoraChatView.scrollToBottom();
      }

      if (global.TolkoraStorage && conversation && conversation.public_id) {
        global.TolkoraStorage.set('msgs_' + conversation.public_id, withAi);
      }

      // If a correction was generated, add to corrections list
      if (data && data.correction) {
        var currentCorr = global.TolkoraState.get('corrections') || [];
        var nextCorr = currentCorr.concat([data.correction]);
        global.TolkoraState.set('corrections', nextCorr);
        if (global.TolkoraCorrectionsView) {
          global.TolkoraCorrectionsView.render(nextCorr);
        }
        if (global.TolkoraStorage && conversation && conversation.public_id) {
          global.TolkoraStorage.set('corrs_' + conversation.public_id, nextCorr);
        }
      }

      // Read reply aloud if TTS is enabled
      if (global.TolkoraTTS && data.reply) {
        // Only speak if user didn't disable or if voice mode is preferred
        global.TolkoraEvents && global.TolkoraEvents.emit('chat:ai:reply', { text: data.reply });
      }

      return data;
    }).catch(function (err) {
      if (global.TolkoraApiErrors) {
        global.TolkoraApiErrors.handle(err);
      }
      throw err;
    }).finally(function () {
      if (global.TolkoraEvents) {
        global.TolkoraEvents.emit('chat:thinking:end');
      }
    });
  }

  global.addEventListener('tolkora:conversation-selected', function (event) {
    load(event.detail);
  });

  global.TolkoraChatService = {
    load: load,
    send: send
  };
}(typeof window !== 'undefined' ? window : this));
