(function () {
  'use strict';
  var select = document.querySelector('[data-theme-select]');
  function apply(theme) { document.documentElement.dataset.theme = theme; if (select) select.value = theme; }
  apply(window.TolkoraStorage.get('theme', 'dark'));
  window.TolkoraTheme = { apply: apply };
}());
