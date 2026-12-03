const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const W = 960, H = 540;

const worlds = [
  { name: "Зелёные Холмы", start: 1, end: 15, sky: "#85d9ff", ground: "#399b49", platform: "#64c65e" },
  { name: "Дремучий Лес", start: 16, end: 30, sky: "#315d52", ground: "#244b35", platform: "#49794c" },
  { name: "Мрачные Фабрики", start: 31, end: 45, sky: "#53596b", ground: "#424652", platform: "#858b9b" },
  { name: "Битва за Луну", start: 46, end: 60, sky: "#11152f", ground: "#55516f", platform: "#aaa0c9" },
  { name: "Подземные ходы", start: 61, end: 75, sky: "#292337", ground: "#49352d", platform: "#86604c" }
];

let level = 1;
let unlocked = Number(localStorage.getItem("redballUnlocked") || 1);
let coinsTotal = 0;
let lives = 3;
let running = false;
let paused = false;
let camera = 0;
let world = worlds[0];
let platforms = [];
let coins = [];
let enemies = [];
let goal = 0;
let checkpoints = [];
let particles = [];
let levelCoins = 0;
let lastTime = 0;

const keys = { left: false, right: false, jump: false };

const player = {
  x: 50, y: 300, vx: 0, vy: 0,
  r: 19, grounded: false,
  spawnX: 50, spawnY: 300
};

function makeLevel(n) {
  level = n;
  world = worlds[Math.floor((n - 1) / 15)];

  platforms = [];
  coins = [];
  enemies = [];
  checkpoints = [];
  particles = [];
  levelCoins = 0;
  camera = 0;

  // Сложность растёт плавно от уровня 1 до 75.
  const difficulty = (n - 1) / 74;
  const length = 1900 + Math.round(difficulty * 1250);
  const groundY = 460;

  // Отдельный seed делает каждый уровень узнаваемым и воспроизводимым.
  let seed = (n * 9301 + 49297) % 233280;
  const random = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };

  // У каждого уровня своя последовательность участков и пропастей.
  let x = 0;
  let section = 0;
  while (x < length) {
    if (section > 0 && random() < 0.34 + difficulty * 0.28) {
      x += 42 + random() * (35 + difficulty * 48);
    }

    const width = 235 - difficulty * 75 + random() * 95;
    platforms.push({
      x, y: groundY, w: Math.min(width, length - x + 80),
      h: 100, type: "ground"
    });
    x += width;
    section++;
  }

  // Платформы становятся уже и расположены разнообразнее.
  const platformCount = 9 + Math.floor(difficulty * 15);
  for (let i = 0; i < platformCount; i++) {
    const px = 170 + (i + random() * 0.45) * (length - 340) / platformCount;
    const py = 345 - random() * (75 + difficulty * 105);
    const pw = 132 - difficulty * 48 + random() * 28;

    platforms.push({
      x: px, y: py, w: Math.max(72, pw),
      h: 18, type: "platform"
    });
    coins.push({ x: px + Math.max(36, pw / 2), y: py - 35, collected: false });
  }

  // Чем дальше уровень, тем больше и быстрее противники.
  const enemyCount = 2 + Math.floor(difficulty * 9);
  for (let i = 0; i < enemyCount; i++) {
    const ex = 430 + (i + 0.5) * (length - 650) / enemyCount;
    const patrol = 45 + difficulty * 35;
    enemies.push({
      x: ex, y: groundY - 22, startX: ex,
      min: ex - patrol, max: ex + patrol,
      vx: (1.05 + difficulty * 2.15) * (i % 2 ? -1 : 1),
      alive: true, r: 17
    });
  }

  // Контрольные точки
  for (let i = 1; i <= 2; i++) {
    checkpoints.push({
      x: length * i / 3,
      active: false
    });
  }

  goal = length - 100;

  player.spawnX = 50;
  player.spawnY = 400;
  resetPlayer();

  document.getElementById("worldName").textContent = world.name;
  document.getElementById("levelName").textContent =
    `Уровень ${n} / 75`;

  document.getElementById("coinHud").textContent = "🟡 0";
  document.getElementById("livesHud").textContent = "❤️ " + lives;
  document.getElementById("checkpointHud").textContent = "Удачи!";
}

function resetPlayer() {
  player.x = player.spawnX;
  player.y = player.spawnY;
  player.vx = 0;
  player.vy = 0;
  player.grounded = false;
}

function startGame() {
  document.getElementById("overlay").style.display = "none";
  running = true;
  paused = false;
  lastTime = performance.now();
  requestAnimationFrame(loop);
}

