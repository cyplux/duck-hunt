// Crisp NES-style pixel-art renderer for Duck Hunt (256x240 virtual resolution)

const Sprites = (() => {
  // Duck palettes matching the 3 classic NES Duck Hunt variants
  const DUCK_PALETTES = {
    green: {
      head: '#1f8a3c',
      body: '#222222',
      wing: '#3b9c52',
      belly: '#c8c8c8',
      neck: '#ffffff',
      beak: '#f5a623',
      eye: '#ffffff',
      pupil: '#000000',
      points: 500,
    },
    red: {
      head: '#b82424',
      body: '#242424',
      wing: '#e04836',
      belly: '#f0c8a0',
      neck: '#ffffff',
      beak: '#f5b82e',
      eye: '#ffffff',
      pupil: '#000000',
      points: 1000,
    },
    blue: {
      head: '#1d4ed8',
      body: '#1e1b4b',
      wing: '#38bdf8',
      belly: '#e2e8f0',
      neck: '#ffffff',
      beak: '#fbbf24',
      eye: '#ffffff',
      pupil: '#000000',
      points: 1500,
    },
    gold: {
      head: '#facc15',
      body: '#ca8a04',
      wing: '#fef08a',
      belly: '#fef9c3',
      neck: '#ffffff',
      beak: '#f97316',
      eye: '#ffffff',
      pupil: '#000000',
      points: 3000,
    },
    armored: {
      head: '#64748b',
      body: '#334155',
      wing: '#94a3b8',
      belly: '#cbd5e1',
      neck: '#e2e8f0',
      beak: '#f59e0b',
      eye: '#ffffff',
      pupil: '#000000',
      points: 2500,
    },
  };

  function px(ctx, x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  // Draw sky, clouds, distant scenery, trees, and background grass (behind ducks & dog)
  // Themes: 'morning' | 'sunset' | 'night' | 'snow'
  function drawBackground(ctx, skyColor, theme = 'morning', time = 0) {
    const isFlyAway = skyColor === '#f09090';

    if (theme === 'sunset') {
      // Golden Sunset Lake
      px(ctx, 0, 0, 256, 62, isFlyAway ? '#f09090' : '#ea580c');
      px(ctx, 0, 62, 256, 54, isFlyAway ? '#f5a5a5' : '#f97316');
      px(ctx, 0, 116, 256, 40, isFlyAway ? '#fbc8c8' : '#fbbf24');
      // Setting sun
      px(ctx, 114, 78, 28, 24, '#fef08a');
      px(ctx, 118, 74, 20, 32, '#fef08a');
      // Distant purple-brown mountain ridge
      px(ctx, 0, 118, 86, 30, '#7c2d12');
      px(ctx, 18, 108, 48, 14, '#7c2d12');
      px(ctx, 162, 114, 94, 34, '#7c2d12');
      px(ctx, 184, 102, 46, 16, '#7c2d12');
      // Sunset lake shimmer
      px(ctx, 0, 134, 256, 14, '#c2410c');
      px(ctx, 112, 137, 32, 3, '#fde047');
      px(ctx, 118, 142, 20, 2, '#fef08a');
      // Autumn tree & bush
      drawTree(ctx, 20, 62, ['#b45309', '#d97706', '#f59e0b', '#fbbf24']);
      drawBush(ctx, 198, 128, 36, 26, ['#9a3412', '#c2410c', '#ea580c', '#fb923c']);
      px(ctx, 0, 144, 256, 36, '#65a30d');
      px(ctx, 0, 144, 256, 4, '#a3e635');
      return;
    }

    if (theme === 'night') {
      // Starry Night Swamp
      px(ctx, 0, 0, 256, 90, isFlyAway ? '#831843' : '#0f172a');
      px(ctx, 0, 90, 256, 86, isFlyAway ? '#9d174d' : '#1e293b');
      // Twinkling pixel stars
      const stars = [
        [24, 18], [58, 32], [92, 14], [134, 26], [176, 16],
        [218, 28], [240, 14], [112, 48], [160, 44], [76, 58],
      ];
      stars.forEach(([sx, sy], idx) => {
        const bright = Math.floor(time * 3 + idx) % 3 !== 0;
        px(ctx, sx, sy, 2, 2, bright ? '#fef9c3' : '#64748b');
      });
      // Crescent moon
      px(ctx, 196, 22, 16, 16, '#fef08a');
      px(ctx, 202, 20, 14, 14, isFlyAway ? '#831843' : '#0f172a');
      // Pine silhouettes
      drawPineTree(ctx, 28, 66, '#064e3b', '#065f46', '#10b981');
      drawPineTree(ctx, 212, 86, '#064e3b', '#065f46', '#10b981');
      px(ctx, 0, 144, 256, 36, '#14532d');
      px(ctx, 0, 144, 256, 4, '#166534');
      return;
    }

    if (theme === 'snow') {
      // Snowy Alpine Dawn
      px(ctx, 0, 0, 256, 176, isFlyAway ? '#f09090' : '#93c5fd');
      px(ctx, 0, 96, 256, 80, isFlyAway ? '#fbc8c8' : '#bfdbfe');
      // Snow-capped mountain peaks
      px(ctx, 74, 96, 56, 52, '#64748b');
      px(ctx, 86, 80, 32, 20, '#64748b');
      px(ctx, 94, 70, 16, 14, '#ffffff');
      px(ctx, 88, 82, 28, 8, '#e2e8f0');

      px(ctx, 148, 106, 60, 42, '#475569');
      px(ctx, 162, 92, 32, 18, '#475569');
      px(ctx, 170, 84, 16, 12, '#ffffff');

      // Snow-dusted pine trees
      drawPineTree(ctx, 28, 66, '#1e3a5f', '#334155', '#f8fafc');
      drawPineTree(ctx, 214, 86, '#1e3a5f', '#334155', '#f8fafc');
      px(ctx, 0, 144, 256, 36, '#e2e8f0');
      px(ctx, 0, 144, 256, 4, '#ffffff');
      return;
    }

    // Default: 'morning' (Classic Bright Morning)
    px(ctx, 0, 0, 256, 176, skyColor);
    drawCloud(ctx, 28, 28, 1);
    drawCloud(ctx, 148, 20, 0.85);
    drawCloud(ctx, 204, 46, 0.7);
    drawTree(ctx, 20, 62);
    drawBush(ctx, 198, 128, 36, 26);
    px(ctx, 0, 144, 256, 36, '#58b828');
    px(ctx, 0, 144, 256, 4, '#78d838');
  }

  function drawPineTree(ctx, cx, y, dark, mid, snowCap) {
    px(ctx, cx - 4, y + 60, 8, 28, '#5c3416');
    px(ctx, cx - 22, y + 46, 44, 16, dark);
    px(ctx, cx - 16, y + 30, 32, 18, mid);
    px(ctx, cx - 10, y + 14, 20, 18, dark);
    px(ctx, cx - 5, y + 2, 10, 14, snowCap);
    px(ctx, cx - 14, y + 30, 28, 4, snowCap);
    px(ctx, cx - 18, y + 46, 36, 4, snowCap);
  }

  function drawCloud(ctx, x, y, scale) {
    const s = scale;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.fillRect(Math.round(x), Math.round(y + 4 * s), Math.round(28 * s), Math.round(8 * s));
    ctx.fillRect(Math.round(x + 5 * s), Math.round(y), Math.round(16 * s), Math.round(6 * s));
    ctx.fillRect(Math.round(x + 12 * s), Math.round(y + 2 * s), Math.round(12 * s), Math.round(6 * s));
  }

  function drawTree(ctx, x, y, cols = ['#2d7a1f', '#3a9626', '#4bb532', '#6fd448']) {
    // Trunk
    px(ctx, x + 16, y + 40, 12, 52, '#6b3e1b');
    px(ctx, x + 18, y + 42, 4, 48, '#8a5226');
    // Branches
    px(ctx, x + 10, y + 52, 8, 5, '#6b3e1b');
    px(ctx, x + 26, y + 46, 10, 5, '#6b3e1b');
    // Canopy clusters
    px(ctx, x + 4, y + 12, 36, 32, cols[0]);
    px(ctx, x + 10, y + 4, 24, 14, cols[0]);
    px(ctx, x, y + 20, 44, 22, cols[1]);
    px(ctx, x + 8, y + 10, 28, 20, cols[2]);
    // Highlights
    px(ctx, x + 12, y + 8, 10, 6, cols[3]);
    px(ctx, x + 24, y + 16, 10, 6, cols[3]);
    px(ctx, x + 6, y + 24, 8, 6, cols[3]);
  }

  function drawBush(ctx, x, y, w, h, cols = ['#2d7a1f', '#3a9626', '#4bb532', '#6fd448']) {
    px(ctx, x + 4, y + 4, w - 8, h - 4, cols[0]);
    px(ctx, x, y + 10, w, h - 10, cols[1]);
    px(ctx, x + 6, y + 6, w - 12, h - 12, cols[2]);
    px(ctx, x + 10, y + 8, 8, 4, cols[3]);
    px(ctx, x + w - 18, y + 12, 8, 4, cols[3]);
  }

  // Draw foreground grass blades & dirt so ducks/dog can hide behind it
  function drawForegroundGrass(ctx, theme = 'morning') {
    let gDark = '#3a9626', gMid = '#4bb532', gLight = '#58b828', gTip = '#78d838';
    let dMain = '#a85a24', dTop = '#783c14', dSpec = '#8c481c';

    if (theme === 'sunset') {
      gDark = '#4d7c0f'; gMid = '#65a30d'; gLight = '#84cc16'; gTip = '#bef264';
      dMain = '#9a3412'; dTop = '#7c2d12'; dSpec = '#7c2d12';
    } else if (theme === 'night') {
      gDark = '#064e3b'; gMid = '#065f46'; gLight = '#047857'; gTip = '#10b981';
      dMain = '#334155'; dTop = '#1e293b'; dSpec = '#1e293b';
    } else if (theme === 'snow') {
      gDark = '#cbd5e1'; gMid = '#e2e8f0'; gLight = '#f1f5f9'; gTip = '#ffffff';
      dMain = '#64748b'; dTop = '#475569'; dSpec = '#475569';
    }

    // Jagged grass tops along y = 148..156
    for (let x = 0; x < 256; x += 8) {
      const h = (x % 16 === 0) ? 10 : 7;
      px(ctx, x, 156 - h, 4, h, gDark);
      px(ctx, x + 4, 156 - h + 3, 4, h - 3, gLight);
      px(ctx, x + 1, 156 - h, 2, 3, gTip);
    }
    // Main grass body
    px(ctx, 0, 156, 256, 22, gMid);
    px(ctx, 0, 162, 256, 16, gDark);

    // Dirt ground below grass
    px(ctx, 0, 176, 256, 64, dMain);
    px(ctx, 0, 176, 256, 3, dTop);
    ctx.fillStyle = dSpec;
    for (let y = 182; y < 236; y += 8) {
      for (let x = (y % 16 === 0 ? 4 : 12); x < 252; x += 20) {
        ctx.fillRect(x, y, 4, 2);
      }
    }
  }

  // Draw a duck centered around (duck.x, duck.y)
  // States: 'flying', 'shot', 'falling', 'flyaway'
  function drawDuck(ctx, duck, flashWhite = false) {
    const pal = DUCK_PALETTES[duck.type] || DUCK_PALETTES.green;
    ctx.save();
    ctx.translate(Math.round(duck.x), Math.round(duck.y));

    if (flashWhite) {
      // Classic NES zapper hit-test white box silhouette feel
      px(ctx, -14, -12, 28, 24, '#ffffff');
      ctx.restore();
      return;
    }

    if (duck.state === 'shot') {
      // Startled / shocked duck facing forward
      px(ctx, -7, -10, 14, 12, pal.head);
      px(ctx, -9, 2, 18, 10, pal.body);
      px(ctx, -6, 3, 12, 7, pal.belly);
      // Wide shocked eyes
      px(ctx, -5, -7, 4, 4, '#ffffff');
      px(ctx, 1, -7, 4, 4, '#ffffff');
      px(ctx, -3, -5, 2, 2, '#000000');
      px(ctx, 2, -5, 2, 2, '#000000');
      // Open beak
      px(ctx, -3, -2, 6, 4, pal.beak);
      px(ctx, -2, -1, 4, 2, '#000000');
      // Spread wings
      px(ctx, -15, -1, 6, 8, pal.wing);
      px(ctx, 9, -1, 6, 8, pal.wing);
      ctx.restore();
      return;
    }

    if (duck.state === 'falling') {
      // Spiraling straight down
      const flip = (Math.floor(duck.animTimer * 16) % 2 === 0) ? 1 : -1;
      ctx.scale(flip, 1);
      // Tail up, head down
      px(ctx, -4, -12, 8, 6, pal.body);
      px(ctx, -6, -6, 12, 12, pal.body);
      px(ctx, -4, -4, 8, 8, pal.belly);
      px(ctx, -12, -3, 6, 7, pal.wing);
      px(ctx, 6, -3, 6, 7, pal.wing);
      px(ctx, -5, 6, 10, 6, pal.head);
      px(ctx, -2, 12, 4, 4, pal.beak);
      // X eye
      px(ctx, -2, 8, 2, 2, '#ffffff');
      ctx.restore();
      return;
    }

    // Flying or Flyaway
    const facing = duck.vx >= 0 ? 1 : -1;
    ctx.scale(facing, 1);

    const frame = Math.floor(duck.animTimer * 12) % 3;
    const steepUp = duck.vy < -55 || duck.state === 'flyaway';

    if (steepUp) {
      // Flying mostly upward/diagonal
      // Body
      px(ctx, -8, -2, 14, 10, pal.body);
      px(ctx, -5, 2, 10, 6, pal.belly);
      // Tail
      px(ctx, -12, 5, 5, 4, pal.body);
      // Neck & Head
      px(ctx, 2, -6, 5, 4, pal.neck);
      px(ctx, 3, -12, 9, 7, pal.head);
      // Eye
      px(ctx, 7, -10, 3, 3, pal.eye);
      px(ctx, 9, -9, 1, 2, pal.pupil);
      // Beak
      px(ctx, 12, -9, 5, 3, pal.beak);
      // Wings (3 frames)
      if (frame === 0) {
        px(ctx, -10, -12, 9, 10, pal.wing);
      } else if (frame === 1) {
        px(ctx, -12, -3, 12, 6, pal.wing);
      } else {
        px(ctx, -8, 4, 9, 9, pal.wing);
      }
    } else {
      // Flying horizontally
      // Tail
      px(ctx, -15, -1, 5, 5, pal.body);
      // Body
      px(ctx, -10, -3, 16, 9, pal.body);
      px(ctx, -7, 1, 11, 5, pal.belly);
      // Neck ring
      px(ctx, 5, -5, 4, 5, pal.neck);
      // Head
      px(ctx, 6, -10, 9, 7, pal.head);
      // Eye
      px(ctx, 10, -8, 3, 3, pal.eye);
      px(ctx, 12, -7, 1, 2, pal.pupil);
      // Beak
      px(ctx, 15, -7, 5, 3, pal.beak);
      // Wings (3 frames)
      if (frame === 0) {
        // Wing up
        px(ctx, -7, -13, 9, 10, pal.wing);
        px(ctx, -5, -15, 5, 3, pal.wing);
      } else if (frame === 1) {
        // Wing mid
        px(ctx, -9, -3, 11, 5, pal.wing);
      } else {
        // Wing down
        px(ctx, -7, 3, 9, 9, pal.wing);
      }
    }

    // Special duck visual cues: Armored helmet (when hp > 1) & Golden sparkle
    if (duck.type === 'armored' && (duck.hp || 1) > 1) {
      const hy = steepUp ? -14 : -12;
      const hx = steepUp ? 2 : 5;
      px(ctx, hx, hy, 11, 4, '#cbd5e1');
      px(ctx, hx + 2, hy - 2, 7, 2, '#f8fafc');
      px(ctx, hx + 8, hy + 1, 4, 2, '#ef4444'); // visor glint
    } else if (duck.type === 'gold') {
      const sp = Math.floor(duck.animTimer * 10) % 3;
      const sx = sp === 0 ? -12 : sp === 1 ? 10 : 0;
      const sy = sp === 0 ? -12 : sp === 1 ? -14 : 9;
      px(ctx, sx, sy, 3, 1, '#ffffff');
      px(ctx, sx + 1, sy - 1, 1, 3, '#fef08a');
    }

    ctx.restore();
  }

  // Draw hunting dog
  // Modes: 'walk', 'sniff', 'alert', 'jump', 'hold1', 'hold2', 'laugh'
  function drawDog(ctx, dog) {
    ctx.save();
    ctx.translate(Math.round(dog.x), Math.round(dog.y));

    const fur = '#c87028';
    const furDark = '#804010';
    const ear = '#502808';
    const belly = '#f0d0a0';
    const nose = '#111111';

    if (dog.mode === 'walk' || dog.mode === 'sniff') {
      const step = Math.floor(dog.animTimer * 8) % 2;
      const headDrop = dog.mode === 'sniff' ? 5 : 0;

      // Tail
      px(ctx, -20, -10 + (step ? -2 : 0), 5, 4, furDark);
      // Body
      px(ctx, -16, -8, 24, 12, fur);
      px(ctx, -12, -4, 14, 7, belly);
      px(ctx, -14, -8, 10, 5, furDark);
      // Legs
      if (step === 0) {
        px(ctx, -14, 4, 4, 10, fur);
        px(ctx, -8, 4, 4, 8, furDark);
        px(ctx, 2, 4, 4, 10, fur);
        px(ctx, 6, 4, 4, 8, furDark);
      } else {
        px(ctx, -16, 4, 4, 9, fur);
        px(ctx, -6, 4, 4, 10, furDark);
        px(ctx, 0, 4, 4, 9, fur);
        px(ctx, 8, 4, 4, 10, furDark);
      }
      // Head
      px(ctx, 6, -15 + headDrop, 12, 11, fur);
      px(ctx, 14, -10 + headDrop, 7, 6, belly); // snout
      px(ctx, 19, -11 + headDrop, 3, 3, nose);  // nose
      px(ctx, 4, -13 + headDrop, 5, 10, ear);   // floppy ear
      px(ctx, 12, -13 + headDrop, 3, 3, '#ffffff');
      px(ctx, 14, -12 + headDrop, 1, 2, '#000000');
    } else if (dog.mode === 'alert') {
      // Alerted dog with '!' above head
      px(ctx, -18, -12, 5, 4, furDark);
      px(ctx, -15, -8, 22, 12, fur);
      px(ctx, -12, -4, 12, 7, belly);
      px(ctx, -13, 4, 4, 10, fur);
      px(ctx, 3, 4, 4, 10, fur);
      px(ctx, 5, -18, 12, 12, fur);
      px(ctx, 13, -13, 7, 6, belly);
      px(ctx, 18, -14, 3, 3, nose);
      px(ctx, 3, -17, 5, 9, ear);
      // Big surprised eye
      px(ctx, 11, -16, 4, 4, '#ffffff');
      px(ctx, 13, -15, 2, 2, '#000000');
      // Exclamation mark
      px(ctx, 10, -32, 3, 7, '#ffffff');
      px(ctx, 10, -23, 3, 3, '#ffffff');
    } else if (dog.mode === 'jump') {
      // Jumping into bushes
      px(ctx, -14, -8, 22, 12, fur);
      px(ctx, -10, -4, 12, 6, belly);
      px(ctx, -18, 2, 8, 4, furDark); // back legs stretched
      px(ctx, 6, 2, 8, 4, fur);       // front paws stretched
      px(ctx, 4, -16, 12, 10, fur);
      px(ctx, 13, -12, 6, 5, belly);
      px(ctx, 17, -13, 3, 3, nose);
      px(ctx, 1, -18, 5, 9, ear);     // ears flying up
    } else if (dog.mode === 'hold1' || dog.mode === 'hold2') {
      // Proud dog popping up behind grass holding 1 or 2 ducks
      // Body / shoulders
      px(ctx, -12, 0, 24, 22, fur);
      px(ctx, -7, 4, 14, 16, belly);
      // Head
      px(ctx, -10, -14, 20, 15, fur);
      px(ctx, -14, -11, 5, 13, ear);
      px(ctx, 9, -11, 5, 13, ear);
      // Snout & happy smile
      px(ctx, -6, -6, 12, 7, belly);
      px(ctx, -2, -7, 4, 3, nose);
      // Happy eyes
      px(ctx, -6, -11, 4, 4, '#ffffff');
      px(ctx, 2, -11, 4, 4, '#ffffff');
      px(ctx, -4, -10, 2, 2, '#000000');
      px(ctx, 3, -10, 2, 2, '#000000');
      // Held duck(s)
      drawMiniCaughtDuck(ctx, 14, -8, dog.caughtTypes[0] || 'green');
      if (dog.mode === 'hold2') {
        drawMiniCaughtDuck(ctx, -16, -8, dog.caughtTypes[1] || 'red');
      }
    } else if (dog.mode === 'laugh') {
      // Cheeky laughing dog!
      const bob = Math.floor(dog.animTimer * 12) % 2;
      px(ctx, -12, 0 + bob, 24, 22, fur);
      px(ctx, -7, 4 + bob, 14, 16, belly);
      px(ctx, -10, -14 + bob, 20, 15, fur);
      px(ctx, -14, -11 + bob, 5, 13, ear);
      px(ctx, 9, -11 + bob, 5, 13, ear);
      px(ctx, -6, -6 + bob, 12, 7, belly);
      px(ctx, -2, -7 + bob, 4, 3, nose);
      // Squinting laughing eyes (^ ^)
      px(ctx, -7, -10 + bob, 5, 2, '#000000');
      px(ctx, 2, -10 + bob, 5, 2, '#000000');
      // Open laughing mouth
      px(ctx, -4, -3 + bob, 8, 4, '#991b1b');
      px(ctx, -2, -1 + bob, 4, 2, '#f87171');
      // Paws covering mouth / chuckling
      px(ctx, -11, 2, 6, 6, furDark);
      px(ctx, 5, 2, 6, 6, furDark);
    }

    ctx.restore();
  }

  function drawMiniCaughtDuck(ctx, x, y, type) {
    const pal = DUCK_PALETTES[type] || DUCK_PALETTES.green;
    px(ctx, x - 4, y - 4, 8, 8, pal.body);
    px(ctx, x - 3, y - 8, 6, 5, pal.head);
    px(ctx, x + 3, y - 7, 3, 2, pal.beak);
    px(ctx, x - 6, y - 2, 3, 5, pal.wing);
    px(ctx, x + 3, y - 2, 3, 5, pal.wing);
  }

  // Draw bullet icon in HUD
  function drawBulletIcon(ctx, x, y, active) {
    if (!active) {
      px(ctx, x, y + 2, 5, 9, '#333333');
      return;
    }
    px(ctx, x + 1, y, 3, 3, '#facc15');
    px(ctx, x, y + 3, 5, 8, '#e11d48');
    px(ctx, x + 1, y + 3, 1, 7, '#fda4af');
  }

  // Draw mini duck status icon in HUD ('pending', 'hit', 'miss', 'active')
  function drawHudDuckIcon(ctx, x, y, status, blinkOn) {
    let color = '#ffffff';
    if (status === 'hit') color = '#ef4444';
    else if (status === 'miss') color = '#555555';
    else if (status === 'active') color = blinkOn ? '#ffffff' : '#333333';

    px(ctx, x + 2, y, 4, 3, color);     // head
    px(ctx, x + 6, y + 1, 2, 1, color); // beak
    px(ctx, x, y + 3, 6, 4, color);     // body
  }

  // Draw pixel crosshair at mouse position (adapts to weapon: zapper, shotgun, rapid)
  function drawCrosshair(ctx, x, y, recoil, weapon = 'zapper') {
    const baseR = weapon === 'shotgun' ? 14 : weapon === 'rapid' ? 5 : 7;
    const r = baseR + recoil * 3;
    ctx.strokeStyle = weapon === 'shotgun' ? 'rgba(251, 146, 60, 0.92)' : weapon === 'rapid' ? 'rgba(74, 222, 128, 0.92)' : 'rgba(255, 255, 255, 0.9)';
    ctx.lineWidth = 1;
    // Outer ring
    ctx.beginPath();
    ctx.arc(Math.round(x) + 0.5, Math.round(y) + 0.5, r, 0, Math.PI * 2);
    ctx.stroke();

    const tickCol = weapon === 'shotgun' ? '#f97316' : weapon === 'rapid' ? '#22c55e' : '#ef4444';
    px(ctx, x - r - 3, y, 4, 1, tickCol);
    px(ctx, x + r, y, 4, 1, tickCol);
    px(ctx, x, y - r - 3, 1, 4, tickCol);
    px(ctx, x, y + r, 1, 4, tickCol);
    px(ctx, x, y, 1, 1, '#facc15');
  }

  return {
    DUCK_PALETTES,
    drawBackground,
    drawForegroundGrass,
    drawDuck,
    drawDog,
    drawBulletIcon,
    drawHudDuckIcon,
    drawCrosshair,
  };
})();
