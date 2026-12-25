// Dual-Mode Web Audio API Engine for Duck Hunt
// - 'pixel' mode: Authentic retro NES mono chiptune SFX
// - 'clay'  mode: Rich stereo foley, formant-filtered cartoon voices, marimba/plucked melodies,
//                 spatial panning (by X coordinate), and warm studio room reverb.

const AudioFX = (() => {
  let ctx = null;
  let muted = false;
  let mode = 'pixel'; // 'pixel' | 'clay'
  let reverbNode = null;
  let masterDry = null;
  let masterWet = null;

  function ensureContext() {
    if (muted) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      setupMasterBus(ctx);
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function setupMasterBus(c) {
    masterDry = c.createGain();
    masterDry.gain.value = 1.0;
    masterDry.connect(c.destination);

    // Generate a warm short stereo studio room impulse response (~0.45s)
    const length = Math.floor(c.sampleRate * 0.45);
    const impulse = c.createBuffer(2, length, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        const decay = Math.pow(1 - i / length, 2.6);
        // Slightly different noise per channel for genuine stereo width
        data[i] = (Math.random() * 2 - 1) * decay * 0.45;
      }
    }
    reverbNode = c.createConvolver();
    reverbNode.buffer = impulse;

    masterWet = c.createGain();
    masterWet.gain.value = 0.28;
    reverbNode.connect(masterWet);
    masterWet.connect(c.destination);
  }

  function setMuted(val) {
    muted = !!val;
  }

  function isMuted() {
    return muted;
  }

  function setMode(newMode) {
    mode = newMode === 'clay' ? 'clay' : 'pixel';
  }

  function getMode() {
    return mode;
  }

  // Convert virtual canvas X (0..256) to stereo pan (-0.82..0.82)
  function xToPan(x) {
    if (typeof x !== 'number' || !Number.isFinite(x)) return 0;
    return Math.max(-0.82, Math.min(0.82, ((x / 256) * 2 - 1) * 0.85));
  }

  // Create a stereo-panned output node connected to dry + optional wet reverb
  function createOutput(c, pan = 0, wetAmount = 0.25) {
    const out = c.createGain();
    if (typeof c.createStereoPanner === 'function') {
      const panner = c.createStereoPanner();
      panner.pan.value = Math.max(-1, Math.min(1, pan));
      out.connect(panner);
      panner.connect(masterDry || c.destination);
      if (reverbNode && wetAmount > 0) {
        const send = c.createGain();
        send.gain.value = wetAmount;
        panner.connect(send);
        send.connect(reverbNode);
      }
    } else {
      out.connect(masterDry || c.destination);
      if (reverbNode && wetAmount > 0) {
        const send = c.createGain();
        send.gain.value = wetAmount;
        out.connect(send);
        send.connect(reverbNode);
      }
    }
    return out;
  }

  function createNoiseBuffer(c, duration) {
    const bufferSize = Math.max(1, Math.floor(c.sampleRate * duration));
    const buffer = c.createBuffer(2, bufferSize, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
    }
    return buffer;
  }

  // --- RETRO PIXEL HELPERS (Mono 8-bit) ---
  function playTone(freq, duration, type = 'square', volume = 0.14, delay = 0, slideTo = null) {
    const c = ensureContext();
    if (!c) return;
    const t0 = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + duration);
    }
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(volume, t0 + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain);
    gain.connect(masterDry || c.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  function playNoise(duration, volume = 0.25, delay = 0, highpass = 300, lowpass = 4000) {
    const c = ensureContext();
    if (!c) return;
    const t0 = c.currentTime + delay;
    const src = c.createBufferSource();
    src.buffer = createNoiseBuffer(c, duration);

    const hp = c.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(highpass, t0);

    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(lowpass, t0);

    const gain = c.createGain();
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + duration);

    src.connect(hp);
    hp.connect(lp);
    lp.connect(gain);
    gain.connect(masterDry || c.destination);

    src.start(t0);
    src.stop(t0 + duration + 0.01);
  }

  // --- CLAYMATION STEREO FOLEY & ACOUSTIC HELPERS ---
  // Warm stereo marimba / vibraphone note for stop-motion charm
  function playMarimbaNote(freq, duration, delay = 0, pan = 0, volume = 0.16) {
    const c = ensureContext();
    if (!c) return;
    const t0 = c.currentTime + delay;
    const out = createOutput(c, pan, 0.35);

    // Fundamental + 4th harmonic wood-bar overtone
    const osc1 = c.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, t0);

    const osc2 = c.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 4, t0);

    const g1 = c.createGain();
    g1.gain.setValueAtTime(0.0001, t0);
    g1.gain.linearRampToValueAtTime(volume, t0 + 0.006);
    g1.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

    const g2 = c.createGain();
    g2.gain.setValueAtTime(0.0001, t0);
    g2.gain.linearRampToValueAtTime(volume * 0.25, t0 + 0.003);
    g2.gain.exponentialRampToValueAtTime(0.0001, t0 + Math.min(0.07, duration * 0.4));

    osc1.connect(g1);
    osc2.connect(g2);
    g1.connect(out);
    g2.connect(out);

    osc1.start(t0);
    osc2.start(t0);
    osc1.stop(t0 + duration + 0.03);
    osc2.stop(t0 + duration + 0.03);
  }

  // Stereo shotgun / cartoon hunting blast (varies by weapon: zapper, shotgun, rapid)
  function clayShot(x, weapon = 'zapper') {
    const c = ensureContext();
    if (!c) return;
    const t0 = c.currentTime;
    const pan = xToPan(x);

    if (weapon === 'shotgun') {
      // Heavy booming double-barrel stereo shotgun blast
      const punchOut = createOutput(c, pan * 0.4, 0.25);
      const sub = c.createOscillator();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(115, t0);
      sub.frequency.exponentialRampToValueAtTime(26, t0 + 0.28);
      const subGain = c.createGain();
      subGain.gain.setValueAtTime(0.55, t0);
      subGain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.3);
      sub.connect(subGain);
      subGain.connect(punchOut);
      sub.start(t0);
      sub.stop(t0 + 0.32);

      [-0.38, 0, 0.38].forEach((spread, idx) => {
        const layerOut = createOutput(c, Math.max(-0.92, Math.min(0.92, pan + spread)), 0.65);
        const src = c.createBufferSource();
        src.buffer = createNoiseBuffer(c, 0.45);
        const bp = c.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(750 + idx * 650, t0);
        bp.frequency.exponentialRampToValueAtTime(180, t0 + 0.4);
        bp.Q.value = 0.65;
        const g = c.createGain();
        g.gain.setValueAtTime(0.001, t0);
        g.gain.linearRampToValueAtTime(0.32, t0 + 0.005);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.42);
        src.connect(bp);
        bp.connect(g);
        g.connect(layerOut);
        src.start(t0);
        src.stop(t0 + 0.45);
      });
      // Pump-action rack sound slightly after
      playMarimbaNote(420, 0.05, 0.16, pan, 0.06);
      playMarimbaNote(560, 0.05, 0.22, pan, 0.06);
      return;
    }

    if (weapon === 'rapid') {
      // Crisp, tight, snappy carbine pop
      const out = createOutput(c, pan, 0.28);
      const pop = c.createOscillator();
      pop.type = 'triangle';
      pop.frequency.setValueAtTime(320, t0);
      pop.frequency.exponentialRampToValueAtTime(72, t0 + 0.09);
      const pg = c.createGain();
      pg.gain.setValueAtTime(0.32, t0);
      pg.gain.exponentialRampToValueAtTime(0.001, t0 + 0.1);
      pop.connect(pg);
      pg.connect(out);
      pop.start(t0);
      pop.stop(t0 + 0.11);

      const src = c.createBufferSource();
      src.buffer = createNoiseBuffer(c, 0.14);
      const hp = c.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 1200;
      const ng = c.createGain();
      ng.gain.setValueAtTime(0.24, t0);
      ng.gain.exponentialRampToValueAtTime(0.001, t0 + 0.13);
      src.connect(hp);
      hp.connect(ng);
      ng.connect(out);
      src.start(t0);
      src.stop(t0 + 0.14);
      return;
    }

    // Default 'zapper': balanced stereo rifle shot
    const punchOut = createOutput(c, pan * 0.5, 0.15);
    const sub = c.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(145, t0);
    sub.frequency.exponentialRampToValueAtTime(34, t0 + 0.18);
    const subGain = c.createGain();
    subGain.gain.setValueAtTime(0.42, t0);
    subGain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.2);
    sub.connect(subGain);
    subGain.connect(punchOut);
    sub.start(t0);
    sub.stop(t0 + 0.22);

    [-0.22, 0.22].forEach((spread, idx) => {
      const layerOut = createOutput(c, Math.max(-0.9, Math.min(0.9, pan + spread)), 0.55);
      const src = c.createBufferSource();
      src.buffer = createNoiseBuffer(c, 0.34);

      const bp = c.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(idx === 0 ? 1100 : 2100, t0);
      bp.frequency.exponentialRampToValueAtTime(280, t0 + 0.28);
      bp.Q.value = 0.85;

      const g = c.createGain();
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(0.32, t0 + 0.004);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.32);

      src.connect(bp);
      bp.connect(g);
      g.connect(layerOut);
      src.start(t0);
      src.stop(t0 + 0.34);
    });

    playMarimbaNote(980, 0.04, 0.09, pan, 0.05);
  }

  // Expressive organic stereo dog giggle/chuckle (formant-filtered voice + breath)
  function clayDogLaugh(x) {
    const c = ensureContext();
    if (!c) return;
    const basePan = xToPan(x);
    const syllables = [
      { t: 0.00, f0: 215, f1: 270, pan: -0.25 },
      { t: 0.12, f0: 245, f1: 310, pan: 0.25 },
      { t: 0.24, f0: 210, f1: 265, pan: -0.22 },
      { t: 0.36, f0: 250, f1: 315, pan: 0.22 },
      { t: 0.48, f0: 205, f1: 255, pan: -0.18 },
      { t: 0.60, f0: 235, f1: 280, pan: 0.18 },
    ];

    syllables.forEach((s) => {
      const t0 = c.currentTime + s.t;
      const out = createOutput(c, Math.max(-0.85, Math.min(0.85, basePan * 0.4 + s.pan)), 0.38);

      // Glottal voice source (sawtooth + triangle)
      const osc = c.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(s.f0, t0);
      osc.frequency.exponentialRampToValueAtTime(s.f1, t0 + 0.045);
      osc.frequency.exponentialRampToValueAtTime(s.f0 * 0.86, t0 + 0.105);

      // Dual formant filters for playful "heh-heh!" vocal resonance
      const form1 = c.createBiquadFilter();
      form1.type = 'bandpass';
      form1.frequency.setValueAtTime(680, t0);
      form1.Q.value = 3.2;

      const form2 = c.createBiquadFilter();
      form2.type = 'bandpass';
      form2.frequency.setValueAtTime(1650, t0);
      form2.Q.value = 4.0;

      const env = c.createGain();
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(0.24, t0 + 0.014);
      env.gain.exponentialRampToValueAtTime(0.001, t0 + 0.105);

      osc.connect(form1);
      osc.connect(form2);
      form1.connect(env);
      form2.connect(env);
      env.connect(out);

      osc.start(t0);
      osc.stop(t0 + 0.12);

      // Breathy "h" aspiration puff at start of each chuckle
      const breath = c.createBufferSource();
      breath.buffer = createNoiseBuffer(c, 0.06);
      const bp = c.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1400, t0);
      bp.Q.value = 1.8;
      const bg = c.createGain();
      bg.gain.setValueAtTime(0.08, t0);
      bg.gain.exponentialRampToValueAtTime(0.001, t0 + 0.055);
      breath.connect(bp);
      bp.connect(bg);
      bg.connect(out);
      breath.start(t0);
      breath.stop(t0 + 0.06);
    });
  }

  // Organic warm dog bark ("Woof!")
  function clayBark(x) {
    const c = ensureContext();
    if (!c) return;
    const t0 = c.currentTime;
    const out = createOutput(c, xToPan(x), 0.32);

    const osc = c.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(185, t0);
    osc.frequency.exponentialRampToValueAtTime(290, t0 + 0.035);
    osc.frequency.exponentialRampToValueAtTime(115, t0 + 0.15);

    const form = c.createBiquadFilter();
    form.type = 'bandpass';
    form.frequency.setValueAtTime(520, t0);
    form.frequency.exponentialRampToValueAtTime(340, t0 + 0.15);
    form.Q.value = 2.4;

    const g = c.createGain();
    g.gain.setValueAtTime(0.001, t0);
    g.gain.linearRampToValueAtTime(0.32, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.16);

    osc.connect(form);
    form.connect(g);
    g.connect(out);
    osc.start(t0);
    osc.stop(t0 + 0.18);
  }

  // Realistic cartoon duck quack panned to duck's X
  function clayQuack(x) {
    const c = ensureContext();
    if (!c) return;
    const t0 = c.currentTime;
    const out = createOutput(c, xToPan(x), 0.3);

    const osc = c.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(260, t0);
    osc.frequency.exponentialRampToValueAtTime(340, t0 + 0.03);
    osc.frequency.exponentialRampToValueAtTime(220, t0 + 0.13);

    // Nasal duck formants
    const f1 = c.createBiquadFilter();
    f1.type = 'bandpass';
    f1.frequency.setValueAtTime(850, t0);
    f1.frequency.exponentialRampToValueAtTime(620, t0 + 0.13);
    f1.Q.value = 4.5;

    const f2 = c.createBiquadFilter();
    f2.type = 'bandpass';
    f2.frequency.setValueAtTime(1750, t0);
    f2.Q.value = 5.0;

    const g = c.createGain();
    g.gain.setValueAtTime(0.001, t0);
    g.gain.linearRampToValueAtTime(0.22, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.14);

    osc.connect(f1);
    osc.connect(f2);
    f1.connect(g);
    f2.connect(g);
    g.connect(out);
    osc.start(t0);
    osc.stop(t0 + 0.15);
  }

  // Soft feathery wing flap
  function clayFlap(x) {
    const c = ensureContext();
    if (!c) return;
    const pan = xToPan(x);
    [0, 0.075].forEach((delay) => {
      const t0 = c.currentTime + delay;
      const out = createOutput(c, pan, 0.22);
      const src = c.createBufferSource();
      src.buffer = createNoiseBuffer(c, 0.065);
      const bp = c.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(420, t0);
      bp.frequency.exponentialRampToValueAtTime(900, t0 + 0.05);
      bp.Q.value = 1.4;
      const g = c.createGain();
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(0.14, t0 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.06);
      src.connect(bp);
      bp.connect(g);
      g.connect(out);
      src.start(t0);
      src.stop(t0 + 0.065);
    });
  }

  // Cartoon slide-whistle falling duck panned to X
  function clayDuckFall(x) {
    const c = ensureContext();
    if (!c) return;
    const t0 = c.currentTime + 0.02;
    const out = createOutput(c, xToPan(x), 0.35);

    const osc = c.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1180, t0);
    osc.frequency.exponentialRampToValueAtTime(240, t0 + 0.44);

    // Gentle vibrato for comical tumble
    const lfo = c.createOscillator();
    const lfoGain = c.createGain();
    lfo.frequency.value = 16;
    lfoGain.gain.value = 28;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    const g = c.createGain();
    g.gain.setValueAtTime(0.001, t0);
    g.gain.linearRampToValueAtTime(0.16, t0 + 0.025);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.45);

    osc.connect(g);
    g.connect(out);
    osc.start(t0);
    lfo.start(t0);
    osc.stop(t0 + 0.47);
    lfo.stop(t0 + 0.47);
  }

  // Chunky clay thump + bush rustle
  function clayDuckThud(x) {
    const c = ensureContext();
    if (!c) return;
    const t0 = c.currentTime;
    const out = createOutput(c, xToPan(x), 0.25);

    const thump = c.createOscillator();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(155, t0);
    thump.frequency.exponentialRampToValueAtTime(42, t0 + 0.14);
    const tg = c.createGain();
    tg.gain.setValueAtTime(0.32, t0);
    tg.gain.exponentialRampToValueAtTime(0.001, t0 + 0.15);
    thump.connect(tg);
    tg.connect(out);
    thump.start(t0);
    thump.stop(t0 + 0.16);

    // Leaf rustle
    const rustle = c.createBufferSource();
    rustle.buffer = createNoiseBuffer(c, 0.14);
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1800;
    bp.Q.value = 1.2;
    const rg = c.createGain();
    rg.gain.setValueAtTime(0.14, t0);
    rg.gain.exponentialRampToValueAtTime(0.001, t0 + 0.13);
    rustle.connect(bp);
    bp.connect(rg);
    rg.connect(out);
    rustle.start(t0);
    rustle.stop(t0 + 0.14);
  }

  // --- PUBLIC API (Automatically dispatches to Pixel or Clay audio engine) ---
  function shot(x = 128, weapon = 'zapper') {
    if (mode === 'clay') return clayShot(x, weapon);
    if (weapon === 'shotgun') {
      playNoise(0.28, 0.42, 0, 120, 2600);
      playTone(135, 0.18, 'sawtooth', 0.26, 0, 32);
      return;
    }
    if (weapon === 'rapid') {
      playNoise(0.09, 0.26, 0, 600, 4600);
      playTone(320, 0.07, 'square', 0.18, 0, 95);
      return;
    }
    playNoise(0.18, 0.34, 0, 200, 3200);
    playTone(190, 0.12, 'sawtooth', 0.22, 0, 42);
  }

  function armorClang(x = 128) {
    if (mode === 'clay') {
      const pan = xToPan(x);
      playMarimbaNote(1280, 0.16, 0, pan, 0.22);
      playMarimbaNote(1920, 0.12, 0.02, pan, 0.15);
      return;
    }
    playTone(1150, 0.08, 'square', 0.16, 0, 820);
    playTone(1640, 0.06, 'triangle', 0.12, 0.03, 980);
  }

  function goldenHit(x = 128) {
    if (mode === 'clay') {
      const pan = xToPan(x);
      playMarimbaNote(1046.5, 0.18, 0.0, pan - 0.15, 0.18);
      playMarimbaNote(1318.5, 0.18, 0.06, pan, 0.18);
      playMarimbaNote(1567.98, 0.26, 0.12, pan + 0.15, 0.2);
      return;
    }
    playTone(1046.5, 0.07, 'square', 0.12, 0.0);
    playTone(1318.5, 0.07, 'square', 0.12, 0.06);
    playTone(1567.98, 0.14, 'square', 0.14, 0.12);
  }

  function weaponSwitch() {
    if (mode === 'clay') {
      playMarimbaNote(440, 0.07, 0, -0.15, 0.12);
      playMarimbaNote(660, 0.09, 0.04, 0.15, 0.12);
      return;
    }
    playTone(440, 0.04, 'square', 0.1, 0, 660);
  }

  function emptyClick(x = 128) {
    if (mode === 'clay') {
      playMarimbaNote(760, 0.05, 0, xToPan(x), 0.08);
      return;
    }
    playTone(520, 0.04, 'square', 0.08, 0, 260);
  }

  function quack(x = 128) {
    if (mode === 'clay') return clayQuack(x);
    playTone(460, 0.07, 'sawtooth', 0.09, 0, 310);
    playTone(420, 0.06, 'square', 0.06, 0.06, 280);
  }

  function flap(x = 128) {
    if (mode === 'clay') return clayFlap(x);
    playNoise(0.04, 0.06, 0, 600, 1800);
  }

  function duckFall(x = 128) {
    if (mode === 'clay') return clayDuckFall(x);
    playTone(980, 0.42, 'triangle', 0.14, 0.02, 220);
  }

  function duckThud(x = 128) {
    if (mode === 'clay') return clayDuckThud(x);
    playTone(130, 0.12, 'triangle', 0.22, 0, 48);
    playNoise(0.08, 0.16, 0, 80, 600);
  }

  function bark(x = 128) {
    if (mode === 'clay') return clayBark(x);
    playTone(340, 0.07, 'sawtooth', 0.16, 0, 520);
    playTone(500, 0.08, 'sawtooth', 0.14, 0.06, 260);
  }

  function dogLaugh(x = 128) {
    if (mode === 'clay') return clayDogLaugh(x);
    const notes = [392, 466, 392, 466, 392, 466];
    notes.forEach((n, i) => {
      playTone(n, 0.08, 'square', 0.12, i * 0.095, n * 0.92);
    });
  }

  function duckCaught(x = 128) {
    if (mode === 'clay') {
      const melody = [
        [523.25, 0.16, 0.00, -0.35],
        [659.25, 0.16, 0.10, -0.10],
        [783.99, 0.18, 0.20, 0.15],
        [1046.5, 0.36, 0.31, 0.35],
      ];
      melody.forEach(([f, d, t, p]) => {
        playMarimbaNote(f, d, t, p, 0.16);
        playMarimbaNote(f * 0.5, d, t, -p * 0.6, 0.08);
      });
      return;
    }
    const melody = [
      [523.25, 0.09, 0.0],
      [659.25, 0.09, 0.1],
      [783.99, 0.11, 0.2],
      [1046.5, 0.22, 0.32],
    ];
    melody.forEach(([f, d, t]) => playTone(f, d, 'square', 0.13, t));
  }

  function introJingle() {
    if (mode === 'clay') {
      const melody = [
        [392.0, 0.18, 0.00, -0.35],
        [493.88, 0.18, 0.12, -0.15],
        [587.33, 0.18, 0.24, 0.10],
        [783.99, 0.28, 0.36, 0.35],
        [659.25, 0.16, 0.56, -0.15],
        [783.99, 0.42, 0.68, 0.25],
      ];
      melody.forEach(([f, d, t, p]) => {
        playMarimbaNote(f, d, t, p, 0.16);
        playMarimbaNote(f * 0.5, d * 1.1, t, -p, 0.08);
      });
      return;
    }
    const melody = [
      [392.0, 0.11, 0.0],
      [493.88, 0.11, 0.12],
      [587.33, 0.11, 0.24],
      [783.99, 0.18, 0.36],
      [659.25, 0.11, 0.56],
      [783.99, 0.28, 0.68],
    ];
    melody.forEach(([f, d, t]) => playTone(f, d, 'square', 0.12, t));
  }

  function roundClear() {
    if (mode === 'clay') {
      const melody = [
        [523.25, 0.18, 0.00, -0.4],
        [587.33, 0.18, 0.11, -0.2],
        [659.25, 0.18, 0.22, 0.0],
        [783.99, 0.24, 0.33, 0.25],
        [659.25, 0.16, 0.51, -0.1],
        [1046.5, 0.48, 0.62, 0.35],
      ];
      melody.forEach(([f, d, t, p]) => {
        playMarimbaNote(f, d, t, p, 0.16);
        playMarimbaNote(f * 0.5, d, t, -p, 0.08);
      });
      return;
    }
    const melody = [
      [523.25, 0.1, 0.0],
      [587.33, 0.1, 0.11],
      [659.25, 0.1, 0.22],
      [783.99, 0.16, 0.33],
      [659.25, 0.1, 0.51],
      [1046.5, 0.32, 0.62],
    ];
    melody.forEach(([f, d, t]) => playTone(f, d, 'square', 0.13, t));
  }

  function perfectBonus() {
    if (mode === 'clay') {
      const melody = [
        [659.25, 0.16, 0.00, -0.4],
        [783.99, 0.16, 0.10, -0.2],
        [987.77, 0.16, 0.20, 0.1],
        [1046.5, 0.22, 0.30, 0.3],
        [1318.5, 0.48, 0.44, 0.0],
      ];
      melody.forEach(([f, d, t, p]) => {
        playMarimbaNote(f, d, t, p, 0.16);
        playMarimbaNote(f * 0.5, d, t, -p, 0.08);
      });
      return;
    }
    const melody = [
      [659.25, 0.09, 0.0],
      [783.99, 0.09, 0.1],
      [987.77, 0.09, 0.2],
      [1046.5, 0.12, 0.3],
      [1318.5, 0.3, 0.44],
    ];
    melody.forEach(([f, d, t]) => playTone(f, d, 'square', 0.13, t));
  }

  function gameOver() {
    if (mode === 'clay') {
      const melody = [
        [392.0, 0.26, 0.0, -0.25],
        [369.99, 0.26, 0.2, 0.25],
        [349.23, 0.26, 0.4, -0.25],
        [329.63, 0.60, 0.6, 0.0],
      ];
      melody.forEach(([f, d, t, p]) => {
        playMarimbaNote(f, d, t, p, 0.16);
        playMarimbaNote(f * 0.5, d, t, -p, 0.09);
      });
      return;
    }
    const melody = [
      [392.0, 0.18, 0.0],
      [369.99, 0.18, 0.2],
      [349.23, 0.18, 0.4],
      [329.63, 0.45, 0.6],
    ];
    melody.forEach(([f, d, t]) => playTone(f, d, 'square', 0.13, t));
  }

  function menuSelect() {
    if (mode === 'clay') {
      playMarimbaNote(587.33, 0.11, 0, -0.2, 0.14);
      playMarimbaNote(880.0, 0.14, 0.05, 0.2, 0.14);
      return;
    }
    playTone(660, 0.06, 'square', 0.1, 0, 880);
  }

  return {
    ensureContext,
    setMuted,
    isMuted,
    setMode,
    getMode,
    shot,
    armorClang,
    goldenHit,
    weaponSwitch,
    emptyClick,
    quack,
    flap,
    duckFall,
    duckThud,
    bark,
    dogLaugh,
    duckCaught,
    introJingle,
    roundClear,
    perfectBonus,
    gameOver,
    menuSelect,
  };
})();
