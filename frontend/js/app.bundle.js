/* Tolkora Application Bundle (App Room Only) - Built 2026-11-26T23:38:45.051Z */

/* --- File: frontend/js/config.js --- */
(function () {
  'use strict';

  window.TOLKORA_CONFIG = Object.freeze({
    apiBase: window.location.pathname.indexOf('/tolkora/') === 0
      ? '/tolkora/backend/public/api/v1'
      : '/api/v1',
    googleClientId: '26353201002-59i742hqqo52jrh7eo02ti1jtfleenao.apps.googleusercontent.com',
    turnstileSiteKey: '0x4AAAAAADqe3-9XyhcMuzgz'
  });
}());

;
/* --- File: frontend/js/utils/uuid.js --- */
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

;
/* --- File: frontend/js/utils/format.js --- */
/**
 * format.js
 *
 * Formatting utilities for dates, time durations, and strings.
 */
(function (global) {
  'use strict';

  var Format = {
    /**
     * Format seconds into MM:SS.
     * @param {number} totalSeconds
     * @returns {string}
     */
    duration: function (totalSeconds) {
      var sec = Math.max(0, Math.floor(totalSeconds || 0));
      var m = Math.floor(sec / 60);
      var s = sec % 60;
      return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
    },

    /**
     * Format a timestamp into relative time or short date.
     * @param {string|Date} dateInput
     * @returns {string}
     */
    relativeTime: function (dateInput) {
      if (!dateInput) return '';
      var d = new Date(dateInput);
      var now = new Date();
      var diffSec = Math.floor((now - d) / 1000);

      if (diffSec < 60) return 'Just now';
      if (diffSec < 3600) return Math.floor(diffSec / 60) + 'm ago';
      if (diffSec < 86400) return Math.floor(diffSec / 3600) + 'h ago';
      return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    },

    /**
     * Escape HTML special characters to prevent XSS.
     * @param {string} str
     * @returns {string}
     */
    escapeHtml: function (str) {
      if (!str) return '';
      return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }
  };

  global.TolkoraFormat = Format;
}(typeof window !== 'undefined' ? window : this));

;
/* --- File: frontend/js/utils/debounce.js --- */
/**
 * debounce.js
 *
 * Debounce helper for throttling rapid input events.
 */
(function (global) {
  'use strict';

  function debounce(func, wait, immediate) {
    var timeout;
    return function () {
      var context = this;
      var args = arguments;
      var later = function () {
        timeout = null;
        if (!immediate) func.apply(context, args);
      };
      var callNow = immediate && !timeout;
      clearTimeout(timeout);
      timeout = setTimeout(later, wait);
      if (callNow) func.apply(context, args);
    };
  }

  global.TolkoraDebounce = debounce;
}(typeof window !== 'undefined' ? window : this));

;
/* --- File: frontend/js/utils/dom.js --- */
(function () {
  'use strict';
  window.TolkoraDom = {
    one: function (selector, root) { return (root || document).querySelector(selector); },
    all: function (selector, root) { return Array.prototype.slice.call((root || document).querySelectorAll(selector)); },
    escape: function (value) { var node = document.createElement('span'); node.textContent = value == null ? '' : String(value); return node.innerHTML; },
    initials: function (name) { return String(name || '?').trim().split(/\s+/).slice(0, 2).map(function (part) { return part.charAt(0); }).join('').toUpperCase() || '?'; }
  };
}());

;
/* --- File: frontend/js/core/event-bus.js --- */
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

;
/* --- File: frontend/js/core/storage.js --- */
(function () {
  'use strict';
  var prefix = 'tolkora.';
  var store = window.localStorage || window.sessionStorage;
  window.TolkoraStorage = {
    get: function (key, fallback) {
      try {
        var value = store.getItem(prefix + key);
        return value === null ? fallback : JSON.parse(value);
      } catch (error) {
        return fallback;
      }
    },
    set: function (key, value) {
      try {
        store.setItem(prefix + key, JSON.stringify(value));
      } catch (error) {}
    },
    remove: function (key) {
      try {
        store.removeItem(prefix + key);
      } catch (error) {}
    }
  };
}());

;
/* --- File: frontend/js/core/state.js --- */
(function () {
  'use strict';
  var state = { user: null, conversations: [], activeConversation: null, messages: [], corrections: [] };
  var listeners = {};
  window.TolkoraState = {
    get: function (key) { return state[key]; },
    set: function (key, value) { state[key] = value; (listeners[key] || []).forEach(function (fn) { fn(value); }); },
    on: function (key, fn) { (listeners[key] = listeners[key] || []).push(fn); return function () { listeners[key] = listeners[key].filter(function (item) { return item !== fn; }); }; }
  };
}());

;
/* --- File: frontend/js/core/api-errors.js --- */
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
        }, 500);
      }
    }
  };

  global.TolkoraApiErrors = ApiErrors;
}(typeof window !== 'undefined' ? window : this));

;
/* --- File: frontend/js/core/api-client.js --- */
(function () {
  'use strict';
  var csrfToken = null;
  var csrfPromise = null;
  var inflightGetRequests = {};
  var config = window.TOLKORA_CONFIG || {};

  function request(path, options) {
    var settings = options || {}, method = settings.method || 'GET', headers = Object.assign({ Accept: 'application/json' }, settings.headers || {});
    var body = settings.body;
    if (body !== undefined) { headers['Content-Type'] = 'application/json'; body = JSON.stringify(body); }
    if (csrfToken && method !== 'GET') headers['X-CSRF-Token'] = csrfToken;

    // Deduplicate concurrent in-flight GET requests to the exact same path
    if (method === 'GET') {
      if (inflightGetRequests[path]) {
        return inflightGetRequests[path];
      }
    }

    var reqPromise = fetch((config.apiBase || '/api/v1') + path, { method: method, headers: headers, body: body, credentials: 'same-origin' }).then(function (response) {
      return response.json().catch(function () { return {}; }).then(function (data) {
        if (!response.ok || data.ok === false) {
          var failure = data.error || {};
          var error = new Error(failure.message || 'Request failed');
          error.code = failure.code;
          error.status = response.status;
          throw error;
        }
        return data.data;
      });
    }).finally(function () {
      if (method === 'GET') {
        delete inflightGetRequests[path];
      }
    });

    if (method === 'GET') {
      inflightGetRequests[path] = reqPromise;
    }

    return reqPromise;
  }

  window.TolkoraApi = {
    csrf: function () {
      if (csrfToken) return Promise.resolve(csrfToken);
      if (csrfPromise) return csrfPromise;
      csrfPromise = request('/csrf').then(function (data) {
        csrfToken = data.token;
        csrfPromise = null;
        return csrfToken;
      }).catch(function (err) {
        csrfPromise = null;
        throw err;
      });
      return csrfPromise;
    },
    getCsrfToken: function () {
      return csrfToken;
    },
    get: function (path) { return request(path); },
    post: function (path, body, headers) { return request(path, { method: 'POST', body: body, headers: headers }); },
    patch: function (path, body, headers) { return request(path, { method: 'PATCH', body: body, headers: headers }); },
    delete: function (path) { return request(path, { method: 'DELETE' }); }
  };
}());

;
/* --- File: frontend/js/core/partial-loader.js --- */
/**
 * partial-loader.js
 *
 * Utility to fetch and inject reusable HTML partials.
 */
(function (global) {
  'use strict';

  var cache = {};

  var PartialLoader = {
    /**
     * Load an HTML partial by path or name.
     * @param {string} name e.g. "message-ai" or "partials/message-ai.html"
     * @returns {Promise<string>}
     */
    load: function (name) {
      var path = name.indexOf('.html') === -1 ? 'partials/' + name + '.html' : name;
      if (cache[path]) {
        return Promise.resolve(cache[path]);
      }

      return fetch(path)
        .then(function (res) {
          if (!res.ok) throw new Error('Failed to load partial: ' + path);
          return res.text();
        })
        .then(function (html) {
          cache[path] = html;
          return html;
        });
    },

    /**
     * Render a partial with simple template variables {{key}}.
     * @param {string} name
     * @param {Object} [data]
     * @returns {Promise<string>}
     */
    render: function (name, data) {
      return this.load(name).then(function (html) {
        if (!data) return html;
        return html.replace(/\{\{\s*(\w+)\s*\}\}/g, function (match, key) {
          return data[key] !== undefined ? data[key] : '';
        });
      });
    }
  };

  global.TolkoraPartialLoader = PartialLoader;
}(typeof window !== 'undefined' ? window : this));

;
/* --- File: frontend/js/auth/session-guard.js --- */
(function () {
  'use strict';
  if (!window.TolkoraApi) return;
  var isPreview = window.location.search.indexOf('preview=1') !== -1 ||
                  window.location.protocol === 'file:' ||
                  window.location.port === '8090';

  if (isPreview) {
    // Preview mode for visual audit and design QA
    window.TolkoraState.set('user', { email: 'student@tolkora.com', name: 'Acoustic Student', avatar: 'Talkora.svg' });
    document.dispatchEvent(new CustomEvent('tolkora:ready'));
    return;
  }
  window.TolkoraApi.csrf().then(function () { return window.TolkoraApi.get('/me'); }).then(function (user) {
    window.TolkoraState.set('user', user);
    document.dispatchEvent(new CustomEvent('tolkora:ready'));
  }).catch(function (error) {
    if (error.status === 401 || error.status === 403) window.location.replace('login.html');
    else document.dispatchEvent(new CustomEvent('tolkora:error', { detail: error }));
  });
}());

;
/* --- File: frontend/js/auth/logout.js --- */
(function () {
  'use strict';
  document.querySelector('[data-logout]').addEventListener('click', function () { window.TolkoraApi.csrf().then(function () { return window.TolkoraApi.post('/auth/logout', {}); }).then(function () { window.location.replace('login.html'); }); });
}());

