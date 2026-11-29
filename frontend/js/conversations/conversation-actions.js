/**
 * conversation-actions.js
 *
 * Actions on conversations: create new, rename, delete.
 */
(function (global) {
  'use strict';

  var ConversationActions = {
    /**
     * Create a new conversation and activate it.
     * @param {string} [title]
     */
    create: function (title) {
      var convTitle = title || 'New practice';
      return global.TolkoraConversationService.create(convTitle).then(function (created) {
        var items = (global.TolkoraState.get('conversations') || []).concat([created]);
        global.TolkoraState.set('conversations', items);
        global.TolkoraState.set('activeConversation', created);
        if (global.TolkoraConversationList) {
          global.TolkoraConversationList.render(items);
        }
        global.dispatchEvent(new CustomEvent('tolkora:conversation-selected', { detail: created }));
        if (global.TolkoraEvents) {
          global.TolkoraEvents.emit('conversation:created', created);
        }
        return created;
      }).catch(function (err) {
        if (global.TolkoraApiErrors) global.TolkoraApiErrors.handle(err);
      });
    },

    /**
     * Delete a conversation by ID.
     * @param {string} id
     */
    delete: function (id) {
      if (!confirm('Are you sure you want to delete this practice conversation?')) return Promise.resolve();

      return global.TolkoraApi.delete('/conversations/' + encodeURIComponent(id)).then(function () {
        var items = (global.TolkoraState.get('conversations') || []).filter(function (c) {
          return c.public_id !== id;
        });
        global.TolkoraState.set('conversations', items);
        if (global.TolkoraConversationList) {
          global.TolkoraConversationList.render(items);
        }

        var active = global.TolkoraState.get('activeConversation');
        if (active && active.public_id === id) {
          var next = items[0] || null;
          global.TolkoraState.set('activeConversation', next);
          if (next) {
            global.dispatchEvent(new CustomEvent('tolkora:conversation-selected', { detail: next }));
          } else if (global.TolkoraChatView) {
            global.TolkoraChatView.clear();
          }
        }
      }).catch(function (err) {
        if (global.TolkoraApiErrors) global.TolkoraApiErrors.handle(err);
      });
    },

    /**
     * Rename a conversation.
     * @param {string} id
     * @param {string} newTitle
     */
    rename: function (id, newTitle) {
      if (!newTitle || !newTitle.trim()) return Promise.resolve();
      return global.TolkoraApi.patch('/conversations/' + encodeURIComponent(id), { title: newTitle.trim() }).then(function (updated) {
        var items = (global.TolkoraState.get('conversations') || []).map(function (c) {
          return c.public_id === id ? Object.assign({}, c, { title: newTitle.trim() }) : c;
        });
        global.TolkoraState.set('conversations', items);
        if (global.TolkoraConversationList) {
          global.TolkoraConversationList.render(items);
        }
      }).catch(function (err) {
        if (global.TolkoraApiErrors) global.TolkoraApiErrors.handle(err);
      });
    }
  };

  document.addEventListener('DOMContentLoaded', function () {
    var newBtn = document.querySelector('[data-new-conversation]');
    if (newBtn) {
      newBtn.addEventListener('click', function () {
        ConversationActions.create();
      });
    }
  });

  global.TolkoraConversationActions = ConversationActions;
}(typeof window !== 'undefined' ? window : this));
