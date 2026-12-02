const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const scoreEl = document.getElementById('score');
const overlay = document.getElementById('overlay');
const msgEl = document.getElementById('msg');
const restartBtn = document.getElementById('restart');

const LOGICAL_H = 600;
const LEVEL_W = 4000;
const BALL = 40;
const G = 1800;
const ACCEL = 2000;
const MAX_SPEED = 280;
const JUMP = -640;
const MAX_FALL = 1100;

const PLATFORMS = [
  { x: 0,    y: 520, w: 900, h: 80 },
  { x: 1000, y: 520, w: 600, h: 80 },
  { x: 1700, y: 520, w: 500, h: 80 },
  { x: 1450, y: 430, w: 150, h: 20 },
  { x: 2300, y: 520, w: 900, h: 80 },
  { x: 2400, y: 430, w: 140, h: 20 },
  { x: 2650, y: 350, w: 140, h: 20 },
  { x: 2900, y: 260, w: 200, h: 20 },
  { x: 3200, y: 520, w: 800, h: 80 }
];

const STAR_POS = [
  { x: 300,  y: 470 },
  { x: 600,  y: 470 },
  { x: 1480, y: 380 },
  { x: 1800, y: 470 },
  { x: 2470, y: 380 },
  { x: 2720, y: 300 },
  { x: 2960, y: 210 },
  { x: 3400, y: 470 }
];

const GOAL = { x: 3900 };

let scale = 1;
let viewW = 800;

function resize() {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(innerWidth * dpr);
  canvas.height = Math.round(innerHeight * dpr);
  scale = canvas.height / LOGICAL_H;
  viewW = canvas.width / scale;
}
window.addEventListener('resize', resize);
resize();

const input = { left: false, right: false };
let jumpQueued = false;

document.querySelectorAll('.pad').forEach(el => {
  const key = el.dataset.key;
  const down = e => {
    e.preventDefault();
    el.classList.add('active');
    if (key === 'jump') jumpQueued = true;
    else input[key] = true;
  };
  const up = e => {
    e.preventDefault();
    el.classList.remove('active');
    if (key !== 'jump') input[key] = false;
  };
  el.addEventListener('pointerdown', down);
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  el.addEventListener('pointerleave', up);
});

const keyMap = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right'
};
window.addEventListener('keydown', e => {
  if (keyMap[e.code]) input[keyMap[e.code]] = true;
  if ((e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') && !e.repeat) {
    jumpQueued = true;
  }
});
window.addEventListener('keyup', e => {
  if (keyMap[e.code]) input[keyMap[e.code]] = false;
});

document.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
document.addEventListener('contextmenu', e => e.preventDefault());
restartBtn.addEventListener('click', () => resetLevel());

let p, stars, collected, state;

function resetLevel() {
  p = { x: 100, y: 440, vx: 0, vy: 0, onGround: false, angle: 0 };
  stars = STAR_POS.map(s => ({ ...s, got: false }));
  collected = 0;
  state = 'playing';
  overlay.classList.add('hidden');
}

function overlaps(ax, ay, aw, ah, b) {
  return ax < b.x + b.w && ax + aw > b.x && ay < b.y + b.h && ay + ah > b.y;
}

function update(dt) {
  if (state !== 'playing') return;

  const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const target = dir * MAX_SPEED;
  const step = ACCEL * dt;
  if (p.vx < target) p.vx = Math.min(target, p.vx + step);
  else if (p.vx > target) p.vx = Math.max(target, p.vx - step);

  if (jumpQueued && p.onGround) {
    p.vy = JUMP;
    p.onGround = false;
  }
  jumpQueued = false;

  p.vy = Math.min(p.vy + G * dt, MAX_FALL);

  // Горизонтальное движение
  p.x += p.vx * dt;
  for (const pl of PLATFORMS) {
    if (overlaps(p.x, p.y, BALL, BALL, pl)) {
      if (p.vx > 0) p.x = pl.x - BALL;
      else if (p.vx < 0) p.x = pl.x + pl.w;
      p.vx = 0;
    }
  }
  if (p.x < 0) { p.x = 0; p.vx = 0; }

  // Вертикальное движение
  p.y += p.vy * dt;
  p.onGround = false;
  for (const pl of PLATFORMS) {
    if (overlaps(p.x, p.y, BALL, BALL, pl)) {
      if (p.vy > 0) {
        p.y = pl.y - BALL;
        p.onGround = true;
      } else if (p.vy < 0) {
        p.y = pl.y + pl.h;
      }
      p.vy = 0;
    }
  }

  // Вращение мяча при качении
  p.angle += (p.vx * dt) / (BALL / 2);

  // Сбор звёзд
  const cx = p.x + BALL / 2;
  const cy = p.y + BALL / 2;
  for (const s of stars) {
    if (!s.got && Math.hypot(s.x - cx, s.y - cy) < 30) {
      s.got = true;
      collected++;
    }
  }

  // Финиш
  if (p.x + BALL > GOAL.x) {
    state = 'won';
    msgEl.textContent = `Уровень пройден! Звёзд: ${collected} из ${STAR_POS.length}`;
    overlay.classList.remove('hidden');
  }

  // Падение в пропасть
  if (p.y > LOGICAL_H + 80) resetLevel();
}

function drawStar(cx, cy, r, color) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const ang = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 ? r * 0.45 : r;
    ctx.lineTo(cx + Math.cos(ang) * rad, cy + Math.sin(ang) * rad);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function draw() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const bg = ctx.createLinearGradient(0, 0, 0, canvas.height);
  bg.addColorStop(0, '#1e1e2f');
  bg.addColorStop(1, '#3a2a4a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const camX = Math.max(0, Math.min(p.x + BALL / 2 - viewW / 2, LEVEL_W - viewW));
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.translate(-camX, 0);

  // Платформы
  for (const pl of PLATFORMS) {
    ctx.fillStyle = '#4a4a6a';
    ctx.fillRect(pl.x, pl.y, pl.w, pl.h);
    ctx.fillStyle = '#6c6c90';
    ctx.fillRect(pl.x, pl.y, pl.w, 6);
  }

  // Звёзды
  for (const s of stars) {
    if (!s.got) drawStar(s.x, s.y, 12, '#ffd23f');
  }

  // Флажок финиша
  ctx.fillStyle = '#ddd';
  ctx.fillRect(GOAL.x, 440, 6, 80);
  ctx.fillStyle = '#2ecc71';
  ctx.beginPath();
  ctx.moveTo(GOAL.x + 6, 440);
  ctx.lineTo(GOAL.x + 50, 460);
  ctx.lineTo(GOAL.x + 6, 480);
  ctx.closePath();
  ctx.fill();

  // Мяч
  ctx.save();
  ctx.translate(p.x + BALL / 2, p.y + BALL / 2);
  ctx.rotate(p.angle);
  const grad = ctx.createRadialGradient(-8, -8, 4, 0, 0, BALL / 2);
  grad.addColorStop(0, '#ff8a8a');
  grad.addColorStop(0.6, '#e00000');
  grad.addColorStop(1, '#8b0000');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, BALL / 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-BALL / 2 + 6, 0);
  ctx.lineTo(BALL / 2 - 6, 0);
  ctx.stroke();
  ctx.restore();

  scoreEl.textContent = `★ ${collected}/${STAR_POS.length}`;
}

let last = performance.now();
function frame(t) {
  const dt = Math.min((t - last) / 1000, 1 / 30);
  last = t;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}

resetLevel();
requestAnimationFrame(frame);