;
/* --- File: frontend/js/conversations/conversation-service.js --- */
(function () {
  'use strict';
  window.TolkoraConversationService = {
    list: function () { return window.TolkoraApi.get('/conversations'); },
    create: function (title) { return window.TolkoraApi.post('/conversations', { title: title, mode: 'text' }); },
    messages: function (id) { return window.TolkoraApi.get('/conversations/' + encodeURIComponent(id) + '/messages'); },
    corrections: function (id) { return window.TolkoraApi.get('/conversations/' + encodeURIComponent(id) + '/corrections'); },
    addMessage: function (id, content, role, source) { return window.TolkoraApi.post('/conversations/' + encodeURIComponent(id) + '/messages', { content: content, role: role || 'user', source: source || 'text' }); }
  };
}());

;
/* --- File: frontend/js/conversations/conversation-actions.js --- */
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

;
/* --- File: frontend/js/conversations/conversation-list.js --- */
(function () {
  'use strict';
  var list = document.querySelector('[data-conversation-list]'), count = document.querySelector('[data-conversation-count]');
  function render(items) {
    if (!list) return;
    list.textContent = ''; 
    if (count) count.textContent = items.length;
    items.forEach(function (item) {
      var button = document.createElement('button'); button.className = 'conversation-item'; button.dataset.id = item.public_id;
      var title = document.createElement('span'); title.className = 'conversation-item__title'; title.textContent = item.title || 'Untitled practice';
      var date = document.createElement('small'); date.className = 'conversation-item__date'; date.textContent = item.updated_at ? new Date(item.updated_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '';
      button.append(title, date); list.appendChild(button);
    });
    // Active state indicator
    var active = window.TolkoraState && window.TolkoraState.get('activeConversation');
    if (active && active.public_id && window.TolkoraDom) {
      window.TolkoraDom.all('.conversation-item').forEach(function (item) {
        item.classList.toggle('is-active', item.dataset.id === active.public_id);
      });
    }
  }

  function select(id) { 
    var item = (window.TolkoraState.get('conversations') || []).find(function (entry) { return entry.public_id === id; }); 
    if (!item) return; 
    window.TolkoraState.set('activeConversation', item);
    if (window.TolkoraStorage) window.TolkoraStorage.set('activeConversation', item);
    window.dispatchEvent(new CustomEvent('tolkora:conversation-selected', { detail: item })); 
  }

  if (list) {
    list.addEventListener('click', function (event) { 
      var button = event.target.closest('[data-id]'); 
      if (button) select(button.dataset.id); 
    });
  }

  window.addEventListener('tolkora:conversation-selected', function (event) { 
    if (window.TolkoraDom) {
      window.TolkoraDom.all('.conversation-item').forEach(function (item) { 
        item.classList.toggle('is-active', item.dataset.id === event.detail.public_id); 
      }); 
    }
  });

  // 1. Instant Optimistic Render on Boot (0ms paint: no white space, no delay!)
  function initFromCache() {
    if (!window.TolkoraStorage) return;
    var cachedList = window.TolkoraStorage.get('conversations', []);
    var cachedActive = window.TolkoraStorage.get('activeConversation', null);

    if (Array.isArray(cachedList) && cachedList.length > 0) {
      window.TolkoraState.set('conversations', cachedList);
      render(cachedList);

      var toSelect = (cachedActive && cachedActive.public_id) ? cachedActive.public_id : cachedList[0].public_id;
      var item = cachedList.find(function (c) { return c.public_id === toSelect; }) || cachedList[0];
      if (item) {
        window.TolkoraState.set('activeConversation', item);
        window.dispatchEvent(new CustomEvent('tolkora:conversation-selected', { detail: item }));
      }
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initFromCache);
  } else {
    initFromCache();
  }

  // 2. Silent Background Synchronization when API is ready
  document.addEventListener('tolkora:ready', function () {
    window.TolkoraConversationService.list().then(function (items) {
      var serverItems = Array.isArray(items) ? items : [];
      var cachedList = window.TolkoraStorage ? window.TolkoraStorage.get('conversations', []) : [];

      // Check if server list is actually different from what we already rendered
      var isSame = serverItems.length === cachedList.length &&
                   serverItems.every(function (item, idx) {
                     return cachedList[idx] && item.public_id === cachedList[idx].public_id && item.title === cachedList[idx].title;
                   });

      if (!isSame) {
        window.TolkoraState.set('conversations', serverItems);
        if (window.TolkoraStorage) window.TolkoraStorage.set('conversations', serverItems);
        render(serverItems);
      }

      var currentActive = window.TolkoraState.get('activeConversation');
      if (currentActive && serverItems.some(function (c) { return c.public_id === currentActive.public_id; })) {
        if (window.TolkoraDom) {
          window.TolkoraDom.all('.conversation-item').forEach(function (el) {
            el.classList.toggle('is-active', el.dataset.id === currentActive.public_id);
          });
        }
      } else if (serverItems.length > 0 && (!currentActive || !serverItems.some(function (c) { return c.public_id === currentActive.public_id; }))) {
        select(serverItems[0].public_id);
      }
    }).catch(function () {});
  });

  window.TolkoraConversationList = { render: render, select: select };
}());

;
/* --- File: frontend/js/chat/typing-indicator.js --- */
/**
 * typing-indicator.js
 *
 * Controls the subtle, non-intrusive generation pulse for Tolkora.
 */
(function (global) {
  'use strict';

  var indicator = null;

  function getEl() {
    if (!indicator) {
      indicator = document.querySelector('[data-typing]');
      if (indicator && !indicator.hasAttribute('hidden')) {
        indicator.hidden = true;
      }
    }
    return indicator;
  }

  var TypingIndicator = {
    show: function () {
      var el = getEl();
      if (el) {
        el.hidden = false;
        el.setAttribute('aria-busy', 'true');
      }
    },
    hide: function () {
      var el = getEl();
      if (el) {
        el.hidden = true;
        el.setAttribute('aria-busy', 'false');
      }
    }
  };

  document.addEventListener('DOMContentLoaded', function () {
    TypingIndicator.hide();
  });

  // Listen to global events
  if (global.TolkoraEvents) {
    global.TolkoraEvents.on('chat:thinking:start', function () { TypingIndicator.show(); });
    global.TolkoraEvents.on('chat:thinking:end', function () { TypingIndicator.hide(); });
  }

  global.TolkoraTypingIndicator = TypingIndicator;
}(typeof window !== 'undefined' ? window : this));

;
/* --- File: frontend/js/chat/message-renderer.js --- */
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

;
/* --- File: frontend/js/chat/chat-view.js --- */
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

;
/* --- File: frontend/js/chat/chat-service.js --- */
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

;
/* --- File: frontend/js/chat/composer.js --- */
/**
 * composer.js (v2.0)
 *
 * Handles:
 * - Auto-expanding message textarea
 * - Enter to submit, Shift+Enter for newline
 * - Voice dictation via Web Speech API
 * - Real-world scenario cards selection
 */
(function (global) {
  'use strict';

  document.addEventListener('DOMContentLoaded', function () {
    var form = document.querySelector('[data-composer]');
    var input = document.querySelector('[data-message-input]');
    var micBtn = document.querySelector('[data-mic-button]');
    var recognition = null;
    var isDictating = false;

    // Web Speech API Voice Dictation
    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
      var SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
      recognition = new SpeechRec();
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.lang = 'en-US';

      recognition.onstart = function () {
        isDictating = true;
        if (micBtn) {
          micBtn.classList.add('is-recording');
          micBtn.title = 'Listening… click to stop';
        }
      };

      recognition.onresult = function (event) {
        var transcript = '';
        for (var i = event.resultIndex; i < event.results.length; ++i) {
          transcript += event.results[i][0].transcript;
        }
        if (input && transcript) {
          input.value = transcript;
          input.style.height = 'auto';
          input.style.height = Math.min(input.scrollHeight, 140) + 'px';
        }
      };

      recognition.onerror = function () {
        isDictating = false;
        if (micBtn) micBtn.classList.remove('is-recording');
      };

      recognition.onend = function () {
        isDictating = false;
        if (micBtn) {
          micBtn.classList.remove('is-recording');
          micBtn.title = 'Voice dictation';
        }
      };
    }

    if (micBtn) {
      micBtn.addEventListener('click', function () {
        if (!recognition) {
          alert('Voice dictation is supported in modern Chrome, Edge, and Safari browsers.');
          return;
        }
        if (isDictating) {
          recognition.stop();
        } else {
          try {
            recognition.start();
          } catch (e) {
            recognition.stop();
          }
        }
      });
    }

    function submitMessage() {
      if (!input) return;
      var text = input.value.trim();
      if (!text) return;
      input.value = '';
      input.style.height = '';

      if (global.TolkoraChatService) {
        global.TolkoraChatService.send(text).catch(function () {
          var toast = document.querySelector('[data-toast]');
          if (toast) toast.textContent = 'Your message could not be sent.';
        });
      }
    }

    if (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        submitMessage();
      });
    }

    if (input) {
      input.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          submitMessage();
        }
      });

      input.addEventListener('input', function () {
        input.style.height = 'auto';
        input.style.height = Math.min(input.scrollHeight, 140) + 'px';
      });
    }

    // 4 Real-World Scenario Cards
    var scenarioPrompts = {
      'Job Interview Simulation': 'Hello Tolkora, could you act as a hiring manager and interview me for a software engineer role? Start with "Tell me about yourself."',
      'Airport & Travel Assistance': 'Hi Tolkora! I am at the airport check-in desk. Can you roleplay as the airline agent helping me check in for my flight to London?',
      'Casual Daily Chit-Chat': 'Hey Tolkora! How was your day? I just made a great cup of coffee and wanted to chat about music and weekend plans.',
      'Business Pitch & Meetings': 'Hello Tolkora, I need to pitch our new AI platform to a potential investor. Can you listen to my opening hook and give feedback?'
    };

    // Document-level event delegation for instant, reliable scenario card selection
    document.addEventListener('click', function (e) {
      var topicBtn = e.target.closest('[data-topic]');
      if (!topicBtn) return;
      var topicKey = topicBtn.getAttribute('data-topic') || topicBtn.dataset.topic;
      if (!topicKey) return;

      var promptText = scenarioPrompts[topicKey] || ('I would like to practice speaking about ' + topicKey + '.');

      // 1. Immediately hide scenario cards (0ms!)
      var emptyEl = document.querySelector('[data-empty-state]');
      if (emptyEl) emptyEl.hidden = true;

      // 2. Immediately update chat header title
      var titleEl = document.querySelector('[data-chat-title]');
      if (titleEl) titleEl.textContent = topicKey;

      // 3. Clear message input
      if (input) {
        input.value = '';
        input.style.height = '';
      }

      // 4. Send scenario prompt with custom topic title
      if (global.TolkoraChatService) {
        global.TolkoraChatService.send(promptText, topicKey).catch(function () {
          var toast = document.querySelector('[data-toast]');
          if (toast) toast.textContent = 'Your message could not be sent.';
        });
      }
    });
  });
}(typeof window !== 'undefined' ? window : this));

