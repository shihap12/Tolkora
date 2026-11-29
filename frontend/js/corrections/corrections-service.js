/**
 * corrections-service.js
 *
 * Handles fetching, adding, and AI-generating corrections for messages.
 */
(function (global) {
  'use strict';

  var CorrectionsService = {
    /**
     * Fetch all corrections for a conversation.
     * @param {string} conversationId
     * @returns {Promise<Array>}
     */
    list: function (conversationId) {
      if (!conversationId) return Promise.resolve([]);
      return global.TolkoraApi.get('/conversations/' + encodeURIComponent(conversationId) + '/corrections');
    },

    /**
     * Manually add a correction.
     * @param {string} conversationId
     * @param {Object} data { message_id, original, corrected, explanation }
     * @returns {Promise<Object>}
     */
    create: function (conversationId, data) {
      return global.TolkoraApi.post('/conversations/' + encodeURIComponent(conversationId) + '/corrections', data);
    },

    /**
     * Generate an AI correction for a specific message.
     * @param {string} conversationId
     * @param {string} messageId
     * @param {string} content
     * @returns {Promise<Object|null>}
     */
    generate: function (conversationId, messageId, content) {
      return global.TolkoraApi.post('/corrections/generate', {
        conversation_id: conversationId,
        message_id: messageId,
        content: content
      }).then(function (res) {
        return res ? res.correction : null;
      });
    }
  };

  global.TolkoraCorrectionsService = CorrectionsService;
}(typeof window !== 'undefined' ? window : this));
