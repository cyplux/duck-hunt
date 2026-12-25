// Duck Hunt — Retro Browser Game Engine (256x240 NES virtual resolution)

(() => {
  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');
  const btnWeapon = document.getElementById('btn-weapon');
  const btnStyle = document.getElementById('btn-style');
  const btnMute = document.getElementById('btn-mute');
  const btnPause = document.getElementById('btn-pause');
  const btnCrt = document.getElementById('btn-crt');
  const screenWrapper = document.getElementById('screen-wrapper');
  const footerHi = document.getElementById('footer-hi');

  const W = 256;
  const H = 240;
  const GRASS_Y = 154;
  const SKY_NORMAL = '#5ca8ff';
  const SKY_FLYAWAY = '#f09090';
  const HI_KEY = 'duck_hunt_retro_hiscore_v1';
  const STYLE_KEY = 'duck_hunt_visual_style_v1';
  const WEAPON_KEY = 'duck_hunt_weapon_v1';

  const THEMES = [
    { id: 'morning', label: 'PAGI CERAH' },
    { id: 'sunset', label: 'SORE SENJA' },
    { id: 'night', label: 'MALAM HARI' },
    { id: 'snow', label: 'MUSIM SALJU' },
  ];

  const WEAPONS = {
    zapper: { id: 'zapper', label: 'ZAPPER', ammo: 3, radius: 20, multiHit: false, scoreMult: 1.0 },
    shotgun: { id: 'shotgun', label: 'SHOTGUN', ammo: 2, radius: 34, multiHit: true, scoreMult: 1.0 },
    rapid: { id: 'rapid', label: 'RAPID', ammo: 5, radius: 15, multiHit: false, scoreMult: 1.25 },
  };
  const WEAPON_ORDER = ['zapper', 'shotgun', 'rapid'];

  let visualStyle = loadVisualStyle(); // 'pixel' | 'clay'
  let currentWeapon = loadWeapon(); // 'zapper' | 'shotgun' | 'rapid'

  function loadVisualStyle() {
    try {
      const saved = localStorage.getItem(STYLE_KEY);
      return saved === 'clay' ? 'clay' : 'pixel';
    } catch {
      return 'pixel';
    }
  }

  function loadWeapon() {
    try {
      const saved = localStorage.getItem(WEAPON_KEY);
      return WEAPONS[saved] ? saved : 'zapper';
    } catch {
      return 'zapper';
    }
  }

  function getThemeForRound(r) {
    return THEMES[(Math.max(1, r) - 1) % THEMES.length];
  }

  function getWeaponDef() {
    return WEAPONS[currentWeapon] || WEAPONS.zapper;
  }

  function applyWeaponUI() {
    const w = getWeaponDef();
    btnWeapon.textContent = `GUN: ${w.label}`;
    btnWeapon.classList.remove('weapon-shotgun', 'weapon-rapid');
    if (w.id === 'shotgun') btnWeapon.classList.add('weapon-shotgun');
    if (w.id === 'rapid') btnWeapon.classList.add('weapon-rapid');
    try {
      localStorage.setItem(WEAPON_KEY, currentWeapon);
    } catch {
      // ignore
    }
  }

  function setWeapon(id) {
    if (!WEAPONS[id] || currentWeapon === id) return;
    currentWeapon = id;
    applyWeaponUI();
    AudioFX.weaponSwitch();
    // If currently in active wave and haven't fired yet, adjust ammo to new weapon
    if (state === 'WAVE' && !flyAwayActive && bullets > 0) {
      bullets = Math.min(bullets, getWeaponDef().ammo);
    }
  }

  function cycleWeapon() {
    const idx = WEAPON_ORDER.indexOf(currentWeapon);
    const next = WEAPON_ORDER[(idx + 1) % WEAPON_ORDER.length];
    setWeapon(next);
  }

  function getRenderer() {
    return visualStyle === 'clay' ? ClaySprites : Sprites;
  }

  function applyVisualStyle() {
    const isClay = visualStyle === 'clay';
    const scale = isClay ? 3 : 1;
    canvas.width = W * scale;
    canvas.height = H * scale;
    screenWrapper.classList.toggle('clay-mode', isClay);
    btnStyle.textContent = isClay ? 'STYLE: CLAY' : 'STYLE: PIXEL';
    btnStyle.classList.toggle('style-clay', isClay);
    AudioFX.setMode(visualStyle);
    try {
      localStorage.setItem(STYLE_KEY, visualStyle);
    } catch {
      // ignore
    }
  }

  // Game modes: 1 = Game A (1 Duck), 2 = Game B (2 Ducks), 3 = Game C (3 Ducks Flock)
  let gameMode = 1;
  let state = 'TITLE'; // TITLE, INTRO, ROUND_BANNER, WAVE, WAVE_RESULT, ROUND_END, GAME_OVER
  let paused = false;

  let score = 0;
  let highScore = loadHighScore();
  let round = 1;
  let waveIndex = 0;
  let bullets = 3;
  let duckResults = []; // length 10 (Game A/B) or 12 (Game C)

  let ducks = [];
  let popups = [];
  let particles = []; // shot pellets, armor sparks, gold sparkles
  let ambient = initAmbientParticles();
  let waveTimer = 0;
  let flyAwayActive = false;
  let stateTimer = 0;
  let flashTimer = 0;
  let recoilTimer = 0;
  let blinkTimer = 0;
  let perfectBonusAwarded = false;

  function initAmbientParticles() {
    const arr = [];
    for (let i = 0; i < 24; i++) {
      arr.push({
        x: Math.random() * W,
        y: Math.random() * GRASS_Y,
        vx: (Math.random() - 0.5) * 14,
        vy: 14 + Math.random() * 18,
        phase: Math.random() * Math.PI * 2,
        size: 1 + Math.random() * 1.4,
      });
    }
    return arr;
  }

  function getTotalDucksForMode() {
    return gameMode === 3 ? 12 : 10;
  }

  function getTotalWavesForMode() {
    if (gameMode === 1) return 10;
    if (gameMode === 2) return 5;
    return 4;
  }

  // Pointer state in virtual 256x240 coordinates
  let pointer = { x: W / 2, y: H / 2, inside: false };

  // Dog entity
  const dog = {
    x: 24,
    y: 162,
    mode: 'walk',
    animTimer: 0,
    visible: false,
    behindGrass: false,
    caughtTypes: [],
    targetX: 128,
  };

  function loadHighScore() {
    try {
      const saved = parseInt(localStorage.getItem(HI_KEY), 10);
      return Number.isFinite(saved) && saved > 0 ? saved : 12000;
    } catch {
      return 12000;
    }
  }

  function saveHighScore(val) {
    if (val > highScore) {
      highScore = val;
      try {
        localStorage.setItem(HI_KEY, String(highScore));
      } catch {
        // Ignore storage errors
      }
    }
    footerHi.textContent = `TOP SCORE: ${padZero(highScore, 6)}`;
  }

  function padZero(num, len) {
    return String(Math.floor(num)).padStart(len, '0');
  }

  function getQuotaForRound(r) {
    const base = r <= 1 ? 6 : r <= 3 ? 7 : r <= 6 ? 8 : 9;
    return gameMode === 3 ? Math.min(11, base + 1) : base;
  }

  function getDuckSpeedForRound(r, type) {
    const base = 58 + Math.min(r - 1, 10) * 8.5;
    if (type === 'red') return base * 1.24;
    if (type === 'blue') return base * 1.46;
    if (type === 'gold') return base * 1.52;
    if (type === 'armored') return base * 0.92;
    return base;
  }

  function pickDuckType(r) {
    const roll = Math.random();
    if (roll < 0.08 + Math.min(r, 6) * 0.01) return 'gold';
    if (r >= 2 && roll < 0.22 + Math.min(r, 6) * 0.015) return 'armored';
    if (r >= 3 && roll < 0.42) return 'blue';
    if (r >= 2 && roll < 0.68) return 'red';
    if (roll < 0.14) return 'armored';
    if (roll < 0.28) return 'blue';
    if (roll < 0.52) return 'red';
    return 'green';
  }

  function startNewGame(mode) {
    gameMode = mode;
    score = 0;
    round = 1;
    paused = false;
    btnPause.textContent = 'PAUSE';
    startRoundIntro();
  }

  function startRoundIntro() {
    waveIndex = 0;
    duckResults = Array(getTotalDucksForMode()).fill('pending');
    ducks = [];
    popups = [];
    particles = [];
    flyAwayActive = false;
    perfectBonusAwarded = false;

    state = 'INTRO';
    stateTimer = 0;

    dog.visible = true;
    dog.behindGrass = false;
    dog.x = 18;
    dog.y = 162;
    dog.mode = 'walk';
    dog.animTimer = 0;

    AudioFX.introJingle();
  }

  function startWave() {
    const count = gameMode;
    const totalDucks = getTotalDucksForMode();
    const startIdx = waveIndex * count;

    bullets = getWeaponDef().ammo;
    ducks = [];
    flyAwayActive = false;
    waveTimer = Math.max(5.0, 6.8 - round * 0.2) + (gameMode === 3 ? 0.8 : 0);
    state = 'WAVE';
    stateTimer = 0;
    dog.visible = false;

    for (let i = 0; i < count; i++) {
      const slot = startIdx + i;
      if (slot < totalDucks) {
        duckResults[slot] = 'active';
      }
      const type = pickDuckType(round);
      const speed = getDuckSpeedForRound(round, type);
      const spawnX = 44 + Math.random() * 168;
      const angle = (-Math.PI / 4) - Math.random() * (Math.PI / 2);
      const vx = Math.cos(angle) * speed * (Math.random() < 0.5 ? 1 : -1);
      const vy = -Math.abs(Math.sin(angle) * speed) - 18;

      ducks.push({
        slot,
        type,
        hp: type === 'armored' ? 2 : 1,
        x: spawnX,
        y: GRASS_Y + 4,
        vx: Math.abs(vx) < 28 ? (vx < 0 ? -36 : 36) : vx,
        vy,
        speed,
        state: 'flying', // flying, shot, falling, caught, escaped, flyaway
        animTimer: Math.random() * 2,
        stateTimer: 0,
        turnTimer: type === 'gold' ? 0.38 : (0.6 + Math.random() * 1.1),
        quackTimer: 0.4 + Math.random() * 1.1,
        points: Sprites.DUCK_PALETTES[type].points * (round >= 6 ? 2 : 1),
      });
    }
    if (ducks.length > 0) {
      AudioFX.flap(ducks[0].x);
    }
  }

  function beginWaveResult() {
    state = 'WAVE_RESULT';
    stateTimer = 0;

    const caught = ducks.filter((d) => d.state === 'caught');
    dog.visible = true;
    dog.behindGrass = true;
    dog.animTimer = 0;
    dog.caughtTypes = caught.map((d) => d.type);

    if (caught.length === 0) {
      dog.x = 128;
      dog.y = GRASS_Y + 26;
      dog.mode = 'laugh';
      AudioFX.dogLaugh(dog.x);
    } else {
      const avgX = caught.reduce((acc, d) => acc + d.x, 0) / caught.length;
      dog.x = Math.max(44, Math.min(W - 44, avgX));
      dog.y = GRASS_Y + 26;
      dog.mode = caught.length >= 2 ? 'hold2' : 'hold1';
      AudioFX.duckCaught(dog.x);
    }
  }

  function finishRound() {
    state = 'ROUND_END';
    stateTimer = 0;
    dog.visible = false;

    const total = getTotalDucksForMode();
    const hits = duckResults.filter((s) => s === 'hit').length;
    const quota = getQuotaForRound(round);

    if (hits === total) {
      perfectBonusAwarded = true;
      score += 10000;
      saveHighScore(score);
      AudioFX.perfectBonus();
    } else if (hits >= quota) {
      AudioFX.roundClear();
    } else {
      AudioFX.gameOver();
    }
  }

  function triggerGameOver() {
    state = 'GAME_OVER';
    stateTimer = 0;
    dog.visible = true;
    dog.behindGrass = true;
    dog.x = 128;
    dog.y = GRASS_Y - 6;
    dog.mode = 'laugh';
    dog.animTimer = 0;
    saveHighScore(score);
    AudioFX.dogLaugh();
  }

  function spawnBurst(x, y, count, color, spread = 45) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 16 + Math.random() * spread;
      particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        color,
        life: 0.25 + Math.random() * 0.2,
        size: 1.5 + Math.random() * 1.8,
      });
    }
  }

  // Handle shooting at (x, y) in virtual coordinates
  function handleShot(x, y) {
    AudioFX.ensureContext();

    if (state === 'TITLE') {
      // Check if clicked Game A, Game B, or Game C option
      if (y >= 130 && y <= 146) {
        AudioFX.menuSelect();
        startNewGame(1);
      } else if (y >= 147 && y <= 163) {
        AudioFX.menuSelect();
        startNewGame(2);
      } else if (y >= 164 && y <= 182) {
        AudioFX.menuSelect();
        startNewGame(3);
      } else {
        AudioFX.menuSelect();
        startNewGame(gameMode);
      }
      return;
    }

    if (state === 'GAME_OVER' && stateTimer > 0.8) {
      AudioFX.menuSelect();
      state = 'TITLE';
      return;
    }

    if (paused || state !== 'WAVE' || flyAwayActive) return;

    if (bullets <= 0) {
      AudioFX.emptyClick(x);
      return;
    }

    const wDef = getWeaponDef();
    bullets -= 1;
    flashTimer = wDef.id === 'rapid' ? 0.05 : 0.08;
    recoilTimer = wDef.id === 'rapid' ? 0.08 : wDef.id === 'shotgun' ? 0.22 : 0.14;
    AudioFX.shot(x, wDef.id);

    if (wDef.id === 'shotgun') {
      spawnBurst(x, y, 10, '#fed7aa', 62);
    } else if (wDef.id === 'rapid') {
      spawnBurst(x, y, 4, '#bbf7d0', 28);
    }

    // Collect hit ducks based on weapon radius and multiHit capability
    const candidates = [];
    for (const d of ducks) {
      if (d.state !== 'flying') continue;
      const dist = Math.hypot(x - d.x, y - d.y);
      if (dist <= wDef.radius) {
        candidates.push({ duck: d, dist });
      }
    }
    candidates.sort((a, b) => a.dist - b.dist);

    const targets = wDef.multiHit ? candidates.map((c) => c.duck) : candidates.slice(0, 1).map((c) => c.duck);
    const totalDucks = getTotalDucksForMode();

    for (const hitDuck of targets) {
      if (hitDuck.hp > 1) {
        // Armored duck loses helmet first!
        hitDuck.hp -= 1;
        hitDuck.vx *= 0.85;
        hitDuck.vy *= 0.85;
        AudioFX.armorClang(hitDuck.x);
        spawnBurst(hitDuck.x, hitDuck.y - 6, 8, '#e2e8f0', 55);
        popups.push({
          x: Math.max(24, Math.min(W - 24, hitDuck.x)),
          y: Math.max(24, hitDuck.y - 8),
          text: 'CLANG!',
          color: '#cbd5e1',
          timer: 0.7,
        });
        continue;
      }

      hitDuck.state = 'shot';
      hitDuck.stateTimer = 0;
      hitDuck.vx = 0;
      hitDuck.vy = 0;

      const earned = Math.round(hitDuck.points * wDef.scoreMult);
      score += earned;
      saveHighScore(score);

      if (hitDuck.type === 'gold') {
        AudioFX.goldenHit(hitDuck.x);
        spawnBurst(hitDuck.x, hitDuck.y, 12, '#fef08a', 60);
      }

      if (hitDuck.slot < totalDucks) {
        duckResults[hitDuck.slot] = 'hit';
      }
      popups.push({
        x: Math.max(22, Math.min(W - 22, hitDuck.x)),
        y: Math.max(24, hitDuck.y - 6),
        text: String(earned),
        color: hitDuck.type === 'gold' ? '#fef08a' : '#ffffff',
        timer: 0.9,
      });
    }

    // If out of bullets and any duck is still flying, trigger fly away
    const anyFlying = ducks.some((d) => d.state === 'flying');
    if (bullets === 0 && anyFlying) {
      triggerFlyAway();
    }
  }

  function triggerFlyAway() {
    if (flyAwayActive) return;
    flyAwayActive = true;
    for (const d of ducks) {
      if (d.state === 'flying') {
        d.state = 'flyaway';
        d.vx = (d.vx >= 0 ? 1 : -1) * 28;
        d.vy = -125;
      }
    }
  }

  // Update simulation
  function update(dt) {
    blinkTimer += dt;
    if (flashTimer > 0) flashTimer = Math.max(0, flashTimer - dt);
    if (recoilTimer > 0) recoilTimer = Math.max(0, recoilTimer - dt);

    // Update floating score popups
    for (let i = popups.length - 1; i >= 0; i--) {
      popups[i].timer -= dt;
      popups[i].y -= 14 * dt;
      if (popups[i].timer <= 0) popups.splice(i, 1);
    }

    // Update burst particles (pellets, armor sparks, gold sparkles)
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 40 * dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    // Update ambient weather particles (snowflakes / fireflies)
    const themeId = getThemeForRound(round).id;
    if (themeId === 'snow' || themeId === 'night') {
      for (const a of ambient) {
        if (themeId === 'snow') {
          a.x += (a.vx + Math.sin(blinkTimer * 2 + a.phase) * 8) * dt;
          a.y += a.vy * dt;
          if (a.y > GRASS_Y + 4) {
            a.y = -4;
            a.x = Math.random() * W;
          }
          if (a.x < 0) a.x += W;
          if (a.x > W) a.x -= W;
        } else {
          // Gentle fireflies floating at night
          a.x += Math.sin(blinkTimer * 1.4 + a.phase) * 10 * dt;
          a.y += Math.cos(blinkTimer * 1.1 + a.phase) * 7 * dt;
          if (a.y < 20) a.y = 20;
          if (a.y > GRASS_Y - 6) a.y = GRASS_Y - 6;
        }
      }
    }

    if (paused) return;

    stateTimer += dt;

    if (state === 'INTRO') {
      dog.animTimer += dt;
      if (stateTimer < 1.1) {
        dog.mode = 'walk';
        dog.x += 46 * dt;
      } else if (stateTimer < 1.65) {
        dog.mode = 'sniff';
      } else if (stateTimer < 2.25) {
        dog.mode = 'walk';
        dog.x += 46 * dt;
      } else if (stateTimer < 2.75) {
        if (dog.mode !== 'alert') {
          dog.mode = 'alert';
          AudioFX.bark(dog.x);
        }
      } else if (stateTimer < 3.45) {
        dog.mode = 'jump';
        const t = (stateTimer - 2.75) / 0.7;
        dog.x += 26 * dt;
        // Parabolic arc into the grass
        dog.y = 162 - Math.sin(t * Math.PI) * 44;
        if (t > 0.55) {
          dog.behindGrass = true;
        }
      } else {
        dog.visible = false;
        state = 'ROUND_BANNER';
        stateTimer = 0;
      }
      return;
    }

    if (state === 'ROUND_BANNER') {
      if (stateTimer >= 1.35) {
        startWave();
      }
      return;
    }

    if (state === 'WAVE') {
      if (!flyAwayActive) {
        waveTimer -= dt;
        if (waveTimer <= 0) {
          triggerFlyAway();
        }
      }

      let allResolved = true;

      for (const d of ducks) {
        d.animTimer += dt;
        d.stateTimer += dt;

        if (d.state === 'flying') {
          allResolved = false;
          d.x += d.vx * dt;
          d.y += d.vy * dt;

          // Bounce off screen edges and grassline
          if (d.x < 16) {
            d.x = 16;
            d.vx = Math.abs(d.vx);
          } else if (d.x > W - 16) {
            d.x = W - 16;
            d.vx = -Math.abs(d.vx);
          }
          if (d.y < 16) {
            d.y = 16;
            d.vy = Math.abs(d.vy);
          } else if (d.y > GRASS_Y - 12) {
            d.y = GRASS_Y - 12;
            d.vy = -Math.abs(d.vy);
          }

          // Periodic random direction shifts (Gold ducks zig-zag faster)
          d.turnTimer -= dt;
          if (d.turnTimer <= 0) {
            d.turnTimer = d.type === 'gold' ? (0.32 + Math.random() * 0.35) : (0.65 + Math.random() * 1.1);
            const angle = Math.random() * Math.PI * 2;
            d.vx = Math.cos(angle) * d.speed;
            d.vy = Math.sin(angle) * d.speed;
            if (Math.abs(d.vx) < 22) d.vx = d.vx < 0 ? -28 : 28;
            if (Math.abs(d.vy) < 18) d.vy = d.vy < 0 ? -24 : 24;
          }

          // Periodic quack
          d.quackTimer -= dt;
          if (d.quackTimer <= 0) {
            d.quackTimer = 1.1 + Math.random() * 1.4;
            AudioFX.quack(d.x);
          }
        } else if (d.state === 'shot') {
          allResolved = false;
          if (d.stateTimer >= 0.34) {
            d.state = 'falling';
            d.stateTimer = 0;
            AudioFX.duckFall(d.x);
          }
        } else if (d.state === 'falling') {
          allResolved = false;
          d.y += 135 * dt;
          if (d.y >= GRASS_Y + 12) {
            d.state = 'caught';
            AudioFX.duckThud(d.x);
          }
        } else if (d.state === 'flyaway') {
          allResolved = false;
          d.x += d.vx * dt;
          d.y += d.vy * dt;
          if (d.y < -20) {
            d.state = 'escaped';
            if (d.slot < getTotalDucksForMode()) {
              duckResults[d.slot] = 'miss';
            }
          }
        }
      }

      if (allResolved) {
        beginWaveResult();
      }
      return;
    }

    if (state === 'WAVE_RESULT') {
      dog.animTimer += dt;
      // Dog pops up from behind grass, holds, then ducks back down
      if (stateTimer < 0.35) {
        const t = stateTimer / 0.35;
        dog.y = (GRASS_Y + 26) - t * 32;
      } else if (stateTimer < 1.3) {
        dog.y = GRASS_Y - 6;
      } else if (stateTimer < 1.65) {
        const t = (stateTimer - 1.3) / 0.35;
        dog.y = (GRASS_Y - 6) + t * 32;
      } else {
        dog.visible = false;
        waveIndex += 1;
        const totalWaves = getTotalWavesForMode();
        if (waveIndex >= totalWaves) {
          finishRound();
        } else {
          startWave();
        }
      }
      return;
    }

    if (state === 'ROUND_END') {
      if (stateTimer >= 2.6) {
        const hits = duckResults.filter((s) => s === 'hit').length;
        const quota = getQuotaForRound(round);
        if (hits >= quota) {
          round += 1;
          startRoundIntro();
        } else {
          triggerGameOver();
        }
      }
      return;
    }

    if (state === 'GAME_OVER') {
      dog.animTimer += dt;
    }
  }

  // Rendering helpers
  function drawPixelText(text, x, y, color = '#ffffff', size = 8, align = 'left') {
    if (visualStyle === 'clay') {
      ctx.font = `bold ${size + 1}px "Trebuchet MS", "Segoe UI", system-ui, sans-serif`;
      ctx.textAlign = align;
      ctx.textBaseline = 'top';
      ctx.fillStyle = 'rgba(35, 16, 4, 0.72)';
      ctx.fillText(text, x + 0.9, y + 1.1);
      ctx.fillStyle = color;
      ctx.fillText(text, x, y);
      return;
    }
    ctx.font = `${size}px "Press Start 2P", "Courier New", monospace`;
    ctx.textAlign = align;
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#000000';
    ctx.fillText(text, Math.round(x) + 1, Math.round(y) + 1);
    ctx.fillStyle = color;
    ctx.fillText(text, Math.round(x), Math.round(y));
  }

  function drawBannerBox(lines, y = 62) {
    const boxW = 136;
    const boxH = lines.length * 14 + 14;
    const bx = Math.round((W - boxW) / 2);
    if (visualStyle === 'clay') {
      ClaySprites.clayRoundRect(ctx, bx, y, boxW, boxH, 8, '#3f2e21', '#1f160f', '#f59e0b');
    } else {
      ctx.fillStyle = '#000000';
      ctx.fillRect(bx, y, boxW, boxH);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.strokeRect(bx + 1, y + 1, boxW - 2, boxH - 2);
    }

    lines.forEach((line, idx) => {
      const color = typeof line === 'string' ? '#ffffff' : line.color;
      const text = typeof line === 'string' ? line : line.text;
      drawPixelText(text, W / 2, y + 8 + idx * 14, color, 8, 'center');
    });
  }

  function drawHUD() {
    const R = getRenderer();
    const isClay = visualStyle === 'clay';
    const wDef = getWeaponDef();
    const totalDucks = getTotalDucksForMode();

    // Round badge (left above HUD)
    if (isClay) {
      ClaySprites.clayRoundRect(ctx, 14, 178, 42, 12, 4, '#3f2e21', '#1f160f', '#a3e635');
    } else {
      ctx.fillStyle = '#000000';
      ctx.fillRect(14, 178, 42, 12);
    }
    drawPixelText(`R=${round}`, 18, 181, '#a3e635', 7, 'left');

    // Shot box (left) — dynamically spaces 2, 3, or 5 bullets
    if (isClay) {
      ClaySprites.clayRoundRect(ctx, 14, 194, 42, 32, 6, '#3b2b1e', '#1c140d', '#84cc16');
    } else {
      ctx.fillStyle = '#000000';
      ctx.fillRect(14, 194, 42, 32);
      ctx.strokeStyle = '#65a30d';
      ctx.lineWidth = 2;
      ctx.strokeRect(15, 195, 40, 30);
    }
    const maxAmmo = wDef.ammo;
    const stepX = maxAmmo >= 5 ? 7 : maxAmmo === 2 ? 14 : 11;
    const startX = Math.round(35 - ((maxAmmo - 1) * stepX + 5) / 2);
    for (let i = 0; i < maxAmmo; i++) {
      R.drawBulletIcon(ctx, startX + i * stepX, 200, i < bullets);
    }
    const hudGunLabel = wDef.id === 'shotgun' ? 'SHGUN' : wDef.label;
    drawPixelText(hudGunLabel, 35, 215, '#38bdf8', 5, 'center');

    // Hit box (center) — supports 10 or 12 duck slots
    if (isClay) {
      ClaySprites.clayRoundRect(ctx, 62, 194, 120, 32, 6, '#3b2b1e', '#1c140d', '#84cc16');
    } else {
      ctx.fillStyle = '#000000';
      ctx.fillRect(62, 194, 120, 32);
      ctx.strokeStyle = '#65a30d';
      ctx.lineWidth = 2;
      ctx.strokeRect(63, 195, 118, 30);
    }
    drawPixelText('HIT', 66, 201, '#a3e635', 6, 'left');

    const blinkOn = Math.floor(blinkTimer * 6) % 2 === 0;
    const duckStep = totalDucks === 12 ? 7.5 : 9;
    const duckStart = totalDucks === 12 ? 88 : 90;
    for (let i = 0; i < totalDucks; i++) {
      R.drawHudDuckIcon(ctx, Math.round(duckStart + i * duckStep), 200, duckResults[i] || 'pending', blinkOn);
    }

    // Pass quota bar under duck icons
    const quota = getQuotaForRound(round);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(duckStart, 212, Math.round(quota * duckStep - 2), 3);
    drawPixelText('PASS', 66, 214, '#38bdf8', 5, 'left');

    // Score box (right)
    if (isClay) {
      ClaySprites.clayRoundRect(ctx, 188, 194, 56, 32, 6, '#3b2b1e', '#1c140d', '#84cc16');
    } else {
      ctx.fillStyle = '#000000';
      ctx.fillRect(188, 194, 56, 32);
      ctx.strokeStyle = '#65a30d';
      ctx.lineWidth = 2;
      ctx.strokeRect(189, 195, 54, 30);
    }
    drawPixelText(padZero(score, 6), 216, 202, '#ffffff', 7, 'center');
    drawPixelText('SCORE', 216, 215, '#ffffff', 6, 'center');
  }

  function drawTitleScreen() {
    const R = getRenderer();
    const isClay = visualStyle === 'clay';

    if (isClay) {
      // Warm handmade clay diorama title backdrop
      const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
      bgGrad.addColorStop(0, '#3b2414');
      bgGrad.addColorStop(1, '#1c1008');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, W, H);

      ClaySprites.clayRoundRect(ctx, 14, 14, W - 28, 102, 12, '#38bdf8', '#1d4ed8', '#fef08a');
    } else {
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, W, H);

      // Subtle decorative sky strip
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(14, 16, W - 28, 102);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.strokeRect(15, 17, W - 30, 100);
    }

    // Classic two-line bold title
    drawPixelText('DUCK', W / 2, 26, isClay ? '#fef08a' : '#38bdf8', 24, 'center');
    drawPixelText('HUNT', W / 2, 58, '#f97316', 24, 'center');
    ctx.fillStyle = isClay ? '#fef08a' : '#f97316';
    ctx.fillRect(36, 92, W - 72, 2);
    drawPixelText(
      isClay ? 'CLAYMATION EDITION' : 'RETRO BROWSER EDITION',
      W / 2,
      100,
      isClay ? '#ffffff' : '#facc15',
      6,
      'center'
    );

    // Decorative flying ducks on title (showcase green & gold)
    R.drawDuck(ctx, {
      x: 42 + ((blinkTimer * 35) % 172),
      y: 120 + Math.sin(blinkTimer * 5) * 2.5,
      vx: 1,
      vy: 0,
      type: 'gold',
      state: 'flying',
      animTimer: blinkTimer,
    });

    // Mode menu (3 duck-count modes)
    const hoverA = pointer.inside && pointer.y >= 130 && pointer.y <= 146;
    const hoverB = pointer.inside && pointer.y >= 147 && pointer.y <= 163;
    const hoverC = pointer.inside && pointer.y >= 164 && pointer.y <= 182;
    const anyHover = hoverA || hoverB || hoverC;
    const selA = hoverA || (!anyHover && gameMode === 1);
    const selB = hoverB || (!anyHover && gameMode === 2);
    const selC = hoverC || (!anyHover && gameMode === 3);

    drawPixelText((selA ? '> ' : '  ') + 'GAME A   1 DUCK', 44, 134, selA ? '#facc15' : '#ffffff', 7, 'left');
    drawPixelText((selB ? '> ' : '  ') + 'GAME B   2 DUCKS', 44, 150, selB ? '#facc15' : '#ffffff', 7, 'left');
    drawPixelText((selC ? '> ' : '  ') + 'GAME C   3 DUCKS', 44, 166, selC ? '#facc15' : '#ffffff', 7, 'left');

    drawPixelText(`TOP SCORE = ${padZero(highScore, 6)}`, W / 2, 190, '#4ade80', 7, 'center');

    if (Math.floor(blinkTimer * 2.5) % 2 === 0) {
      drawPixelText('KLIK UNTUK MULAI', W / 2, 212, '#e2e8f0', 7, 'center');
    }
  }

  function renderAmbient(themeId) {
    if (themeId !== 'snow' && themeId !== 'night') return;
    ctx.save();
    for (const a of ambient) {
      if (themeId === 'snow') {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.beginPath();
        ctx.arc(a.x, a.y, a.size, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const glow = 0.35 + 0.65 * Math.abs(Math.sin(blinkTimer * 2.4 + a.phase));
        ctx.fillStyle = `rgba(254, 240, 138, ${glow.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(a.x, a.y, a.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function render() {
    const R = getRenderer();
    const isClay = visualStyle === 'clay';
    const scale = isClay ? 3 : 1;
    const theme = getThemeForRound(round);

    ctx.save();
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.imageSmoothingEnabled = isClay;

    if (state === 'TITLE') {
      drawTitleScreen();
      if (pointer.inside) {
        R.drawCrosshair(ctx, pointer.x, pointer.y, 0, currentWeapon);
      }
      ctx.restore();
      return;
    }

    // Classic NES zapper flash frame on shot
    if (flashTimer > 0.04) {
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, W, H);
      for (const d of ducks) {
        if (d.state === 'flying' || d.state === 'shot') {
          R.drawDuck(ctx, d, true);
        }
      }
      ctx.restore();
      return;
    }

    const skyColor = flyAwayActive ? SKY_FLYAWAY : SKY_NORMAL;
    R.drawBackground(ctx, skyColor, theme.id, blinkTimer);

    // Draw ducks behind grass
    for (const d of ducks) {
      if (d.state !== 'caught' && d.state !== 'escaped') {
        R.drawDuck(ctx, d, false);
      }
    }

    // Dog behind grass (when popping up or finishing jump)
    if (dog.visible && dog.behindGrass) {
      R.drawDog(ctx, dog);
    }

    // Foreground grass & dirt
    R.drawForegroundGrass(ctx, theme.id);

    // Dog in front of grass (during intro walk)
    if (dog.visible && !dog.behindGrass) {
      R.drawDog(ctx, dog);
    }

    // Ambient snow / fireflies
    renderAmbient(theme.id);

    // Burst particles (shotgun pellets, armor sparks, gold sparkles)
    for (const p of particles) {
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }

    // Score popups
    for (const p of popups) {
      drawPixelText(p.text, p.x, p.y, p.color || '#ffffff', 7, 'center');
    }

    // HUD
    drawHUD();

    // State overlays
    if (state === 'ROUND_BANNER') {
      drawBannerBox([
        { text: `ROUND ${round}`, color: '#ffffff' },
        { text: theme.label, color: '#38bdf8' },
        { text: `TARGET: ${getQuotaForRound(round)}/${getTotalDucksForMode()}`, color: '#facc15' },
      ], 50);
    } else if (state === 'WAVE' && flyAwayActive) {
      drawBannerBox([{ text: 'FLY AWAY', color: '#ffffff' }], 54);
    } else if (state === 'ROUND_END') {
      const total = getTotalDucksForMode();
      const hits = duckResults.filter((s) => s === 'hit').length;
      const quota = getQuotaForRound(round);
      if (perfectBonusAwarded) {
        drawBannerBox([
          { text: 'PERFECT!!', color: '#facc15' },
          { text: 'BONUS 10000', color: '#4ade80' },
        ], 54);
      } else if (hits >= quota) {
        drawBannerBox([
          { text: `ROUND ${round} CLEAR`, color: '#4ade80' },
          { text: `HIT: ${hits}/${total}`, color: '#ffffff' },
        ], 54);
      } else {
        drawBannerBox([
          { text: `HIT: ${hits}/${quota}`, color: '#f87171' },
          { text: 'TOO FEW DUCKS!', color: '#ffffff' },
        ], 54);
      }
    } else if (state === 'GAME_OVER') {
      drawBannerBox([
        { text: 'GAME OVER', color: '#ef4444' },
        { text: `SCORE ${padZero(score, 6)}`, color: '#facc15' },
        { text: 'KLIK = MENU', color: '#e2e8f0' },
      ], 46);
    }

    if (paused) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
      ctx.fillRect(0, 0, W, H);
      drawBannerBox([
        { text: 'PAUSED', color: '#facc15' },
        { text: 'TEKAN P / KLIK', color: '#ffffff' },
      ], 82);
    }

    // Subtle muzzle flash tint
    if (flashTimer > 0 && flashTimer <= 0.04) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
      ctx.fillRect(0, 0, W, H);
    }

    // Crosshair
    if (pointer.inside && !paused) {
      R.drawCrosshair(ctx, pointer.x, pointer.y, recoilTimer > 0 ? 1 : 0, currentWeapon);
    }

    ctx.restore();
  }

  // Coordinate mapping from client mouse/touch to 256x240 canvas
  function getCanvasCoords(evt) {
    const rect = canvas.getBoundingClientRect();
    const clientX = evt.touches ? evt.touches[0].clientX : evt.clientX;
    const clientY = evt.touches ? evt.touches[0].clientY : evt.clientY;
    return {
      x: ((clientX - rect.left) / rect.width) * W,
      y: ((clientY - rect.top) / rect.height) * H,
    };
  }

  canvas.addEventListener('mousemove', (e) => {
    const p = getCanvasCoords(e);
    pointer.x = p.x;
    pointer.y = p.y;
    pointer.inside = true;
  });

  canvas.addEventListener('mouseleave', () => {
    pointer.inside = false;
  });

  canvas.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    const p = getCanvasCoords(e);
    pointer.x = p.x;
    pointer.y = p.y;
    pointer.inside = true;
    if (paused) {
      togglePause();
      return;
    }
    handleShot(p.x, p.y);
  });

  canvas.addEventListener('touchstart', (e) => {
    e.preventDefault();
    const p = getCanvasCoords(e);
    pointer.x = p.x;
    pointer.y = p.y;
    pointer.inside = true;
    if (paused) {
      togglePause();
      return;
    }
    handleShot(p.x, p.y);
  }, { passive: false });

  function toggleStyle() {
    visualStyle = visualStyle === 'pixel' ? 'clay' : 'pixel';
    applyVisualStyle();
    AudioFX.menuSelect();
  }

  function toggleMute() {
    const next = !AudioFX.isMuted();
    AudioFX.setMuted(next);
    btnMute.textContent = next ? 'SFX: OFF' : 'SFX: ON';
    btnMute.classList.toggle('off', next);
  }

  function togglePause() {
    if (state === 'TITLE' || state === 'GAME_OVER') return;
    paused = !paused;
    btnPause.textContent = paused ? 'RESUME' : 'PAUSE';
  }

  function toggleCrt() {
    const on = screenWrapper.classList.toggle('crt-on');
    btnCrt.textContent = on ? 'CRT: ON' : 'CRT: OFF';
    btnCrt.classList.toggle('off', !on);
  }

  btnWeapon.addEventListener('click', cycleWeapon);
  btnStyle.addEventListener('click', toggleStyle);
  btnMute.addEventListener('click', toggleMute);
  btnPause.addEventListener('click', togglePause);
  btnCrt.addEventListener('click', toggleCrt);

  window.addEventListener('keydown', (e) => {
    const key = e.key.toLowerCase();
    if (key === '1') {
      setWeapon('zapper');
    } else if (key === '2') {
      setWeapon('shotgun');
    } else if (key === '3') {
      setWeapon('rapid');
    } else if (key === 'q') {
      cycleWeapon();
    } else if (key === 'v') {
      toggleStyle();
    } else if (key === 'm') {
      toggleMute();
    } else if (key === 'p') {
      togglePause();
    } else if (state === 'TITLE') {
      if (key === 'arrowup' || key === 'w') {
        gameMode = gameMode <= 1 ? 3 : gameMode - 1;
        AudioFX.menuSelect();
      } else if (key === 'arrowdown' || key === 's') {
        gameMode = gameMode >= 3 ? 1 : gameMode + 1;
        AudioFX.menuSelect();
      } else if (key === 'enter' || key === ' ') {
        e.preventDefault();
        AudioFX.menuSelect();
        startNewGame(gameMode);
      }
    } else if (state === 'GAME_OVER' && (key === 'enter' || key === ' ' || key === 'r')) {
      e.preventDefault();
      state = 'TITLE';
    }
  });

  // Init visual style, weapon UI & footer high score
  applyVisualStyle();
  applyWeaponUI();
  footerHi.textContent = `TOP SCORE: ${padZero(highScore, 6)}`;

  // Main loop
  let lastTime = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