;
/* --- File: frontend/js/corrections/corrections-service.js --- */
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

;
/* --- File: frontend/js/corrections/corrections-view.js --- */
/**
 * corrections-view.js (v2.0)
 *
 * Renders non-blocking gentle corrections with:
 * - Red strikethrough original phrasing
 * - Emerald bold native phrasing
 * - "Hear Native" 🔊 one-tap acoustic TTS audio playback
 * - Synchronized count badges in sidebar & header
 */
(function (global) {
  'use strict';

  var listEl = null;
  var countEl = null;
  var headerCountEl = null;

  function initElements() {
    listEl = document.querySelector('[data-correction-list]');
    countEl = document.querySelector('[data-correction-count]');
    headerCountEl = document.querySelector('[data-header-correction-count]');
  }

  function speakText(text) {
    if (!text) return;
    if (global.TolkoraTTS && global.TolkoraTTS.speak) {
      global.TolkoraTTS.speak(text);
      return;
    }
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      var utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'en-US';
      utterance.rate = 0.95;
      window.speechSynthesis.speak(utterance);
    }
  }

  function render(items) {
    initElements();
    var validItems = Array.isArray(items) ? items : [];

    if (countEl) countEl.textContent = validItems.length;
    if (headerCountEl) headerCountEl.textContent = validItems.length;

    if (!listEl) return;
    listEl.textContent = '';

    if (validItems.length === 0) {
      listEl.innerHTML = '<div class="correction-empty"><span class="icon">✦</span><strong>Gentle Guidance</strong><p>Your spoken practice is active. When grammar or pronunciation nuances can sound more natural, subtle tips will appear here.</p></div>';
      return;
    }

    validItems.forEach(function (item) {
      var card = document.createElement('article');
      card.className = 'correction-card';

      // Original error row
      var origRow = document.createElement('div');
      origRow.className = 'correction-card__row';

      var origLabel = document.createElement('span');
      origLabel.className = 'correction-card__label';
      origLabel.textContent = 'Original phrasing';

      var original = document.createElement('del');
      original.className = 'correction-card__original';
      original.textContent = item.original || '';
      origRow.append(origLabel, original);

      // Corrected row with "Hear Native" button
      var corrRow = document.createElement('div');
      corrRow.className = 'correction-card__row';

      var corrLabel = document.createElement('span');
      corrLabel.className = 'correction-card__label';
      corrLabel.textContent = 'Natural phrasing';

      var corrWrap = document.createElement('div');
      corrWrap.className = 'correction-card__corrected';

      var corrText = document.createElement('span');
      corrText.textContent = item.corrected || '';

      var listenBtn = document.createElement('button');
      listenBtn.type = 'button';
      listenBtn.className = 'correction-card__listen-btn';
      listenBtn.innerHTML = '🔊 Hear';
      listenBtn.title = 'Listen to native pronunciation';
      listenBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        speakText(item.corrected);
      });

      corrWrap.append(corrText, listenBtn);
      corrRow.append(corrLabel, corrWrap);

      // Nuance explanation
      var explanation = document.createElement('p');
      explanation.className = 'correction-card__explanation';
      explanation.textContent = item.explanation || 'Refines natural grammar cadence.';

      card.append(origRow, corrRow, explanation);
      listEl.appendChild(card);
    });
  }

  global.TolkoraCorrectionsView = {
    render: render
  };
}(typeof window !== 'undefined' ? window : this));

;
/* --- File: frontend/js/layout/sidebar-main.js --- */
/**
 * sidebar-main.js
 *
 * Handles mobile toggle, conversation search, and active states for the main sidebar.
 */
(function (global) {
  'use strict';

  document.addEventListener('DOMContentLoaded', function () {
    var sidebar = document.querySelector('[data-sidebar]');
    var mobileMenuBtn = document.querySelector('[data-mobile-menu]');

    if (mobileMenuBtn && sidebar) {
      mobileMenuBtn.addEventListener('click', function () {
        sidebar.classList.toggle('is-open');
      });

      // Close sidebar when clicking outside on mobile
      document.addEventListener('click', function (e) {
        if (sidebar.classList.contains('is-open') &&
            !sidebar.contains(e.target) &&
            !mobileMenuBtn.contains(e.target)) {
          sidebar.classList.remove('is-open');
        }
      });
    }

    // Close mobile sidebar on conversation select
    global.addEventListener('tolkora:conversation-selected', function () {
      if (sidebar && sidebar.classList.contains('is-open')) {
        sidebar.classList.remove('is-open');
      }
    });
  });
}(typeof window !== 'undefined' ? window : this));

;
/* --- File: frontend/js/layout/sidebar-corrections.js --- */
/**
 * sidebar-corrections.js
 *
 * Handles toggle and reactive updates for the gentle corrections sidebar.
 */
(function (global) {
  'use strict';

  document.addEventListener('DOMContentLoaded', function () {
    var panel = document.querySelector('[data-corrections-panel]');

    if (global.TolkoraEvents) {
      global.TolkoraEvents.on('corrections:updated', function (corrections) {
        if (global.TolkoraCorrectionsView) {
          global.TolkoraCorrectionsView.render(corrections || []);
        }
      });
    }
  });
}(typeof window !== 'undefined' ? window : this));

;
/* --- File: frontend/js/layout/layout-controller.js --- */
/**
 * layout-controller.js (v2.0)
 *
 * Master layout controller for Tolkora:
 * - Desktop collapsible sidebar & corrections drawer
 * - Mobile off-canvas drawers & bottom sheet
 * - Keyboard shortcuts (Ctrl+B, Ctrl+K)
 * - Profile and settings modal management
 */
