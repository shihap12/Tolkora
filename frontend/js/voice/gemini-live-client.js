/**
 * gemini-live-client.js
 *
 * The "Ear": streams mic PCM to Gemini Live (transcription model) over WebSocket,
 * using the short-lived ephemeral token minted by the backend (/api/v1/calls/start).
 * Emits 'live:heard' { text } for each piece of transcribed user speech.
 */
(function (global) {
  'use strict';

  var ws = null;
  var isConnected = false;
  var LIVE_MODEL = 'models/gemini-3.5-transcribe-live';

  var GeminiLiveClient = {
    connect: function (token) {
      if (ws) { this.disconnect(); }
      var self = this;
      return new Promise(function (resolve, reject) {
        var ready = false;
        try {
          var tokenParam = token.indexOf('auth_tokens/') === 0 ? token.replace('auth_tokens/', '') : token;
          var url = 'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained?access_token=' + encodeURIComponent(tokenParam);
          ws = new WebSocket(url);
          ws.binaryType = 'blob';

          ws.onopen = function () {
            ws.send(JSON.stringify({
              setup: {
                model: LIVE_MODEL,
                generationConfig: { responseModalities: ['TEXT'] },
                inputAudioTranscription: {}
              }
            }));
          };

          ws.onmessage = function (event) {
            var read = (typeof event.data === 'string') ? Promise.resolve(event.data) : event.data.text();
            read.then(function (raw) {
              var data = JSON.parse(raw);
              if (data.setupComplete !== undefined && !ready) {
                ready = true;
                isConnected = true;
                if (global.TolkoraEvents) global.TolkoraEvents.emit('live:connected');
                resolve();
                return;
              }
              self.handleMessage(data);
            }).catch(function (err) {
              console.warn('[GeminiLive] Bad frame:', err);
            });
          };

          ws.onerror = function (error) {
            console.error('[GeminiLive] WebSocket error:', error);
            if (!ready) reject(new Error('Gemini Live connection failed'));
          };

          ws.onclose = function (event) {
            isConnected = false;
            console.debug('[GeminiLive] closed:', event.code, event.reason);
            if (!ready) reject(new Error('Gemini Live closed: ' + (event.reason || event.code)));
            if (global.TolkoraEvents) global.TolkoraEvents.emit('live:closed', { code: event.code, reason: event.reason });
          };
        } catch (e) {
          reject(e);
        }
      });
    },

    handleMessage: function (data) {
      var sc = data && data.serverContent;
      if (!sc) return;
      if (sc.inputTranscription && sc.inputTranscription.text && global.TolkoraEvents) {
        global.TolkoraEvents.emit('live:heard', { text: sc.inputTranscription.text });
      }
    },

    sendAudio: function (pcmChunk) {
      if (!ws || ws.readyState !== WebSocket.OPEN || !isConnected) return;
      var bytes = new Uint8Array(pcmChunk.buffer, pcmChunk.byteOffset, pcmChunk.byteLength);
      var binary = '';
      for (var i = 0; i < bytes.byteLength; i++) { binary += String.fromCharCode(bytes[i]); }
      ws.send(JSON.stringify({ realtimeInput: { audio: { data: btoa(binary), mimeType: 'audio/pcm;rate=16000' } } }));
    },

    disconnect: function () {
      isConnected = false;
      if (ws) {
        try { ws.close(); } catch (e) { /* ignore */ }
        ws = null;
      }
    },

    isConnected: function () {
      return isConnected && ws && ws.readyState === WebSocket.OPEN;
    }
  };

  global.TolkoraGeminiLive = GeminiLiveClient;
}(typeof window !== 'undefined' ? window : this));
