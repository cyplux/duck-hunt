// Tactile Stop-Motion Claymation renderer for Duck Hunt
// Draws in the same 256x240 logical coordinate system, scaled 3x (768x720) for smooth sculpted plasticine visuals.

const ClaySprites = (() => {
  const DUCK_PALETTES = {
    green: {
      headHi: '#59d678',
      headMid: '#249445',
      headDark: '#125425',
      bodyHi: '#52525b',
      bodyMid: '#27272a',
      bodyDark: '#111114',
      wingHi: '#7ee896',
      wingMid: '#37a855',
      wingDark: '#1c632e',
      bellyHi: '#f4f4f5',
      bellyMid: '#d4d4d8',
      bellyDark: '#9ca3af',
      beakHi: '#fde047',
      beakMid: '#f59e0b',
      beakDark: '#b45309',
      points: 500,
    },
    red: {
      headHi: '#f87171',
      headMid: '#dc2626',
      headDark: '#7f1d1d',
      bodyHi: '#57534e',
      bodyMid: '#292524',
      bodyDark: '#141210',
      wingHi: '#fca5a5',
      wingMid: '#ef4444',
      wingDark: '#991b1b',
      bellyHi: '#ffedd5',
      bellyMid: '#fdba74',
      bellyDark: '#c2410c',
      beakHi: '#fef08a',
      beakMid: '#f59e0b',
      beakDark: '#b45309',
      points: 1000,
    },
    blue: {
      headHi: '#60a5fa',
      headMid: '#2563eb',
      headDark: '#1e3a8a',
      bodyHi: '#4338ca',
      bodyMid: '#1e1b4b',
      bodyDark: '#0f0d26',
      wingHi: '#7dd3fc',
      wingMid: '#0ea5e9',
      wingDark: '#0369a1',
      bellyHi: '#f8fafc',
      bellyMid: '#cbd5e1',
      bellyDark: '#64748b',
      beakHi: '#fde68a',
      beakMid: '#fbbf24',
      beakDark: '#b45309',
      points: 1500,
    },
    gold: {
      headHi: '#fef9c3',
      headMid: '#facc15',
      headDark: '#a16207',
      bodyHi: '#fde047',
      bodyMid: '#ca8a04',
      bodyDark: '#713f12',
      wingHi: '#ffffff',
      wingMid: '#fef08a',
      wingDark: '#ca8a04',
      bellyHi: '#ffffff',
      bellyMid: '#fef9c3',
      bellyDark: '#eab308',
      beakHi: '#fdba74',
      beakMid: '#f97316',
      beakDark: '#9a3412',
      points: 3000,
    },
    armored: {
      headHi: '#cbd5e1',
      headMid: '#64748b',
      headDark: '#334155',
      bodyHi: '#94a3b8',
      bodyMid: '#334155',
      bodyDark: '#0f172a',
      wingHi: '#e2e8f0',
      wingMid: '#64748b',
      wingDark: '#1e293b',
      bellyHi: '#f8fafc',
      bellyMid: '#cbd5e1',
      bellyDark: '#64748b',
      beakHi: '#fde047',
      beakMid: '#f59e0b',
      beakDark: '#b45309',
      points: 2500,
    },
  };

  // Subtle reusable clay grain pattern for handmade plasticine feel
  let grainPattern = null;
  function getGrainPattern(ctx) {
    if (grainPattern) return grainPattern;
    const c = document.createElement('canvas');
    c.width = 48;
    c.height = 48;
    const g = c.getContext('2d');
    for (let i = 0; i < 180; i++) {
      const x = Math.random() * 48;
      const y = Math.random() * 48;
      const r = 0.6 + Math.random() * 1.4;
      g.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(60,30,10,0.045)';
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }
    grainPattern = ctx.createPattern(c, 'repeat');
    return grainPattern;
  }

  // Helper: Draw a 3D sculpted clay ellipse/blob with studio highlight & core shadow
  function clayEllipse(ctx, x, y, rx, ry, hi, mid, dark, rot = 0, withShadow = false) {
    ctx.save();
    ctx.translate(x, y);
    if (rot) ctx.rotate(rot);

    if (withShadow) {
      ctx.fillStyle = 'rgba(30, 16, 6, 0.22)';
      ctx.beginPath();
      ctx.ellipse(1.5, 2.2, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    const r = Math.max(rx, ry);
    const grad = ctx.createRadialGradient(-rx * 0.32, -ry * 0.35, r * 0.08, 0, 0, r * 1.15);
    grad.addColorStop(0, hi);
    grad.addColorStop(0.55, mid);
    grad.addColorStop(1, dark);

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    // Soft matte plasticine sheen
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.beginPath();
    ctx.ellipse(-rx * 0.28, -ry * 0.32, rx * 0.34, ry * 0.22, -0.35, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  // Helper: Rounded clay rectangle/plaque
  function clayRoundRect(ctx, x, y, w, h, r, topCol, botCol, borderCol = null) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);

    const grad = ctx.createLinearGradient(x, y, x, y + h);
    grad.addColorStop(0, topCol);
    grad.addColorStop(1, botCol);
    ctx.fillStyle = grad;
    ctx.fill();

    // Top inner highlight
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 1;
    ctx.stroke();

    if (borderCol) {
      ctx.strokeStyle = borderCol;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    ctx.restore();
  }

  // Stop-motion stepped time (10 fps feel for subtle claymation charm)
  function stepTime(t, fps = 10) {
    return Math.floor(t * fps) / fps;
  }

  // Diorama clay background (Themes: 'morning' | 'sunset' | 'night' | 'snow')
  function drawBackground(ctx, skyColor, theme = 'morning', time = 0) {
    const isFlyAway = skyColor === '#f09090';

    if (theme === 'sunset') {
      const skyGrad = ctx.createLinearGradient(0, 0, 0, 170);
      if (isFlyAway) {
        skyGrad.addColorStop(0, '#f43f5e');
        skyGrad.addColorStop(1, '#fecdd3');
      } else {
        skyGrad.addColorStop(0, '#c2410c');
        skyGrad.addColorStop(0.5, '#f97316');
        skyGrad.addColorStop(1, '#fde047');
      }
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, 256, 176);

      // Glowing clay sun
      clayEllipse(ctx, 128, 86, 18, 18, '#ffffff', '#fef08a', '#f59e0b');
      drawClayCloud(ctx, 52, 34, 0.9);
      drawClayCloud(ctx, 198, 42, 0.78);

      // Warm rolling sunset hills
      const hill = ctx.createLinearGradient(0, 118, 0, 165);
      hill.addColorStop(0, '#9a3412');
      hill.addColorStop(1, '#7c2d12');
      ctx.fillStyle = hill;
      ctx.beginPath();
      ctx.moveTo(0, 165);
      ctx.quadraticCurveTo(58, 108, 126, 142);
      ctx.quadraticCurveTo(195, 112, 256, 146);
      ctx.lineTo(256, 176);
      ctx.lineTo(0, 176);
      ctx.closePath();
      ctx.fill();

      // Golden lake shimmer strip
      const lake = ctx.createLinearGradient(0, 134, 0, 148);
      lake.addColorStop(0, '#ea580c');
      lake.addColorStop(1, '#fbbf24');
      ctx.fillStyle = lake;
      ctx.fillRect(0, 136, 256, 12);
      clayEllipse(ctx, 128, 141, 22, 2.2, '#ffffff', '#fef08a', '#f59e0b');

      // Autumn clay tree & bush
      drawClayTree(ctx, 42, 108, ['#fdba74', '#ea580c', '#9a3412']);
      drawClayBush(ctx, 214, 142, 1.05, ['#fcd34d', '#d97706', '#92400e']);

      const midGrass = ctx.createLinearGradient(0, 144, 0, 178);
      midGrass.addColorStop(0, '#84cc16');
      midGrass.addColorStop(1, '#4d7c0f');
      ctx.fillStyle = midGrass;
      ctx.fillRect(0, 145, 256, 34);
      return;
    }

    if (theme === 'night') {
      const skyGrad = ctx.createLinearGradient(0, 0, 0, 170);
      if (isFlyAway) {
        skyGrad.addColorStop(0, '#831843');
        skyGrad.addColorStop(1, '#be185d');
      } else {
        skyGrad.addColorStop(0, '#090d1f');
        skyGrad.addColorStop(0.65, '#1e293b');
        skyGrad.addColorStop(1, '#334155');
      }
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, 256, 176);

      // Soft twinkling clay star beads
      const stars = [
        [24, 18], [58, 32], [92, 14], [134, 26], [176, 16],
        [224, 28], [242, 16], [112, 48], [158, 44], [76, 56],
      ];
      stars.forEach(([sx, sy], idx) => {
        const r = (Math.floor(time * 3 + idx) % 3 === 0) ? 1.0 : 1.7;
        clayEllipse(ctx, sx, sy, r, r, '#ffffff', '#fef08a', '#ca8a04');
      });

      // Sculpted glowing moon
      clayEllipse(ctx, 202, 30, 12, 12, '#ffffff', '#fef08a', '#eab308');

      // Moonlit dark hills
      ctx.fillStyle = '#0f2922';
      ctx.beginPath();
      ctx.moveTo(0, 165);
      ctx.quadraticCurveTo(72, 124, 144, 146);
      ctx.quadraticCurveTo(206, 126, 256, 150);
      ctx.lineTo(256, 176);
      ctx.lineTo(0, 176);
      ctx.closePath();
      ctx.fill();

      drawClayPine(ctx, 36, 118, ['#34d399', '#059669', '#064e3b']);
      drawClayPine(ctx, 218, 126, ['#34d399', '#059669', '#064e3b'], 0.85);

      const midGrass = ctx.createLinearGradient(0, 144, 0, 178);
      midGrass.addColorStop(0, '#047857');
      midGrass.addColorStop(1, '#064e3b');
      ctx.fillStyle = midGrass;
      ctx.fillRect(0, 145, 256, 34);
      return;
    }

    if (theme === 'snow') {
      const skyGrad = ctx.createLinearGradient(0, 0, 0, 170);
      if (isFlyAway) {
        skyGrad.addColorStop(0, '#f87171');
        skyGrad.addColorStop(1, '#fecaca');
      } else {
        skyGrad.addColorStop(0, '#7dd3fc');
        skyGrad.addColorStop(0.6, '#bae6fd');
        skyGrad.addColorStop(1, '#f0f9ff');
      }
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, 256, 176);

      drawClayCloud(ctx, 64, 28, 0.9);
      drawClayCloud(ctx, 186, 36, 0.8);

      // Sculpted snowy clay mountain peaks
      clayEllipse(ctx, 102, 138, 36, 46, '#e2e8f0', '#94a3b8', '#475569');
      clayEllipse(ctx, 102, 106, 18, 16, '#ffffff', '#f8fafc', '#cbd5e1');
      clayEllipse(ctx, 178, 144, 38, 38, '#e2e8f0', '#64748b', '#334155');
      clayEllipse(ctx, 178, 118, 17, 13, '#ffffff', '#f8fafc', '#cbd5e1');

      drawClayPine(ctx, 36, 118, ['#ffffff', '#cbd5e1', '#334155']);
      drawClayPine(ctx, 220, 126, ['#ffffff', '#cbd5e1', '#334155'], 0.85);

      const midSnow = ctx.createLinearGradient(0, 144, 0, 178);
      midSnow.addColorStop(0, '#ffffff');
      midSnow.addColorStop(1, '#cbd5e1');
      ctx.fillStyle = midSnow;
      ctx.fillRect(0, 145, 256, 34);
      return;
    }

    // Default: 'morning'
    const skyGrad = ctx.createLinearGradient(0, 0, 0, 170);
    if (isFlyAway) {
      skyGrad.addColorStop(0, '#fca5a5');
      skyGrad.addColorStop(0.6, '#f87171');
      skyGrad.addColorStop(1, '#fed7aa');
    } else {
      skyGrad.addColorStop(0, '#60a5fa');
      skyGrad.addColorStop(0.65, '#93c5fd');
      skyGrad.addColorStop(1, '#dbeafe');
    }
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, 256, 176);

    drawClayCloud(ctx, 42, 34, 1.0);
    drawClayCloud(ctx, 158, 25, 0.85);
    drawClayCloud(ctx, 214, 52, 0.72);

    ctx.save();
    const hill1 = ctx.createLinearGradient(0, 120, 0, 165);
    hill1.addColorStop(0, '#86efac');
    hill1.addColorStop(1, '#4ade80');
    ctx.fillStyle = hill1;
    ctx.beginPath();
    ctx.moveTo(0, 165);
    ctx.quadraticCurveTo(64, 118, 138, 144);
    ctx.quadraticCurveTo(205, 124, 256, 148);
    ctx.lineTo(256, 176);
    ctx.lineTo(0, 176);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    drawClayTree(ctx, 42, 108);
    drawClayBush(ctx, 214, 142, 1.05);

    const midGrass = ctx.createLinearGradient(0, 144, 0, 178);
    midGrass.addColorStop(0, '#65d63c');
    midGrass.addColorStop(1, '#3b9e22');
    ctx.fillStyle = midGrass;
    ctx.fillRect(0, 145, 256, 34);
  }

  function drawClayPine(ctx, cx, baseY, cols, scale = 1) {
    ctx.save();
    ctx.translate(cx, baseY);
    ctx.scale(scale, scale);
    clayRoundRect(ctx, -4.5, 12, 9, 24, 3, '#9a582a', '#4d250d');
    clayEllipse(ctx, 0, 8, 20, 10, cols[0], cols[1], cols[2], 0, true);
    clayEllipse(ctx, 0, -6, 15, 9, cols[0], cols[1], cols[2], 0, true);
    clayEllipse(ctx, 0, -19, 10, 8, cols[0], cols[1], cols[2], 0, true);
    clayEllipse(ctx, 0, -29, 5.5, 6, cols[0], cols[1], cols[2], 0, true);
    ctx.restore();
  }

  function drawClayCloud(ctx, x, y, s) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    clayEllipse(ctx, -11, 2, 11, 8, '#ffffff', '#f1f5f9', '#cbd5e1', 0, true);
    clayEllipse(ctx, 11, 2, 10, 7.5, '#ffffff', '#f1f5f9', '#cbd5e1', 0, true);
    clayEllipse(ctx, 0, -2, 13, 10, '#ffffff', '#f8fafc', '#cbd5e1', 0, true);
    ctx.restore();
  }

  function drawClayTree(ctx, cx, baseY, cols = ['#7ef065', '#42b82c', '#1f6e14']) {
    // Chunky molded trunk
    ctx.save();
    const trunkGrad = ctx.createLinearGradient(cx - 8, baseY, cx + 10, baseY);
    trunkGrad.addColorStop(0, '#b46936');
    trunkGrad.addColorStop(0.55, '#85461e');
    trunkGrad.addColorStop(1, '#4d250d');
    ctx.fillStyle = trunkGrad;
    ctx.beginPath();
    ctx.moveTo(cx - 7, baseY + 42);
    ctx.quadraticCurveTo(cx - 5, baseY + 18, cx - 6, baseY - 2);
    ctx.lineTo(cx + 6, baseY - 2);
    ctx.quadraticCurveTo(cx + 5, baseY + 18, cx + 9, baseY + 42);
    ctx.closePath();
    ctx.fill();

    // Little molded side branches
    clayEllipse(ctx, cx - 9, baseY + 10, 6, 3.2, '#b46936', '#85461e', '#4d250d', -0.45);
    clayEllipse(ctx, cx + 9, baseY + 4, 6.5, 3.2, '#b46936', '#85461e', '#4d250d', 0.4);
    ctx.restore();

    // Puffy sculpted clay canopy blobs
    clayEllipse(ctx, cx - 14, baseY - 12, 14, 12, cols[0], cols[1], cols[2], 0, true);
    clayEllipse(ctx, cx + 14, baseY - 11, 14, 12, cols[0], cols[1], cols[2], 0, true);
    clayEllipse(ctx, cx, baseY - 24, 16, 13, cols[0], cols[1], cols[2], 0, true);
    clayEllipse(ctx, cx - 5, baseY - 14, 13, 11, cols[0], cols[1], cols[2], 0, false);
    clayEllipse(ctx, cx + 7, baseY - 16, 12, 10, cols[0], cols[1], cols[2], 0, false);
  }

  function drawClayBush(ctx, cx, cy, s, cols = ['#86f26b', '#46bd31', '#227017']) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(s, s);
    clayEllipse(ctx, -12, 3, 11, 9, cols[0], cols[1], cols[2], 0, true);
    clayEllipse(ctx, 12, 4, 10, 8.5, cols[0], cols[1], cols[2], 0, true);
    clayEllipse(ctx, 0, -2, 14, 11, cols[0], cols[1], cols[2], 0, true);
    // Little decorative clay berries
    clayEllipse(ctx, -5, -1, 2.2, 2.2, '#fca5a5', '#ef4444', '#991b1b');
    clayEllipse(ctx, 6, 2, 2.1, 2.1, '#fde047', '#f59e0b', '#b45309');
    ctx.restore();
  }

  // Foreground sculpted clay grass mounds & terracotta dirt
  function drawForegroundGrass(ctx, theme = 'morning') {
    let gCols = ['#7ef065', '#42b82c', '#1f6e14'];
    let dCols = ['#c26d38', '#a15224', '#6b3212'];
    let pCols = ['#d98a54', '#8f461d', '#54260c'];

    if (theme === 'sunset') {
      gCols = ['#bef264', '#65a30d', '#3f6212'];
      dCols = ['#b45309', '#9a3412', '#5c1d09'];
    } else if (theme === 'night') {
      gCols = ['#34d399', '#059669', '#064e3b'];
      dCols = ['#475569', '#334155', '#1e293b'];
      pCols = ['#64748b', '#334155', '#0f172a'];
    } else if (theme === 'snow') {
      gCols = ['#ffffff', '#e2e8f0', '#94a3b8'];
      dCols = ['#94a3b8', '#64748b', '#334155'];
      pCols = ['#cbd5e1', '#64748b', '#334155'];
    }

    // Soft rounded scalloped clay grass tufts along y = 152..162
    for (let x = -4; x <= 262; x += 14) {
      const h = (x % 28 === 0) ? 10 : 8;
      clayEllipse(ctx, x, 157 - (h - 7), 10, h, gCols[0], gCols[1], gCols[2], 0, true);
    }

    // Main foreground grass strip
    const fgGrass = ctx.createLinearGradient(0, 155, 0, 178);
    fgGrass.addColorStop(0, gCols[0]);
    fgGrass.addColorStop(0.5, gCols[1]);
    fgGrass.addColorStop(1, gCols[2]);
    ctx.fillStyle = fgGrass;
    ctx.fillRect(0, 157, 256, 21);

    // Rich clay soil
    const dirtGrad = ctx.createLinearGradient(0, 176, 0, 240);
    dirtGrad.addColorStop(0, dCols[0]);
    dirtGrad.addColorStop(0.3, dCols[1]);
    dirtGrad.addColorStop(1, dCols[2]);
    ctx.fillStyle = dirtGrad;
    ctx.fillRect(0, 176, 256, 64);

    // Soft cast shadow from grass overhang onto clay dirt
    ctx.fillStyle = 'rgba(40, 16, 4, 0.35)';
    ctx.fillRect(0, 176, 256, 3.5);

    // Sculpted pebbles in clay dirt
    const pebbles = [
      [18, 186, 4.5, 2.5], [78, 184, 5, 2.6], [156, 185, 4.2, 2.4], [234, 186, 5.2, 2.8],
      [44, 232, 4.5, 2.3], [126, 233, 5.5, 2.6], [204, 232, 4.8, 2.4],
    ];
    for (const [px, py, rx, ry] of pebbles) {
      clayEllipse(ctx, px, py, rx, ry, pCols[0], pCols[1], pCols[2]);
    }

    // Overlay subtle tactile clay texture across the whole diorama
    const pat = getGrainPattern(ctx);
    if (pat) {
      ctx.fillStyle = pat;
      ctx.fillRect(0, 0, 256, 240);
    }
  }

  // Sculpted glossy clay eye
  function drawClayEye(ctx, x, y, r = 2.6, shocked = false) {
    clayEllipse(ctx, x, y, r, r, '#ffffff', '#f1f5f9', '#cbd5e1');
    const pr = shocked ? r * 0.42 : r * 0.52;
    const ox = shocked ? 0 : r * 0.25;
    ctx.fillStyle = '#111111';
    ctx.beginPath();
    ctx.arc(x + ox, y, pr, 0, Math.PI * 2);
    ctx.fill();
    // Glossy clay bead catchlight
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x + ox - pr * 0.35, y - pr * 0.35, pr * 0.38, 0, Math.PI * 2);
    ctx.fill();
  }

  // Sculpted clay duck
  function drawDuck(ctx, duck, flashWhite = false) {
    const pal = DUCK_PALETTES[duck.type] || DUCK_PALETTES.green;
    ctx.save();
    ctx.translate(duck.x, duck.y);

    if (flashWhite) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(0, 0, 15, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    const st = stepTime(duck.animTimer, 11);

    if (duck.state === 'shot') {
      // Comical shocked clay duck with popped-out googly eyes
      clayEllipse(ctx, -12, 1, 6, 4, pal.wingHi, pal.wingMid, pal.wingDark, -0.4, true);
      clayEllipse(ctx, 12, 1, 6, 4, pal.wingHi, pal.wingMid, pal.wingDark, 0.4, true);
      clayEllipse(ctx, 0, 5, 9.5, 7.5, pal.bodyHi, pal.bodyMid, pal.bodyDark, 0, true);
      clayEllipse(ctx, 0, 6, 6.2, 4.8, pal.bellyHi, pal.bellyMid, pal.bellyDark);
      clayEllipse(ctx, 0, -5, 7.5, 6.8, pal.headHi, pal.headMid, pal.headDark, 0, true);
      // Googly shocked eyes
      drawClayEye(ctx, -3.2, -6.5, 3.2, true);
      drawClayEye(ctx, 3.2, -6.5, 3.2, true);
      // Open beak
      clayEllipse(ctx, 0, -1.5, 4.2, 2.8, pal.beakHi, pal.beakMid, pal.beakDark);
      ctx.fillStyle = '#450a0a';
      ctx.beginPath();
      ctx.ellipse(0, -1.2, 2.3, 1.3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    if (duck.state === 'falling') {
      const spin = Math.floor(st * 14) % 2 === 0 ? 1 : -1;
      ctx.scale(spin, 1);
      // Tail up, head down tumbling
      clayEllipse(ctx, 0, -10, 4.5, 3.5, pal.bodyHi, pal.bodyMid, pal.bodyDark);
      clayEllipse(ctx, -9, -1, 5.5, 3.8, pal.wingHi, pal.wingMid, pal.wingDark, 0.5);
      clayEllipse(ctx, 9, -1, 5.5, 3.8, pal.wingHi, pal.wingMid, pal.wingDark, -0.5);
      clayEllipse(ctx, 0, -2, 7.2, 8.2, pal.bodyHi, pal.bodyMid, pal.bodyDark, 0, true);
      clayEllipse(ctx, 0, -1, 4.6, 5.4, pal.bellyHi, pal.bellyMid, pal.bellyDark);
      clayEllipse(ctx, 0, 7.5, 6.2, 5.5, pal.headHi, pal.headMid, pal.headDark, 0, true);
      clayEllipse(ctx, 0, 12.5, 3.2, 2.4, pal.beakHi, pal.beakMid, pal.beakDark);
      // Dizzy X eye
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-2, 6); ctx.lineTo(1, 9);
      ctx.moveTo(1, 6); ctx.lineTo(-2, 9);
      ctx.stroke();
      ctx.restore();
      return;
    }

    // Flying / Flyaway
    const facing = duck.vx >= 0 ? 1 : -1;
    ctx.scale(facing, 1);

    const frame = Math.floor(st * 10) % 3;
    const steepUp = duck.vy < -55 || duck.state === 'flyaway';
    const bodyTilt = steepUp ? -0.45 : -0.08;

    ctx.rotate(bodyTilt);

    // Back wing (behind body for 3D depth)
    if (frame === 0) {
      clayEllipse(ctx, -2, -10, 5.5, 7.5, pal.wingMid, pal.wingDark, pal.bodyDark, -0.35);
    }

    // Chubby tail puff
    clayEllipse(ctx, -11.5, 1, 5, 3.2, pal.bodyHi, pal.bodyMid, pal.bodyDark, -0.3);

    // Plump sculpted body
    clayEllipse(ctx, -2, 1, 10.5, 6.5, pal.bodyHi, pal.bodyMid, pal.bodyDark, 0, true);
    clayEllipse(ctx, -1, 3.2, 7.2, 3.8, pal.bellyHi, pal.bellyMid, pal.bellyDark);

    // White clay neck collar
    clayEllipse(ctx, 6.2, -2.5, 3.2, 3.6, '#ffffff', '#e5e7eb', '#9ca3af', 0.2);

    // Sculpted head
    clayEllipse(ctx, 9, -6.5, 6.2, 5.4, pal.headHi, pal.headMid, pal.headDark, 0, true);

    // Chunky clay beak
    clayEllipse(ctx, 15.8, -5.2, 4.4, 2.3, pal.beakHi, pal.beakMid, pal.beakDark, 0.08, true);

    // Glossy eye
    drawClayEye(ctx, 10.8, -7.2, 2.3, false);

    // Front flapping wing (3 stop-motion positions)
    if (frame === 0) {
      clayEllipse(ctx, -3, -8.5, 5.5, 8.2, pal.wingHi, pal.wingMid, pal.wingDark, -0.22, true);
    } else if (frame === 1) {
      clayEllipse(ctx, -3.5, 0.5, 7.8, 4.2, pal.wingHi, pal.wingMid, pal.wingDark, 0.05, true);
    } else {
      clayEllipse(ctx, -3, 7.5, 5.5, 7.6, pal.wingHi, pal.wingMid, pal.wingDark, 0.28, true);
    }

    // Special duck visual cues: Sculpted metal helmet for Armored Duck & sparkles for Golden Duck
    if (duck.type === 'armored' && (duck.hp || 1) > 1) {
      clayEllipse(ctx, 8.8, -10.2, 7.2, 4.0, '#f8fafc', '#94a3b8', '#334155', -0.1, true);
      clayEllipse(ctx, 13.5, -8.8, 3.0, 1.5, '#fca5a5', '#ef4444', '#991b1b');
    } else if (duck.type === 'gold') {
      const sp = Math.floor(st * 8) % 3;
      const sx = sp === 0 ? -12 : sp === 1 ? 11 : 0;
      const sy = sp === 0 ? -12 : sp === 1 ? -14 : 10;
      clayEllipse(ctx, sx, sy, 2.2, 2.2, '#ffffff', '#fef08a', '#f59e0b');
    }

    ctx.restore();
  }

  // Sculpted clay hunting dog
  function drawDog(ctx, dog) {
    ctx.save();
    ctx.translate(dog.x, dog.y);

    const furHi = '#eba052';
    const furMid = '#c76d22';
    const furDark = '#783b0e';
    const earHi = '#854d27';
    const earMid = '#542a0e';
    const earDark = '#2e1505';
    const bellyHi = '#fde8c8';
    const bellyMid = '#ecc696';
    const bellyDark = '#b88c58';

    const st = stepTime(dog.animTimer, 10);

    if (dog.mode === 'walk' || dog.mode === 'sniff') {
      const step = Math.floor(st * 8) % 2;
      const headDrop = dog.mode === 'sniff' ? 5.5 : 0;

      // Back legs
      clayEllipse(ctx, -10 + (step ? -2 : 2), 8, 3.2, 6.5, furMid, furDark, '#4a2106');
      clayEllipse(ctx, 4 + (step ? 2 : -2), 8, 3.2, 6.5, furMid, furDark, '#4a2106');

      // Wagging clay tail
      clayEllipse(ctx, -17.5, -7 + (step ? -2 : 0), 4.5, 2.5, furHi, furMid, furDark, -0.5);

      // Plump clay body
      clayEllipse(ctx, -4, -1, 13.5, 8.2, furHi, furMid, furDark, 0, true);
      clayEllipse(ctx, -3, 2, 8.5, 4.8, bellyHi, bellyMid, bellyDark);

      // Front legs
      clayEllipse(ctx, -12 + (step ? 2 : -2), 8.5, 3.4, 6.8, furHi, furMid, furDark, 0, true);
      clayEllipse(ctx, 2 + (step ? -2 : 2), 8.5, 3.4, 6.8, furHi, furMid, furDark, 0, true);

      // Head
      clayEllipse(ctx, 10, -8 + headDrop, 7.6, 7.2, furHi, furMid, furDark, 0, true);
      // Snout
      clayEllipse(ctx, 17, -5.5 + headDrop, 5.2, 3.8, bellyHi, bellyMid, bellyDark, 0.1, true);
      // Shiny clay nose
      clayEllipse(ctx, 21, -7 + headDrop, 2.4, 1.9, '#52525b', '#18181b', '#000000');
      // Floppy clay ear
      clayEllipse(ctx, 6, -4 + headDrop, 3.6, 6.8, earHi, earMid, earDark, 0.25, true);
      // Eye
      drawClayEye(ctx, 13, -9.5 + headDrop, 2.3, false);
    } else if (dog.mode === 'alert') {
      // Alerted pose
      clayEllipse(ctx, -16, -9, 4.5, 2.6, furHi, furMid, furDark, -0.7);
      clayEllipse(ctx, -4, -1, 13, 8, furHi, furMid, furDark, 0, true);
      clayEllipse(ctx, -3, 2, 8, 4.6, bellyHi, bellyMid, bellyDark);
      clayEllipse(ctx, -11, 8.5, 3.4, 6.8, furHi, furMid, furDark);
      clayEllipse(ctx, 3, 8.5, 3.4, 6.8, furHi, furMid, furDark);
      clayEllipse(ctx, 9.5, -11, 7.8, 7.4, furHi, furMid, furDark, 0, true);
      clayEllipse(ctx, 16.5, -8.5, 5, 3.8, bellyHi, bellyMid, bellyDark);
      clayEllipse(ctx, 20.5, -10, 2.5, 2, '#52525b', '#18181b', '#000000');
      clayEllipse(ctx, 5, -9, 3.5, 6.2, earHi, earMid, earDark, 0.45, true);
      drawClayEye(ctx, 12.5, -12.5, 3, true);

      // Sculpted clay exclamation mark!
      clayRoundRect(ctx, 9, -32, 4, 9, 2, '#fef08a', '#f59e0b', '#78350f');
      clayEllipse(ctx, 11, -20, 2.2, 2.2, '#fef08a', '#f59e0b', '#78350f');
    } else if (dog.mode === 'jump') {
      // Leaping into bushes
      clayEllipse(ctx, -15, 3, 6, 3.2, furMid, furDark, '#4a2106', -0.4);
      clayEllipse(ctx, 10, 3, 6, 3.2, furHi, furMid, furDark, 0.4);
      clayEllipse(ctx, -2, -2, 12.5, 7.5, furHi, furMid, furDark, -0.25, true);
      clayEllipse(ctx, 9, -10, 7.2, 6.6, furHi, furMid, furDark, 0, true);
      clayEllipse(ctx, 15.5, -8, 4.6, 3.4, bellyHi, bellyMid, bellyDark);
      clayEllipse(ctx, 19, -9, 2.2, 1.8, '#52525b', '#18181b', '#000000');
      clayEllipse(ctx, 3.5, -13, 3.5, 6.2, earHi, earMid, earDark, -0.7);
      drawClayEye(ctx, 11.5, -11.5, 2.2, false);
    } else if (dog.mode === 'hold1' || dog.mode === 'hold2') {
      // Proud clay dog popping up holding 1 or 2 ducks
      clayEllipse(ctx, 0, 10, 13.5, 13, furHi, furMid, furDark, 0, true);
      clayEllipse(ctx, 0, 11, 8.5, 9.5, bellyHi, bellyMid, bellyDark);
      // Floppy ears
      clayEllipse(ctx, -12, -3, 4.2, 8.2, earHi, earMid, earDark, 0.25, true);
      clayEllipse(ctx, 12, -3, 4.2, 8.2, earHi, earMid, earDark, -0.25, true);
      // Head
      clayEllipse(ctx, 0, -6, 11, 9.5, furHi, furMid, furDark, 0, true);
      // Snout
      clayEllipse(ctx, 0, -2, 6.8, 4.5, bellyHi, bellyMid, bellyDark);
      clayEllipse(ctx, 0, -4.2, 3, 2.2, '#52525b', '#18181b', '#000000');
      // Happy eyes
      drawClayEye(ctx, -4.2, -8, 2.5, false);
      drawClayEye(ctx, 4.2, -8, 2.5, false);
      // Smile
      ctx.strokeStyle = '#3b1d08';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(0, -1.5, 3.2, 0.2, Math.PI - 0.2);
      ctx.stroke();

      // Held mini clay ducks
      drawMiniClayDuck(ctx, 16, -7, dog.caughtTypes[0] || 'green');
      if (dog.mode === 'hold2') {
        drawMiniClayDuck(ctx, -16, -7, dog.caughtTypes[1] || 'red');
      }
    } else if (dog.mode === 'laugh') {
      // Cheeky giggling clay dog!
      const bob = Math.floor(st * 12) % 2 === 0 ? 0 : 1.5;
      clayEllipse(ctx, 0, 10 + bob, 13.5, 13, furHi, furMid, furDark, 0, true);
      clayEllipse(ctx, 0, 11 + bob, 8.5, 9.5, bellyHi, bellyMid, bellyDark);
      clayEllipse(ctx, -12, -3 + bob, 4.2, 8.2, earHi, earMid, earDark, 0.28, true);
      clayEllipse(ctx, 12, -3 + bob, 4.2, 8.2, earHi, earMid, earDark, -0.28, true);
      clayEllipse(ctx, 0, -6 + bob, 11, 9.5, furHi, furMid, furDark, 0, true);
      clayEllipse(ctx, 0, -2 + bob, 6.8, 4.6, bellyHi, bellyMid, bellyDark);
      clayEllipse(ctx, 0, -4.2 + bob, 3, 2.2, '#52525b', '#18181b', '#000000');

      // Squinting laughing eyes (^ ^)
      ctx.strokeStyle = '#1c1008';
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(-4.2, -7 + bob, 2.6, Math.PI + 0.3, -0.3);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(4.2, -7 + bob, 2.6, Math.PI + 0.3, -0.3);
      ctx.stroke();

      // Laughing open mouth + tongue
      ctx.fillStyle = '#7f1d1d';
      ctx.beginPath();
      ctx.ellipse(0, 0.3 + bob, 4, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
      clayEllipse(ctx, 0, 1.4 + bob, 2.2, 1.3, '#fca5a5', '#f87171', '#dc2626');

      // Chunky paws chuckling
      clayEllipse(ctx, -8, 5, 4.2, 3.8, furHi, furMid, furDark, 0.3, true);
      clayEllipse(ctx, 8, 5, 4.2, 3.8, furHi, furMid, furDark, -0.3, true);
    }

    ctx.restore();
  }

  function drawMiniClayDuck(ctx, x, y, type) {
    const pal = DUCK_PALETTES[type] || DUCK_PALETTES.green;
    clayEllipse(ctx, x, y + 1, 5.2, 4.5, pal.bodyHi, pal.bodyMid, pal.bodyDark, 0, true);
    clayEllipse(ctx, x, y - 4, 3.8, 3.4, pal.headHi, pal.headMid, pal.headDark);
    clayEllipse(ctx, x + 4, y - 3.5, 2.2, 1.2, pal.beakHi, pal.beakMid, pal.beakDark);
  }

  function drawBulletIcon(ctx, x, y, active) {
    if (!active) {
      clayRoundRect(ctx, x, y + 2, 5.5, 9, 2, '#52525b', '#27272a');
      return;
    }
    clayRoundRect(ctx, x, y + 3, 5.5, 8, 2, '#fb7185', '#be123c');
    clayEllipse(ctx, x + 2.75, y + 2.2, 2.5, 2.5, '#fef08a', '#f59e0b', '#b45309');
  }

  function drawHudDuckIcon(ctx, x, y, status, blinkOn) {
    let hi = '#ffffff', mid = '#e2e8f0', dark = '#94a3b8';
    if (status === 'hit') {
      hi = '#fca5a5'; mid = '#ef4444'; dark = '#991b1b';
    } else if (status === 'miss') {
      hi = '#71717a'; mid = '#52525b'; dark = '#27272a';
    } else if (status === 'active' && !blinkOn) {
      hi = '#52525b'; mid = '#3f3f46'; dark = '#18181b';
    }
    clayEllipse(ctx, x + 3, y + 5, 3.2, 2.2, hi, mid, dark);
    clayEllipse(ctx, x + 4.2, y + 2, 2.2, 2, hi, mid, dark);
  }

  function drawCrosshair(ctx, x, y, recoil, weapon = 'zapper') {
    const baseR = weapon === 'shotgun' ? 14.5 : weapon === 'rapid' ? 5.2 : 7.5;
    const r = baseR + recoil * 3;
    ctx.save();
    ctx.strokeStyle = weapon === 'shotgun' ? 'rgba(253, 186, 116, 0.92)' : weapon === 'rapid' ? 'rgba(134, 239, 172, 0.92)' : 'rgba(255, 250, 235, 0.92)';
    ctx.lineWidth = 1.6;
    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = 2;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();

    // Soft clay ticks
    ctx.strokeStyle = weapon === 'shotgun' ? '#f97316' : weapon === 'rapid' ? '#22c55e' : '#ef4444';
    ctx.lineWidth = 1.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - r - 3.5, y); ctx.lineTo(x - r + 1.5, y);
    ctx.moveTo(x + r - 1.5, y); ctx.lineTo(x + r + 3.5, y);
    ctx.moveTo(x, y - r - 3.5); ctx.lineTo(x, y - r + 1.5);
    ctx.moveTo(x, y + r - 1.5); ctx.lineTo(x, y + r + 3.5);
    ctx.stroke();

    clayEllipse(ctx, x, y, 1.5, 1.5, '#fef08a', '#f59e0b', '#b45309');
    ctx.restore();
  }

  return {
    DUCK_PALETTES,
    clayRoundRect,
    clayEllipse,
    drawBackground,
    drawForegroundGrass,
    drawDuck,
    drawDog,
    drawBulletIcon,
    drawHudDuckIcon,
    drawCrosshair,
  };
})();
