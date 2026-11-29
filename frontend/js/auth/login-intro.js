(function () {
  'use strict';

  var pendingKey = 'tolkora_logo_intro_pending';
  var seenKey = 'tolkora_logo_intro_seen';
  var guardClass = 'captcha-guard-pending';
  var body = document.body;
  var intro = document.querySelector('[data-login-intro]');
  var introLogo = document.querySelector('[data-login-intro-logo]');
  var dockTarget = document.querySelector('[data-login-logo-target]');

  function markReady() {
    body.classList.add('login-page--logo-docked');
    body.classList.remove('login-page--intro-active');
    if (intro) {
      intro.classList.remove('login-intro--visible');
      intro.classList.add('login-intro--complete');
      intro.setAttribute('aria-hidden', 'true');
    }
  }

  function canAnimate() {
    return !!(intro && introLogo && dockTarget && window.sessionStorage);
  }

  function clearPendingState() {
    window.sessionStorage.removeItem(pendingKey);
    window.sessionStorage.setItem(seenKey, '1');
  }

  function skipIntro() {
    if (window.sessionStorage) {
      clearPendingState();
    }
    markReady();
  }

  function dockLogo() {
    var targetRect = dockTarget.getBoundingClientRect();
    var logoRect = introLogo.getBoundingClientRect();

    if (!targetRect.width || !targetRect.height || !logoRect.width || !logoRect.height) {
      skipIntro();
      return;
    }

    var deltaX = (targetRect.left + (targetRect.width / 2)) - (logoRect.left + (logoRect.width / 2));
    var deltaY = (targetRect.top + (targetRect.height / 2)) - (logoRect.top + (logoRect.height / 2));
    var targetScale = Math.min(targetRect.width / logoRect.width, targetRect.height / logoRect.height);

    introLogo.style.transition = 'transform 1.1s cubic-bezier(.16, 1, .3, 1), opacity .45s ease';
    introLogo.style.transform = 'translate(' + deltaX + 'px, ' + deltaY + 'px) scale(' + targetScale + ')';

    window.setTimeout(function () {
      clearPendingState();
      body.classList.add('login-page--logo-docked');
    }, 760);

    window.setTimeout(markReady, 1180);
  }

  function startIntro() {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      skipIntro();
      return;
    }

    body.classList.add('login-page--intro-active');
    intro.classList.add('login-intro--visible');
    intro.setAttribute('aria-hidden', 'false');

    window.requestAnimationFrame(function () {
      window.requestAnimationFrame(function () {
        window.setTimeout(dockLogo, 1180);
      });
    });
  }

  function whenPageVisible(callback) {
    if (!body.classList.contains(guardClass) || !window.MutationObserver) {
      callback();
      return;
    }

    var observer = new MutationObserver(function () {
      if (!body.classList.contains(guardClass)) {
        observer.disconnect();
        callback();
      }
    });

    observer.observe(body, { attributes: true, attributeFilter: ['class'] });
  }

  if (!canAnimate()) {
    body.classList.add('login-page--logo-docked');
    return;
  }

  if (window.sessionStorage.getItem(pendingKey) === '1') {
    whenPageVisible(startIntro);
    return;
  }

  body.classList.add('login-page--logo-docked');
}());
