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
