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
