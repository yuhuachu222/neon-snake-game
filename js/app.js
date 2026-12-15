(function () {
  'use strict';

  const Engine = window.SnakeEngine;
  if (!Engine) {
    return;
  }

  const { SnakeGame, DIRECTIONS } = Engine;
  const TAU = Math.PI * 2;
  const GRID_SIZE = 21;
  const STORAGE_KEYS = {
    best: 'neon-snake.best.v1',
    sound: 'neon-snake.sound.v1'
  };

  const STATUS_LABELS = Object.freeze({
    idle: '待機中',
    running: '遊戲進行中',
    paused: '已暫停',
    gameover: '遊戲結束'
  });

  const KEY_TO_DIRECTION = Object.freeze({
    ArrowUp: 'up',
    ArrowDown: 'down',
    ArrowLeft: 'left',
    ArrowRight: 'right',
    w: 'up',
    s: 'down',
    a: 'left',
    d: 'right'
  });

  const FOOD_PALETTE = ['#ffe0a3', '#ffc15a', '#ff7b9c', '#ff4d8d', '#5ff5ea'];
  const CRASH_PALETTE = ['#ff4d6d', '#ff8fa3', '#ffc15a', '#5ff5ea'];
  const GOLD_PALETTE = ['#ffe6a8', '#ffc15a', '#5ff5ea', '#ff8aa8'];
  const FONT_MONO = '"JetBrains Mono", "Cascadia Code", Consolas, monospace';

  const $ = (id) => document.getElementById(id);

  const dom = {
    statusPill: $('statusPill'),
    statusText: $('statusText'),
    soundBtn: $('soundBtn'),
    soundIconUse: $('soundIconUse'),
    scoreValue: $('scoreValue'),
    bestValue: $('bestValue'),
    levelValue: $('levelValue'),
    levelFill: $('levelFill'),
    speedValue: $('speedValue'),
    canvas: $('gameCanvas'),
    boardFrame: $('boardFrame'),
    toast: $('toast'),
    overlay: $('overlay'),
    overlayEyebrow: $('overlayEyebrow'),
    overlayTitle: $('overlayTitle'),
    overlayText: $('overlayText'),
    overlayResult: $('overlayResult'),
    finalScore: $('finalScore'),
    finalBest: $('finalBest'),
    recordBadge: $('recordBadge'),
    overlayPrimary: $('overlayPrimary'),
    overlayPrimaryLabel: $('overlayPrimaryLabel'),
    overlayPrimaryIcon: $('overlayPrimaryIcon'),
    overlaySecondary: $('overlaySecondary'),
    overlayHint: $('overlayHint'),
    statusCopy: $('statusCopy'),
    startBtn: $('startBtn'),
    startBtnLabel: $('startBtnLabel'),
    startBtnIcon: $('startBtnIcon'),
    pauseBtn: $('pauseBtn'),
    pauseBtnLabel: $('pauseBtnLabel'),
    pauseBtnIcon: $('pauseBtnIcon'),
    restartBtn: $('restartBtn'),
    lengthValue: $('lengthValue'),
    foodsValue: $('foodsValue'),
    multiplierValue: $('multiplierValue'),
    touchPad: document.querySelector('.touch-pad')
  };

  const prefersReducedMotion = Boolean(
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );

  /* ---------- Storage ---------- */

  function readStorage(key) {
    try {
      return window.localStorage.getItem(key);
    } catch (error) {
      return null;
    }
  }

  function writeStorage(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch (error) {
      // Storage can be unavailable in private modes; progress still works in memory.
    }
  }

  function readBestScore() {
    const raw = readStorage(STORAGE_KEYS.best);
    const parsed = Number.parseInt(raw, 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  }

  /* ---------- Audio ---------- */

  let soundEnabled = readStorage(STORAGE_KEYS.sound) !== 'off';
  let audioCtx = null;

  function getAudioContext() {
    if (!soundEnabled) {
      return null;
    }

    try {
      if (!audioCtx) {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextClass) {
          return null;
        }
        audioCtx = new AudioContextClass();
      }
      if (audioCtx.state === 'suspended') {
        const resumed = audioCtx.resume();
        if (resumed && typeof resumed.catch === 'function') {
          resumed.catch(() => {});
        }
      }
      return audioCtx;
    } catch (error) {
      return null;
    }
  }

  function playTone(startFreq, endFreq, duration, options = {}) {
    const context = getAudioContext();
    if (!context) {
      return;
    }

    const { type = 'sine', volume = 0.035, delay = 0 } = options;

    try {
      const startAt = context.currentTime + delay;
      const oscillator = context.createOscillator();
      const gain = context.createGain();

      oscillator.type = type;
      oscillator.frequency.setValueAtTime(Math.max(20, startFreq), startAt);
      if (endFreq !== startFreq) {
        oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startAt + duration);
      }

      gain.gain.setValueAtTime(0.0001, startAt);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), startAt + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);

      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start(startAt);
      oscillator.stop(startAt + duration + 0.04);
    } catch (error) {
      // Audio is a progressive enhancement; ignore playback failures.
    }
  }

  const sound = {
    start() {
      playTone(392, 587, 0.12, { type: 'triangle', volume: 0.035 });
      playTone(587, 880, 0.16, { type: 'triangle', volume: 0.03, delay: 0.09 });
    },
    eat() {
      playTone(620, 980, 0.11, { type: 'triangle', volume: 0.04 });
    },
    levelUp() {
      playTone(660, 660, 0.09, { type: 'sine', volume: 0.032, delay: 0.04 });
      playTone(880, 880, 0.1, { type: 'sine', volume: 0.032, delay: 0.12 });
      playTone(1175, 1175, 0.16, { type: 'sine', volume: 0.028, delay: 0.21 });
    },
    record() {
      [784, 988, 1175].forEach((frequency, index) => {
        playTone(frequency, frequency, 0.13, {
          type: 'triangle',
          volume: 0.03,
          delay: 0.18 + index * 0.085
        });
      });
    },
    pause() {
      playTone(440, 300, 0.14, { type: 'sine', volume: 0.03 });
    },
    resume() {
      playTone(320, 520, 0.14, { type: 'sine', volume: 0.03 });
    },
    crash() {
      playTone(220, 55, 0.38, { type: 'sawtooth', volume: 0.045 });
      playTone(120, 40, 0.45, { type: 'square', volume: 0.02, delay: 0.04 });
    },
    win() {
      [523, 659, 784, 1047, 1319].forEach((frequency, index) => {
        playTone(frequency, frequency, 0.16, {
          type: 'triangle',
          volume: 0.034,
          delay: index * 0.09
        });
      });
    },
    toggle() {
      playTone(700, 900, 0.08, { type: 'sine', volume: 0.03 });
    }
  };

  function updateSoundButton() {
    dom.soundBtn.setAttribute('aria-pressed', String(soundEnabled));
    dom.soundBtn.setAttribute('aria-label', soundEnabled ? '關閉音效' : '開啟音效');
    dom.soundBtn.title = `${soundEnabled ? '關閉' : '開啟'}音效 (M)`;
    dom.soundIconUse.setAttribute('href', soundEnabled ? '#i-volume' : '#i-mute');
  }

  function toggleSound() {
    soundEnabled = !soundEnabled;
    writeStorage(STORAGE_KEYS.sound, soundEnabled ? 'on' : 'off');
    updateSoundButton();
    if (soundEnabled) {
      sound.toggle();
    }
  }

  /* ---------- Game state ---------- */

  let savedBest = readBestScore();
  const game = new SnakeGame({
    cols: GRID_SIZE,
    rows: GRID_SIZE,
    highScore: savedBest
  });

  let lastFrameTime = 0;
  let accumulator = 0;
  let overlayRevealTimer = null;
  let overlayPending = false;
  let toastTimer = null;
  let particles = [];
  let scorePopups = [];
  let shakeRemaining = 0;
  let hitFlash = 0;
  let hitFlashTone = 'pink';

  const canvas = dom.canvas;
  const ctx = canvas && typeof canvas.getContext === 'function' ? canvas.getContext('2d') : null;
  let cssSize = 0;
  let dpr = 1;

  /* ---------- Helpers ---------- */

  function padLevel(level) {
    return String(level).padStart(2, '0');
  }

  function formatScore(value) {
    return String(Math.max(0, Math.floor(value))).padStart(3, '0');
  }

  function bumpValue(element) {
    if (!element) {
      return;
    }
    element.classList.remove('is-bumped');
    void element.offsetWidth;
    element.classList.add('is-bumped');
  }

  function showToast(text, tone = 'cyan', duration = 1200) {
    if (!dom.toast) {
      return;
    }
    window.clearTimeout(toastTimer);
    dom.toast.textContent = text;
    dom.toast.dataset.tone = tone;
    dom.toast.classList.add('is-visible');
    toastTimer = window.setTimeout(() => {
      dom.toast.classList.remove('is-visible');
      toastTimer = null;
    }, duration);
  }

  function hideToast() {
    window.clearTimeout(toastTimer);
    toastTimer = null;
    dom.toast.classList.remove('is-visible');
  }

  function clearOverlayTimer() {
    if (overlayRevealTimer !== null) {
      window.clearTimeout(overlayRevealTimer);
      overlayRevealTimer = null;
    }
    overlayPending = false;
  }

  function getStatusCopy() {
    if (game.status === 'idle') {
      return '按下開始，展開你的霓虹進化。';
    }
    if (game.status === 'running') {
      if (game.level > 1) {
        return `保持節奏！目前速度 LV.${padLevel(game.level)}，繼續挑戰更高紀錄。`;
      }
      return '保持節奏，避開邊界與自己的身體。';
    }
    if (game.status === 'paused') {
      return '已暫停計時，準備好再繼續。';
    }
    if (game.won) {
      return '你填滿了整個方格，完美通關！';
    }
    if (game.endReason === 'wall') {
      return '撞上邊界了！調整節奏再挑戰一次。';
    }
    if (game.endReason === 'self') {
      return '撞到自己的身體了！下次轉彎再小心一點。';
    }
    return '本局結束，再挑戰一次吧。';
  }

  function getGameOverText() {
    if (game.won) {
      return '你把整個方格都變成了霓虹蛇身，完美通關！';
    }
    if (game.endReason === 'wall') {
      return '撞上邊界了！調整節奏，再挑戰一次。';
    }
    if (game.endReason === 'self') {
      return '撞到自己的身體了！下次轉彎再小心一點。';
    }
    return '本局結束，再挑戰一次吧。';
  }

  /* ---------- Effects ---------- */

  function spawnBurst(gridX, gridY, palette, count, power) {
    const total = prefersReducedMotion ? Math.ceil(count * 0.35) : count;
    for (let i = 0; i < total; i += 1) {
      const angle = Math.random() * TAU;
      const speed = (0.35 + Math.random() * 0.85) * power;
      const maxLife = 0.38 + Math.random() * 0.36;
      particles.push({
        x: gridX + 0.5,
        y: gridY + 0.5,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 0.6,
        life: maxLife,
        maxLife,
        size: 0.055 + Math.random() * 0.085,
        color: palette[i % palette.length]
      });
    }
    if (particles.length > 120) {
      particles.splice(0, particles.length - 120);
    }
  }

  function addScorePopup(gridX, gridY) {
    scorePopups.push({
      x: gridX + 0.5,
      y: gridY + 0.15,
      text: `+${game.pointsPerFood}`,
      life: 0.85,
      maxLife: 0.85
    });
  }

  function updateEffects(deltaSeconds) {
    if (shakeRemaining > 0) {
      shakeRemaining = Math.max(0, shakeRemaining - deltaSeconds * 1000);
    }
    if (hitFlash > 0) {
      hitFlash = Math.max(0, hitFlash - deltaSeconds * 2.1);
    }

    const drag = Math.pow(0.12, deltaSeconds);
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const particle = particles[i];
      particle.life -= deltaSeconds;
      if (particle.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      particle.x += particle.vx * deltaSeconds;
      particle.y += particle.vy * deltaSeconds;
      particle.vx *= drag;
      particle.vy = particle.vy * drag + 2.6 * deltaSeconds;
    }

    for (let i = scorePopups.length - 1; i >= 0; i -= 1) {
      const popup = scorePopups[i];
      popup.life -= deltaSeconds;
      if (popup.life <= 0) {
        scorePopups.splice(i, 1);
        continue;
      }
      popup.y -= deltaSeconds * 1.15;
    }
  }

  function resetEffects() {
    particles = [];
    scorePopups = [];
    shakeRemaining = 0;
    hitFlash = 0;
    accumulator = 0;
    hideToast();
  }

  /* ---------- Canvas rendering ---------- */

  function resizeCanvas() {
    if (!canvas) {
      return;
    }
    const width = canvas.clientWidth;
    if (!width) {
      return;
    }

    const nextSize = Math.max(1, Math.round(width));
    const nextDpr = Math.min(window.devicePixelRatio || 1, 2.5);
    if (nextSize === cssSize && nextDpr === dpr) {
      return;
    }

    cssSize = nextSize;
    dpr = nextDpr;
    canvas.width = Math.round(nextSize * dpr);
    canvas.height = Math.round(nextSize * dpr);
  }

  function roundRectPath(context, x, y, width, height, radius) {
    const r = Math.max(0, Math.min(radius, width / 2, height / 2));
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + width, y, x + width, y + height, r);
    context.arcTo(x + width, y + height, x, y + height, r);
    context.arcTo(x, y + height, x, y, r);
    context.arcTo(x, y, x + width, y, r);
    context.closePath();
  }

  function drawBackground(context, size, cell) {
    const background = context.createLinearGradient(0, 0, size, size);
    background.addColorStop(0, '#091a31');
    background.addColorStop(0.5, '#061120');
    background.addColorStop(1, '#050c18');
    context.fillStyle = background;
    context.fillRect(0, 0, size, size);

    const centerGlow = context.createRadialGradient(
      size * 0.5,
      size * 0.46,
      0,
      size * 0.5,
      size * 0.46,
      size * 0.7
    );
    centerGlow.addColorStop(0, 'rgba(37, 99, 235, 0.14)');
    centerGlow.addColorStop(0.55, 'rgba(37, 99, 235, 0.03)');
    centerGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    context.fillStyle = centerGlow;
    context.fillRect(0, 0, size, size);

    context.save();
    context.strokeStyle = 'rgba(96, 165, 250, 0.075)';
    context.lineWidth = 1;
    context.beginPath();

    for (let col = 1; col < game.cols; col += 1) {
      const x = Math.round(col * cell) + 0.5;
      context.moveTo(x, 0);
      context.lineTo(x, size);
    }
    for (let row = 1; row < game.rows; row += 1) {
      const y = Math.round(row * cell) + 0.5;
      context.moveTo(0, y);
      context.lineTo(size, y);
    }

    context.stroke();
    context.restore();
  }

  function drawFood(context, cell, now) {
    if (!game.food) {
      return;
    }

    const time = now / 1000;
    const pulse = 0.5 + 0.5 * Math.sin(time * 5.2);
    const cx = (game.food.x + 0.5) * cell;
    const cy = (game.food.y + 0.5) * cell;
    const coreRadius = cell * (0.27 + 0.03 * pulse);

    context.save();

    const halo = context.createRadialGradient(cx, cy, coreRadius * 0.15, cx, cy, cell * 0.82);
    halo.addColorStop(0, 'rgba(255, 108, 146, 0.44)');
    halo.addColorStop(0.45, 'rgba(255, 108, 146, 0.13)');
    halo.addColorStop(1, 'rgba(255, 108, 146, 0)');
    context.fillStyle = halo;
    context.beginPath();
    context.arc(cx, cy, cell * 0.82, 0, TAU);
    context.fill();

    context.strokeStyle = `rgba(255, 193, 90, ${(0.25 + 0.32 * (1 - pulse)).toFixed(3)})`;
    context.lineWidth = Math.max(1.2, cell * 0.045);
    context.beginPath();
    context.arc(cx, cy, cell * (0.38 + 0.075 * pulse), 0, TAU);
    context.stroke();

    context.shadowColor = 'rgba(255, 77, 141, 0.9)';
    context.shadowBlur = cell * 0.8;

    const core = context.createRadialGradient(
      cx - coreRadius * 0.36,
      cy - coreRadius * 0.4,
      coreRadius * 0.06,
      cx,
      cy,
      coreRadius
    );
    core.addColorStop(0, '#fff8e8');
    core.addColorStop(0.34, '#ffd27a');
    core.addColorStop(0.74, '#ff7a68');
    core.addColorStop(1, '#ff3d86');
    context.fillStyle = core;
    context.beginPath();
    context.arc(cx, cy, coreRadius, 0, TAU);
    context.fill();

    context.shadowBlur = 0;
    context.globalAlpha = 0.62 + 0.32 * pulse;
    context.strokeStyle = 'rgba(255, 255, 255, 0.92)';
    context.lineWidth = Math.max(1.2, cell * 0.045);
    context.lineCap = 'round';
    const arm = cell * (0.095 + 0.03 * pulse);
    context.beginPath();
    context.moveTo(cx - arm, cy);
    context.lineTo(cx + arm, cy);
    context.moveTo(cx, cy - arm);
    context.lineTo(cx, cy + arm);
    context.stroke();

    context.restore();
  }

  function drawSnakeEyes(context, cell, head) {
    const vector = DIRECTIONS[game.direction];
    const perpX = -vector.y;
    const perpY = vector.x;
    const centerX = (head.x + 0.5) * cell;
    const centerY = (head.y + 0.5) * cell;
    const forward = cell * 0.11;
    const spread = cell * 0.185;
    const eyeRadius = Math.max(1.6, cell * 0.082);

    for (const side of [-1, 1]) {
      const eyeX = centerX + vector.x * forward + perpX * spread * side;
      const eyeY = centerY + vector.y * forward + perpY * spread * side;

      context.fillStyle = '#041320';
      context.beginPath();
      context.arc(eyeX, eyeY, eyeRadius, 0, TAU);
      context.fill();

      context.fillStyle = 'rgba(255, 255, 255, 0.95)';
      context.beginPath();
      context.arc(eyeX - eyeRadius * 0.3, eyeY - eyeRadius * 0.32, eyeRadius * 0.36, 0, TAU);
      context.fill();
    }
  }

  function drawSnake(context, cell) {
    const segments = game.snake;
    const length = segments.length;

    for (let i = length - 1; i >= 0; i -= 1) {
      const segment = segments[i];
      const isHead = i === 0;
      const progress = length > 1 ? i / (length - 1) : 0;

      let inset = cell * (isHead ? 0.06 : 0.1 + progress * 0.025);
      if (i === length - 1 && length > 4) {
        inset += cell * 0.04;
      }

      const x = segment.x * cell + inset;
      const y = segment.y * cell + inset;
      const width = cell - inset * 2;
      const height = cell - inset * 2;
      const radius = cell * (isHead ? 0.29 : 0.235);
      const hue = 183 + progress * 32;
      const lightness = 61 - progress * 7;

      context.save();
      if (isHead || i < 8) {
        context.shadowColor = isHead ? 'rgba(95, 245, 234, 0.85)' : 'rgba(56, 189, 248, 0.42)';
        context.shadowBlur = cell * (isHead ? 0.68 : 0.3);
      }

      if (isHead) {
        const headGradient = context.createLinearGradient(x, y, x + width, y + height);
        headGradient.addColorStop(0, '#e2fffc');
        headGradient.addColorStop(0.42, '#7cfbf2');
        headGradient.addColorStop(1, '#34c6f4');
        context.fillStyle = headGradient;
      } else {
        context.fillStyle = `hsl(${hue.toFixed(1)}, 88%, ${lightness.toFixed(1)}%)`;
      }

      roundRectPath(context, x, y, width, height, radius);
      context.fill();
      context.restore();

      context.fillStyle = isHead ? 'rgba(255, 255, 255, 0.24)' : 'rgba(255, 255, 255, 0.13)';
      roundRectPath(context, x + width * 0.18, y + height * 0.14, width * 0.64, height * 0.24, radius * 0.55);
      context.fill();

      context.fillStyle = 'rgba(3, 18, 44, 0.16)';
      roundRectPath(context, x + width * 0.16, y + height * 0.72, width * 0.68, height * 0.16, radius * 0.45);
      context.fill();

      if (hitFlash > 0.01) {
        context.fillStyle = hitFlashTone === 'gold'
          ? `rgba(255, 200, 90, ${Math.min(0.62, hitFlash * 0.72).toFixed(3)})`
          : `rgba(255, 76, 108, ${Math.min(0.64, hitFlash * 0.72).toFixed(3)})`;
        roundRectPath(context, x, y, width, height, radius);
        context.fill();
      }

      if (isHead) {
        drawSnakeEyes(context, cell, segment);
      }
    }
  }

  function drawParticles(context, cell) {
    for (let i = 0; i < particles.length; i += 1) {
      const particle = particles[i];
      const alpha = Math.max(0, particle.life / particle.maxLife);

      context.save();
      context.globalAlpha = alpha;
      context.fillStyle = particle.color;
      context.shadowColor = particle.color;
      context.shadowBlur = cell * 0.34;
      context.beginPath();
      context.arc(
        particle.x * cell,
        particle.y * cell,
        Math.max(0.8, particle.size * cell * (0.55 + alpha * 0.55)),
        0,
        TAU
      );
      context.fill();
      context.restore();
    }
  }

  function drawPopups(context, cell) {
    for (let i = 0; i < scorePopups.length; i += 1) {
      const popup = scorePopups[i];
      const alpha = Math.min(1, (popup.life / popup.maxLife) * 1.7);

      context.save();
      context.globalAlpha = alpha;
      context.font = `700 ${Math.max(13, cell * 0.68)}px ${FONT_MONO}`;
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.lineWidth = Math.max(2, cell * 0.14);
      context.strokeStyle = 'rgba(4, 10, 22, 0.8)';
      context.strokeText(popup.text, popup.x * cell, popup.y * cell);
      context.fillStyle = '#ffe2a8';
      context.shadowColor = 'rgba(255, 193, 90, 0.65)';
      context.shadowBlur = cell * 0.4;
      context.fillText(popup.text, popup.x * cell, popup.y * cell);
      context.restore();
    }
  }

  function drawHitFlash(context, size) {
    const rgb = hitFlashTone === 'gold' ? '255, 193, 90' : '255, 77, 110';
    const flash = context.createRadialGradient(
      size * 0.5,
      size * 0.5,
      size * 0.2,
      size * 0.5,
      size * 0.5,
      size * 0.76
    );
    flash.addColorStop(0, `rgba(${rgb}, 0)`);
    flash.addColorStop(1, `rgba(${rgb}, ${(0.34 * hitFlash).toFixed(3)})`);
    context.fillStyle = flash;
    context.fillRect(0, 0, size, size);
    context.fillStyle = `rgba(${rgb}, ${(0.07 * hitFlash).toFixed(3)})`;
    context.fillRect(0, 0, size, size);
  }

  function render(now) {
    if (!ctx || !canvas) {
      return;
    }

    const displayWidth = canvas.clientWidth;
    if (!displayWidth) {
      return;
    }
    if (Math.round(displayWidth) !== cssSize) {
      resizeCanvas();
    }
    if (!cssSize) {
      return;
    }

    const size = cssSize;
    const cell = size / game.cols;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);

    drawBackground(ctx, size, cell);

    let offsetX = 0;
    let offsetY = 0;
    if (shakeRemaining > 0 && !prefersReducedMotion) {
      const intensity = Math.min(1, shakeRemaining / 300);
      offsetX = Math.sin(now * 0.075) * cell * 0.3 * intensity;
      offsetY = Math.cos(now * 0.105) * cell * 0.22 * intensity;
    }

    ctx.save();
    ctx.translate(offsetX, offsetY);
    drawFood(ctx, cell, now);
    drawSnake(ctx, cell);
    drawParticles(ctx, cell);
    drawPopups(ctx, cell);
    ctx.restore();

    if (hitFlash > 0.005) {
      drawHitFlash(ctx, size);
    }
  }

  /* ---------- UI synchronisation ---------- */

  function setControl(button, labelElement, iconElement, label, icon, disabled) {
    if (labelElement.textContent !== label) {
      labelElement.textContent = label;
    }
    if (iconElement.getAttribute('href') !== icon) {
      iconElement.setAttribute('href', icon);
    }
    if (button.disabled !== disabled) {
      button.disabled = disabled;
    }
  }

  function configureOverlay(kind) {
    dom.overlay.dataset.kind = kind;
    dom.overlayEyebrow.dataset.tone = 'cyan';
    dom.overlayTitle.classList.remove('is-danger', 'is-win');
    dom.overlayResult.hidden = true;
    dom.recordBadge.hidden = true;

    if (kind === 'idle') {
      dom.overlayEyebrow.textContent = 'READY // 準備';
      dom.overlayTitle.textContent = '準備出發';
      dom.overlayText.textContent = '吃掉能量核心，讓霓虹蛇身不斷進化。';
      dom.overlayPrimary.dataset.action = 'start';
      dom.overlayPrimaryLabel.textContent = '開始遊戲';
      dom.overlayPrimaryIcon.setAttribute('href', '#i-play');
      dom.overlaySecondary.hidden = true;
      dom.overlayHint.textContent = '或按方向鍵、Space 直接出發';
      return;
    }

    if (kind === 'paused') {
      dom.overlayEyebrow.dataset.tone = 'amber';
      dom.overlayEyebrow.textContent = 'PAUSED // 暫停';
      dom.overlayTitle.textContent = '已暫停';
      dom.overlayText.textContent = '喘口氣，準備好再繼續。';
      dom.overlayPrimary.dataset.action = 'resume';
      dom.overlayPrimaryLabel.textContent = '繼續遊戲';
      dom.overlayPrimaryIcon.setAttribute('href', '#i-play');
      dom.overlaySecondary.hidden = false;
      dom.overlaySecondary.dataset.action = 'restart';
      dom.overlaySecondary.textContent = '重新開始';
      dom.overlayHint.textContent = 'Space / P 繼續・R 重新開始';
      return;
    }

    const won = game.won;
    dom.overlayEyebrow.dataset.tone = won ? 'gold' : 'pink';
    dom.overlayEyebrow.textContent = won ? 'PERFECT // 完美通關' : 'GAME OVER // 本局結束';
    dom.overlayTitle.textContent = won ? 'YOU WIN' : 'GAME OVER';
    dom.overlayTitle.classList.add(won ? 'is-win' : 'is-danger');
    dom.overlayText.textContent = getGameOverText();
    dom.overlayResult.hidden = false;
    dom.finalScore.textContent = String(game.score);
    dom.finalBest.textContent = String(game.highScore);
    dom.recordBadge.hidden = !(game.isNewRecord && game.score > 0);
    dom.overlayPrimary.dataset.action = 'restart';
    dom.overlayPrimaryLabel.textContent = '再玩一次';
    dom.overlayPrimaryIcon.setAttribute('href', '#i-restart');
    dom.overlaySecondary.hidden = true;
    dom.overlayHint.textContent = 'Enter 或 R 再來一局';
  }

  function syncUI() {
    const status = game.status;

    dom.statusPill.dataset.status = status;
    dom.statusText.textContent = STATUS_LABELS[status] || status;

    dom.scoreValue.textContent = formatScore(game.score);
    dom.bestValue.textContent = formatScore(game.highScore);
    dom.speedValue.textContent = `${game.speedMultiplier.toFixed(2)}×`;
    dom.multiplierValue.textContent = dom.speedValue.textContent;
    dom.levelValue.textContent = `LV.${padLevel(game.level)}`;
    dom.levelFill.style.width = `${Math.min(100, (game.level / game.maxLevel) * 100)}%`;
    dom.lengthValue.textContent = String(game.snake.length);
    dom.foodsValue.textContent = String(game.foodsEaten);
    dom.statusCopy.textContent = getStatusCopy();

    dom.canvas.setAttribute(
      'aria-label',
      `貪食蛇遊戲畫面，棋盤 ${game.cols} × ${game.rows} 格。目前分數 ${game.score}，最高紀錄 ${game.highScore}，蛇身長度 ${game.snake.length}，速度等級 ${game.level}。`
    );

    let startLabel = '開始遊戲';
    let startIcon = '#i-play';
    let startDisabled = false;
    if (status === 'running') {
      startLabel = '遊戲進行中';
      startDisabled = true;
    } else if (status === 'paused') {
      startLabel = '已暫停';
      startDisabled = true;
    } else if (status === 'gameover') {
      startLabel = '再玩一次';
      startIcon = '#i-restart';
    }
    setControl(dom.startBtn, dom.startBtnLabel, dom.startBtnIcon, startLabel, startIcon, startDisabled);

    const pauseLabel = status === 'paused' ? '繼續' : '暫停';
    const pauseIcon = status === 'paused' ? '#i-play' : '#i-pause';
    const pauseDisabled = !(status === 'running' || status === 'paused');
    setControl(dom.pauseBtn, dom.pauseBtnLabel, dom.pauseBtnIcon, pauseLabel, pauseIcon, pauseDisabled);
    dom.pauseBtn.setAttribute('aria-label', status === 'paused' ? '繼續遊戲' : '暫停遊戲');

    const overlayVisible =
      status === 'idle' || status === 'paused' || (status === 'gameover' && !overlayPending);

    if (overlayVisible) {
      configureOverlay(status);
      dom.overlay.classList.add('is-visible');
      dom.overlay.setAttribute('aria-hidden', 'false');
      dom.overlay.inert = false;
    } else {
      dom.overlay.classList.remove('is-visible');
      dom.overlay.setAttribute('aria-hidden', 'true');
      dom.overlay.inert = true;
      if (dom.overlay.contains(document.activeElement)) {
        document.activeElement.blur();
      }
    }
  }

  /* ---------- Game flow ---------- */

  function handleStepResult(result, info) {
    let bumpScore = false;
    let bumpBest = false;
    let bumpLevel = false;
    let crossedRecord = false;

    if (result.ate && info.eatenFood) {
      bumpScore = true;
      addScorePopup(info.eatenFood.x, info.eatenFood.y);
      spawnBurst(info.eatenFood.x, info.eatenFood.y, FOOD_PALETTE, 16, 5.4);
      sound.eat();

      if (result.levelUp) {
        bumpLevel = true;
        showToast(`SPEED UP · LV.${padLevel(result.level)}`, 'amber', 1300);
        sound.levelUp();
      }

      if (game.highScore > savedBest) {
        savedBest = game.highScore;
        writeStorage(STORAGE_KEYS.best, String(savedBest));
      }

      if (game.isNewRecord && !info.wasNewRecord) {
        bumpBest = true;
        if (game.recordAtRunStart > 0 && !result.gameOver) {
          crossedRecord = true;
        }
      }
    }

    if (result.gameOver) {
      handleGameOver(result, info);
      syncUI();
      if (bumpScore) bumpValue(dom.scoreValue);
      if (bumpBest) bumpValue(dom.bestValue);
      if (bumpLevel) bumpValue(dom.levelValue);
      return;
    }

    syncUI();

    if (bumpScore) bumpValue(dom.scoreValue);
    if (bumpBest) bumpValue(dom.bestValue);
    if (bumpLevel) bumpValue(dom.levelValue);

    if (crossedRecord) {
      showToast('NEW RECORD! 突破最高紀錄', 'pink', 1500);
      sound.record();
    }
  }

  function handleGameOver(result, info) {
    hideToast();
    clearOverlayTimer();

    if (result.won || result.endReason === 'win') {
      hitFlashTone = 'gold';
      hitFlash = 1;
      shakeRemaining = prefersReducedMotion ? 0 : 180;
      spawnBurst(info.previousHead.x, info.previousHead.y, GOLD_PALETTE, 28, 6.6);
      sound.win();
      syncUI();
      return;
    }

    hitFlashTone = 'pink';
    hitFlash = 1;
    shakeRemaining = prefersReducedMotion ? 0 : 300;
    spawnBurst(info.previousHead.x, info.previousHead.y, CRASH_PALETTE, 18, 5.6);
    sound.crash();

    overlayPending = true;
    overlayRevealTimer = window.setTimeout(() => {
      overlayRevealTimer = null;
      overlayPending = false;
      if (game.status === 'gameover') {
        syncUI();
      }
    }, prefersReducedMotion ? 180 : 460);
  }

  function handleAction(action) {
    if (action === 'start') {
      if (!game.start()) {
        return;
      }
      resetEffects();
      lastFrameTime = performance.now();
      sound.start();
      syncUI();
      return;
    }

    if (action === 'pause') {
      if (!game.pause()) {
        return;
      }
      sound.pause();
      syncUI();
      return;
    }

    if (action === 'resume') {
      if (!game.resume()) {
        return;
      }
      accumulator = 0;
      lastFrameTime = performance.now();
      sound.resume();
      syncUI();
      return;
    }

    if (action === 'restart') {
      clearOverlayTimer();
      resetEffects();
      game.restart();
      lastFrameTime = performance.now();
      sound.start();
      syncUI();
    }
  }

  function handleDirection(name) {
    if (!Object.prototype.hasOwnProperty.call(DIRECTIONS, name)) {
      return false;
    }

    if (game.status === 'idle') {
      handleAction('start');
      return game.queueDirection(name);
    }

    if (game.status !== 'running') {
      return false;
    }

    return game.queueDirection(name);
  }

  /* ---------- Main loop ---------- */

  function frame(now) {
    if (!lastFrameTime) {
      lastFrameTime = now;
    }
    const deltaMs = Math.min(Math.max(0, now - lastFrameTime), 120);
    lastFrameTime = now;

    if (game.status === 'running') {
      accumulator += deltaMs;
      let steps = 0;

      while (accumulator >= game.interval && game.status === 'running' && steps < 4) {
        accumulator -= game.interval;
        steps += 1;

        const eatenFood = game.food ? { x: game.food.x, y: game.food.y } : null;
        const previousHead = { x: game.snake[0].x, y: game.snake[0].y };
        const wasNewRecord = game.isNewRecord;

        const result = game.step();

        handleStepResult(result, {
          eatenFood,
          previousHead,
          wasNewRecord
        });

        if (result.ate) {
          accumulator = 0;
          break;
        }
        if (result.gameOver) {
          break;
        }
      }
    } else {
      accumulator = 0;
    }

    updateEffects(deltaMs / 1000);
    render(now);
    window.requestAnimationFrame(frame);
  }

  /* ---------- Events ---------- */

  function bindClick(element, handler) {
    if (!element) {
      return;
    }
    element.addEventListener('click', (event) => {
      handler(event);
      if (event.detail > 0 && typeof element.blur === 'function') {
        element.blur();
      }
    });
  }

  function bindEvents() {
    document.querySelectorAll('[data-action]').forEach((button) => {
      bindClick(button, () => handleAction(button.dataset.action));
    });

    bindClick(dom.startBtn, () => {
      handleAction(game.status === 'gameover' ? 'restart' : 'start');
    });

    bindClick(dom.pauseBtn, () => {
      handleAction(game.status === 'paused' ? 'resume' : 'pause');
    });

    bindClick(dom.restartBtn, () => {
      handleAction('restart');
    });

    document.querySelectorAll('.dpad-btn').forEach((button) => {
      bindClick(button, () => handleDirection(button.dataset.dir));
    });

    bindClick(dom.soundBtn, toggleSound);

    if (dom.touchPad) {
      dom.touchPad.addEventListener('contextmenu', (event) => event.preventDefault());
    }

    window.addEventListener('keydown', handleKeyDown);

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        autoPause();
      }
    });

    window.addEventListener('blur', autoPause);
  }

  function autoPause() {
    if (game.status === 'running') {
      game.pause();
      syncUI();
    }
  }

  function handleKeyDown(event) {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }

    const target = event.target;
    const isInteractive =
      target && typeof target.closest === 'function'
        ? target.closest('button, a, input, textarea, select, [contenteditable="true"]')
        : null;
    const key = event.key;
    const lower = typeof key === 'string' && key.length === 1 ? key.toLowerCase() : key;

    if (isInteractive && (key === ' ' || key === 'Enter')) {
      return;
    }

    const direction = KEY_TO_DIRECTION[lower] || KEY_TO_DIRECTION[key];
    if (direction) {
      event.preventDefault();
      handleDirection(direction);
      return;
    }

    if (key === ' ' || key === 'Spacebar') {
      event.preventDefault();
      if (event.repeat) {
        return;
      }
      if (game.status === 'idle') {
        handleAction('start');
      } else if (game.status === 'running') {
        handleAction('pause');
      } else if (game.status === 'paused') {
        handleAction('resume');
      }
      return;
    }

    if (lower === 'p' || key === 'Escape') {
      if (event.repeat) {
        return;
      }
      if (game.status === 'running') {
        event.preventDefault();
        handleAction('pause');
      } else if (game.status === 'paused') {
        event.preventDefault();
        handleAction('resume');
      }
      return;
    }

    if (lower === 'r') {
      if (event.repeat) {
        return;
      }
      event.preventDefault();
      handleAction('restart');
      return;
    }

    if (key === 'Enter') {
      if (event.repeat) {
        return;
      }
      if (game.status === 'idle') {
        event.preventDefault();
        handleAction('start');
      } else if (game.status === 'paused') {
        event.preventDefault();
        handleAction('resume');
      } else if (game.status === 'gameover' && !overlayPending) {
        event.preventDefault();
        handleAction('restart');
      }
      return;
    }

    if (lower === 'm') {
      if (event.repeat) {
        return;
      }
      event.preventDefault();
      toggleSound();
    }
  }

  /* ---------- Boot ---------- */

  function boot() {
    resizeCanvas();

    if (typeof ResizeObserver === 'function' && canvas) {
      const observer = new ResizeObserver(resizeCanvas);
      observer.observe(canvas);
    }
    window.addEventListener('resize', resizeCanvas);

    updateSoundButton();
    bindEvents();
    syncUI();
    window.requestAnimationFrame(frame);
  }

  window.NeonSnake = Object.freeze({
    game,
    actions: Object.freeze({
      start: () => handleAction('start'),
      pause: () => handleAction('pause'),
      resume: () => handleAction('resume'),
      restart: () => handleAction('restart'),
      togglePause: () => handleAction(game.status === 'paused' ? 'resume' : 'pause'),
      inputDirection: handleDirection,
      toggleSound
    })
  });

  boot();
})();
