(function () {
  'use strict';
  document.addEventListener('tolkora:ready', function () { window.TolkoraApi.get('/usage').then(function (usage) { var remaining = Number(usage.remaining_seconds || 0), allowance = Number(usage.allowance_seconds || 1), percent = Math.min(100, Math.round(remaining / allowance * 100)); document.querySelector('[data-usage-label]').textContent = percent + '%'; document.querySelector('[data-usage-bar]').style.width = percent + '%'; document.querySelector('[data-usage-copy]').textContent = Math.round(remaining / 60) + ' minutes remaining'; }).catch(function () {}); });
}());
