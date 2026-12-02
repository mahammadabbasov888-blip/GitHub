
const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const ball = {
  x: 70, y: 380,
  r: 20,
  vx: 0, vy: 0,
  speed: 4,
  jump: -11,
  grounded: false
};

const platforms = [
  {x: 0, y: 455, w: 900, h: 45},
  {x: 180, y: 380, w: 150, h: 20},
  {x: 400, y: 310, w: 150, h: 20},
  {x: 620, y: 240, w: 150, h: 20}
];

let coins = [
  {x: 240, y: 340, taken: false},
  {x: 460, y: 270, taken: false},
  {x: 680, y: 200, taken: false}
];

let keys = {};
let score = 0;
let camera = 0;
let gameOver = false;
let won = false;

function drawBall() {
  ctx.beginPath();
  ctx.arc(ball.x-camera, ball.y, ball.r, 0, Math.PI*2);

  const gradient = ctx.createRadialGradient(
    ball.x-camera-8, ball.y-8, 2,
    ball.x-camera, ball.y, 22
  );

  gradient.addColorStop(0, "#ffaaaa");
  gradient.addColorStop(1, "#e00000");
  ctx.fillStyle = gradient;
  ctx.fill();
  ctx.closePath();
}

function drawPlatforms() {
  platforms.forEach(p => {
    ctx.fillStyle = "#259447";
    ctx.fillRect(p.x-camera, p.y, p.w, p.h);
    ctx.fillStyle = "#70d65b";
    ctx.fillRect(p.x-camera, p.y, p.w, 6);
  });
}

function drawCoins() {
  coins.forEach(c => {
    if (!c.taken) {
      ctx.beginPath();
      ctx.arc(c.x-camera, c.y, 10, 0, Math.PI*2);
      ctx.fillStyle = "gold";
      ctx.fill();
      ctx.strokeStyle = "#ff9d00";
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  });
}

function update() {
  if (gameOver || won) return;

  ball.vx = 0;
  if (keys.left) ball.vx = -ball.speed;
  if (keys.right) ball.vx = ball.speed;

  ball.x += ball.vx;
  ball.vy += 0.5;
  ball.y += ball.vy;

  ball.grounded = false;

  platforms.forEach(p => {
    if (
      ball.x + ball.r > p.x &&
      ball.x - ball.r < p.x + p.w &&
      ball.y + ball.r >= p.y &&
      ball.y + ball.r <= p.y + p.h + 12 &&
      ball.vy >= 0
    ) {
      ball.y = p.y - ball.r;
      ball.vy = 0;
      ball.grounded = true;
    }
  });

  coins.forEach(c => {
    if (!c.taken &&
      Math.hypot(ball.x-c.x, ball.y-c.y) < 30) {
      c.taken = true;
      score++;
      document.getElementById("score").textContent = score;
    }
  });

  if (ball.y > 550) gameOver = true;
  if (ball.x > 850) won = true;

  camera = Math.max(0, ball.x - 350);
}

function draw() {
  ctx.clearRect(0, 0, 900, 500);

  ctx.fillStyle = "white";

  for (let i=0; i<5; i++) {
    let x = (i*220-camera*0.3)%1100;
    ctx.beginPath();
    ctx.arc(x,80,25,0,Math.PI*2);
    ctx.arc(x+25,70,30,0,Math.PI*2);
    ctx.arc(x+55,80,22,0,Math.PI*2);
    ctx.fill();
  }

  drawPlatforms();
  drawCoins();
  drawBall();

  if (gameOver || won) {
    ctx.fillStyle = "rgba(0,0,0,0.65)";
    ctx.fillRect(0,0,900,500);
    ctx.fillStyle = "white";
    ctx.font = "bold 45px Arial";
    ctx.textAlign = "center";

    ctx.fillText(
      won ? "YOU WIN!" : "GAME OVER",
      450,230
    );

    ctx.font = "22px Arial";
    ctx.fillText(
      "Нажми R, чтобы начать заново",
      450,280
    );
  }
}

function loop() {
  update();
  draw();
  requestAnimationFrame(loop);
}

function jump() {
  if (ball.grounded && !gameOver && !won) {
    ball.vy = ball.jump;
    ball.grounded = false;
  }
}

document.addEventListener("keydown", e => {
  keys[e.key.toLowerCase()] = true;

  if (e.key === " " || e.key === "ArrowUp") jump();
  if (e.key.toLowerCase() === "r") restart();
});

document.addEventListener("keyup", e => {
  keys[e.key.toLowerCase()] = false;
});

function bindButton(id, key) {
  const button = document.getElementById(id);

  button.addEventListener("pointerdown", e => {
    e.preventDefault();
    keys[key] = true;
    if (key === "jump") jump();
  });

  button.addEventListener("pointerup", () => keys[key] = false);
  button.addEventListener("pointerleave", () => keys[key] = false);
  button.addEventListener("pointercancel", () => keys[key] = false);
}

bindButton("left", "left");
bindButton("right", "right");
bindButton("jump", "jump");

function restart() {
  ball.x = 70;
  ball.y = 380;
  ball.vx = 0;
  ball.vy = 0;

  score = 0;
  camera = 0;
  gameOver = false;
  won = false;

  coins.forEach(c => c.taken = false);

  document.getElementById("score").textContent = 0;
}

loop();
