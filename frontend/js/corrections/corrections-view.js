(function () {
  'use strict';
  var list = document.querySelector('[data-correction-list]'), count = document.querySelector('[data-correction-count]');
  function render(items) {
    count.textContent = items.length; list.textContent = '';
    if (!items.length) { list.innerHTML = '<div class="correction-empty">Corrections will appear here after your first message.</div>'; return; }
    items.forEach(function (item) { var card = document.createElement('article'); card.className = 'correction-card'; var original = document.createElement('del'); original.textContent = item.original; var corrected = document.createElement('strong'); corrected.textContent = item.corrected; var explanation = document.createElement('p'); explanation.textContent = item.explanation; card.append(original, corrected, explanation); list.appendChild(card); });
  }
  window.TolkoraCorrectionsView = { render: render };
}());
