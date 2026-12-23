(function (root, factory) {
  'use strict';
  var exported = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = exported;
  }
  if (root && typeof root === 'object') {
    root.IslandXAudio = exported;
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this), function () {
  'use strict';

  var ctx = null;
  var muted = false;
  var ambienceNode = null;
  var ambienceGain = null;

  function ensureContext() {
    if (ctx) return ctx;
    var AC = typeof window !== 'undefined' ? (window.AudioContext || window.webkitAudioContext) : null;
    if (!AC) return null;
    ctx = new AC();
    return ctx;
  }

  function unlock() {
    var c = ensureContext();
    if (c && c.state === 'suspended') {
      c.resume().catch(function () {});
    }
    startAmbience();
  }

  function isMuted() {
    return muted;
  }

  function toggleMute() {
    muted = !muted;
    if (ambienceGain && ctx) {
      ambienceGain.gain.setTargetAtTime(muted ? 0 : 0.035, ctx.currentTime, 0.08);
    }
    return muted;
  }

  function playTone(freq, endFreq, duration, type, volume, delay) {
    if (muted) return;
    var c = ensureContext();
    if (!c) return;
    var start = c.currentTime + (delay || 0);
    var osc = c.createOscillator();
    var gain = c.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, start);
    if (endFreq && endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), start + duration);
    }
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(volume || 0.08, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  function playNoiseBurst(duration, cutoff, volume) {
    if (muted) return;
    var c = ensureContext();
    if (!c) return;
    var length = Math.max(1, Math.floor(c.sampleRate * duration));
    var buffer = c.createBuffer(1, length, c.sampleRate);
    var data = buffer.getChannelData(0);
    for (var i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    var src = c.createBufferSource();
    src.buffer = buffer;
    var filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff || 600;
    var gain = c.createGain();
    gain.gain.setValueAtTime(volume || 0.08, c.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(c.destination);
    src.start();
    src.stop(c.currentTime + duration + 0.02);
  }

  function startAmbience() {
    var c = ensureContext();
    if (!c || ambienceNode) return;
    var length = c.sampleRate * 4;
    var buffer = c.createBuffer(1, length, c.sampleRate);
    var data = buffer.getChannelData(0);
    for (var i = 0; i < length; i++) {
      var wave = 0.5 + 0.5 * Math.sin((i / length) * Math.PI * 2);
      data[i] = (Math.random() * 2 - 1) * (0.35 + wave * 0.65);
    }
    var src = c.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    var filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 340;

    ambienceGain = c.createGain();
    ambienceGain.gain.value = muted ? 0 : 0.035;

    src.connect(filter);
    filter.connect(ambienceGain);
    ambienceGain.connect(c.destination);
    src.start();
    ambienceNode = src;
  }

  function stopAmbience() {
    if (ambienceNode) {
      try { ambienceNode.stop(); } catch (e) {}
      ambienceNode = null;
      ambienceGain = null;
    }
  }

  return Object.freeze({
    unlock: unlock,
    toggleMute: toggleMute,
    isMuted: isMuted,
    startAmbience: startAmbience,
    stopAmbience: stopAmbience,
    playClick: function () {
      playTone(620, 480, 0.045, 'triangle', 0.05);
    },
    playGavel: function () {
      playTone(180, 88, 0.14, 'triangle', 0.14);
      playTone(260, 120, 0.08, 'square', 0.04, 0.01);
    },
    playOverride: function () {
      playTone(130, 52, 0.42, 'sawtooth', 0.11);
      playTone(195, 76, 0.36, 'triangle', 0.09, 0.03);
    },
    playGodPower: function () {
      playTone(392, 523, 0.25, 'sine', 0.09);
      playTone(587, 784, 0.35, 'triangle', 0.07, 0.08);
    },
    playBirth: function () {
      playTone(523, 523, 0.22, 'sine', 0.08);
      playTone(659, 659, 0.22, 'sine', 0.08, 0.12);
      playTone(784, 784, 0.38, 'sine', 0.09, 0.24);
    },
    playFuneral: function () {
      playTone(196, 174, 0.5, 'sine', 0.1);
      playTone(146, 130, 0.7, 'triangle', 0.09, 0.28);
    },
    playEpidemicResolution: function () {
      playTone(220, 294, 0.55, 'sine', 0.08, 0.02);
      playTone(330, 440, 0.7, 'triangle', 0.07, 0.2);
      playTone(440, 523, 0.85, 'sine', 0.06, 0.42);
    },
    playReconstructionTheme: function () {
      var notes = [
        [261.63, 0.0, 0.9], [329.63, 0.25, 0.9], [392.0, 0.5, 1.0],
        [349.23, 1.15, 0.9], [440.0, 1.4, 0.9], [523.25, 1.65, 1.3],
        [392.0, 2.5, 1.1], [493.88, 2.75, 1.1], [587.33, 3.0, 1.6]
      ];
      notes.forEach(function (n) {
        playTone(n[0], n[0] * 1.005, n[2], 'sine', 0.055, n[1]);
      });
    },
    playClash: function () {
      playNoiseBurst(0.14, 900, 0.12);
      playTone(150, 65, 0.14, 'sawtooth', 0.08);
    },
    playCraft: function () {
      playTone(440, 550, 0.09, 'square', 0.04);
      playTone(660, 720, 0.12, 'triangle', 0.06, 0.08);
    },
    playWarning: function () {
      playTone(880, 740, 0.12, 'triangle', 0.09, 0);
      playTone(660, 520, 0.16, 'triangle', 0.1, 0.13);
    }
  });
});