function showOverlay(title, text, buttonText) {
  running = false;
  document.getElementById("overlay").style.display = "flex";
  document.getElementById("overlayTitle").textContent = title;
  document.getElementById("overlayText").textContent = text;
  document.getElementById("playBtn").textContent = buttonText;
  document.getElementById("levelGrid").style.display = "none";
  document.getElementById("playBtn").style.display = "block";
  document.getElementById("levelsBtn").style.display = "block";
}

function drawBackground() {
  ctx.fillStyle = world.sky;
  ctx.fillRect(0, 0, W, H);

  // Декоративные облака / звёзды
  if (level <= 15) {
    ctx.fillStyle = "#ffffff88";
    for (let i = 0; i < 7; i++) {
      const x = ((i * 180 - camera * 0.25) % 1100 + 1100) % 1100;
      ctx.beginPath();
      ctx.arc(x, 90 + (i % 3) * 30, 25, 0, Math.PI * 2);
      ctx.arc(x + 25, 90 + (i % 3) * 30, 30, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    for (let i = 0; i < 60; i++) {
      ctx.fillStyle = "#ffffff88";
      const x = (i * 173 - camera * 0.15 + 5000) % W;
      const y = (i * 71) % 300;
      ctx.fillRect(x, y, 2, 2);
    }
  }

  // Дальний пейзаж
  ctx.fillStyle = world.ground;
  for (let i = 0; i < 9; i++) {
    const x = (i * 160 - camera * 0.4) % 1200;
    ctx.beginPath();
    ctx.moveTo(x, 460);
    ctx.lineTo(x + 80, 270 + (i % 3) * 30);
    ctx.lineTo(x + 170, 460);
    ctx.fill();
  }
}

function drawPlatforms() {
  for (const p of platforms) {
    const x = p.x - camera;
    if (x + p.w < 0 || x > W) continue;

    ctx.fillStyle = world.ground;
    ctx.fillRect(x, p.y, p.w, p.h);

    ctx.fillStyle = world.platform;
    ctx.fillRect(x, p.y, p.w, p.type === "ground" ? 12 : 7);

    if (p.type === "ground") {
      ctx.fillStyle = "#ffffff18";
      for (let i = 15; i < p.w; i += 35) {
        ctx.fillRect(x + i, p.y + 24, 5, 5);
      }
    }
  }
}

function drawCoins() {
  for (const c of coins) {
    if (c.collected) continue;

    ctx.fillStyle = "#ffd43b";
    ctx.beginPath();
    ctx.arc(c.x - camera, c.y, 10, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#fff4a8";
    ctx.lineWidth = 3;
    ctx.stroke();
  }
}

function drawEnemies() {
  for (const e of enemies) {
    if (!e.alive) continue;

    ctx.fillStyle = "#7c283b";
    ctx.beginPath();
    ctx.arc(e.x - camera, e.y, e.r, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "white";
    ctx.fillRect(e.x - camera - 9, e.y - 7, 6, 7);
    ctx.fillRect(e.x - camera + 3, e.y - 7, 6, 7);

    ctx.fillStyle = "#171717";
    ctx.fillRect(e.x - camera - 7, e.y - 5, 3, 4);
    ctx.fillRect(e.x - camera + 5, e.y - 5, 3, 4);
  }
}

function drawPlayer() {
  const x = player.x - camera;
  const y = player.y;

  ctx.fillStyle = "#d62d2d";
  ctx.beginPath();
  ctx.arc(x, y, player.r, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#ff8c8c";
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = "white";
  ctx.beginPath();
  ctx.arc(x - 7, y - 5, 5, 0, Math.PI * 2);
  ctx.arc(x + 7, y - 5, 5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#171717";
  ctx.beginPath();
  ctx.arc(x - 6, y - 4, 2, 0, Math.PI * 2);
  ctx.arc(x + 8, y - 4, 2, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#761b1b";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y + 3, 7, 0.2, Math.PI - 0.2);
  ctx.stroke();
}

function drawGoal() {
  const x = goal - camera;
  ctx.fillStyle = "#f8f8f8";
  ctx.fillRect(x, 345, 8, 115);

  ctx.fillStyle = "#ffe44d";
  ctx.beginPath();
  ctx.moveTo(x + 8, 345);
  ctx.lineTo(x + 65, 360);
  ctx.lineTo(x + 8, 380);
  ctx.fill();
}

function drawCheckpoints() {
  for (const c of checkpoints) {
    ctx.fillStyle = c.active ? "#ffe34b" : "#ffffff";
    ctx.fillRect(c.x - camera, 390, 5, 70);

    ctx.fillStyle = c.active ? "#ffe34b" : "#aaaaaa";
    ctx.beginPath();
    ctx.moveTo(c.x - camera + 5, 390);
    ctx.lineTo(c.x - camera + 35, 400);
    ctx.lineTo(c.x - camera + 5, 410);
    ctx.fill();
  }
}

function draw() {
  drawBackground();
  drawPlatforms();
  drawCheckpoints();
  drawCoins();
  drawEnemies();
  drawGoal();
  drawPlayer();
}

function update(dt) {
  const speed = 0.55;
  const maxSpeed = 5.2;
  const frame = Math.min(dt / 16.67, 2);

  if (keys.left) player.vx -= speed * frame;
  if (keys.right) player.vx += speed * frame;

  if (!keys.left && !keys.right) {
    player.vx *= Math.pow(0.82, frame);
  }

  player.vx = Math.max(-maxSpeed, Math.min(maxSpeed, player.vx));

  if (keys.jump && player.grounded) {
    player.vy = -12.5;
    player.grounded = false;
  }

  player.vy += 0.55 * frame;
  player.vy = Math.min(player.vy, 14);

  const oldY = player.y;

  player.x += player.vx * frame;
  player.y += player.vy * frame;
  player.grounded = false;

  // Коллизии с платформами
  for (const p of platforms) {
    const overlapsX =
      player.x + player.r > p.x &&
      player.x - player.r < p.x + p.w;

    const oldBottom = oldY + player.r;
    const newBottom = player.y + player.r;

    if (
      overlapsX &&
      player.vy >= 0 &&
      oldBottom <= p.y + 5 &&
      newBottom >= p.y
    ) {
      player.y = p.y - player.r;
      player.vy = 0;
      player.grounded = true;
    }
  }

  // Монеты
  for (const c of coins) {
    if (!c.collected &&
      Math.hypot(player.x - c.x, player.y - c.y) < 30) {
      c.collected = true;
      levelCoins++;
      coinsTotal++;
      document.getElementById("coinHud").textContent =
        "🟡 " + levelCoins;
    }
  }

  // Враги
  for (const e of enemies) {
    if (!e.alive) continue;

    e.x += e.vx * frame;
    if (e.x > e.max || e.x < e.min) e.vx *= -1;

    const distance = Math.hypot(player.x - e.x, player.y - e.y);

    if (distance < player.r + e.r) {
      if (player.vy > 1 && player.y < e.y - 8) {
        e.alive = false;
        player.vy = -8;
      } else {
        loseLife();
        return;
      }
    }
  }

  // Контрольные точки
  for (const c of checkpoints) {
    if (!c.active && player.x >= c.x) {
      c.active = true;
      player.spawnX = c.x;
      player.spawnY = 400;
      document.getElementById("checkpointHud").textContent =
        "Контрольная точка!";
    }
  }

  // Падение в пропасть
  if (player.y > 600) {
    loseLife();
    return;
  }

  // Границы
  player.x = Math.max(player.r, player.x);

  camera = Math.max(0, Math.min(player.x - 300, goal - 650));

  // Финиш
  if (player.x >= goal) {
    completeLevel();
  }
}

function loseLife() {
  lives--;
  document.getElementById("livesHud").textContent = "❤️ " + lives;

  if (lives <= 0) {
    showOverlay("ИГРА ОКОНЧЕНА", "Попробуй пройти уровень ещё раз!", "ПОВТОРИТЬ");
    lives = 3;
  } else {
    resetPlayer();
  }
}

function completeLevel() {
  unlocked = Math.max(unlocked, level + 1);
  localStorage.setItem("redballUnlocked", unlocked);

  if (level === 75) {
    showOverlay(
      "ПОБЕДА!",
      "Ты прошёл все 75 уровней Red Ball!",
      "ИГРАТЬ СНОВА"
    );
    return;
  }

  showOverlay(
    "УРОВЕНЬ ПРОЙДЕН!",
    `Ты завершил уровень ${level}. Монет собрано: ${levelCoins}`,
    "СЛЕДУЮЩИЙ УРОВЕНЬ"
  );
}

function loop(time) {
  if (!running || paused) return;

  const dt = Math.min(time - lastTime, 40);
  lastTime = time;

  update(dt);
  draw();

  if (running && !paused) {
    requestAnimationFrame(loop);
  }
}

// Управление: каждое касание учитывается отдельно.
// Если отпустить один палец, остальные удерживаемые кнопки продолжают работать.
const pointerHolds = {
  left: new Set(),
  right: new Set(),
  jump: new Set()
};
const keyboardHolds = { left: false, right: false, jump: false };

function syncControl(key) {
  keys[key] = pointerHolds[key].size > 0 || keyboardHolds[key];
}

function releasePointer(pointerId) {
  for (const key of ["left", "right", "jump"]) {
    if (pointerHolds[key].delete(pointerId)) syncControl(key);
  }
}

function bindHold(id, key) {
  const btn = document.getElementById(id);

  // Не даём браузеру превращать касания в прокрутку/жесты.
  btn.style.touchAction = "none";

  btn.addEventListener("pointerdown", e => {
    e.preventDefault();
    pointerHolds[key].add(e.pointerId);
    syncControl(key);
    try { btn.setPointerCapture(e.pointerId); } catch (_) {}
  });

  btn.addEventListener("pointerup", e => {
    e.preventDefault();
    releasePointer(e.pointerId);
  });
  btn.addEventListener("pointercancel", e => releasePointer(e.pointerId));
  btn.addEventListener("lostpointercapture", e => releasePointer(e.pointerId));
  btn.addEventListener("contextmenu", e => e.preventDefault());
}

// Резервный сброс конкретного пальца, если Safari завершил касание вне кнопки.
window.addEventListener("pointerup", e => releasePointer(e.pointerId));
window.addEventListener("pointercancel", e => releasePointer(e.pointerId));

bindHold("leftBtn", "left");
bindHold("rightBtn", "right");
bindHold("jumpBtn", "jump");

function setKeyboardControl(key, pressed) {
  keyboardHolds[key] = pressed;
  syncControl(key);
}

document.addEventListener("keydown", e => {
  if (["ArrowLeft", "ArrowRight", "ArrowUp", " "].includes(e.key)) {
    e.preventDefault();
  }

  if (e.key === "ArrowLeft" || e.key.toLowerCase() === "a") setKeyboardControl("left", true);
  if (e.key === "ArrowRight" || e.key.toLowerCase() === "d") setKeyboardControl("right", true);
  if (e.key === " " || e.key === "ArrowUp" || e.key.toLowerCase() === "w") setKeyboardControl("jump", true);
});

document.addEventListener("keyup", e => {
  if (e.key === "ArrowLeft" || e.key.toLowerCase() === "a") setKeyboardControl("left", false);
  if (e.key === "ArrowRight" || e.key.toLowerCase() === "d") setKeyboardControl("right", false);
  if (e.key === " " || e.key === "ArrowUp" || e.key.toLowerCase() === "w") setKeyboardControl("jump", false);
});

// Полный сброс при сворачивании вкладки или потере фокуса.
function releaseAllControls() {
  for (const key of ["left", "right", "jump"]) {
    pointerHolds[key].clear();
    keyboardHolds[key] = false;
    syncControl(key);
  }
}
window.addEventListener("blur", releaseAllControls);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) releaseAllControls();
});

document.getElementById("playBtn").onclick = () => {
  if (level === 75 && unlocked > 75) {
    makeLevel(1);
  } else if (!running && lives <= 0) {
    lives = 3;
    makeLevel(level);
  } else if (document.getElementById("overlayTitle").textContent === "УРОВЕНЬ ПРОЙДЕН!") {
    makeLevel(level + 1);
  }
  startGame();
};

document.getElementById("pauseBtn").onclick = () => {
  if (!running) return;

  paused = !paused;

  if (paused) {
    showOverlay("ПАУЗА", "Игра остановлена.", "ПРОДОЛЖИТЬ");
  } else {
    startGame();
  }
};

document.getElementById("levelsBtn").onclick = () => {
  const grid = document.getElementById("levelGrid");
  grid.style.display = "grid";
  document.getElementById("playBtn").style.display = "none";
  document.getElementById("levelsBtn").style.display = "none";
  grid.innerHTML = "";

  for (let i = 1; i <= 75; i++) {
    const btn = document.createElement("button");
    btn.textContent = i;

    if (i > unlocked) {
      btn.className = "locked";
      btn.textContent = "🔒";
      btn.disabled = true;
    } else {
      btn.onclick = () => {
        level = i;
        lives = 3;
        makeLevel(i);
        startGame();
      };
    }

    grid.appendChild(btn);
  }
};

document.getElementById("playBtn").textContent = "ИГРАТЬ";
makeLevel(1);
draw();
