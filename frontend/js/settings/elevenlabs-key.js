(function () {
  'use strict';
  var input = document.querySelector('[data-elevenlabs-key]');
  if (input) input.value = window.TolkoraStorage.get('elevenlabsKey', '');
  window.TolkoraElevenLabsKey = { get: function () { return input ? input.value.trim() : ''; } };
}());
