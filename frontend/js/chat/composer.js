/**
 * composer.js (v2.0)
 *
 * Handles:
 * - Auto-expanding message textarea
 * - Enter to submit, Shift+Enter for newline
 * - Voice dictation via Web Speech API
 * - Real-world scenario cards selection
 */
(function (global) {
  'use strict';

  document.addEventListener('DOMContentLoaded', function () {
    var form = document.querySelector('[data-composer]');
    var input = document.querySelector('[data-message-input]');
    var micBtn = document.querySelector('[data-mic-button]');
    var recognition = null;
    var isDictating = false;

    // Web Speech API Voice Dictation
    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
      var SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
      recognition = new SpeechRec();
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.lang = 'en-US';

      recognition.onstart = function () {
        isDictating = true;
        if (micBtn) {
          micBtn.classList.add('is-recording');
          micBtn.title = 'Listening… click to stop';
        }
      };

      recognition.onresult = function (event) {
        var transcript = '';
        for (var i = event.resultIndex; i < event.results.length; ++i) {
          transcript += event.results[i][0].transcript;
        }
        if (input && transcript) {
          input.value = transcript;
          input.style.height = 'auto';
          input.style.height = Math.min(input.scrollHeight, 140) + 'px';
        }
      };

      recognition.onerror = function () {
        isDictating = false;
        if (micBtn) micBtn.classList.remove('is-recording');
      };

      recognition.onend = function () {
        isDictating = false;
        if (micBtn) {
          micBtn.classList.remove('is-recording');
          micBtn.title = 'Voice dictation';
        }
      };
    }

    if (micBtn) {
      micBtn.addEventListener('click', function () {
        if (!recognition) {
          alert('Voice dictation is supported in modern Chrome, Edge, and Safari browsers.');
          return;
        }
        if (isDictating) {
          recognition.stop();
        } else {
          try {
            recognition.start();
          } catch (e) {
            recognition.stop();
          }
        }
      });
    }

    function submitMessage() {
      if (!input) return;
      var text = input.value.trim();
      if (!text) return;
      input.value = '';
      input.style.height = '';

      if (global.TolkoraChatService) {
        global.TolkoraChatService.send(text).catch(function () {
          var toast = document.querySelector('[data-toast]');
          if (toast) toast.textContent = 'Your message could not be sent.';
        });
      }
    }

    if (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        submitMessage();
      });
    }

    if (input) {
      input.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          submitMessage();
        }
      });

      input.addEventListener('input', function () {
        input.style.height = 'auto';
        input.style.height = Math.min(input.scrollHeight, 140) + 'px';
      });
    }

    // 4 Real-World Scenario Cards
    var scenarioPrompts = {
      'Job Interview Simulation': 'Hello Tolkora, could you act as a hiring manager and interview me for a software engineer role? Start with "Tell me about yourself."',
      'Airport & Travel Assistance': 'Hi Tolkora! I am at the airport check-in desk. Can you roleplay as the airline agent helping me check in for my flight to London?',
      'Casual Daily Chit-Chat': 'Hey Tolkora! How was your day? I just made a great cup of coffee and wanted to chat about music and weekend plans.',
      'Business Pitch & Meetings': 'Hello Tolkora, I need to pitch our new AI platform to a potential investor. Can you listen to my opening hook and give feedback?'
    };

    // Document-level event delegation for instant, reliable scenario card selection
    document.addEventListener('click', function (e) {
      var topicBtn = e.target.closest('[data-topic]');
      if (!topicBtn) return;
      var topicKey = topicBtn.getAttribute('data-topic') || topicBtn.dataset.topic;
      if (!topicKey) return;

      var promptText = scenarioPrompts[topicKey] || ('I would like to practice speaking about ' + topicKey + '.');

      // 1. Immediately hide scenario cards (0ms!)
      var emptyEl = document.querySelector('[data-empty-state]');
      if (emptyEl) emptyEl.hidden = true;

      // 2. Immediately update chat header title
      var titleEl = document.querySelector('[data-chat-title]');
      if (titleEl) titleEl.textContent = topicKey;

      // 3. Clear message input
      if (input) {
        input.value = '';
        input.style.height = '';
      }

      // 4. Send scenario prompt with custom topic title
      if (global.TolkoraChatService) {
        global.TolkoraChatService.send(promptText, topicKey).catch(function () {
          var toast = document.querySelector('[data-toast]');
          if (toast) toast.textContent = 'Your message could not be sent.';
        });
      }
    });
  });
}(typeof window !== 'undefined' ? window : this));
