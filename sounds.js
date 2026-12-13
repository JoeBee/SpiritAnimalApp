/**
 * Spirit Animal Snap — Pure Vanilla Web Audio Cute Animal Sound Synthesizer
 * Generates 18 bright, loud, expressive kid-friendly animal sounds with zero audio files.
 */

(function (global) {
  'use strict';

  let audioCtx = null;
  let masterBus = null;
  let noiseBuffer = null;

  // Global boost & stretch for animal calls so they are loud and clearly audible on speakers
  const ANIMAL_TIME_SCALE = 1.55;
  const ANIMAL_VOL_BOOST = 2.1;

  function ensureContext() {
    if (!audioCtx) {
      const Ctx = global.AudioContext || global.webkitAudioContext;
      if (!Ctx) return null;
      audioCtx = new Ctx();
      masterBus = null;
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    if (!masterBus) {
      const gain = audioCtx.createGain();
      gain.gain.setValueAtTime(1.45, audioCtx.currentTime);
      if (typeof audioCtx.createDynamicsCompressor === 'function') {
        const comp = audioCtx.createDynamicsCompressor();
        comp.threshold.setValueAtTime(-12, audioCtx.currentTime);
        comp.knee.setValueAtTime(18, audioCtx.currentTime);
        comp.ratio.setValueAtTime(6, audioCtx.currentTime);
        comp.attack.setValueAtTime(0.005, audioCtx.currentTime);
        comp.release.setValueAtTime(0.15, audioCtx.currentTime);
        gain.connect(comp);
        comp.connect(audioCtx.destination);
      } else {
        gain.connect(audioCtx.destination);
      }
      masterBus = gain;
    }
    return audioCtx;
  }

  function getNoiseBuffer(ctx) {
    if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) {
      return noiseBuffer;
    }
    const len = ctx.sampleRate * 2.0;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    noiseBuffer = buf;
    return buf;
  }

  // Smooth pitched tone with sustain plateau so notes sound full and loud
  function tone(ctx, opts) {
    const scale = opts.unscaled ? 1 : ANIMAL_TIME_SCALE;
    const boost = opts.unscaled ? 1.2 : ANIMAL_VOL_BOOST;
    const t0 = ctx.currentTime + (opts.delay || 0) * scale;
    const dur = (opts.duration || 0.25) * scale;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = opts.type || 'sine';

    const freqs = opts.freqs || [[0, opts.freq || 440]];
    osc.frequency.setValueAtTime(freqs[0][1], t0);
    for (let i = 1; i < freqs.length; i++) {
      const [frac, f] = freqs[i];
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, f), t0 + dur * frac);
    }

    if (opts.vibratoHz && opts.vibratoDepth) {
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.setValueAtTime(opts.vibratoHz, t0);
      lfoGain.gain.setValueAtTime(opts.vibratoDepth, t0);
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);
      lfo.start(t0);
      lfo.stop(t0 + dur + 0.04);
    }

    const peak = Math.min(0.85, (opts.vol || 0.22) * boost);
    const attack = Math.min(opts.attack || 0.03, dur * 0.2);
    const sustainEnd = t0 + dur * (opts.sustainFrac || 0.62);

    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(peak, t0 + attack);
    gain.gain.setValueAtTime(peak * 0.92, sustainEnd);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    let tail = osc;
    if (opts.filterType) {
      const flt = ctx.createBiquadFilter();
      flt.type = opts.filterType;
      flt.frequency.setValueAtTime(opts.filterFreq || 1000, t0);
      if (opts.filterEndFreq) {
        flt.frequency.exponentialRampToValueAtTime(Math.max(40, opts.filterEndFreq), t0 + dur);
      }
      if (opts.filterQ) flt.Q.setValueAtTime(opts.filterQ, t0);
      tail.connect(flt);
      tail = flt;
    }

    tail.connect(gain);
    gain.connect(masterBus || ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  // Filtered noise burst for puffs, splashes, crunches, and chuffs
  function noise(ctx, opts) {
    const scale = opts.unscaled ? 1 : ANIMAL_TIME_SCALE;
    const boost = opts.unscaled ? 1.2 : ANIMAL_VOL_BOOST;
    const t0 = ctx.currentTime + (opts.delay || 0) * scale;
    const dur = (opts.duration || 0.22) * scale;
    const src = ctx.createBufferSource();
    src.buffer = getNoiseBuffer(ctx);

    const flt = ctx.createBiquadFilter();
    flt.type = opts.filterType || 'bandpass';
    flt.frequency.setValueAtTime(opts.freq || 1000, t0);
    if (opts.endFreq) {
      flt.frequency.exponentialRampToValueAtTime(Math.max(60, opts.endFreq), t0 + dur);
    }
    flt.Q.setValueAtTime(opts.q || 1.4, t0);

    const gain = ctx.createGain();
    const peak = Math.min(0.75, (opts.vol || 0.16) * boost);
    const attack = Math.min(0.025, dur * 0.2);
    const sustainEnd = t0 + dur * 0.55;

    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(peak, t0 + attack);
    gain.gain.setValueAtTime(peak * 0.85, sustainEnd);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    src.connect(flt);
    flt.connect(gain);
    gain.connect(masterBus || ctx.destination);
    src.start(t0);
    src.stop(t0 + dur + 0.04);
  }

  // Cute, loud, expressive sounds for all 18 Spirit Animals (~1.1s–1.6s each)
  const ANIMAL_SOUNDS = {
    // 🦉 Warm hollow "Hoo — hoo — hoooo!"
    owl(ctx) {
      tone(ctx, { type: 'sine', delay: 0, duration: 0.22, freqs: [[0, 560], [0.5, 510], [1, 450]], vol: 0.28 });
      tone(ctx, { type: 'sine', delay: 0.27, duration: 0.20, freqs: [[0, 540], [1, 440]], vol: 0.26 });
      tone(ctx, { type: 'sine', delay: 0.52, duration: 0.48, freqs: [[0, 500], [0.35, 530], [1, 390]], vibratoHz: 5.5, vibratoDepth: 11, vol: 0.3 });
    },

    // 🐰 Springy "boing-boing-boing-squeak!"
    rabbit(ctx) {
      tone(ctx, { type: 'triangle', delay: 0, duration: 0.18, freqs: [[0, 320], [1, 740]], vol: 0.26 });
      tone(ctx, { type: 'triangle', delay: 0.2, duration: 0.18, freqs: [[0, 380], [1, 860]], vol: 0.27 });
      tone(ctx, { type: 'triangle', delay: 0.4, duration: 0.20, freqs: [[0, 440], [1, 980]], vol: 0.27 });
      tone(ctx, { type: 'sine', delay: 0.64, duration: 0.16, freqs: [[0, 1120], [0.5, 1480], [1, 1040]], vol: 0.22 });
    },

    // 🐺 Expressive playful "Awoooooooo!"
    wolf(ctx) {
      tone(ctx, {
        type: 'triangle',
        delay: 0,
        duration: 0.92,
        freqs: [[0, 290], [0.22, 580], [0.68, 560], [1, 320]],
        vibratoHz: 6,
        vibratoDepth: 16,
        filterType: 'lowpass',
        filterFreq: 1600,
        vol: 0.3
      });
      tone(ctx, { type: 'sine', delay: 0.05, duration: 0.85, freqs: [[0, 295], [0.22, 585], [0.68, 565], [1, 325]], vol: 0.16 });
    },

    // 🦊 Bright playful "Yip! Yip! Yip!"
    fox(ctx) {
      [0, 0.23, 0.48].forEach((d, idx) => {
        const up = 1 + idx * 0.06;
        tone(ctx, { type: 'triangle', delay: d, duration: 0.18, freqs: [[0, 580 * up], [0.45, 1220 * up], [1, 680 * up]], vol: 0.27 });
      });
    },

    // 🐱 Sweet classic "Mee-oww~ Mee-oww~"
    cat(ctx) {
      [0, 0.5].forEach((d, i) => {
        const p = i === 1 ? 1.07 : 1;
        tone(ctx, {
          type: 'sawtooth',
          delay: d,
          duration: 0.44,
          freqs: [[0, 520 * p], [0.32, 850 * p], [0.7, 700 * p], [1, 450 * p]],
          filterType: 'bandpass',
          filterFreq: 1450,
          filterEndFreq: 950,
          filterQ: 2.0,
          vol: 0.28
        });
        tone(ctx, { type: 'sine', delay: d, duration: 0.42, freqs: [[0, 520 * p], [0.32, 850 * p], [1, 450 * p]], vol: 0.18 });
      });
    },

    // 🦁 Mighty friendly "Rooooaaaaarrr!"
    lion(ctx) {
      tone(ctx, {
        type: 'sawtooth',
        delay: 0,
        duration: 0.86,
        freqs: [[0, 230], [0.18, 280], [0.62, 160], [1, 95]],
        vibratoHz: 24,
        vibratoDepth: 16,
        filterType: 'lowpass',
        filterFreq: 1150,
        filterEndFreq: 380,
        vol: 0.3
      });
      noise(ctx, { delay: 0.04, duration: 0.72, filterType: 'bandpass', freq: 580, endFreq: 260, q: 1.4, vol: 0.2 });
    },

    // 🐻 Cozy friendly bear "Grrrr-ummm!"
    bear(ctx) {
      tone(ctx, {
        type: 'sawtooth',
        delay: 0,
        duration: 0.74,
        freqs: [[0, 175], [0.4, 138], [0.72, 158], [1, 118]],
        vibratoHz: 18,
        vibratoDepth: 10,
        filterType: 'lowpass',
        filterFreq: 620,
        vol: 0.32
      });
      tone(ctx, { type: 'triangle', delay: 0, duration: 0.72, freqs: [[0, 175], [0.5, 140], [1, 120]], vol: 0.2 });
    },

    // 🦌 Gentle fawn "Bleep!" + woodland chimes
    deer(ctx) {
      tone(ctx, { type: 'triangle', delay: 0, duration: 0.3, freqs: [[0, 610], [0.5, 810], [1, 650]], vibratoHz: 9, vibratoDepth: 13, vol: 0.25 });
      tone(ctx, { type: 'sine', delay: 0.28, duration: 0.32, freqs: [[0, 1046.5]], vol: 0.22 });
      tone(ctx, { type: 'sine', delay: 0.42, duration: 0.34, freqs: [[0, 1318.5]], vol: 0.22 });
      tone(ctx, { type: 'sine', delay: 0.56, duration: 0.4, freqs: [[0, 1567.98]], vol: 0.2 });
    },

    // 🐯 Bold "Chuff-chuff ROAAAR!"
    tiger(ctx) {
      noise(ctx, { delay: 0, duration: 0.13, filterType: 'bandpass', freq: 950, endFreq: 520, q: 1.6, vol: 0.22 });
      noise(ctx, { delay: 0.15, duration: 0.13, filterType: 'bandpass', freq: 1000, endFreq: 550, q: 1.6, vol: 0.22 });
      tone(ctx, {
        type: 'sawtooth',
        delay: 0.28,
        duration: 0.62,
        freqs: [[0, 310], [0.25, 240], [1, 125]],
        vibratoHz: 26,
        vibratoDepth: 18,
        filterType: 'lowpass',
        filterFreq: 1250,
        filterEndFreq: 420,
        vol: 0.28
      });
    },

    // 🐼 Cute bamboo munch-munch + happy squeak!
    panda(ctx) {
      noise(ctx, { delay: 0, duration: 0.1, filterType: 'bandpass', freq: 1800, q: 2.2, vol: 0.24 });
      noise(ctx, { delay: 0.16, duration: 0.1, filterType: 'bandpass', freq: 2100, q: 2.2, vol: 0.24 });
      noise(ctx, { delay: 0.32, duration: 0.1, filterType: 'bandpass', freq: 1950, q: 2.2, vol: 0.24 });
      tone(ctx, { type: 'sine', delay: 0.46, duration: 0.36, freqs: [[0, 580], [0.45, 780], [1, 610]], vol: 0.28 });
    },

    // 🐸 Classic bouncy "Ribbit! Ribbit! Ribbit!"
    frog(ctx) {
      [0, 0.28, 0.56].forEach((d, i) => {
        const up = 1 + i * 0.05;
        tone(ctx, {
          type: 'sawtooth',
          delay: d,
          duration: 0.21,
          freqs: [[0, 165 * up], [0.65, 470 * up], [1, 300 * up]],
          filterType: 'bandpass',
          filterFreq: 720,
          filterEndFreq: 1400,
          filterQ: 4.0,
          vol: 0.32
        });
      });
    },

    // 🐶 Happy "Arf! Arf! Arf!"
    puppy(ctx) {
      [0, 0.24, 0.48].forEach((d, idx) => {
        const boost = 1 + idx * 0.07;
        tone(ctx, {
          type: 'triangle',
          delay: d,
          duration: 0.18,
          freqs: [[0, 440 * boost], [0.35, 790 * boost], [1, 380 * boost]],
          vol: 0.3
        });
        noise(ctx, { delay: d, duration: 0.1, filterType: 'bandpass', freq: 1150, q: 1.8, vol: 0.16 });
      });
    },

    // 🐉 Magical fire whoosh + heroic dragon roar + shimmer
    dragon(ctx) {
      noise(ctx, { delay: 0, duration: 0.72, filterType: 'bandpass', freq: 440, endFreq: 1850, q: 1.1, vol: 0.26 });
      tone(ctx, {
        type: 'sawtooth',
        delay: 0.06,
        duration: 0.64,
        freqs: [[0, 220], [0.4, 175], [1, 110]],
        vibratoHz: 20,
        vibratoDepth: 14,
        filterType: 'lowpass',
        filterFreq: 950,
        vol: 0.24
      });
      tone(ctx, { type: 'sine', delay: 0.54, duration: 0.34, freqs: [[0, 987.7], [1, 1318.5]], vol: 0.2 });
    },

    // 🦄 Whinny + twinkling magic harp cascade
    unicorn(ctx) {
      tone(ctx, {
        type: 'triangle',
        delay: 0,
        duration: 0.38,
        freqs: [[0, 740], [0.35, 1100], [1, 660]],
        vibratoHz: 14,
        vibratoDepth: 34,
        vol: 0.24
      });
      [783.99, 987.77, 1174.66, 1567.98, 1975.53].forEach((n, i) => {
        tone(ctx, { type: 'sine', delay: 0.26 + i * 0.085, duration: 0.34, freqs: [[0, n]], vol: 0.22 });
      });
    },

    // 🐘 Big joyful brassy "Pa-wooooooo!" trumpet
    elephant(ctx) {
      tone(ctx, {
        type: 'sawtooth',
        delay: 0,
        duration: 0.82,
        freqs: [[0, 320], [0.2, 680], [0.55, 890], [0.82, 760], [1, 470]],
        vibratoHz: 11,
        vibratoDepth: 24,
        filterType: 'bandpass',
        filterFreq: 1200,
        filterEndFreq: 1700,
        filterQ: 2.3,
        vol: 0.34
      });
      tone(ctx, { type: 'triangle', delay: 0.04, duration: 0.76, freqs: [[0, 320], [0.2, 680], [0.55, 890], [1, 470]], vol: 0.16 });
    },

    // 🦈 Cheeky "Dun-dun… dun-dun… CHOMP! Splash!"
    shark(ctx) {
      tone(ctx, { type: 'triangle', delay: 0, duration: 0.18, freqs: [[0, 110]], vol: 0.34 });
      tone(ctx, { type: 'triangle', delay: 0.2, duration: 0.18, freqs: [[0, 117]], vol: 0.34 });
      tone(ctx, { type: 'triangle', delay: 0.4, duration: 0.14, freqs: [[0, 110]], vol: 0.34 });
      tone(ctx, { type: 'triangle', delay: 0.54, duration: 0.14, freqs: [[0, 117]], vol: 0.34 });
      // Snappy chomp + splash
      tone(ctx, { type: 'square', delay: 0.7, duration: 0.08, freqs: [[0, 440], [1, 120]], filterType: 'lowpass', filterFreq: 1000, vol: 0.28 });
      noise(ctx, { delay: 0.72, duration: 0.36, filterType: 'bandpass', freq: 1450, endFreq: 720, q: 1.0, vol: 0.24 });
    },

    // 🐨 Cozy snuffle-snuffle + sweet sleepy hum
    koala(ctx) {
      noise(ctx, { delay: 0, duration: 0.12, filterType: 'lowpass', freq: 760, vol: 0.22 });
      noise(ctx, { delay: 0.16, duration: 0.12, filterType: 'lowpass', freq: 720, vol: 0.22 });
      tone(ctx, { type: 'sine', delay: 0.32, duration: 0.5, freqs: [[0, 320], [0.45, 360], [1, 275]], vibratoHz: 5, vibratoDepth: 8, vol: 0.28 });
    },

    // 🦋 Breezy wing flutter + sparkling airy chime cascade
    butterfly(ctx) {
      [0, 0.11, 0.22, 0.33].forEach((d) => {
        noise(ctx, { delay: d, duration: 0.09, filterType: 'highpass', freq: 2100, vol: 0.15 });
      });
      [880, 1108.73, 1318.51, 1760, 2217.46].forEach((n, i) => {
        tone(ctx, { type: 'sine', delay: 0.16 + i * 0.09, duration: 0.36, freqs: [[0, n]], vol: 0.22 });
      });
    }
  };

  function playShutter() {
    const ctx = ensureContext();
    if (!ctx) return;
    tone(ctx, { unscaled: true, type: 'triangle', delay: 0, duration: 0.07, freqs: [[0, 520]], vol: 0.2 });
    tone(ctx, { unscaled: true, type: 'sine', delay: 0.04, duration: 0.09, freqs: [[0, 340]], vol: 0.16 });
  }

  function playPop() {
    const ctx = ensureContext();
    if (!ctx) return;
    tone(ctx, { unscaled: true, type: 'sine', delay: 0, duration: 0.08, freqs: [[0, 620]], vol: 0.16 });
  }

  function playMagicChime() {
    const ctx = ensureContext();
    if (!ctx) return;
    [523.25, 659.25, 783.99, 1046.5].forEach((n, i) => {
      tone(ctx, { unscaled: true, type: 'triangle', delay: i * 0.09, duration: 0.34, freqs: [[0, n]], vol: 0.2 });
    });
  }

  function playCountdownBeep(isFinal) {
    const ctx = ensureContext();
    if (!ctx) return;
    tone(ctx, {
      unscaled: true,
      type: 'triangle',
      delay: 0,
      duration: isFinal ? 0.16 : 0.11,
      freqs: [[0, isFinal ? 880 : 587.33]],
      vol: 0.22
    });
  }

  function playAnimalSound(animalId) {
    const ctx = ensureContext();
    if (!ctx) return;
    const fn = ANIMAL_SOUNDS[animalId];
    if (fn) {
      fn(ctx);
    } else {
      playMagicChime();
    }
  }

  global.SPIRIT_SOUNDS = {
    playShutter,
    playPop,
    playMagicChime,
    playCountdownBeep,
    playAnimalSound,
    animalIds: Object.keys(ANIMAL_SOUNDS)
  };
})(window);