(function (global) {
  'use strict';

  document.addEventListener('DOMContentLoaded', function () {
    var shell = document.querySelector('[data-app-shell]');
    var sidebar = document.querySelector('[data-sidebar]');
    var correctionsPanel = document.querySelector('[data-corrections-panel]');
    var backdrop = document.querySelector('[data-drawer-backdrop]');

    var toggleSidebarBtn = document.querySelector('[data-toggle-sidebar]');
    var sidebarTrigger = document.querySelector('[data-sidebar-trigger]');
    var toggleCorrectionsBtn = document.querySelector('[data-toggle-corrections]');
    var closeCorrectionsBtn = document.querySelector('[data-close-corrections]');
    var newConvBtn = document.querySelector('[data-new-conversation]');
    var headerNewChatBtn = document.querySelector('[data-header-new-chat]');
    var profileBtn = document.querySelector('[data-profile-button]');
    var settingsModal = document.querySelector('[data-settings-modal]');
    var closeSettingsBtn = document.querySelector('[data-close-settings]');

    function isMobile() {
      return window.innerWidth <= 768;
    }

    function isTablet() {
      return window.innerWidth <= 1024;
    }

    // Toggle Left Sidebar (Desktop, Laptop & Mobile)
    function toggleSidebar() {
      if (isMobile()) {
        var isOpen = sidebar.classList.contains('is-open');
        if (isOpen) {
          sidebar.classList.remove('is-open');
          backdrop.classList.remove('is-active');
        } else {
          sidebar.classList.add('is-open');
          correctionsPanel.classList.remove('is-open');
          backdrop.classList.add('is-active');
        }
      } else {
        shell.classList.toggle('sidebar-collapsed');
      }
    }

    function closeSidebar() {
      if (isMobile()) {
        sidebar.classList.remove('is-open');
        backdrop.classList.remove('is-active');
      } else {
        shell.classList.add('sidebar-collapsed');
      }
    }

    function openSidebar() {
      if (isMobile()) {
        sidebar.classList.add('is-open');
        correctionsPanel.classList.remove('is-open');
        backdrop.classList.add('is-active');
      } else {
        shell.classList.remove('sidebar-collapsed');
      }
    }

    // Toggle Right Corrections Rail / Sheet
    function toggleCorrections() {
      if (isTablet()) {
        var isOpen = correctionsPanel.classList.contains('is-open');
        if (isOpen) {
          correctionsPanel.classList.remove('is-open');
          backdrop.classList.remove('is-active');
        } else {
          correctionsPanel.classList.add('is-open');
          sidebar.classList.remove('is-open');
          backdrop.classList.add('is-active');
        }
      } else {
        shell.classList.toggle('corrections-collapsed');
      }
    }

    function closeCorrections() {
      if (isTablet()) {
        correctionsPanel.classList.remove('is-open');
        backdrop.classList.remove('is-active');
      } else {
        shell.classList.add('corrections-collapsed');
      }
    }

    function closeAllDrawers() {
      if (sidebar) sidebar.classList.remove('is-open');
      if (correctionsPanel) correctionsPanel.classList.remove('is-open');
      if (backdrop) backdrop.classList.remove('is-active');
    }

    if (toggleSidebarBtn) toggleSidebarBtn.addEventListener('click', closeSidebar);
    if (sidebarTrigger) sidebarTrigger.addEventListener('click', toggleSidebar);
    if (toggleCorrectionsBtn) toggleCorrectionsBtn.addEventListener('click', toggleCorrections);
    if (closeCorrectionsBtn) closeCorrectionsBtn.addEventListener('click', closeCorrections);
    if (backdrop) backdrop.addEventListener('click', closeAllDrawers);

    // Profile info population
    function updateProfile(user) {
      if (!user) return;
      var nameEl = document.querySelector('[data-profile-name]');
      var avatarEl = document.querySelector('[data-profile-avatar]');
      var emailEl = document.querySelector('[data-profile-email]');
      if (nameEl) nameEl.textContent = user.name || user.email;
      if (avatarEl) {
        var rawName = (user.name || user.email || '?').trim();
        var initials = rawName.charAt(0).toUpperCase();
        if (rawName.indexOf(' ') !== -1) {
          var parts = rawName.split(/\s+/);
          if (parts[0] && parts[1]) {
            initials = (parts[0].charAt(0) + parts[1].charAt(0)).toUpperCase();
          }
        }
        avatarEl.textContent = initials;
        // Show the Google profile photo when the account has one (falls back to initials)
        var pic = user.picture_url || user.picture;
        if (typeof pic === 'string' && /^https:\/\//i.test(pic)) {
          var img = document.createElement('img');
          img.alt = '';
          img.referrerPolicy = 'no-referrer';
          img.src = pic;
          img.onerror = function () { img.remove(); };
          img.onload = function () { avatarEl.textContent = ''; avatarEl.appendChild(img); };
        }
      }
      if (emailEl && user.email) emailEl.textContent = user.email;
    }

    var cachedUser = global.TolkoraStorage && global.TolkoraStorage.get('user');
    if (cachedUser) updateProfile(cachedUser);

    document.addEventListener('tolkora:ready', function () {
      var user = global.TolkoraState && global.TolkoraState.get('user');
      if (user) {
        updateProfile(user);
        if (global.TolkoraStorage) global.TolkoraStorage.set('user', user);
      }
    });

    // New conversation trigger
    function startNewConversation() {
      if (global.TolkoraState) {
        global.TolkoraState.set('activeConversation', null);
        global.TolkoraState.set('messages', []);
        global.TolkoraState.set('corrections', []);
      }
      var titleEl = document.querySelector('[data-chat-title]');
      var emptyEl = document.querySelector('[data-empty-state]');
      var listEl = document.querySelector('[data-message-list]');
      var corrListEl = document.querySelector('[data-correction-list]');
      var corrCountEl = document.querySelector('[data-correction-count]');
      var headCorrCountEl = document.querySelector('[data-header-correction-count]');

      if (titleEl) titleEl.textContent = 'Where would you like to speak today?';
      if (emptyEl) emptyEl.hidden = false;
      if (listEl) listEl.textContent = '';
      if (corrListEl) {
        corrListEl.innerHTML = '<div class="correction-empty"><span class="icon">✦</span><strong>Gentle Guidance</strong><p>Your spoken practice is active. When grammar or pronunciation nuances can sound more natural, subtle tips will appear here.</p></div>';
      }
      if (corrCountEl) corrCountEl.textContent = '0';
      if (headCorrCountEl) headCorrCountEl.textContent = '0';
      if (isMobile()) closeAllDrawers();
    }

    if (newConvBtn) {
      newConvBtn.addEventListener('click', startNewConversation);
    }
    if (headerNewChatBtn) {
      headerNewChatBtn.addEventListener('click', startNewConversation);
    }

    // Settings Modal
    if (profileBtn && settingsModal) {
      profileBtn.addEventListener('click', function () {
        settingsModal.hidden = false;
      });
    }

    if (closeSettingsBtn && settingsModal) {
      closeSettingsBtn.addEventListener('click', function () {
        settingsModal.hidden = true;
      });
    }

    // Keyboard Shortcuts (Ctrl+B, Ctrl+K)
    document.addEventListener('keydown', function (e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        toggleSidebar();
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (newConvBtn) newConvBtn.click();
      }
    });

    // Close mobile drawers on window resize if expanded
    window.addEventListener('resize', function () {
      if (!isMobile() && sidebar && sidebar.classList.contains('is-open')) {
        closeAllDrawers();
      }
    });
  });
}(typeof window !== 'undefined' ? window : this));

;
/* --- File: frontend/js/settings/theme.js --- */
(function () {
  'use strict';
  var select = document.querySelector('[data-theme-select]');
  function apply(theme) { document.documentElement.dataset.theme = theme; if (select) select.value = theme; }
  apply(window.TolkoraStorage.get('theme', 'dark'));
  window.TolkoraTheme = { apply: apply };
}());

;
/* --- File: frontend/js/settings/settings-modal.js --- */
(function () {
  'use strict';
  var modal = document.querySelector('[data-settings-modal]');
  function close() { modal.hidden = true; }
  document.querySelector('[data-profile-button]').addEventListener('click', function () { modal.hidden = false; });
  document.querySelector('[data-close-settings]').addEventListener('click', close);
  modal.addEventListener('click', function (event) { if (event.target === modal) close(); });
  document.querySelector('[data-save-settings]').addEventListener('click', function () {
    var theme = document.querySelector('[data-theme-select]').value;
    window.TolkoraStorage.set('theme', theme);
    window.TolkoraTheme.apply(theme);
    close();
  });
  document.querySelector('[data-delete-account]').addEventListener('click', function () {
    if (!window.confirm('Delete your account and all practice data? This cannot be undone.')) return;
    window.TolkoraApi.csrf().then(function () { return window.TolkoraApi.delete('/account'); }).then(function () { window.location.replace('login.html'); }).catch(function () { window.alert('Account deletion failed. Please try again.'); });
  });
}());

;
/* --- File: frontend/js/usage/usage-meter.js --- */
(function () {
  'use strict';
  // Voice-practice allowance of the current period (real data from GET /usage).
  document.addEventListener('tolkora:ready', function () {
    var label = document.querySelector('[data-usage-label]');
    var bar = document.querySelector('[data-usage-bar]');
    var copy = document.querySelector('[data-usage-copy]');

    function fmt(seconds) {
      var mins = Math.floor(seconds / 60);
      if (mins >= 60) {
        var h = Math.floor(mins / 60), m = mins % 60;
        return h + ' h' + (m ? ' ' + m + ' min' : '');
      }
      return mins + ' min';
    }
    function fmtDate(iso) {
      var d = new Date(iso + 'T00:00:00');
      return isNaN(d) ? '' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    }
    function setUsage(percent, text) {
      if (label) label.textContent = percent === null ? '\u2014' : percent + '%';
      if (bar) bar.style.width = (percent === null ? 0 : percent) + '%';
      if (copy) copy.textContent = text;
    }

    if (window.location.search.indexOf('preview=1') !== -1 || !window.TolkoraApi) {
      setUsage(null, 'Usage unavailable in preview');
      return;
    }

    function refresh() {
      window.TolkoraApi.get('/usage').then(function (usage) {
        var allowance = Number(usage.allowance_seconds);
        var remaining = Number(usage.remaining_seconds);
        if (!allowance) allowance = Number(usage.remaining_seconds) || 1;
        var percent = Math.min(100, Math.max(0, Math.round(remaining / allowance * 100)));
        var reset = usage.reset_date ? ' \u00b7 renews ' + fmtDate(usage.reset_date) : '';
        setUsage(percent, fmt(remaining) + ' left' + reset);
      }).catch(function () {
        setUsage(null, 'Could not load usage');
      });
    }
    refresh();
    window.TolkoraUsageMeter = { refresh: refresh };
  });
}());

/* --- File: frontend/js/voice/fallback-tts.js --- */
/**
 * fallback-tts.js
 *
 * Browser-native Text-to-Speech using the Web Speech API (SpeechSynthesis).
 * This is the PRIMARY "mouth" of Tolkora — no API key required.
 *
 * Responsibilities:
 *  - Speak text using a chosen browser voice (English preferred).
 *  - Expose a simple interface: speak(text), stop(), getVoices(), setVoice(voiceURI).
 *  - Queue utterances so they play in order without overlap.
 *  - Emit events on the global event bus: tts:start, tts:end, tts:error.
 *
 * Usage:
 *   window.TolkoraTTS.speak("Hello! How are you today?");
 *   window.TolkoraTTS.stop();
 *   window.TolkoraTTS.getVoices();          // returns array of SpeechSynthesisVoice
 *   window.TolkoraTTS.setVoice(voiceURI);  // pick a voice by its URI string
 */

