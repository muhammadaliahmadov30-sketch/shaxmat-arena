(function (root) {
  'use strict';

  let ctx = null;
  let enabled = true;

  function ensureCtx() {
    if (!enabled) return null;
    if (!ctx) {
      const AC = root.AudioContext || root.webkitAudioContext;
      if (AC) ctx = new AC();
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone(freq, duration, type, gainVal, delay) {
    const ac = ensureCtx();
    if (!ac) return;
    const t = ac.currentTime + (delay || 0);
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(gainVal || 0.12, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(t);
    osc.stop(t + duration);
  }

  root.SoundFX = {
    setEnabled(val) { enabled = !!val; },
    isEnabled() { return enabled; },
    move() {
      tone(220, 0.06, 'triangle', 0.14);
      tone(150, 0.05, 'sine', 0.10, 0.015);
    },
    capture() {
      tone(160, 0.09, 'sawtooth', 0.12);
      tone(95, 0.11, 'triangle', 0.16, 0.01);
    },
    castle() {
      tone(210, 0.06, 'triangle', 0.13);
      tone(270, 0.07, 'triangle', 0.13, 0.07);
    },
    check() {
      tone(520, 0.12, 'square', 0.09);
      tone(680, 0.16, 'sine', 0.11, 0.05);
    },
    win() {
      tone(523.25, 0.14, 'triangle', 0.14, 0);
      tone(659.25, 0.14, 'triangle', 0.14, 0.11);
      tone(783.99, 0.18, 'triangle', 0.16, 0.22);
      tone(1046.5, 0.35, 'sine', 0.18, 0.34);
    },
    lose() {
      tone(330, 0.16, 'sawtooth', 0.08, 0);
      tone(262, 0.22, 'sawtooth', 0.08, 0.15);
      tone(196, 0.32, 'triangle', 0.10, 0.30);
    },
    coin() {
      tone(987.77, 0.08, 'sine', 0.12, 0);
      tone(1318.51, 0.22, 'sine', 0.14, 0.07);
    }
  };
})(window);
