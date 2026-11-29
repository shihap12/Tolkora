/**
 * mic-capture.js
 *
 * Handles WebRTC getUserMedia, AudioContext setup, and streaming PCM audio
 * to Gemini Live via PCM AudioWorklet or ScriptProcessor fallback.
 */
(function (global) {
  'use strict';

  var audioContext = null;
  var mediaStream = null;
  var workletNode = null;
  var sourceNode = null;
  var isCapturing = false;

  var MicCapture = {
    /**
     * Start capturing audio from user's microphone.
     * @param {Function} onPcmData Callback called with Int16Array PCM chunk
     * @returns {Promise<void>}
     */
    start: function (onPcmData) {
      if (isCapturing) return Promise.resolve();

      var constraints = {
        audio: {
          channelCount: 1,
          sampleRate: 16000,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        }
      };

      return navigator.mediaDevices.getUserMedia(constraints).then(function (stream) {
        mediaStream = stream;
        var AudioCtx = global.AudioContext || global.webkitAudioContext;
        audioContext = new AudioCtx({ sampleRate: 16000 });

        return audioContext.audioWorklet.addModule('js/voice/pcm-worklet.js').then(function () {
          sourceNode = audioContext.createMediaStreamSource(stream);
          workletNode = new AudioWorkletNode(audioContext, 'pcm-processor');

          workletNode.port.onmessage = function (event) {
            if (isCapturing && typeof onPcmData === 'function') {
              onPcmData(event.data);
            }
            if (global.TolkoraEvents) {
              global.TolkoraEvents.emit('mic:data', event.data);
            }
          };

          sourceNode.connect(workletNode);
          workletNode.connect(audioContext.destination);
          isCapturing = true;

          if (global.TolkoraEvents) {
            global.TolkoraEvents.emit('mic:started');
          }
        }).catch(function (workletErr) {
          console.warn('[MicCapture] Worklet failed, using fallback script processor:', workletErr);
          // Fallback using ScriptProcessorNode if AudioWorklet fails
          sourceNode = audioContext.createMediaStreamSource(stream);
          var scriptNode = audioContext.createScriptProcessor(2048, 1, 1);
          scriptNode.onaudioprocess = function (e) {
            if (!isCapturing) return;
            var input = e.inputBuffer.getChannelData(0);
            var pcm = new Int16Array(input.length);
            for (var i = 0; i < input.length; i++) {
              var s = Math.max(-1, Math.min(1, input[i]));
              pcm[i] = s < 0 ? s * 0x8000 : s * 0x7FFF;
            }
            if (typeof onPcmData === 'function') onPcmData(pcm);
            if (global.TolkoraEvents) global.TolkoraEvents.emit('mic:data', pcm);
          };
          sourceNode.connect(scriptNode);
          scriptNode.connect(audioContext.destination);
          workletNode = scriptNode;
          isCapturing = true;
          if (global.TolkoraEvents) global.TolkoraEvents.emit('mic:started');
        });
      });
    },

    /**
     * Stop capturing audio and close tracks.
     */
    stop: function () {
      isCapturing = false;
      if (sourceNode) {
        try { sourceNode.disconnect(); } catch (e) {}
        sourceNode = null;
      }
      if (workletNode) {
        try { workletNode.disconnect(); } catch (e) {}
        workletNode = null;
      }
      if (mediaStream) {
        mediaStream.getTracks().forEach(function (t) { t.stop(); });
        mediaStream = null;
      }
      if (audioContext && audioContext.state !== 'closed') {
        audioContext.close().catch(function () {});
        audioContext = null;
      }
      if (global.TolkoraEvents) {
        global.TolkoraEvents.emit('mic:stopped');
      }
    },

    isCapturing: function () {
      return isCapturing;
    }
  };

  global.TolkoraMicCapture = MicCapture;
}(typeof window !== 'undefined' ? window : this));
