/**
 * uuid.js
 *
 * Lightweight UUID v4 generator for Idempotency keys and client-side message IDs.
 */
(function (global) {
  'use strict';

  function uuidv4() {
    if (global.crypto && typeof global.crypto.randomUUID === 'function') {
      return global.crypto.randomUUID();
    }
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
      var r = Math.random() * 16 | 0;
      var v = c === 'x' ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    });
  }

  global.TolkoraUuid = {
    generate: uuidv4
  };
}(typeof window !== 'undefined' ? window : this));
