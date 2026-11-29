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
