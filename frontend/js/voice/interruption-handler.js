/**
 * interruption-handler.js
 *
 * Stops AI speech immediately if the student starts talking while the AI is speaking.
 */
(function (global) {
  'use strict';

  var isAiSpeaking = false;
  var loudFrames = 0;

  if (global.TolkoraEvents) {
    global.TolkoraEvents.on('tts:start', function () {
      isAiSpeaking = true;
    });

    global.TolkoraEvents.on('tts:end', function () {
      isAiSpeaking = false;
    });

    // When mic picks up user voice while AI is speaking
    global.TolkoraEvents.on('mic:data', function (pcmData) {
      if (!isAiSpeaking || !pcmData) return;

      // Check simple audio energy threshold to detect user speaking
      var sum = 0;
      var sampleStep = 8;
      for (var i = 0; i < pcmData.length; i += sampleStep) {
        sum += Math.abs(pcmData[i]);
      }
      var avgEnergy = sum / (pcmData.length / sampleStep);

      // Loud, SUSTAINED speech only (a breath or a click must not cut the tutor off)
      if (avgEnergy > 5000) { loudFrames++; } else { loudFrames = 0; }
      if (loudFrames >= 6) {
        loudFrames = 0;
        console.debug('[Interruption] User interrupted AI speech. Stopping TTS.');
        if (global.TolkoraTTS) {
          global.TolkoraTTS.stop();
        }
        isAiSpeaking = false;
        global.TolkoraEvents.emit('interruption:detected');
      }
    });
  }

  global.TolkoraInterruption = {
    isAiSpeaking: function () { return isAiSpeaking; }
  };
}(typeof window !== 'undefined' ? window : this));
