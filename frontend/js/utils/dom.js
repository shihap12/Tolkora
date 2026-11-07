(function () {
  'use strict';
  window.TolkoraDom = {
    one: function (selector, root) { return (root || document).querySelector(selector); },
    all: function (selector, root) { return Array.prototype.slice.call((root || document).querySelectorAll(selector)); },
    escape: function (value) { var node = document.createElement('span'); node.textContent = value == null ? '' : String(value); return node.innerHTML; },
    initials: function (name) { return String(name || '?').trim().split(/\s+/).slice(0, 2).map(function (part) { return part.charAt(0); }).join('').toUpperCase() || '?'; }
  };
}());
