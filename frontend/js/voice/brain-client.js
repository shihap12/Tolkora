/**
 * brain-client.js
 *
 * 🧠 The "Brain": Handles thinking and generating tutor conversational responses.
 * Bridges transcribed user speech to AI chat service and coordinates voice output.
 */
(function (global) {
  'use strict';

  var isThinking = false;

  var BrainClient = {
    /**
     * Process student speech text, get AI tutor reply, and trigger speech output.
     * @param {string} conversationId
     * @param {string} text
     * @returns {Promise<string>}
     */
    processSpeech: function (conversationId, text) {
      if (!text || !text.trim() || isThinking) return Promise.resolve('');
      isThinking = true;

      if (global.TolkoraEvents) {
        global.TolkoraEvents.emit('brain:thinking:start', { text: text });
      }

      // Send to the unified chat backend
      return global.TolkoraChatService.send(text, undefined, 'voice').then(function (res) {
        var reply = (res && res.reply) ? res.reply : '';
        // Speech output is handled by the caller (call-controller) so it is not spoken twice.

        if (global.TolkoraEvents) {
          global.TolkoraEvents.emit('brain:reply', { reply: reply });
        }
        return reply;
      }).catch(function (err) {
        console.error('[BrainClient] Thinking error:', err);
        if (global.TolkoraApiErrors) {
          global.TolkoraApiErrors.handle(err);
        }
        throw err;
      }).finally(function () {
        isThinking = false;
        if (global.TolkoraEvents) {
          global.TolkoraEvents.emit('brain:thinking:end');
        }
      });
    }
  };

  // Automatically listen to transcript events from the ear (Gemini Live)
  if (global.TolkoraEvents) {
    global.TolkoraEvents.on('live:transcript', function (data) {
      var active = global.TolkoraState && global.TolkoraState.get('activeConversation');
      if (active && data && data.text) {
        BrainClient.processSpeech(active.public_id, data.text);
      }
    });
  }

  global.TolkoraBrain = BrainClient;
}(typeof window !== 'undefined' ? window : this));