(function (global) {
  'use strict';

  // ── Guard: browser must support SpeechSynthesis ──────────────────────────
  if (!global.speechSynthesis) {
    console.warn('[TolkoraTTS] SpeechSynthesis not supported in this browser.');
    global.TolkoraTTS = {
      speak: function () {},
      stop:  function () {},
      getVoices: function () { return []; },
      setVoice:  function () {},
      supported: false,
    };
    return;
  }

  // ── Internal state ────────────────────────────────────────────────────────
  var synth         = global.speechSynthesis;
  var selectedVoice = null;   // SpeechSynthesisVoice object
  var queue         = [];     // Array<string> — pending utterances
  var speaking      = false;

  // Preferred voice language tag (en-* first, then any English)
  var PREFERRED_LANG = 'en';

  // ── Event bus helper (uses global EventBus if present, else console) ──────
  function emit(name, detail) {
    if (global.TolkoraEvents && typeof global.TolkoraEvents.emit === 'function') {
      global.TolkoraEvents.emit(name, detail || {});
    }
    global.dispatchEvent(new CustomEvent(name, { detail: detail || {} }));
  }

  // ── Voice loading ─────────────────────────────────────────────────────────
  /**
   * Returns all available voices. May be empty on first call (async loading).
   * Listen to the 'voiceschanged' event for updates.
   */
  function getVoices() {
    return synth.getVoices();
  }

  /**
   * Pick the best English voice automatically, or fall back to the first
   * available voice.
   */
  function pickBestVoice() {
    var voices = getVoices();
    if (!voices.length) return null;

    // 1. en-US, en-GB, en-AU … exact lang match, prefer local/native
    var enLocal = voices.filter(function (v) {
      return v.lang.toLowerCase().startsWith(PREFERRED_LANG) && v.localService;
    });
    if (enLocal.length) return enLocal[0];

    // 2. Any en-* voice (remote/online)
    var enAny = voices.filter(function (v) {
      return v.lang.toLowerCase().startsWith(PREFERRED_LANG);
    });
    if (enAny.length) return enAny[0];

    // 3. Fall back to first available
    return voices[0];
  }

  /**
   * Set a specific voice by its voiceURI string.
   * Pass null to restore auto-selection.
   */
  function setVoice(voiceURI) {
    if (!voiceURI) {
      selectedVoice = null;
      return;
    }
    var match = getVoices().filter(function (v) { return v.voiceURI === voiceURI; });
    selectedVoice = match.length ? match[0] : null;
    if (!selectedVoice) {
      console.warn('[TolkoraTTS] Voice not found:', voiceURI);
    }
  }

  // Voices load asynchronously in some browsers — keep trying
  synth.addEventListener('voiceschanged', function () {
    if (!selectedVoice) {
      selectedVoice = pickBestVoice();
    }
  });
  // Kick off initial pick (Chrome fires 'voiceschanged' once synchronously)
  selectedVoice = pickBestVoice();

  // ── Queue processing ──────────────────────────────────────────────────────
  function processQueue() {
    if (speaking || !queue.length) return;

    var text = queue.shift();
    var utt  = new SpeechSynthesisUtterance(text);

    // Apply voice (auto-pick if none chosen)
    utt.voice = selectedVoice || pickBestVoice();
    utt.lang  = (utt.voice && utt.voice.lang) ? utt.voice.lang : 'en-US';

    // Natural-sounding settings
    utt.rate   = 1.0;   // normal speed
    utt.pitch  = 1.0;   // normal pitch
    utt.volume = 1.0;

    utt.onstart = function () {
      speaking = true;
      emit('tts:start', { text: text });
    };

    utt.onend = function () {
      speaking = false;
      emit('tts:end', { text: text });
      processQueue();   // speak next item in queue
    };

    utt.onerror = function (e) {
      speaking = false;
      // 'interrupted' is not a real error — it means stop() was called
      if (e.error !== 'interrupted' && e.error !== 'canceled') {
        console.error('[TolkoraTTS] SpeechSynthesis error:', e.error);
        emit('tts:error', { error: e.error, text: text });
      }
      processQueue();
    };

    synth.speak(utt);
  }

  // ── Public API ────────────────────────────────────────────────────────────
  /**
   * Speak a string of text. If the TTS is already speaking, the text is
   * queued and played in order.
   * @param {string} text
   */
  function speak(text) {
    if (!text || typeof text !== 'string' || !text.trim()) return;
    queue.push(text.trim());
    processQueue();
  }

  /**
   * Stop current speech and clear the queue.
   */
  function stop() {
    queue    = [];
    speaking = false;
    synth.cancel();     // cancels current utterance immediately
    emit('tts:end', { stopped: true });
  }

  // ── Expose globally ───────────────────────────────────────────────────────
  global.TolkoraTTS = {
    speak:     speak,
    stop:      stop,
    getVoices: getVoices,
    setVoice:  setVoice,
    supported: true,
  };

}(window));

;
/* --- File: frontend/js/voice/audio-player.js --- */
/**
 * audio-player.js
 *
 * Audio playback coordinator for voice responses and sound cues.
 */
(function (global) {
  'use strict';

  var AudioPlayer = {
    /**
     * Speak text using available TTS engine.
     * @param {string} text
     */
    playText: function (text) {
      if (global.TolkoraTTS) {
        global.TolkoraTTS.speak(text);
      }
    },

    /**
     * Stop all audio.
     */
    stop: function () {
      if (global.TolkoraTTS) global.TolkoraTTS.stop();
    }
  };

  global.TolkoraAudioPlayer = AudioPlayer;
}(typeof window !== 'undefined' ? window : this));

;
/* --- File: frontend/js/voice/gemini-live-client.js --- */
/**
 * gemini-live-client.js
 *
 * The "Ear": streams mic PCM to Gemini Live (transcription model) over WebSocket,
 * using the short-lived ephemeral token minted by the backend (/api/v1/calls/start).
 * Emits 'live:heard' { text } for each piece of transcribed user speech.
 */
(function (global) {
  'use strict';

  var ws = null;
  var isConnected = false;
  var LIVE_MODEL = 'models/gemini-3.5-transcribe-live';

  var GeminiLiveClient = {
    connect: function (token) {
      if (ws) { this.disconnect(); }
      var self = this;
      return new Promise(function (resolve, reject) {
        var ready = false;
        try {
          var tokenParam = token.indexOf('auth_tokens/') === 0 ? token.replace('auth_tokens/', '') : token;
          var url = 'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained?access_token=' + encodeURIComponent(tokenParam);
          ws = new WebSocket(url);
          ws.binaryType = 'blob';

          ws.onopen = function () {
            ws.send(JSON.stringify({
              setup: {
                model: LIVE_MODEL,
                generationConfig: { responseModalities: ['TEXT'] },
                inputAudioTranscription: {}
              }
            }));
          };

          ws.onmessage = function (event) {
            var read = (typeof event.data === 'string') ? Promise.resolve(event.data) : event.data.text();
            read.then(function (raw) {
              var data = JSON.parse(raw);
              if (data.setupComplete !== undefined && !ready) {
                ready = true;
                isConnected = true;
                if (global.TolkoraEvents) global.TolkoraEvents.emit('live:connected');
                resolve();
                return;
              }
              self.handleMessage(data);
            }).catch(function (err) {
              console.warn('[GeminiLive] Bad frame:', err);
            });
          };

          ws.onerror = function (error) {
            console.error('[GeminiLive] WebSocket error:', error);
            if (!ready) reject(new Error('Gemini Live connection failed'));
          };

          ws.onclose = function (event) {
            isConnected = false;
            console.debug('[GeminiLive] closed:', event.code, event.reason);
            if (!ready) reject(new Error('Gemini Live closed: ' + (event.reason || event.code)));
            if (global.TolkoraEvents) global.TolkoraEvents.emit('live:closed', { code: event.code, reason: event.reason });
          };
        } catch (e) {
          reject(e);
        }
      });
    },

    handleMessage: function (data) {
      var sc = data && data.serverContent;
      if (!sc) return;
      if (sc.inputTranscription && sc.inputTranscription.text && global.TolkoraEvents) {
        global.TolkoraEvents.emit('live:heard', { text: sc.inputTranscription.text });
      }
    },

    sendAudio: function (pcmChunk) {
      if (!ws || ws.readyState !== WebSocket.OPEN || !isConnected) return;
      var bytes = new Uint8Array(pcmChunk.buffer, pcmChunk.byteOffset, pcmChunk.byteLength);
      var binary = '';
      for (var i = 0; i < bytes.byteLength; i++) { binary += String.fromCharCode(bytes[i]); }
      ws.send(JSON.stringify({ realtimeInput: { audio: { data: btoa(binary), mimeType: 'audio/pcm;rate=16000' } } }));
    },

    disconnect: function () {
      isConnected = false;
      if (ws) {
        try { ws.close(); } catch (e) { /* ignore */ }
        ws = null;
      }
    },

    isConnected: function () {
      return isConnected && ws && ws.readyState === WebSocket.OPEN;
    }
  };

  global.TolkoraGeminiLive = GeminiLiveClient;
}(typeof window !== 'undefined' ? window : this));

;
/* --- File: frontend/js/voice/mic-capture.js --- */
/**
 * mic-capture.js
 *
 * Handles WebRTC getUserMedia, AudioContext setup, and streaming PCM audio
 * to Gemini Live via PCM AudioWorklet or ScriptProcessor fallback.
 */
