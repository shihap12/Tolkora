(function () {
  'use strict';

  var splash = document.querySelector('[data-splash]');
  if (!splash) return;

  window.setTimeout(function () {
    splash.classList.add('splash--exit');
  }, 2700);

  window.setTimeout(function () {
    window.location.replace('login.html');
  }, 3350);
}());
