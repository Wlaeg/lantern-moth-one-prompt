(() => {
  'use strict';

  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');

  const titleOverlay = document.getElementById('titleOverlay');
  const gameOverOverlay = document.getElementById('gameOverOverlay');
  const startBtn = document.getElementById('startBtn');
  const restartBtn = document.getElementById('restartBtn');
  const overBadge = document.getElementById('overBadge');
  const overTitle = document.getElementById('overTitle');
  const overSubtitle = document.getElementById('overSubtitle');
  const finalScoreEl = document.getElementById('finalScore');
  const finalComboEl = document.getElementById('finalCombo');
  const finalOrbsEl = document.getElementById('finalOrbs');

  const ROUND_DURATION = 60.0;
  const MAX_LIVES = 3;
  const COMBO_WINDOW = 3.2;
  const ORB_TARGET_COUNT = 5;
  const INVULN_DURATION = 1.45;
  const HUD_TOP_SAFE = 94;
  const MARGIN = 34;

  const ORB_PALETTE = [
    { core: '#fff7c2', glow: '#ffd152', ring: '#ff9d2e' },
    { core: '#d9fffa', glow: '#5bf5ff', ring: '#1db9ff' },
    { core: '#e3ffe0', glow: '#7cff8f', ring: '#2ee66b' },
    { core: '#ffe0f5', glow: '#ff6ee0', ring: '#d936ff' }
  ];

  let width = window.innerWidth;
  let height = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  // Web Audio synthesizer (lazy init on user gesture, zero external audio files)
  let audioCtx = null;

  function ensureAudio() {
    if (!audioCtx) {
      const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
      if (AudioContextCtor) {
        try {
          audioCtx = new AudioContextCtor();
        } catch (_) {
          audioCtx = null;
        }
      }
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
  }

  function playTone(freq, duration, type = 'sine', volume = 0.12, slideTo = null, delay = 0) {
    if (!audioCtx) return;
    try {
      const now = audioCtx.currentTime + delay;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch (_) {
      // Ignore audio errors in headless environments
    }
  }

  function playOrbSfx(combo) {
    const pentatonic = [392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
    const idx = Math.min(combo - 1, pentatonic.length - 1);
    const base = pentatonic[Math.max(0, idx)];
    playTone(base, 0.19, 'triangle', 0.14, base * 1.12, 0);
    playTone(base * 1.5, 0.24, 'sine', 0.08, base * 1.54, 0.03);
    if (combo > 1 && combo % 3 === 0) {
      playTone(base * 2.0, 0.28, 'sine', 0.06, null, 0.06);
    }
  }

  function playHitSfx() {
    playTone(170, 0.28, 'sawtooth', 0.14, 58, 0);
    playTone(110, 0.34, 'square', 0.09, 44, 0.02);
  }

  function playStartSfx() {
    playTone(392, 0.18, 'triangle', 0.11, null, 0);
    playTone(523.25, 0.22, 'triangle', 0.11, null, 0.07);
    playTone(659.25, 0.3, 'sine', 0.12, null, 0.14);
  }

  function playGameOverSfx(survived) {
    if (survived) {
      playTone(523.25, 0.22, 'triangle', 0.12, null, 0);
      playTone(659.25, 0.25, 'triangle', 0.12, null, 0.1);
      playTone(783.99, 0.35, 'sine', 0.13, null, 0.2);
      playTone(1046.5, 0.5, 'sine', 0.12, null, 0.32);
    } else {
      playTone(392, 0.24, 'triangle', 0.11, 330, 0);
      playTone(311.13, 0.28, 'triangle', 0.11, 240, 0.14);
      playTone(220, 0.45, 'sine', 0.12, 160, 0.28);
    }
  }

  // Background stars & trees
  let stars = [];
  let fireflies = [];
  let treeSilhouettes = [];

  function initBackdrop() {
    stars = [];
    for (let i = 0; i < 68; i++) {
      stars.push({
        x: Math.random() * width,
        y: Math.random() * height * 0.82,
        r: 0.7 + Math.random() * 1.7,
        phase: Math.random() * Math.PI * 2,
        speed: 1.2 + Math.random() * 2.2
      });
    }
    fireflies = [];
    for (let i = 0; i < 18; i++) {
      fireflies.push({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 18,
        vy: -8 - Math.random() * 14,
        r: 1.4 + Math.random() * 2.2,
        phase: Math.random() * Math.PI * 2
      });
    }
    treeSilhouettes = [];
    const count = Math.max(7, Math.floor(width / 72));
    for (let i = 0; i <= count; i++) {
      const tx = (i / count) * width + (Math.random() - 0.5) * 26;
      const th = 70 + Math.random() * 95;
      const tw = 42 + Math.random() * 44;
      treeSilhouettes.push({ x: tx, h: th, w: tw });
    }
  }

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    initBackdrop();
    if (game) {
      game.lantern.x = clamp(game.lantern.x, MARGIN, width - MARGIN);
      game.lantern.y = clamp(game.lantern.y, HUD_TOP_SAFE, height - MARGIN);
      game.lantern.targetX = clamp(game.lantern.targetX, MARGIN, width - MARGIN);
      game.lantern.targetY = clamp(game.lantern.targetY, HUD_TOP_SAFE, height - MARGIN);
    }
  }

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function dist(ax, ay, bx, by) {
    return Math.hypot(ax - bx, ay - by);
  }

  // Input state
  const keys = {
    ArrowLeft: false,
    ArrowRight: false,
    ArrowUp: false,
    ArrowDown: false,
    KeyA: false,
    KeyD: false,
    KeyW: false,
    KeyS: false
  };

  let game = null;

  function createInitialGameState(startState = 'title') {
    const cx = width * 0.5;
    const cy = height * 0.56;
    return {
      state: startState, // 'title' | 'playing' | 'gameover'
      score: 0,
      combo: 0,
      maxCombo: 0,
      comboTimer: 0,
      orbsCaught: 0,
      lives: MAX_LIVES,
      timeLeft: ROUND_DURATION,
      elapsed: 0,
      invulnTimer: 0,
      shakeTimer: 0,
      shakeStrength: 0,
      flashAlpha: 0,
      batSpawnTimer: 1.35,
      lantern: {
        x: cx,
        y: cy,
        targetX: cx,
        targetY: cy,
        vx: 0,
        vy: 0,
        tilt: 0,
        flamePhase: 0
      },
      moth: {
        x: cx - 44,
        y: cy + 68,
        vx: 0,
        vy: 0,
        angle: -Math.PI / 2,
        wingPhase: 0,
        trail: []
      },
      orbs: [],
      bats: [],
      particles: [],
      popups: []
    };
  }

  function spawnOrb() {
    const padX = Math.max(46, width * 0.09);
    const minY = HUD_TOP_SAFE + 32;
    const maxY = height - 68;
    let bestX = width * 0.5;
    let bestY = height * 0.5;
    for (let attempt = 0; attempt < 12; attempt++) {
      const cx = padX + Math.random() * Math.max(40, width - padX * 2);
      const cy = minY + Math.random() * Math.max(40, maxY - minY);
      const farFromMoth = dist(cx, cy, game.moth.x, game.moth.y) > 85;
      const farFromOrbs = game.orbs.every((o) => dist(cx, cy, o.x, o.y) > 74);
      bestX = cx;
      bestY = cy;
      if (farFromMoth && farFromOrbs) break;
    }
    const palette = ORB_PALETTE[Math.floor(Math.random() * ORB_PALETTE.length)];
    game.orbs.push({
      x: bestX,
      y: bestY,
      baseX: bestX,
      baseY: bestY,
      r: 13 + Math.random() * 4,
      palette,
      phase: Math.random() * Math.PI * 2,
      bobAmp: 5 + Math.random() * 6,
      age: 0
    });
  }

  function spawnBat() {
    const side = Math.floor(Math.random() * 4); // 0=left,1=right,2=top,3=bottom
    let sx = 0;
    let sy = 0;
    const pad = 28;
    if (side === 0) {
      sx = -pad;
      sy = HUD_TOP_SAFE + 30 + Math.random() * Math.max(80, height - HUD_TOP_SAFE - 110);
    } else if (side === 1) {
      sx = width + pad;
      sy = HUD_TOP_SAFE + 30 + Math.random() * Math.max(80, height - HUD_TOP_SAFE - 110);
    } else if (side === 2) {
      sx = 40 + Math.random() * Math.max(60, width - 80);
      sy = HUD_TOP_SAFE - 26;
    } else {
      sx = 40 + Math.random() * Math.max(60, width - 80);
      sy = height + pad;
    }

    // Aim loosely near the moth/lantern with slight lead variation
    const aimX = game.moth.x + (Math.random() - 0.5) * 140;
    const aimY = game.moth.y + (Math.random() - 0.5) * 140;
    const ang = Math.atan2(aimY - sy, aimX - sx);
    const progress = 1 - game.timeLeft / ROUND_DURATION;
    const speed = 138 + progress * 95 + Math.random() * 35;

    game.bats.push({
      x: sx,
      y: sy,
      vx: Math.cos(ang) * speed,
      vy: Math.sin(ang) * speed,
      r: 18,
      wingPhase: Math.random() * Math.PI * 2,
      wobbleAmp: 22 + Math.random() * 26,
      wobbleFreq: 3.5 + Math.random() * 2.5,
      warnTimer: 0.55,
      side,
      age: 0
    });
  }

  function spawnBurst(x, y, color, count = 18, speedScale = 1) {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
      const spd = (55 + Math.random() * 145) * speedScale;
      game.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        r: 2 + Math.random() * 3.4,
        color,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8
      });
    }
  }

  function addPopup(x, y, text, color) {
    game.popups.push({
      x,
      y,
      text,
      color,
      life: 0.95,
      maxLife: 0.95
    });
  }

  function startGame() {
    ensureAudio();
    game = createInitialGameState('playing');
    for (let i = 0; i < ORB_TARGET_COUNT; i++) {
      spawnOrb();
    }
    titleOverlay.classList.add('hidden');
    gameOverOverlay.classList.add('hidden');
    playStartSfx();
  }

  function finishGame(survived) {
    game.state = 'gameover';
    overBadge.textContent = survived ? 'Dawn Reached' : 'Out of Lives';
    overTitle.textContent = survived ? 'Night Survived!' : 'Light Faded';
    overSubtitle.textContent = survived
      ? 'Your lantern guided the moth safely until dawn.'
      : 'The twilight bats snuffed out the moth’s glow.';
    finalScoreEl.textContent = String(game.score);
    finalComboEl.textContent = `x${game.maxCombo}`;
    finalOrbsEl.textContent = String(game.orbsCaught);
    gameOverOverlay.classList.remove('hidden');
    playGameOverSfx(survived);
  }

  // Event listeners
  function setPointerTarget(clientX, clientY) {
    if (!game) return;
    game.lantern.targetX = clamp(clientX, MARGIN, width - MARGIN);
    game.lantern.targetY = clamp(clientY, HUD_TOP_SAFE, height - MARGIN);
  }

  canvas.addEventListener('pointermove', (e) => {
    setPointerTarget(e.clientX, e.clientY);
  });

  canvas.addEventListener('pointerdown', (e) => {
    ensureAudio();
    setPointerTarget(e.clientX, e.clientY);
  });

  window.addEventListener('keydown', (e) => {
    if (e.code in keys) {
      keys[e.code] = true;
      e.preventDefault();
    }
    if (game && game.state === 'title' && (e.code === 'Space' || e.code === 'Enter')) {
      e.preventDefault();
      startGame();
    } else if (
      game &&
      game.state === 'gameover' &&
      (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyR')
    ) {
      e.preventDefault();
      startGame();
    }
  });

  window.addEventListener('keyup', (e) => {
    if (e.code in keys) {
      keys[e.code] = false;
    }
  });

  startBtn.addEventListener('click', startGame);
  restartBtn.addEventListener('click', startGame);
  window.addEventListener('resize', resize);

  function update(dt) {
    game.elapsed += dt;

    // Ambient fireflies drift even on title/gameover screens
    for (const f of fireflies) {
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.phase += dt * 2.4;
      if (f.y < -12) f.y = height + 12;
      if (f.x < -12) f.x = width + 12;
      if (f.x > width + 12) f.x = -12;
    }

    if (game.state !== 'playing') {
      // Gentle idle lantern + moth animation in backdrop
      game.lantern.flamePhase += dt * 7;
      game.moth.wingPhase += dt * 16;
      return;
    }

    // Countdown timer
    game.timeLeft = Math.max(0, game.timeLeft - dt);
    if (game.timeLeft <= 0) {
      finishGame(true);
      return;
    }

    // Keyboard movement adjusts lantern target smoothly
    const kx = (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0);
    const ky = (keys.ArrowDown || keys.KeyS ? 1 : 0) - (keys.ArrowUp || keys.KeyW ? 1 : 0);
    if (kx !== 0 || ky !== 0) {
      const kMag = Math.hypot(kx, ky);
      const kSpeed = 430;
      game.lantern.targetX = clamp(game.lantern.targetX + (kx / kMag) * kSpeed * dt, MARGIN, width - MARGIN);
      game.lantern.targetY = clamp(game.lantern.targetY + (ky / kMag) * kSpeed * dt, HUD_TOP_SAFE, height - MARGIN);
    }

    // Smooth lantern tracking
    const prevLx = game.lantern.x;
    const prevLy = game.lantern.y;
    const followRate = 1 - Math.exp(-16 * dt);
    game.lantern.x += (game.lantern.targetX - game.lantern.x) * followRate;
    game.lantern.y += (game.lantern.targetY - game.lantern.y) * followRate;
    game.lantern.vx = (game.lantern.x - prevLx) / Math.max(dt, 0.001);
    game.lantern.vy = (game.lantern.y - prevLy) / Math.max(dt, 0.001);
    const desiredTilt = clamp(game.lantern.vx * 0.0008, -0.35, 0.35);
    game.lantern.tilt += (desiredTilt - game.lantern.tilt) * (1 - Math.exp(-10 * dt));
    game.lantern.flamePhase += dt * 11;

    // Moth steers toward the glowing lantern with organic flutter
    const dxL = game.lantern.x - game.moth.x;
    const dyL = game.lantern.y - game.moth.y;
    const distL = Math.hypot(dxL, dyL);
    const flutter = Math.sin(game.elapsed * 7.5) * 26;
    if (distL > 4) {
      const pull = clamp(distL * 5.4, 90, 560);
      const dirX = dxL / distL;
      const dirY = dyL / distL;
      const perpX = -dirY;
      const perpY = dirX;
      const desiredVx = dirX * pull + perpX * flutter;
      const desiredVy = dirY * pull + perpY * flutter;
      const steer = 1 - Math.exp(-9.5 * dt);
      game.moth.vx += (desiredVx - game.moth.vx) * steer;
      game.moth.vy += (desiredVy - game.moth.vy) * steer;
    } else {
      game.moth.vx *= Math.exp(-8 * dt);
      game.moth.vy *= Math.exp(-8 * dt);
    }

    game.moth.x = clamp(game.moth.x + game.moth.vx * dt, 18, width - 18);
    game.moth.y = clamp(game.moth.y + game.moth.vy * dt, HUD_TOP_SAFE - 10, height - 18);
    const speedM = Math.hypot(game.moth.vx, game.moth.vy);
    if (speedM > 14) {
      const targetAngle = Math.atan2(game.moth.vy, game.moth.vx);
      let diff = targetAngle - game.moth.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      game.moth.angle += diff * (1 - Math.exp(-12 * dt));
    }
    game.moth.wingPhase += dt * (18 + Math.min(18, speedM * 0.04));

    // Moth stardust trail (richer neon golden-cyan shimmer)
    game.moth.trail.push({
      x: game.moth.x + (Math.random() - 0.5) * 6,
      y: game.moth.y + (Math.random() - 0.5) * 6,
      r: 3.8,
      hue: Math.random() < 0.3 ? 'gold' : 'cyan',
      life: 0.44
    });
    for (let i = game.moth.trail.length - 1; i >= 0; i--) {
      game.moth.trail[i].life -= dt;
      if (game.moth.trail[i].life <= 0) {
        game.moth.trail.splice(i, 1);
      }
    }

    // Combo decay timer
    if (game.combo > 0) {
      game.comboTimer -= dt;
      if (game.comboTimer <= 0) {
        game.combo = 0;
        game.comboTimer = 0;
      }
    }

    // Invulnerability, shake, and hit flash timers
    if (game.invulnTimer > 0) game.invulnTimer = Math.max(0, game.invulnTimer - dt);
    if (game.shakeTimer > 0) game.shakeTimer = Math.max(0, game.shakeTimer - dt);
    if (game.flashAlpha > 0) game.flashAlpha = Math.max(0, game.flashAlpha - dt * 2.2);

    // Update pollen orbs and check moth catches
    for (let i = game.orbs.length - 1; i >= 0; i--) {
      const o = game.orbs[i];
      o.age += dt;
      o.phase += dt * 3.1;
      o.x = o.baseX + Math.cos(o.phase * 0.7) * o.bobAmp;
      o.y = o.baseY + Math.sin(o.phase) * o.bobAmp;

      // Also catch if lantern or moth overlaps closely, favoring moth catching orbs
      const dMoth = dist(game.moth.x, game.moth.y, o.x, o.y);
      if (dMoth < o.r + 24) {
        game.combo += 1;
        game.maxCombo = Math.max(game.maxCombo, game.combo);
        game.comboTimer = COMBO_WINDOW;
        const pts = 10 * game.combo;
        game.score += pts;
        game.orbsCaught += 1;
        spawnBurst(o.x, o.y, o.palette.glow, 20, 1.05);
        addPopup(
          o.x,
          o.y - 12,
          game.combo > 1 ? `+${pts}  x${game.combo}` : `+${pts}`,
          o.palette.glow
        );
        playOrbSfx(game.combo);
        game.orbs.splice(i, 1);
      }
    }
    while (game.orbs.length < ORB_TARGET_COUNT) {
      spawnOrb();
    }

    // Spawn bats at accelerating pace
    const progress = 1 - game.timeLeft / ROUND_DURATION;
    game.batSpawnTimer -= dt;
    if (game.batSpawnTimer <= 0) {
      spawnBat();
      game.batSpawnTimer = Math.max(0.72, 1.85 - progress * 0.95) + Math.random() * 0.35;
    }

    // Update bats & check collisions
    for (let i = game.bats.length - 1; i >= 0; i--) {
      const b = game.bats[i];
      b.age += dt;
      b.wingPhase += dt * 15;
      if (b.warnTimer > 0) {
        b.warnTimer -= dt;
        continue;
      }

      const spd = Math.hypot(b.vx, b.vy) || 1;
      const perpX = -b.vy / spd;
      const perpY = b.vx / spd;
      const wobble = Math.cos(b.age * b.wobbleFreq) * b.wobbleAmp;
      b.x += (b.vx + perpX * wobble) * dt;
      b.y += (b.vy + perpY * wobble) * dt;

      if (b.x < -70 || b.x > width + 70 || b.y < -70 || b.y > height + 70) {
        game.bats.splice(i, 1);
        continue;
      }

      if (game.invulnTimer <= 0 && dist(game.moth.x, game.moth.y, b.x, b.y) < b.r + 14) {
        game.lives -= 1;
        game.combo = 0;
        game.comboTimer = 0;
        game.invulnTimer = INVULN_DURATION;
        game.shakeTimer = 0.32;
        game.shakeStrength = 10;
        game.flashAlpha = 0.42;
        spawnBurst(game.moth.x, game.moth.y, '#ff4569', 26, 1.3);
        addPopup(game.moth.x, game.moth.y - 16, '-1 LIFE', '#ff5b7f');
        playHitSfx();
        game.bats.splice(i, 1);
        if (game.lives <= 0) {
          finishGame(false);
          return;
        }
      }
    }

    // Update particles
    for (let i = game.particles.length - 1; i >= 0; i--) {
      const p = game.particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.exp(-3.2 * dt);
      p.vy *= Math.exp(-3.2 * dt);
      if (p.life <= 0) {
        game.particles.splice(i, 1);
      }
    }

    // Update floating score popups
    for (let i = game.popups.length - 1; i >= 0; i--) {
      const pop = game.popups[i];
      pop.life -= dt;
      pop.y -= 36 * dt;
      if (pop.life <= 0) {
        game.popups.splice(i, 1);
      }
    }
  }

  function drawBackdrop() {
    const sky = ctx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, '#040611');
    sky.addColorStop(0.55, '#090e26');
    sky.addColorStop(1, '#121232');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);

    // Subtle moon glow
    const moonX = width * 0.82;
    const moonY = height * 0.16;
    const moonGrad = ctx.createRadialGradient(moonX, moonY, 6, moonX, moonY, 130);
    moonGrad.addColorStop(0, 'rgba(170, 215, 255, 0.22)');
    moonGrad.addColorStop(0.5, 'rgba(95, 130, 235, 0.08)');
    moonGrad.addColorStop(1, 'rgba(9, 14, 38, 0)');
    ctx.fillStyle = moonGrad;
    ctx.fillRect(moonX - 130, moonY - 130, 260, 260);

    // Twinkling stars
    for (const s of stars) {
      const alpha = 0.25 + 0.65 * (0.5 + 0.5 * Math.sin(game.elapsed * s.speed + s.phase));
      ctx.fillStyle = `rgba(215, 232, 255, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Distant silhouette trees at very bottom
    ctx.fillStyle = '#050714';
    ctx.beginPath();
    ctx.moveTo(0, height);
    for (const t of treeSilhouettes) {
      ctx.lineTo(t.x - t.w * 0.5, height);
      ctx.lineTo(t.x, height - t.h);
      ctx.lineTo(t.x + t.w * 0.5, height);
    }
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fill();

    // Ambient fireflies
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const f of fireflies) {
      const a = 0.14 + 0.22 * (0.5 + 0.5 * Math.sin(f.phase));
      ctx.fillStyle = `rgba(140, 255, 200, ${a.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawPollenOrbs() {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const o of game.orbs) {
      const pulse = 1 + 0.14 * Math.sin(o.phase * 2.2);
      const r = o.r * pulse;

      // Outer neon halo
      const halo = ctx.createRadialGradient(o.x, o.y, 1, o.x, o.y, r * 3.1);
      halo.addColorStop(0, o.palette.core);
      halo.addColorStop(0.28, o.palette.glow);
      halo.addColorStop(0.65, `${o.palette.ring}44`);
      halo.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(o.x, o.y, r * 3.1, 0, Math.PI * 2);
      ctx.fill();

      // Ring
      ctx.strokeStyle = o.palette.glow;
      ctx.lineWidth = 1.6;
      ctx.globalAlpha = 0.65;
      ctx.beginPath();
      ctx.arc(o.x, o.y, r * 1.25, 0, Math.PI * 2);
      ctx.stroke();

      // Core
      ctx.globalAlpha = 1;
      ctx.fillStyle = o.palette.core;
      ctx.beginPath();
      ctx.arc(o.x, o.y, r * 0.52, 0, Math.PI * 2);
      ctx.fill();

      // Orbiting pollen mote
      const mx = o.x + Math.cos(o.phase * 2.4) * (r * 1.45);
      const my = o.y + Math.sin(o.phase * 2.4) * (r * 1.45);
      ctx.fillStyle = o.palette.core;
      ctx.beginPath();
      ctx.arc(mx, my, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawLantern() {
    const { x, y, tilt, flamePhase } = game.lantern;
    const flicker = 1 + 0.08 * Math.sin(flamePhase) + 0.04 * Math.cos(flamePhase * 2.3);

    // Wide warm ambient illumination with rich outer glow
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const aura = ctx.createRadialGradient(x, y, 4, x, y, 185 * flicker);
    aura.addColorStop(0, 'rgba(255, 245, 195, 0.65)');
    aura.addColorStop(0.24, 'rgba(255, 196, 82, 0.38)');
    aura.addColorStop(0.58, 'rgba(255, 132, 46, 0.14)');
    aura.addColorStop(1, 'rgba(255, 120, 40, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(x, y, 185 * flicker, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Lantern housing
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);

    // Handle ring
    ctx.strokeStyle = '#ffcf6e';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, -21, 6.5, Math.PI, 0);
    ctx.stroke();

    // Cap & base
    ctx.fillStyle = '#271e38';
    ctx.strokeStyle = '#ffbf54';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-12, -14);
    ctx.lineTo(12, -14);
    ctx.lineTo(8, -19);
    ctx.lineTo(-8, -19);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glass body
    const glassGrad = ctx.createLinearGradient(0, -13, 0, 14);
    glassGrad.addColorStop(0, 'rgba(255, 242, 175, 0.92)');
    glassGrad.addColorStop(0.55, 'rgba(255, 184, 66, 0.85)');
    glassGrad.addColorStop(1, 'rgba(255, 125, 42, 0.78)');
    ctx.fillStyle = glassGrad;
    ctx.beginPath();
    ctx.roundRect(-10, -14, 20, 28, 5);
    ctx.fill();
    ctx.strokeStyle = '#ffe399';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Inner flame tear
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(0, 1, 4.2 * flicker, 7.2 * flicker, 0, 0, Math.PI * 2);
    ctx.fill();

    // Lantern base rim
    ctx.fillStyle = '#271e38';
    ctx.strokeStyle = '#ffbf54';
    ctx.beginPath();
    ctx.roundRect(-12, 13, 24, 5, 2);
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  function drawMoth() {
    // Stardust trail
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const t of game.moth.trail) {
      const a = Math.max(0, t.life / 0.44) * 0.65;
      ctx.fillStyle = t.hue === 'gold'
        ? `rgba(255, 224, 118, ${a.toFixed(3)})`
        : `rgba(116, 245, 255, ${a.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(t.x, t.y, t.r * (t.life / 0.44), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Blink during hit invulnerability
    if (game.invulnTimer > 0 && Math.floor(game.invulnTimer * 14) % 2 === 0) {
      return;
    }

    const { x, y, angle, wingPhase } = game.moth;
    const flap = 0.48 + 0.52 * Math.abs(Math.sin(wingPhase));

    // Faint tether beam from lantern to moth
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const tether = ctx.createLinearGradient(game.lantern.x, game.lantern.y, x, y);
    tether.addColorStop(0, 'rgba(255, 210, 105, 0.18)');
    tether.addColorStop(1, 'rgba(110, 243, 255, 0.14)');
    ctx.strokeStyle = tether;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(game.lantern.x, game.lantern.y);
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle + Math.PI / 2);

    // Moth glow
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const mGlow = ctx.createRadialGradient(0, 0, 2, 0, 0, 34);
    mGlow.addColorStop(0, 'rgba(195, 255, 255, 0.72)');
    mGlow.addColorStop(0.5, 'rgba(92, 232, 255, 0.25)');
    mGlow.addColorStop(1, 'rgba(92, 232, 255, 0)');
    ctx.fillStyle = mGlow;
    ctx.beginPath();
    ctx.arc(0, 0, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Upper & lower neon wings (left & right)
    for (const dir of [-1, 1]) {
      ctx.save();
      ctx.scale(dir * flap, 1);

      const wingGrad = ctx.createLinearGradient(0, -10, 22, 12);
      wingGrad.addColorStop(0, 'rgba(225, 255, 255, 0.95)');
      wingGrad.addColorStop(0.6, 'rgba(105, 240, 255, 0.84)');
      wingGrad.addColorStop(1, 'rgba(255, 195, 110, 0.76)');

      ctx.fillStyle = wingGrad;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;

      // Forewing
      ctx.beginPath();
      ctx.moveTo(1, -4);
      ctx.bezierCurveTo(14, -18, 26, -8, 19, 4);
      ctx.bezierCurveTo(14, 9, 5, 7, 1, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Hindwing
      ctx.beginPath();
      ctx.moveTo(1, 2);
      ctx.bezierCurveTo(15, 4, 17, 15, 8, 15);
      ctx.bezierCurveTo(3, 14, 1, 9, 1, 4);
      ctx.closePath();
      ctx.fill();

      // Wing eyespot
      ctx.fillStyle = '#ffd25a';
      ctx.beginPath();
      ctx.arc(12, -3, 2.3, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    // Body
    ctx.fillStyle = '#fff5d6';
    ctx.beginPath();
    ctx.ellipse(0, 1, 2.8, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Glowing antennae
    ctx.strokeStyle = '#9ff8ff';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-1, -7);
    ctx.quadraticCurveTo(-5, -13, -7, -14);
    ctx.moveTo(1, -7);
    ctx.quadraticCurveTo(5, -13, 7, -14);
    ctx.stroke();

    ctx.restore();
  }

  function drawBats() {
    for (const b of game.bats) {
      if (b.warnTimer > 0) {
        // Pulsing crimson edge warning
        const wx = clamp(b.x, 18, width - 18);
        const wy = clamp(b.y, HUD_TOP_SAFE + 14, height - 18);
        const pulse = 0.5 + 0.5 * Math.sin(b.age * 24);
        ctx.save();
        ctx.strokeStyle = `rgba(255, 70, 108, ${(0.55 + 0.45 * pulse).toFixed(2)})`;
        ctx.fillStyle = `rgba(255, 50, 90, ${(0.22 + 0.2 * pulse).toFixed(2)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(wx, wy, 13 + pulse * 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ff9cb0';
        ctx.font = 'bold 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('!', wx, wy);
        ctx.restore();
        continue;
      }

      const flap = Math.sin(b.wingPhase) * 10;
      ctx.save();
      ctx.translate(b.x, b.y);

      // Threat aura
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const batGlow = ctx.createRadialGradient(0, 0, 2, 0, 0, 30);
      batGlow.addColorStop(0, 'rgba(255, 58, 102, 0.35)');
      batGlow.addColorStop(1, 'rgba(130, 20, 60, 0)');
      ctx.fillStyle = batGlow;
      ctx.beginPath();
      ctx.arc(0, 0, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Bat wings
      ctx.fillStyle = '#1b0d2c';
      ctx.strokeStyle = '#ff4b75';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, -3);
      ctx.quadraticCurveTo(-14, -15 + flap, -25, -4 + flap * 0.7);
      ctx.quadraticCurveTo(-15, 5, -9, 6);
      ctx.lineTo(0, 8);
      ctx.lineTo(9, 6);
      ctx.quadraticCurveTo(15, 5, 25, -4 + flap * 0.7);
      ctx.quadraticCurveTo(14, -15 + flap, 0, -3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Ears
      ctx.beginPath();
      ctx.moveTo(-4, -5);
      ctx.lineTo(-6, -12);
      ctx.lineTo(-1, -7);
      ctx.moveTo(4, -5);
      ctx.lineTo(6, -12);
      ctx.lineTo(1, -7);
      ctx.fill();

      // Glowing red eyes
      ctx.fillStyle = '#ff466e';
      ctx.beginPath();
      ctx.arc(-3.5, -1, 2.1, 0, Math.PI * 2);
      ctx.arc(3.5, -1, 2.1, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  function drawParticlesAndPopups() {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const p of game.particles) {
      const a = clamp(p.life / 0.5, 0, 1);
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const pop of game.popups) {
      const a = clamp(pop.life / 0.45, 0, 1);
      ctx.globalAlpha = a;
      ctx.font = '800 20px ui-sans-serif, system-ui, sans-serif';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(5, 7, 18, 0.9)';
      ctx.strokeText(pop.text, pop.x, pop.y);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
    }
    ctx.restore();
  }

  function drawHeart(x, y, size, filled) {
    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath();
    ctx.moveTo(0, size * 0.35);
    ctx.bezierCurveTo(-size * 0.55, -size * 0.35, -size * 1.15, size * 0.25, 0, size * 1.05);
    ctx.bezierCurveTo(size * 1.15, size * 0.25, size * 0.55, -size * 0.35, 0, size * 0.35);
    ctx.closePath();
    if (filled) {
      ctx.shadowColor = '#ff5a96';
      ctx.shadowBlur = 12;
      ctx.fillStyle = '#ff639d';
      ctx.fill();
    } else {
      ctx.strokeStyle = 'rgba(255, 99, 157, 0.32)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawHUD() {
    if (game.state === 'title') return;

    const padX = 20;
    const topY = 18;

    // Top translucent pill bar
    ctx.save();
    ctx.fillStyle = 'rgba(7, 10, 24, 0.62)';
    ctx.strokeStyle = 'rgba(130, 175, 255, 0.22)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(14, 12, width - 28, 62, 18);
    ctx.fill();
    ctx.stroke();

    // Left: Score & Combo
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.font = '700 11px ui-sans-serif, system-ui, sans-serif';
    ctx.fillStyle = '#8fa4d4';
    ctx.fillText('SCORE', padX + 8, topY + 3);

    ctx.font = '800 26px ui-sans-serif, system-ui, sans-serif';
    ctx.fillStyle = '#ffe38f';
    ctx.shadowColor = 'rgba(255, 204, 92, 0.55)';
    ctx.shadowBlur = 10;
    ctx.fillText(String(game.score), padX + 8, topY + 17);
    ctx.shadowBlur = 0;

    if (game.combo > 1) {
      const scoreW = ctx.measureText(String(game.score)).width;
      const bx = padX + 18 + scoreW;
      ctx.fillStyle = 'rgba(109, 242, 255, 0.16)';
      ctx.strokeStyle = 'rgba(109, 242, 255, 0.65)';
      ctx.beginPath();
      ctx.roundRect(bx, topY + 16, 48, 22, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#7cf7ff';
      ctx.font = '800 13px ui-sans-serif, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`x${game.combo}`, bx + 24, topY + 21);

      // Combo timer bar
      const frac = clamp(game.comboTimer / COMBO_WINDOW, 0, 1);
      ctx.fillStyle = 'rgba(109, 242, 255, 0.2)';
      ctx.fillRect(bx, topY + 41, 48, 3);
      ctx.fillStyle = '#7cf7ff';
      ctx.fillRect(bx, topY + 41, 48 * frac, 3);
    }

    // Center: 60s countdown
    const lowTime = game.timeLeft <= 10;
    ctx.textAlign = 'center';
    ctx.font = '700 11px ui-sans-serif, system-ui, sans-serif';
    ctx.fillStyle = lowTime ? '#ff899d' : '#8fa4d4';
    ctx.fillText('TIME', width * 0.5, topY + 3);

    ctx.font = '800 25px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = lowTime ? '#ff5f7e' : '#e6f2ff';
    ctx.shadowColor = lowTime ? 'rgba(255, 70, 110, 0.7)' : 'rgba(110, 243, 255, 0.35)';
    ctx.shadowBlur = 10;
    ctx.fillText(`${game.timeLeft.toFixed(1)}s`, width * 0.5, topY + 18);
    ctx.shadowBlur = 0;

    // Right: 3 Lives
    ctx.textAlign = 'right';
    ctx.font = '700 11px ui-sans-serif, system-ui, sans-serif';
    ctx.fillStyle = '#8fa4d4';
    ctx.fillText('LIVES', width - padX - 8, topY + 3);

    for (let i = 0; i < MAX_LIVES; i++) {
      drawHeart(width - padX - 18 - (MAX_LIVES - 1 - i) * 26, topY + 23, 11, i < game.lives);
    }

    ctx.restore();
  }

  function render() {
    ctx.save();
    if (game.shakeTimer > 0) {
      const mag = game.shakeStrength * (game.shakeTimer / 0.32);
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }

    drawBackdrop();
    drawPollenOrbs();
    drawLantern();
    drawMoth();
    drawBats();
    drawParticlesAndPopups();

    if (game.flashAlpha > 0) {
      ctx.fillStyle = `rgba(255, 45, 85, ${game.flashAlpha.toFixed(3)})`;
      ctx.fillRect(-20, -20, width + 40, height + 40);
    }

    ctx.restore();
    drawHUD();
  }

  // Expose read-only inspection handle for verification & automated play
  window.__LANTERN_MOTH__ = {
    getState() {
      return {
        state: game.state,
        score: game.score,
        combo: game.combo,
        maxCombo: game.maxCombo,
        orbsCaught: game.orbsCaught,
        lives: game.lives,
        timeLeft: game.timeLeft,
        invulnTimer: game.invulnTimer,
        width,
        height,
        lantern: { x: game.lantern.x, y: game.lantern.y },
        moth: { x: game.moth.x, y: game.moth.y },
        orbs: game.orbs.map((o) => ({ x: o.x, y: o.y, r: o.r })),
        bats: game.bats.map((b) => ({
          x: b.x,
          y: b.y,
          vx: b.vx,
          vy: b.vy,
          r: b.r,
          warnTimer: b.warnTimer
        }))
      };
    }
  };

  let lastTs = performance.now();
  function frame(ts) {
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;
    update(dt);
    render();
    requestAnimationFrame(frame);
  }

  resize();
  game = createInitialGameState('title');
  for (let i = 0; i < ORB_TARGET_COUNT; i++) {
    spawnOrb();
  }
  requestAnimationFrame(frame);
})();