(function (global) {
  'use strict';

  var audioContext = null;
  var mediaStream = null;
  var workletNode = null;
  var sourceNode = null;
  var isCapturing = false;

  var MicCapture = {
    /**
     * Start capturing audio from user's microphone.
     * @param {Function} onPcmData Callback called with Int16Array PCM chunk
     * @returns {Promise<void>}
     */
    start: function (onPcmData) {
      if (isCapturing) return Promise.resolve();

      var constraints = {
        audio: {
          channelCount: 1,
          sampleRate: 16000,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        }
      };

      return navigator.mediaDevices.getUserMedia(constraints).then(function (stream) {
        mediaStream = stream;
        var AudioCtx = global.AudioContext || global.webkitAudioContext;
        audioContext = new AudioCtx({ sampleRate: 16000 });

        return audioContext.audioWorklet.addModule('js/voice/pcm-worklet.js').then(function () {
          sourceNode = audioContext.createMediaStreamSource(stream);
          workletNode = new AudioWorkletNode(audioContext, 'pcm-processor');

          workletNode.port.onmessage = function (event) {
            if (isCapturing && typeof onPcmData === 'function') {
              onPcmData(event.data);
            }
            if (global.TolkoraEvents) {
              global.TolkoraEvents.emit('mic:data', event.data);
            }
          };

          sourceNode.connect(workletNode);
          workletNode.connect(audioContext.destination);
          isCapturing = true;

          if (global.TolkoraEvents) {
            global.TolkoraEvents.emit('mic:started');
          }
        }).catch(function (workletErr) {
          console.warn('[MicCapture] Worklet failed, using fallback script processor:', workletErr);
          // Fallback using ScriptProcessorNode if AudioWorklet fails
          sourceNode = audioContext.createMediaStreamSource(stream);
          var scriptNode = audioContext.createScriptProcessor(2048, 1, 1);
          scriptNode.onaudioprocess = function (e) {
            if (!isCapturing) return;
            var input = e.inputBuffer.getChannelData(0);
            var pcm = new Int16Array(input.length);
            for (var i = 0; i < input.length; i++) {
              var s = Math.max(-1, Math.min(1, input[i]));
              pcm[i] = s < 0 ? s * 0x8000 : s * 0x7FFF;
            }
            if (typeof onPcmData === 'function') onPcmData(pcm);
            if (global.TolkoraEvents) global.TolkoraEvents.emit('mic:data', pcm);
          };
          sourceNode.connect(scriptNode);
          scriptNode.connect(audioContext.destination);
          workletNode = scriptNode;
          isCapturing = true;
          if (global.TolkoraEvents) global.TolkoraEvents.emit('mic:started');
        });
      });
    },

    /**
     * Stop capturing audio and close tracks.
     */
    stop: function () {
      isCapturing = false;
      if (sourceNode) {
        try { sourceNode.disconnect(); } catch (e) {}
        sourceNode = null;
      }
      if (workletNode) {
        try { workletNode.disconnect(); } catch (e) {}
        workletNode = null;
      }
      if (mediaStream) {
        mediaStream.getTracks().forEach(function (t) { t.stop(); });
        mediaStream = null;
      }
      if (audioContext && audioContext.state !== 'closed') {
        audioContext.close().catch(function () {});
        audioContext = null;
      }
      if (global.TolkoraEvents) {
        global.TolkoraEvents.emit('mic:stopped');
      }
    },

    isCapturing: function () {
      return isCapturing;
    }
  };

  global.TolkoraMicCapture = MicCapture;
}(typeof window !== 'undefined' ? window : this));

;
/* --- File: frontend/js/voice/call-timer.js --- */
/**
 * call-timer.js
 *
 * Keeps track of call duration and remaining quota countdown.
 */
(function (global) {
  'use strict';

  var intervalId = null;
  var elapsedSeconds = 0;
  var timerEl = null;

  function updateDisplay() {
    if (!timerEl) timerEl = document.querySelector('[data-call-timer]');
    if (timerEl && global.TolkoraFormat) {
      timerEl.textContent = global.TolkoraFormat.duration(elapsedSeconds);
    }
  }

  var CallTimer = {
    start: function () {
      this.stop();
      elapsedSeconds = 0;
      updateDisplay();

      intervalId = setInterval(function () {
        elapsedSeconds++;
        updateDisplay();
        if (global.TolkoraEvents) {
          global.TolkoraEvents.emit('call:timer:tick', { elapsed: elapsedSeconds });
        }
      }, 1000);
    },

    stop: function () {
      if (intervalId) {
        clearInterval(intervalId);
        intervalId = null;
      }
      return elapsedSeconds;
    },

    getElapsed: function () {
      return elapsedSeconds;
    }
  };

  global.TolkoraCallTimer = CallTimer;
}(typeof window !== 'undefined' ? window : this));

;
/* --- File: frontend/js/voice/session-reconnect.js --- */
/**
 * session-reconnect.js
 *
 * Keeps the Gemini Live voice session alive by renewing the ephemeral token
 * before it expires (~10 minutes is Gemini Live's hard session limit).
 *
 * WHY THIS EXISTS:
 *   Gemini Live WebSocket sessions are hard-capped at ~10 minutes.
 *   After that, the connection drops regardless of activity.
 *   To give the student an uninterrupted conversation, we:
 *     1. Warn the backend 60 s before expiry → backend issues a fresh token
 *        (POST /calls/{id}/renew) and reserves the next quota segment.
 *     2. Transparently reconnect the GeminiLiveClient with the new token.
 *   From the student's perspective the call never stops.
 *
 * Usage:
 *   TolkoraSessionReconnect.start(callId, tokenExpiresAt, onNewToken);
 *   TolkoraSessionReconnect.stop();
 *
 * onNewToken(newToken) is called by this module when a fresh token arrives.
 * The caller (call-controller.js) uses it to reconnect GeminiLiveClient.
 */

(function (global) {
  'use strict';

  var _timer      = null;   // setInterval handle
  var _callId     = null;
  var _onNewToken = null;

  // How many seconds before expiry we request a new token
  var RENEW_BEFORE_EXPIRY_S = 60;

  // ── Event bus helper ──────────────────────────────────────────────────────
  function emit(name, detail) {
    global.dispatchEvent(new CustomEvent(name, { detail: detail || {} }));
    if (global.TolkoraEvents && typeof global.TolkoraEvents.emit === 'function') {
      global.TolkoraEvents.emit(name, detail || {});
    }
  }

  // ── Token renewal ─────────────────────────────────────────────────────────
  function renewToken() {
    if (!_callId) return;

    // Backend endpoint: POST /calls/{id}/renew
    // Requires a CSRF token and a unique Idempotency-Key.
    var idempotencyKey = 'renew-' + _callId + '-' + Date.now();
    var config = window.TOLKORA_CONFIG || {};
    var apiBase = config.apiBase || '/api/v1';

    global.TolkoraApi.csrf()
      .then(function (csrf) {
        return fetch(apiBase + '/calls/' + _callId + '/renew', {
          method:  'POST',
          headers: {
            'Content-Type':    'application/json',
            'X-CSRF-Token':    csrf,
            'Idempotency-Key': idempotencyKey,
          },
          body: JSON.stringify({}),
          credentials: 'same-origin',
        });
      })
      .then(function (res) {
        if (!res.ok) {
          return res.json().then(function (body) {
            throw new Error(body.error ? body.error.code : 'renew_failed');
          });
        }
        return res.json();
      })
      .then(function (body) {
        if (!body.ok || !body.data || !body.data.token) {
          throw new Error('renew_bad_response');
        }

        var newToken     = body.data.token;
        var newExpiresAt = body.data.expires_at; // ISO-8601 string from backend

        emit('session:token_renewed', { callId: _callId, expiresAt: newExpiresAt });

        // Schedule the NEXT renewal for the new token
        scheduleNextRenewal(newExpiresAt);

        // Notify call-controller to reconnect Gemini Live with the new token
        if (typeof _onNewToken === 'function') {
          _onNewToken(newToken, newExpiresAt);
        }
      })
      .catch(function (err) {
        console.error('[SessionReconnect] Token renewal failed:', err.message);
        emit('session:renew_failed', { callId: _callId, error: err.message });
        // Quota / auth errors will not fix themselves: stop retrying
        if (err.message === 'QUOTA_EXCEEDED' || err.message === 'UNAUTHENTICATED') { return; }
        // Retry in 15 s — maybe a transient network error
        _timer = setTimeout(renewToken, 15 * 1000);
      });
  }

  // ── Scheduling ────────────────────────────────────────────────────────────
  /**
   * Schedule the next renewal so it fires RENEW_BEFORE_EXPIRY_S seconds
   * before the token expires.
   * @param {string} expiresAt - ISO-8601 timestamp from backend
   */
  function scheduleNextRenewal(expiresAt) {
    clearTimeout(_timer);

    var expiresMs = new Date(expiresAt).getTime();
    var nowMs     = Date.now();
    var delayMs   = expiresMs - nowMs - (RENEW_BEFORE_EXPIRY_S * 1000);

    if (delayMs < 5000) {
      // Less than 5 s until renewal time — act immediately
      delayMs = 1000;
    }

    console.debug(
      '[SessionReconnect] Next token renewal in',
      Math.round(delayMs / 1000), 's'
    );

    _timer = setTimeout(renewToken, delayMs);
  }

  // ── Public API ────────────────────────────────────────────────────────────
  /**
   * Start watching the session and auto-renewing before expiry.
   *
   * @param {string}   callId       - The call session ID (from /calls/start response)
   * @param {string}   expiresAt    - ISO-8601 token expiry time (from /calls/start)
   * @param {function} onNewToken   - Called with (newToken, newExpiresAt) on each renewal
   */
  function start(callId, expiresAt, onNewToken) {
    stop();   // clear any previous session watcher

    _callId     = callId;
    _onNewToken = onNewToken;

    scheduleNextRenewal(expiresAt);
    emit('session:reconnect_started', { callId: callId });
  }

  /**
   * Stop watching. Call this when the user ends the call.
   */
  function stop() {
    clearTimeout(_timer);
    _timer      = null;
    _callId     = null;
    _onNewToken = null;
  }

  // ── Expose globally ───────────────────────────────────────────────────────
  global.TolkoraSessionReconnect = {
    start: start,
    stop:  stop,
  };

}(window));

;
/* --- File: frontend/js/voice/interruption-handler.js --- */
/**
 * interruption-handler.js
 *
 * Stops AI speech immediately if the student starts talking while the AI is speaking.
 */
