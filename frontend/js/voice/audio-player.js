/**
 * audio-player.js
 *
 * Audio playback coordinator for voice responses and sound cues.
 */
(function (global) {
  'use strict';

  var AudioPlayer = {
    /**
     * Speak text using available TTS engine.
     * @param {string} text
     */
    playText: function (text) {
      if (global.TolkoraTTS) {
        global.TolkoraTTS.speak(text);
      }
    },

    /**
     * Stop all audio.
     */
    stop: function () {
      if (global.TolkoraTTS) global.TolkoraTTS.stop();
    }
  };

  global.TolkoraAudioPlayer = AudioPlayer;
}(typeof window !== 'undefined' ? window : this));
