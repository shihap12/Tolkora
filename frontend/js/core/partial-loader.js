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