(function (global) {
  'use strict';

  var isAiSpeaking = false;
  var loudFrames = 0;

  if (global.TolkoraEvents) {
    global.TolkoraEvents.on('tts:start', function () {
      isAiSpeaking = true;
    });

    global.TolkoraEvents.on('tts:end', function () {
      isAiSpeaking = false;
    });

    // When mic picks up user voice while AI is speaking
    global.TolkoraEvents.on('mic:data', function (pcmData) {
      if (!isAiSpeaking || !pcmData) return;

      // Check simple audio energy threshold to detect user speaking
      var sum = 0;
      var sampleStep = 8;
      for (var i = 0; i < pcmData.length; i += sampleStep) {
        sum += Math.abs(pcmData[i]);
      }
      var avgEnergy = sum / (pcmData.length / sampleStep);

      // Loud, SUSTAINED speech only (a breath or a click must not cut the tutor off)
      if (avgEnergy > 5000) { loudFrames++; } else { loudFrames = 0; }
      if (loudFrames >= 6) {
        loudFrames = 0;
        console.debug('[Interruption] User interrupted AI speech. Stopping TTS.');
        if (global.TolkoraTTS) {
          global.TolkoraTTS.stop();
        }
        isAiSpeaking = false;
        global.TolkoraEvents.emit('interruption:detected');
      }
    });
  }

  global.TolkoraInterruption = {
    isAiSpeaking: function () { return isAiSpeaking; }
  };
}(typeof window !== 'undefined' ? window : this));

;
/* --- File: frontend/js/voice/brain-client.js --- */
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

;
/* --- File: frontend/js/voice/call-controller.js --- */
/**
 * call-controller.js (v2.0)
 *
 * 🎛️ Master Voice Call Coordinator:
 * Orchestrates mic capture, Gemini Live (ear), Flash-Lite (brain), Browser TTS (mouth),
 * full-screen acoustic soundstage overlay, and live voice practice session.
 */
