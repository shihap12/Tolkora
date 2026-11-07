(function () {
  'use strict';
  var form = document.querySelector('[data-composer]'), input = document.querySelector('[data-message-input]');
  function submit() { var text = input.value.trim(); if (!text) return; input.value = ''; input.style.height = ''; window.TolkoraChatService.send(text).catch(function () { document.querySelector('[data-toast]').textContent = 'Your message could not be sent.'; }); }
  form.addEventListener('submit', function (event) { event.preventDefault(); submit(); });
  input.addEventListener('keydown', function (event) { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); submit(); } });
  input.addEventListener('input', function () { input.style.height = 'auto'; input.style.height = Math.min(input.scrollHeight, 160) + 'px'; });
  document.querySelectorAll('[data-topic]').forEach(function (button) { button.addEventListener('click', function () { input.value = 'I would like to talk about ' + button.dataset.topic.toLowerCase() + '.'; input.focus(); }); });
}());
