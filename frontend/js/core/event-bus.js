/**
 * event-bus.js
 *
 * Central publish/subscribe event bus for Tolkora.
 * Decouples modules (e.g. Chat, Corrections, Voice, Layout, Toast).
 */
(function (global) {
  'use strict';

  var listeners = {};

  var EventBus = {
    /**
     * Subscribe to an event.
     * @param {string} event
     * @param {Function} callback
     */
    on: function (event, callback) {
      if (typeof callback !== 'function') return;
      if (!listeners[event]) {
        listeners[event] = [];
      }
      listeners[event].push(callback);
    },

    /**
     * Unsubscribe from an event.
     * @param {string} event
     * @param {Function} callback
     */
    off: function (event, callback) {
      if (!listeners[event]) return;
      listeners[event] = listeners[event].filter(function (cb) {
        return cb !== callback;
      });
    },

    /**
     * Subscribe to an event once.
     * @param {string} event
     * @param {Function} callback
     */
    once: function (event, callback) {
      if (typeof callback !== 'function') return;
      var self = this;
      function wrapper(data) {
        self.off(event, wrapper);
        callback(data);
      }
      this.on(event, wrapper);
    },

    /**
     * Emit an event with data.
     * @param {string} event
     * @param {*} [data]
     */
    emit: function (event, data) {
      if (listeners[event]) {
        listeners[event].slice().forEach(function (cb) {
          try {
            cb(data);
          } catch (err) {
            console.error('[EventBus] Error in listener for ' + event + ':', err);
          }
        });
      }
      // Also broadcast DOM event for inter-component compatibility
      global.dispatchEvent(new CustomEvent(event, { detail: data }));
    }
  };

  global.TolkoraEvents = EventBus;
}(typeof window !== 'undefined' ? window : this));
