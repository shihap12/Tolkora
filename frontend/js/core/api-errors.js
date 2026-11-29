/**
 * api-errors.js
 *
 * Centralized API error handling and user-facing translation for Tolkora.
 */
(function (global) {
  'use strict';

  var ERROR_MESSAGES = {
    UNAUTHORIZED: 'Your session has expired. Please log in again.',
    CSRF_INVALID: 'Session security check failed. Please refresh the page.',
    RATE_LIMITED: 'Too many requests. Please wait a moment and try again.',
    QUOTA_EXCEEDED: 'You have reached your practice quota for this month.',
    CALLS_DISABLED: 'Voice calls are temporarily unavailable.',
    GLOBAL_BUDGET_EXCEEDED: 'Global daily call limit reached. Please try again tomorrow.',
    AI_UNAVAILABLE: 'AI service is temporarily busy. Please try again in a few seconds.',
    TOKEN_UNAVAILABLE: 'Could not start live voice session. Please try again.',
    NOT_FOUND: 'The requested resource was not found.',
    NETWORK_ERROR: 'Network connection error. Please check your internet.'
  };

  var ApiErrors = {
    /**
     * Translate an API error into a friendly message.
     * @param {Error|Object} error
     * @returns {string}
     */
    getMessage: function (error) {
      if (!error) return 'An unexpected error occurred.';
      if (error.code && ERROR_MESSAGES[error.code]) {
        return ERROR_MESSAGES[error.code];
      }
      if (error.status === 401) {
        return ERROR_MESSAGES.UNAUTHORIZED;
      }
      if (error.status === 429) {
        return ERROR_MESSAGES.RATE_LIMITED;
      }
      if (error.status === 503) {
        return ERROR_MESSAGES.AI_UNAVAILABLE;
      }
      return error.message || 'Something went wrong. Please try again.';
    },

    /**
     * Handle an error globally (e.g. show toast, redirect on 401).
     * @param {Error|Object} error
     */
    handle: function (error) {
      var msg = this.getMessage(error);
      if (global.TolkoraEvents) {
        global.TolkoraEvents.emit('toast:show', { message: msg, type: 'error' });
      }

      if (error && (error.status === 401 || error.code === 'UNAUTHORIZED')) {
        setTimeout(function () {
          global.location.href = 'login.html';
        }, 1500);
      }
    }
  };

  global.TolkoraApiErrors = ApiErrors;
}(typeof window !== 'undefined' ? window : this));
