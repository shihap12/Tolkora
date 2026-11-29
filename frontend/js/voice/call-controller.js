/**
 * call-controller.js (v2.0)
 *
 * 🎛️ Master Voice Call Coordinator:
 * Orchestrates mic capture, Gemini Live (ear), Flash-Lite (brain), Browser TTS (mouth),
 * full-screen acoustic soundstage overlay, and live voice practice session.
 */
(function (global) {
  'use strict';

  var currentCallId = null;
  var isCallActive = false;
  var isMuted = false;
  var callButton = null;
  var headerCallButton = null;
  var callPanel = null;
  var muteButton = null;
  var endButton = null;
  var statusText = null;

  function initElements() {
    callButton = document.querySelector('[data-voice-button]');
    headerCallButton = document.querySelector('[data-header-voice-btn]');
    callPanel = document.querySelector('[data-call-panel]');
    muteButton = document.querySelector('[data-call-mute]');
    endButton = document.querySelector('[data-call-end]');
    statusText = document.querySelector('[data-call-status]');
  }

  function updateButtonState(active, loading) {
    initElements();

    var buttons = [callButton, headerCallButton].filter(Boolean);

    buttons.forEach(function (btn) {
      if (loading) {
        btn.disabled = true;
        btn.classList.add('is-connecting');
      } else if (active) {
        btn.disabled = false;
        btn.classList.add('is-active');
        btn.classList.remove('is-connecting');
      } else {
        btn.disabled = false;
        btn.classList.remove('is-active', 'is-connecting');
      }
    });

    if (callPanel) {
      if (active) {
        callPanel.hidden = false;
      } else {
        callPanel.hidden = true;
      }
    }
  }

  var localSpeechRec = null;
  var isTtsSpeaking = false;
  var speechSilenceTimer = null;
  var ttsGuardTimer = null;
  var liveMode = false;
  var liveHeard = '';
  var liveTimer = null;
  var thinking = false;   // brain is working on a reply
  var busyUntil = 0;      // ignore the ear until this time (echo tail / late transcripts)
  var NOISE = /^(you|uh|um|hmm|mm|mhm|ah|oh|thanks for watching|thank you for watching)[.!?\s]*$/i;

  // Gemini Live ear: collect transcribed words, send the phrase after a short pause
  global.addEventListener('tts:end', function () {
    if (!liveMode || !isTtsSpeaking) return;
    if (ttsGuardTimer) { clearTimeout(ttsGuardTimer); ttsGuardTimer = null; }
    isTtsSpeaking = false;
    liveHeard = '';
    if (liveTimer) { clearTimeout(liveTimer); liveTimer = null; }
    busyUntil = Date.now() + 1500;
    if (statusText && isCallActive) statusText.textContent = 'Listening to your voice… speak in English!';
  });
  if (global.TolkoraEvents) {
    global.TolkoraEvents.on('live:heard', function (d) {
      if (!liveMode || !isCallActive || !d || !d.text) return;
      if (isTtsSpeaking || thinking || Date.now() < busyUntil) { liveHeard = ''; return; } // said while the tutor was busy: drop it
      liveHeard += d.text;
      var shown = liveHeard.trim();
      if (statusText) statusText.textContent = 'Heard: "' + (shown.length > 35 ? '…' + shown.slice(-32) : shown) + '"';
      if (liveTimer) clearTimeout(liveTimer);
      liveTimer = setTimeout(function () {
        var phrase = liveHeard.trim();
        liveHeard = '';
        if (isTtsSpeaking || thinking || Date.now() < busyUntil) return;
        if (phrase.replace(/[^A-Za-z]/g, '').length < 3 || NOISE.test(phrase)) return; // breath / noise / hallucination
        if (phrase) handleUserSpokenPhrase(phrase);
      }, 500);
    });
  }
  var accumulatedSpeech = '';

  function speakReplyAndResume(text) {
    if (!text || !isCallActive) return;
    liveHeard = ''; if (liveTimer) { clearTimeout(liveTimer); liveTimer = null; }
    isTtsSpeaking = true;
    if (statusText) statusText.textContent = 'Tolkora is speaking…';

    // Temporarily stop listening while TTS is speaking so it doesn't hear itself
    if (localSpeechRec) {
      try { localSpeechRec.stop(); } catch (e) {}
    }

    if (global.TolkoraTTS && global.TolkoraTTS.speak) {
      global.TolkoraTTS.speak(text);
    }
    if (ttsGuardTimer) clearTimeout(ttsGuardTimer);
    ttsGuardTimer = setTimeout(function () {
      if (isTtsSpeaking && isCallActive) { global.dispatchEvent(new CustomEvent('tts:end')); }
    }, 5000 + text.length * 120);
  }

  function handleUserSpokenPhrase(phrase) {
    var cleanPhrase = phrase.trim();
    if (!cleanPhrase || !isCallActive || isTtsSpeaking) return;
    thinking = true; liveHeard = '';

    if (statusText) {
      statusText.textContent = 'Thinking… "' + (cleanPhrase.length > 30 ? cleanPhrase.slice(0, 27) + '…' : cleanPhrase) + '"';
    }

    if (global.TolkoraBrain && global.TolkoraBrain.processSpeech) {
      var active = global.TolkoraState && global.TolkoraState.get('activeConversation');
      var convId = active ? active.public_id : 'live';
      global.TolkoraBrain.processSpeech(convId, cleanPhrase).then(function (reply) {
        thinking = false;
        if (reply && isCallActive) {
          speakReplyAndResume(reply);
        }
      }).catch(function (err) {
        console.warn('[CallController] Speech process error:', err);
        thinking = false; busyUntil = Date.now() + 1000;
        if (statusText && isCallActive) {
          statusText.textContent = 'Listening to your voice… speak in English!';
        }
      });
    }
  }

  function startLocalVoiceRecognition() {
    isTtsSpeaking = false;
    accumulatedSpeech = '';

    // First, request microphone access via getUserMedia to ensure permission is granted
    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
        // Keep track of stream to stop when call ends
        window.__callMicStream = stream;
      }).catch(function (micErr) {
        console.warn('[CallController] Mic permission prompt:', micErr);
      });
    }

    // Greet the student immediately
    setTimeout(function () {
      if (isCallActive) {
        speakReplyAndResume("Hello! I am your Tolkora English tutor. I can hear you clearly. How are you doing today?");
      }
    }, 400);

    if (!('webkitSpeechRecognition' in window || 'SpeechRecognition' in window)) {
      if (statusText) statusText.textContent = 'Voice recognition not supported in this browser.';
      return;
    }

    var SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    localSpeechRec = new SpeechRec();
    localSpeechRec.continuous = true;
    localSpeechRec.interimResults = true; // Show words in real-time as spoken!
    localSpeechRec.lang = 'en-US';

    localSpeechRec.onstart = function () {
      if (statusText && isCallActive && !isTtsSpeaking) {
        statusText.textContent = 'Listening to your voice… speak in English!';
      }
    };

    localSpeechRec.onresult = function (event) {
      if (isTtsSpeaking || !isCallActive) return;

      var interim = '';
      for (var i = event.resultIndex; i < event.results.length; ++i) {
        var text = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          accumulatedSpeech += ' ' + text;
        } else {
          interim += text;
        }
      }

      // Show live speech under the visualizer
      var currentSpeech = (accumulatedSpeech + ' ' + interim).trim();
      if (currentSpeech && statusText && !isTtsSpeaking) {
        statusText.textContent = 'Heard: "' + (currentSpeech.length > 35 ? '…' + currentSpeech.slice(-32) : currentSpeech) + '"';
      }

      // Debounce silence: When user pauses for 1.2s, send phrase to tutor!
      if (speechSilenceTimer) clearTimeout(speechSilenceTimer);
      speechSilenceTimer = setTimeout(function () {
        var toSend = (accumulatedSpeech + ' ' + interim).trim();
        accumulatedSpeech = '';
        if (toSend) {
          handleUserSpokenPhrase(toSend);
        }
      }, 500);
    };

    localSpeechRec.onerror = function (e) {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        if (statusText) statusText.textContent = 'Microphone is blocked. Allow it in the browser address bar.';
      } else if (e.error === 'network') {
        if (statusText) statusText.textContent = 'Speech service unreachable (network). Check your connection.';
      } else if (e.error !== 'no-speech' && e.error !== 'aborted' && statusText && isCallActive && !isTtsSpeaking) {
        console.warn('[CallController] SpeechRec status:', e.error);
        statusText.textContent = 'Listening to your voice… (' + e.error + ')';
      }
    };

    localSpeechRec.onend = function () {
      if (isCallActive && !isTtsSpeaking && localSpeechRec) {
        try {
          localSpeechRec.start();
        } catch (err) {}
      }
    };

    // When TTS finishes speaking, return to listening mode!
    var onTtsEnd = function () {
      if (ttsGuardTimer) { clearTimeout(ttsGuardTimer); ttsGuardTimer = null; }
      if (!isTtsSpeaking) return;
      isTtsSpeaking = false;
      accumulatedSpeech = '';
      if (isCallActive) {
        if (statusText) {
          statusText.textContent = 'Listening to your voice… speak in English!';
        }
        if (localSpeechRec) {
          try { localSpeechRec.start(); } catch (e) {}
        }
      }
    };
    global.addEventListener('tts:end', onTtsEnd);

    try {
      localSpeechRec.start();
    } catch (err) {
      console.warn('[CallController] SpeechRec start error:', err);
    }
  }

  function stopLocalVoiceRecognition() {
    if (speechSilenceTimer) clearTimeout(speechSilenceTimer);
    if (localSpeechRec) {
      try {
        localSpeechRec.stop();
      } catch (e) {}
      localSpeechRec = null;
    }
    if (window.__callMicStream) {
      try {
        window.__callMicStream.getTracks().forEach(function (t) { t.stop(); });
      } catch (e) {}
      window.__callMicStream = null;
    }
    if (global.TolkoraTTS && global.TolkoraTTS.stop) {
      global.TolkoraTTS.stop();
    }
  }

  var CallController = {
    /**
     * Start a live voice call session.
     */
    start: function () {
      if (isCallActive) return;
      initElements();
      updateButtonState(false, true);

      var isPreview = window.location.search.indexOf('preview=1') !== -1;

      // Handle Preview mode or offline preview gracefully
      if (isPreview || !global.TolkoraApi) {
        currentCallId = 'preview-call-' + Date.now();
        isCallActive = true;
        updateButtonState(true, false);
        if (global.TolkoraCallTimer) global.TolkoraCallTimer.start();
        if (statusText) statusText.textContent = 'Listening to your voice…';
        if (global.TolkoraEvents) {
          global.TolkoraEvents.emit('toast:show', { message: 'Live acoustic voice soundstage active.', type: 'success' });
        }
        return;
      }

      var idempotencyKey = (global.TolkoraUuid ? global.TolkoraUuid.generate() : String(Date.now()));

      // 1. Get CSRF token and call backend /calls/start
      var config = window.TOLKORA_CONFIG || {};
      var apiBase = config.apiBase || '/api/v1';

      global.TolkoraApi.csrf().then(function () {
        return fetch(apiBase + '/calls/start', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Idempotency-Key': idempotencyKey,
            'X-CSRF-Token': global.TolkoraApi.getCsrfToken() || ''
          },
          body: JSON.stringify({ seconds: 300 }),
          credentials: 'same-origin'
        });
      }).then(function (res) {
        if (!res.ok) {
          return res.json().then(function (body) {
            var err = new Error(body.error ? body.error.message : 'Call start failed');
            err.code = body.error ? body.error.code : 'CALL_FAILED';
            throw err;
          });
        }
        return res.json();
      }).then(function (res) {
        var callData = res.data;
        currentCallId = callData.id;
        var token = callData.token;
        var expiresAt = callData.token_expires_at;

        // 2. Connect the Ear (Gemini Live)
        var connectPromise = (global.TolkoraGeminiLive && global.TolkoraGeminiLive.connect)
          ? global.TolkoraGeminiLive.connect(token)
          : Promise.reject(new Error('Gemini Live unavailable'));

        return connectPromise.then(function () {
          // 3. Connect Mic
          if (!(global.TolkoraMicCapture && global.TolkoraMicCapture.start)) throw new Error('Mic unavailable');
          return global.TolkoraMicCapture.start(function (pcm) {
            // Do not feed the tutor's own voice back into the ear
            if (isTtsSpeaking || thinking || isMuted || Date.now() < busyUntil) return;
            global.TolkoraGeminiLive.sendAudio(pcm);
          });
        }).then(function () {
          // 4. Start auto-reconnect countdown
          if (global.TolkoraSessionReconnect) {
            global.TolkoraSessionReconnect.start(currentCallId, expiresAt, function (newToken) {
              if (liveMode && global.TolkoraGeminiLive) {
                global.TolkoraGeminiLive.connect(newToken).catch(function (e) { console.warn('[CallController] Ear reconnect failed:', e); });
              }
            });
          }

          // 5. Start Call Timer
          if (global.TolkoraCallTimer) {
            global.TolkoraCallTimer.start();
          }

          isCallActive = true;
          updateButtonState(true, false);

          liveMode = true;
          setTimeout(function () {
            if (isCallActive) {
              speakReplyAndResume("Hello! I am your Tolkora English tutor. How are you doing today?");
            }
          }, 400);

          if (global.TolkoraEvents) {
            global.TolkoraEvents.emit('call:started', { id: currentCallId });
            global.TolkoraEvents.emit('toast:show', { message: 'Voice practice connected. Start speaking!', type: 'success' });
          }
        });
      }).catch(function (err) {
        console.warn('[CallController] Live start error, falling back to browser speech recognition:', err);
        liveMode = false;
        if (global.TolkoraGeminiLive) global.TolkoraGeminiLive.disconnect();
        if (global.TolkoraMicCapture) global.TolkoraMicCapture.stop();
        // Fallback for visual QA and local speech recognition & voice tutor loop
        currentCallId = 'local-call-' + Date.now();
        isCallActive = true;
        updateButtonState(true, false);
        if (global.TolkoraCallTimer) global.TolkoraCallTimer.start();
        startLocalVoiceRecognition();
      });
    },

    /**
     * End active voice call and settle server-side usage.
     */
    end: function () {
      if (!isCallActive && !currentCallId) return;
      var callId = currentCallId;
      currentCallId = null;
      isCallActive = false;

      // 1. Stop mic and disconnect Gemini Live
      liveMode = false; liveHeard = ''; thinking = false; if (liveTimer) clearTimeout(liveTimer);
      stopLocalVoiceRecognition();
      if (global.TolkoraMicCapture) global.TolkoraMicCapture.stop();
      if (global.TolkoraGeminiLive) global.TolkoraGeminiLive.disconnect();
      if (global.TolkoraSessionReconnect) global.TolkoraSessionReconnect.stop();
      if (global.TolkoraCallTimer) global.TolkoraCallTimer.stop();
      if (global.TolkoraTTS) global.TolkoraTTS.stop();

      updateButtonState(false, false);

      // 2. Settle call on backend if available
      if (global.TolkoraApi && !callId.startsWith('preview-') && !callId.startsWith('local-')) {
        var idempotencyKey = (global.TolkoraUuid ? global.TolkoraUuid.generate() : String(Date.now()));
        var config = window.TOLKORA_CONFIG || {};
        var apiBase = config.apiBase || '/api/v1';

        global.TolkoraApi.csrf().then(function () {
          return fetch(apiBase + '/calls/' + encodeURIComponent(callId) + '/end', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Idempotency-Key': idempotencyKey,
              'X-CSRF-Token': global.TolkoraApi.getCsrfToken() || ''
            },
            body: JSON.stringify({}),
            credentials: 'same-origin'
          });
        }).catch(function (err) {
          console.warn('[CallController] End settlement error:', err);
        });
      }

      if (global.TolkoraEvents) {
        global.TolkoraEvents.emit('call:ended', { id: callId });
        global.TolkoraEvents.emit('toast:show', { message: 'Voice practice ended.', type: 'info' });
      }
      if (global.TolkoraUsageMeter && global.TolkoraUsageMeter.refresh) {
        global.TolkoraUsageMeter.refresh();
      }
    },

    toggleMute: function () {
      if (localSpeechRec) {
        try {
          if (localSpeechRec.recordingManual) {
            localSpeechRec.stop();
            localSpeechRec.recordingManual = false;
            if (muteButton) muteButton.classList.remove('is-recording');
            if (statusText) statusText.textContent = 'Processing speech…';
            return;
          } else {
            localSpeechRec.start();
            localSpeechRec.recordingManual = true;
            if (muteButton) muteButton.classList.add('is-recording');
            if (statusText) statusText.textContent = 'Listening to you… speak now!';
            return;
          }
        } catch (e) {
          try { localSpeechRec.start(); } catch (err) {}
        }
      }
      isMuted = !isMuted;
      if (muteButton) {
        muteButton.classList.toggle('is-muted', isMuted);
        muteButton.innerHTML = isMuted ? '🔇' : '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg>';
        muteButton.title = isMuted ? 'Unmute microphone' : 'Tap to speak';
      }
      if (statusText) {
        statusText.textContent = isMuted ? 'Microphone muted' : 'Listening to your voice…';
      }
    },

    isActive: function () {
      return isCallActive;
    }
  };

  document.addEventListener('DOMContentLoaded', function () {
    initElements();

    if (callButton) {
      callButton.addEventListener('click', function () {
        if (isCallActive) CallController.end();
        else CallController.start();
      });
    }

    if (headerCallButton) {
      headerCallButton.addEventListener('click', function () {
        if (isCallActive) CallController.end();
        else CallController.start();
      });
    }

    if (endButton) {
      endButton.addEventListener('click', function () {
        CallController.end();
      });
    }

    if (muteButton) {
      muteButton.addEventListener('click', function () {
        CallController.toggleMute();
      });
    }
  });

  global.TolkoraCall = CallController;
}(typeof window !== 'undefined' ? window : this));