(function (global) {
  'use strict';

  var currentCallId = null;
  var isCallActive = false;
  var isMuted = false;
  var callButton = null;
  var headerCallButton = null;
  var callPanel = null;
  var muteButton = null;
  var endButton = null;
  var statusText = null;

  function initElements() {
    callButton = document.querySelector('[data-voice-button]');
    headerCallButton = document.querySelector('[data-header-voice-btn]');
    callPanel = document.querySelector('[data-call-panel]');
    muteButton = document.querySelector('[data-call-mute]');
    endButton = document.querySelector('[data-call-end]');
    statusText = document.querySelector('[data-call-status]');
  }

  function updateButtonState(active, loading) {
    initElements();

    var buttons = [callButton, headerCallButton].filter(Boolean);

    buttons.forEach(function (btn) {
      if (loading) {
        btn.disabled = true;
        btn.classList.add('is-connecting');
      } else if (active) {
        btn.disabled = false;
        btn.classList.add('is-active');
        btn.classList.remove('is-connecting');
      } else {
        btn.disabled = false;
        btn.classList.remove('is-active', 'is-connecting');
      }
    });

    if (callPanel) {
      if (active) {
        callPanel.hidden = false;
      } else {
        callPanel.hidden = true;
      }
    }
  }

  var localSpeechRec = null;
  var isTtsSpeaking = false;
  var speechSilenceTimer = null;
  var ttsGuardTimer = null;
  var liveMode = false;
  var liveHeard = '';
  var liveTimer = null;
  var thinking = false;   // brain is working on a reply
  var busyUntil = 0;      // ignore the ear until this time (echo tail / late transcripts)
  var NOISE = /^(you|uh|um|hmm|mm|mhm|ah|oh|thanks for watching|thank you for watching)[.!?\s]*$/i;

  // Gemini Live ear: collect transcribed words, send the phrase after a short pause
  global.addEventListener('tts:end', function () {
    if (!liveMode || !isTtsSpeaking) return;
    if (ttsGuardTimer) { clearTimeout(ttsGuardTimer); ttsGuardTimer = null; }
    isTtsSpeaking = false;
    liveHeard = '';
    if (liveTimer) { clearTimeout(liveTimer); liveTimer = null; }
    busyUntil = Date.now() + 1500;
    if (statusText && isCallActive) statusText.textContent = 'Listening to your voice… speak in English!';
  });
  if (global.TolkoraEvents) {
    global.TolkoraEvents.on('live:heard', function (d) {
      if (!liveMode || !isCallActive || !d || !d.text) return;
      if (isTtsSpeaking || thinking || Date.now() < busyUntil) { liveHeard = ''; return; } // said while the tutor was busy: drop it
      liveHeard += d.text;
      var shown = liveHeard.trim();
      if (statusText) statusText.textContent = 'Heard: "' + (shown.length > 35 ? '…' + shown.slice(-32) : shown) + '"';
      if (liveTimer) clearTimeout(liveTimer);
      liveTimer = setTimeout(function () {
        var phrase = liveHeard.trim();
        liveHeard = '';
        if (isTtsSpeaking || thinking || Date.now() < busyUntil) return;
        if (phrase.replace(/[^A-Za-z]/g, '').length < 3 || NOISE.test(phrase)) return; // breath / noise / hallucination
        if (phrase) handleUserSpokenPhrase(phrase);
      }, 500);
    });
  }
  var accumulatedSpeech = '';

  function speakReplyAndResume(text) {
    if (!text || !isCallActive) return;
    liveHeard = ''; if (liveTimer) { clearTimeout(liveTimer); liveTimer = null; }
    isTtsSpeaking = true;
    if (statusText) statusText.textContent = 'Tolkora is speaking…';

    // Temporarily stop listening while TTS is speaking so it doesn't hear itself
    if (localSpeechRec) {
      try { localSpeechRec.stop(); } catch (e) {}
    }

    if (global.TolkoraTTS && global.TolkoraTTS.speak) {
      global.TolkoraTTS.speak(text);
    }
    if (ttsGuardTimer) clearTimeout(ttsGuardTimer);
    ttsGuardTimer = setTimeout(function () {
      if (isTtsSpeaking && isCallActive) { global.dispatchEvent(new CustomEvent('tts:end')); }
    }, 5000 + text.length * 120);
  }

  function handleUserSpokenPhrase(phrase) {
    var cleanPhrase = phrase.trim();
    if (!cleanPhrase || !isCallActive || isTtsSpeaking) return;
    thinking = true; liveHeard = '';

    if (statusText) {
      statusText.textContent = 'Thinking… "' + (cleanPhrase.length > 30 ? cleanPhrase.slice(0, 27) + '…' : cleanPhrase) + '"';
    }

    if (global.TolkoraBrain && global.TolkoraBrain.processSpeech) {
      var active = global.TolkoraState && global.TolkoraState.get('activeConversation');
      var convId = active ? active.public_id : 'live';
      global.TolkoraBrain.processSpeech(convId, cleanPhrase).then(function (reply) {
        thinking = false;
        if (reply && isCallActive) {
          speakReplyAndResume(reply);
        }
      }).catch(function (err) {
        console.warn('[CallController] Speech process error:', err);
        thinking = false; busyUntil = Date.now() + 1000;
        if (statusText && isCallActive) {
          statusText.textContent = 'Listening to your voice… speak in English!';
        }
      });
    }
  }

  function startLocalVoiceRecognition() {
    isTtsSpeaking = false;
    accumulatedSpeech = '';

    // First, request microphone access via getUserMedia to ensure permission is granted
    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
        // Keep track of stream to stop when call ends
        window.__callMicStream = stream;
      }).catch(function (micErr) {
        console.warn('[CallController] Mic permission prompt:', micErr);
      });
    }

    // Greet the student immediately
    setTimeout(function () {
      if (isCallActive) {
        speakReplyAndResume("Hello! I am your Tolkora English tutor. I can hear you clearly. How are you doing today?");
      }
    }, 400);

    if (!('webkitSpeechRecognition' in window || 'SpeechRecognition' in window)) {
      if (statusText) statusText.textContent = 'Voice recognition not supported in this browser.';
      return;
    }

    var SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    localSpeechRec = new SpeechRec();
    localSpeechRec.continuous = true;
    localSpeechRec.interimResults = true; // Show words in real-time as spoken!
    localSpeechRec.lang = 'en-US';

    localSpeechRec.onstart = function () {
      if (statusText && isCallActive && !isTtsSpeaking) {
        statusText.textContent = 'Listening to your voice… speak in English!';
      }
    };

    localSpeechRec.onresult = function (event) {
      if (isTtsSpeaking || !isCallActive) return;

      var interim = '';
      for (var i = event.resultIndex; i < event.results.length; ++i) {
        var text = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          accumulatedSpeech += ' ' + text;
        } else {
          interim += text;
        }
      }

      // Show live speech under the visualizer
      var currentSpeech = (accumulatedSpeech + ' ' + interim).trim();
      if (currentSpeech && statusText && !isTtsSpeaking) {
        statusText.textContent = 'Heard: "' + (currentSpeech.length > 35 ? '…' + currentSpeech.slice(-32) : currentSpeech) + '"';
      }

      // Debounce silence: When user pauses for 1.2s, send phrase to tutor!
      if (speechSilenceTimer) clearTimeout(speechSilenceTimer);
      speechSilenceTimer = setTimeout(function () {
        var toSend = (accumulatedSpeech + ' ' + interim).trim();
        accumulatedSpeech = '';
        if (toSend) {
          handleUserSpokenPhrase(toSend);
        }
      }, 500);
    };

    localSpeechRec.onerror = function (e) {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        if (statusText) statusText.textContent = 'Microphone is blocked. Allow it in the browser address bar.';
      } else if (e.error === 'network') {
        if (statusText) statusText.textContent = 'Speech service unreachable (network). Check your connection.';
      } else if (e.error !== 'no-speech' && e.error !== 'aborted' && statusText && isCallActive && !isTtsSpeaking) {
        console.warn('[CallController] SpeechRec status:', e.error);
        statusText.textContent = 'Listening to your voice… (' + e.error + ')';
      }
    };

    localSpeechRec.onend = function () {
      if (isCallActive && !isTtsSpeaking && localSpeechRec) {
        try {
          localSpeechRec.start();
        } catch (err) {}
      }
    };

    // When TTS finishes speaking, return to listening mode!
    var onTtsEnd = function () {
      if (ttsGuardTimer) { clearTimeout(ttsGuardTimer); ttsGuardTimer = null; }
      if (!isTtsSpeaking) return;
      isTtsSpeaking = false;
      accumulatedSpeech = '';
      if (isCallActive) {
        if (statusText) {
          statusText.textContent = 'Listening to your voice… speak in English!';
        }
        if (localSpeechRec) {
          try { localSpeechRec.start(); } catch (e) {}
        }
      }
    };
    global.addEventListener('tts:end', onTtsEnd);

    try {
      localSpeechRec.start();
    } catch (err) {
      console.warn('[CallController] SpeechRec start error:', err);
    }
  }

  function stopLocalVoiceRecognition() {
    if (speechSilenceTimer) clearTimeout(speechSilenceTimer);
    if (localSpeechRec) {
      try {
        localSpeechRec.stop();
      } catch (e) {}
      localSpeechRec = null;
    }
    if (window.__callMicStream) {
      try {
        window.__callMicStream.getTracks().forEach(function (t) { t.stop(); });
      } catch (e) {}
      window.__callMicStream = null;
    }
    if (global.TolkoraTTS && global.TolkoraTTS.stop) {
      global.TolkoraTTS.stop();
    }
  }

  var CallController = {
    /**
     * Start a live voice call session.
     */
    start: function () {
      if (isCallActive) return;
      initElements();
      updateButtonState(false, true);

      var isPreview = window.location.search.indexOf('preview=1') !== -1;

      // Handle Preview mode or offline preview gracefully
      if (isPreview || !global.TolkoraApi) {
        currentCallId = 'preview-call-' + Date.now();
        isCallActive = true;
        updateButtonState(true, false);
        if (global.TolkoraCallTimer) global.TolkoraCallTimer.start();
        if (statusText) statusText.textContent = 'Listening to your voice…';
        if (global.TolkoraEvents) {
          global.TolkoraEvents.emit('toast:show', { message: 'Live acoustic voice soundstage active.', type: 'success' });
        }
        return;
      }

      var idempotencyKey = (global.TolkoraUuid ? global.TolkoraUuid.generate() : String(Date.now()));

      // 1. Get CSRF token and call backend /calls/start
      var config = window.TOLKORA_CONFIG || {};
      var apiBase = config.apiBase || '/api/v1';

      global.TolkoraApi.csrf().then(function () {
        return fetch(apiBase + '/calls/start', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Idempotency-Key': idempotencyKey,
            'X-CSRF-Token': global.TolkoraApi.getCsrfToken() || ''
          },
          body: JSON.stringify({ seconds: 300 }),
          credentials: 'same-origin'
        });
      }).then(function (res) {
        if (!res.ok) {
          return res.json().then(function (body) {
            var err = new Error(body.error ? body.error.message : 'Call start failed');
            err.code = body.error ? body.error.code : 'CALL_FAILED';
            throw err;
          });
        }
        return res.json();
      }).then(function (res) {
        var callData = res.data;
        currentCallId = callData.id;
        var token = callData.token;
        var expiresAt = callData.token_expires_at;

        // 2. Connect the Ear (Gemini Live)
        var connectPromise = (global.TolkoraGeminiLive && global.TolkoraGeminiLive.connect)
          ? global.TolkoraGeminiLive.connect(token)
          : Promise.reject(new Error('Gemini Live unavailable'));

        return connectPromise.then(function () {
          // 3. Connect Mic
          if (!(global.TolkoraMicCapture && global.TolkoraMicCapture.start)) throw new Error('Mic unavailable');
          return global.TolkoraMicCapture.start(function (pcm) {
            // Do not feed the tutor's own voice back into the ear
            if (isTtsSpeaking || thinking || isMuted || Date.now() < busyUntil) return;
            global.TolkoraGeminiLive.sendAudio(pcm);
          });
        }).then(function () {
          // 4. Start auto-reconnect countdown
          if (global.TolkoraSessionReconnect) {
            global.TolkoraSessionReconnect.start(currentCallId, expiresAt, function (newToken) {
              if (liveMode && global.TolkoraGeminiLive) {
                global.TolkoraGeminiLive.connect(newToken).catch(function (e) { console.warn('[CallController] Ear reconnect failed:', e); });
              }
            });
          }

          // 5. Start Call Timer
          if (global.TolkoraCallTimer) {
            global.TolkoraCallTimer.start();
          }

          isCallActive = true;
          updateButtonState(true, false);

          liveMode = true;
          setTimeout(function () {
            if (isCallActive) {
              speakReplyAndResume("Hello! I am your Tolkora English tutor. How are you doing today?");
            }
          }, 400);

          if (global.TolkoraEvents) {
            global.TolkoraEvents.emit('call:started', { id: currentCallId });
            global.TolkoraEvents.emit('toast:show', { message: 'Voice practice connected. Start speaking!', type: 'success' });
          }
        });
      }).catch(function (err) {
        console.warn('[CallController] Live start error, falling back to browser speech recognition:', err);
        liveMode = false;
        if (global.TolkoraGeminiLive) global.TolkoraGeminiLive.disconnect();
        if (global.TolkoraMicCapture) global.TolkoraMicCapture.stop();
        // Fallback for visual QA and local speech recognition & voice tutor loop
        currentCallId = 'local-call-' + Date.now();
        isCallActive = true;
        updateButtonState(true, false);
        if (global.TolkoraCallTimer) global.TolkoraCallTimer.start();
        startLocalVoiceRecognition();
      });
    },

    /**
     * End active voice call and settle server-side usage.
     */
    end: function () {
      if (!isCallActive && !currentCallId) return;
      var callId = currentCallId;
      currentCallId = null;
      isCallActive = false;

      // 1. Stop mic and disconnect Gemini Live
      liveMode = false; liveHeard = ''; thinking = false; if (liveTimer) clearTimeout(liveTimer);
      stopLocalVoiceRecognition();
      if (global.TolkoraMicCapture) global.TolkoraMicCapture.stop();
      if (global.TolkoraGeminiLive) global.TolkoraGeminiLive.disconnect();
      if (global.TolkoraSessionReconnect) global.TolkoraSessionReconnect.stop();
      if (global.TolkoraCallTimer) global.TolkoraCallTimer.stop();
      if (global.TolkoraTTS) global.TolkoraTTS.stop();

      updateButtonState(false, false);

      // 2. Settle call on backend if available
      if (global.TolkoraApi && !callId.startsWith('preview-') && !callId.startsWith('local-')) {
        var idempotencyKey = (global.TolkoraUuid ? global.TolkoraUuid.generate() : String(Date.now()));
        var config = window.TOLKORA_CONFIG || {};
        var apiBase = config.apiBase || '/api/v1';

        global.TolkoraApi.csrf().then(function () {
          return fetch(apiBase + '/calls/' + encodeURIComponent(callId) + '/end', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Idempotency-Key': idempotencyKey,
              'X-CSRF-Token': global.TolkoraApi.getCsrfToken() || ''
            },
            body: JSON.stringify({}),
            credentials: 'same-origin'
          });
        }).catch(function (err) {
          console.warn('[CallController] End settlement error:', err);
        });
      }

      if (global.TolkoraEvents) {
        global.TolkoraEvents.emit('call:ended', { id: callId });
        global.TolkoraEvents.emit('toast:show', { message: 'Voice practice ended.', type: 'info' });
      }
      if (global.TolkoraUsageMeter && global.TolkoraUsageMeter.refresh) {
        global.TolkoraUsageMeter.refresh();
      }
    },

    toggleMute: function () {
      if (localSpeechRec) {
        try {
          if (localSpeechRec.recordingManual) {
            localSpeechRec.stop();
            localSpeechRec.recordingManual = false;
            if (muteButton) muteButton.classList.remove('is-recording');
            if (statusText) statusText.textContent = 'Processing speech…';
            return;
          } else {
            localSpeechRec.start();
            localSpeechRec.recordingManual = true;
            if (muteButton) muteButton.classList.add('is-recording');
            if (statusText) statusText.textContent = 'Listening to you… speak now!';
            return;
          }
        } catch (e) {
          try { localSpeechRec.start(); } catch (err) {}
        }
      }
      isMuted = !isMuted;
      if (muteButton) {
        muteButton.classList.toggle('is-muted', isMuted);
        muteButton.innerHTML = isMuted ? '🔇' : '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg>';
        muteButton.title = isMuted ? 'Unmute microphone' : 'Tap to speak';
      }
      if (statusText) {
        statusText.textContent = isMuted ? 'Microphone muted' : 'Listening to your voice…';
      }
    },

    isActive: function () {
      return isCallActive;
    }
  };

  document.addEventListener('DOMContentLoaded', function () {
    initElements();

    if (callButton) {
      callButton.addEventListener('click', function () {
        if (isCallActive) CallController.end();
        else CallController.start();
      });
    }

    if (headerCallButton) {
      headerCallButton.addEventListener('click', function () {
        if (isCallActive) CallController.end();
        else CallController.start();
      });
    }

    if (endButton) {
      endButton.addEventListener('click', function () {
        CallController.end();
      });
    }

    if (muteButton) {
      muteButton.addEventListener('click', function () {
        CallController.toggleMute();
      });
    }
  });

  global.TolkoraCall = CallController;
}(typeof window !== 'undefined' ? window : this));

;