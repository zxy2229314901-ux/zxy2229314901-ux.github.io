const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const overlay = document.getElementById("overlay");
const startButton = document.getElementById("startButton");
const toast = document.getElementById("toast");

const hud = {
  hp: document.getElementById("hp"),
  armor: document.getElementById("armor"),
  ammo: document.getElementById("ammo"),
  kills: document.getElementById("kills"),
  wave: document.getElementById("wave"),
  enemies: document.getElementById("enemies"),
};

const world = [
  { x: 0, z: -35, w: 70, d: 2, h: 6, color: "#657287", kind: "wall" },
  { x: 0, z: 35, w: 70, d: 2, h: 6, color: "#657287", kind: "wall" },
  { x: -35, z: 0, w: 2, d: 70, h: 6, color: "#657287", kind: "wall" },
  { x: 35, z: 0, w: 2, d: 70, h: 6, color: "#657287", kind: "wall" },
  { x: -12, z: -8, w: 8, d: 8, h: 4, color: "#5f3624", kind: "crate" },
  { x: 14, z: -3, w: 10, d: 10, h: 6, color: "#4a2518", kind: "crate" },
  { x: 2, z: 14, w: 16, d: 5, h: 4.5, color: "#5e3320", kind: "crate" },
  { x: -18, z: 10, w: 6, d: 14, h: 3.5, color: "#6a3c26", kind: "crate" },
  { x: 21, z: 15, w: 8, d: 8, h: 3.5, color: "#5d311f", kind: "crate" },
  { x: -3, z: -18, w: 8, d: 8, h: 3.5, color: "#744122", kind: "crate" },
  { x: 24, z: -18, w: 6, d: 16, h: 4.5, color: "#512614", kind: "crate" },
  { x: -26, z: -20, w: 9, d: 8, h: 4.5, color: "#5e331f", kind: "crate" },
  { x: 0, z: 0, w: 9, d: 9, h: 3.8, color: "#4d2c1a", kind: "crate" },
  { x: -28, z: 28, w: 2.4, d: 2.4, h: 11, color: "#361111", kind: "pillar" },
  { x: 26, z: -28, w: 2.4, d: 2.4, h: 11, color: "#361111", kind: "pillar" },
];

const trees = [
  { x: -30, z: -10, trunkH: 7.5, crownR: 3.6 },
  { x: 29, z: 22, trunkH: 8.2, crownR: 4.2 },
  { x: 8, z: -30, trunkH: 6.8, crownR: 3.2 },
  { x: -8, z: 30, trunkH: 7.2, crownR: 3.8 },
];

const wavePoints = [
  { x: -18, z: -18 },
  { x: 16, z: -15 },
  { x: -22, z: 16 },
  { x: 22, z: 14 },
  { x: -4, z: -28 },
  { x: 8, z: 24 },
  { x: 28, z: 0 },
  { x: -29, z: 2 },
];

const keys = Object.create(null);
const enemies = [];

const state = {
  running: false,
  width: 1,
  height: 1,
  focal: 800,
  lastTime: performance.now(),
  toastTimer: 0,
  weaponKick: 0,
  bulletMarks: [],
  impactBursts: [],
  shotTraces: [],
  player: {
    x: 0,
    y: 1.75,
    standY: 1.75,
    crouchY: 1.18,
    z: 18,
    angle: Math.PI,
    pitch: 0.02,
    speedY: 0,
    hp: 100,
    armor: 0,
    mag: 30,
    reserve: 120,
    kills: 0,
    wave: 1,
    shootCooldown: 0,
    reloadTimer: 0,
    damageFlash: 0,
  },
};

resize();
spawnWave(1);
updateHud();
bindEvents();
requestAnimationFrame(frame);

function bindEvents() {
  window.addEventListener("resize", resize);
  startButton.addEventListener("click", startGame);

  window.addEventListener("keydown", (event) => {
    keys[event.code] = true;
    if (event.code === "KeyR") {
      startReload();
    }
    if (event.code === "Space" || event.code.startsWith("Arrow")) {
      event.preventDefault();
    }
  });

  window.addEventListener("keyup", (event) => {
    keys[event.code] = false;
  });

  canvas.addEventListener("mousedown", (event) => {
    if (!state.running) {
      return;
    }
    if (event.button === 0) {
      fireWeapon();
      if (canvas.requestPointerLock) {
        canvas.requestPointerLock();
      }
    }
  });

  window.addEventListener("mousemove", (event) => {
    if (!state.running) {
      return;
    }
    const pointerLocked = document.pointerLockElement === canvas;
    if (pointerLocked || event.buttons === 1) {
      state.player.angle -= event.movementX * 0.0032;
      state.player.pitch = clamp(state.player.pitch - event.movementY * 0.0012, -0.28, 0.2);
    }
  });
}

function startGame() {
  state.running = true;
  overlay.classList.add("hidden");
  window.focus();
  canvas.focus();
}

function resize() {
  state.width = window.innerWidth;
  state.height = window.innerHeight;
  state.focal = state.width * 0.82;
  const scale = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(state.width * scale);
  canvas.height = Math.floor(state.height * scale);
  canvas.style.width = `${state.width}px`;
  canvas.style.height = `${state.height}px`;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function startReload() {
  const player = state.player;
  if (player.reloadTimer > 0 || player.mag >= 30 || player.reserve <= 0) {
    return;
  }
  player.reloadTimer = 1.2;
}

function spawnWave(wave) {
  enemies.length = 0;
  const count = Math.min(wavePoints.length, 3 + wave);
  for (let i = 0; i < count; i += 1) {
    enemies.push({
      x: wavePoints[i].x,
      z: wavePoints[i].z,
      hp: 100,
      alive: true,
      cooldown: 0.8 + Math.random() * 0.4,
      flash: 0,
      bob: Math.random() * Math.PI * 2,
    });
  }
}

function updateHud() {
  const alive = enemies.filter((enemy) => enemy.alive).length;
  hud.hp.textContent = `HP ${Math.ceil(state.player.hp)}`;
  hud.armor.textContent = `ARMOR ${state.player.armor}`;
  hud.ammo.textContent = `${state.player.mag} / ${state.player.reserve}`;
  hud.kills.textContent = `KILLS ${state.player.kills}`;
  hud.wave.textContent = `WAVE ${state.player.wave}`;
  hud.enemies.textContent = `ENEMIES ${alive}`;
}

function showToast(text) {
  toast.textContent = text;
  toast.classList.remove("hidden");
  state.toastTimer = 1.0;
}

function frame(now) {
  const dt = Math.min((now - state.lastTime) / 1000, 0.033);
  state.lastTime = now;
  update(dt);
  render(now / 1000);
  requestAnimationFrame(frame);
}

function update(dt) {
  if (!state.running) {
    return;
  }

  const player = state.player;
  player.shootCooldown = Math.max(0, player.shootCooldown - dt);
  player.damageFlash = Math.max(0, player.damageFlash - dt * 2.2);
  state.weaponKick = Math.max(0, state.weaponKick - dt * 8);

  const crouching = keys.ControlLeft || keys.ControlRight;
  const targetY = crouching ? player.crouchY : player.standY;
  player.y += (targetY - player.y) * Math.min(1, dt * 12);

  if (player.reloadTimer > 0) {
    player.reloadTimer -= dt;
    if (player.reloadTimer <= 0) {
      const need = 30 - player.mag;
      const take = Math.min(need, player.reserve);
      player.mag += take;
      player.reserve -= take;
      updateHud();
    }
  }

  if (state.toastTimer > 0) {
    state.toastTimer -= dt;
    if (state.toastTimer <= 0) {
      toast.classList.add("hidden");
    }
  }

  for (const mark of state.bulletMarks) {
    mark.life -= dt;
  }
  state.bulletMarks = state.bulletMarks.filter((mark) => mark.life > 0);

  for (const burst of state.impactBursts) {
    burst.life -= dt;
  }
  state.impactBursts = state.impactBursts.filter((burst) => burst.life > 0);

  for (const trace of state.shotTraces) {
    trace.life -= dt;
  }
  state.shotTraces = state.shotTraces.filter((trace) => trace.life > 0);

  const forward = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0);
  const side = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);

  if (keys.ArrowLeft) {
    player.angle -= dt * 2.3;
  }
  if (keys.ArrowRight) {
    player.angle += dt * 2.3;
  }

  const speedMul = crouching ? 0.58 : 1;
  const speed = (keys.ShiftLeft || keys.ShiftRight ? 13 : 8.4) * speedMul * dt;
  const sin = Math.sin(player.angle);
  const cos = Math.cos(player.angle);

  let dx = 0;
  let dz = 0;
  if (forward !== 0 || side !== 0) {
    const length = Math.hypot(forward, side) || 1;
    const f = forward / length;
    const s = side / length;
    dx = (-sin * f + cos * s) * speed;
    dz = (cos * f + sin * s) * speed;
  }
  movePlayer(dx, dz);

  if (keys.Space && !crouching && player.y <= player.standY + 0.001) {
    player.speedY = 5.4;
  }
  player.speedY -= 18 * dt;
  player.y += player.speedY * dt;
  if (player.y < targetY) {
    player.y = targetY;
    player.speedY = 0;
  }

  updateEnemies(dt);
  updateHud();
}

function movePlayer(dx, dz) {
  const player = state.player;
  const radius = 0.65;
  const nx = player.x + dx;
  if (!collides(nx, player.z, radius)) {
    player.x = nx;
  }
  const nz = player.z + dz;
  if (!collides(player.x, nz, radius)) {
    player.z = nz;
  }
}

function collides(x, z, radius) {
  if (Math.abs(x) > 33 || Math.abs(z) > 33) {
    return true;
  }
  for (const box of world) {
    const halfW = box.w / 2 + radius;
    const halfD = box.d / 2 + radius;
    if (Math.abs(x - box.x) <= halfW && Math.abs(z - box.z) <= halfD) {
      return true;
    }
  }
  return false;
}

function fireWeapon() {
  const player = state.player;
  if (player.shootCooldown > 0 || player.reloadTimer > 0) {
    return;
  }
  if (player.mag <= 0) {
    startReload();
    return;
  }

  player.mag -= 1;
  player.shootCooldown = 0.11;
  state.weaponKick = 1;

  const dirX = -Math.sin(player.angle);
  const dirZ = Math.cos(player.angle);
  const wallHit = raycastWall(player.x, player.z, dirX, dirZ);

  let bestEnemy = null;
  let bestDist = wallHit.dist;
  for (const enemy of enemies) {
    if (!enemy.alive) {
      continue;
    }
    const hit = rayHitsEnemy(player.x, player.z, dirX, dirZ, enemy);
    if (hit > 0 && hit < bestDist) {
      bestDist = hit;
      bestEnemy = enemy;
    }
  }

  if (bestEnemy) {
    const shotY = aimHeightAtDistance(bestDist, 0.8, 3.2);
    bestEnemy.flash = 0.16;
    bestEnemy.hp -= 40;
    if (bestEnemy.hp <= 0) {
      bestEnemy.alive = false;
      player.kills += 1;
      showToast(`KILL +1  TOTAL ${player.kills}`);
      if (enemies.every((enemy) => !enemy.alive)) {
        player.wave += 1;
        setTimeout(() => {
          spawnWave(player.wave);
          updateHud();
          showToast(`WAVE ${player.wave}`);
        }, 700);
      }
    }
    state.shotTraces.push({
      x: player.x + dirX * bestDist,
      y: shotY,
      z: player.z + dirZ * bestDist,
      life: 0.05,
    });
  } else if (wallHit.dist < 999) {
    const hitY = aimHeightAtDistance(wallHit.dist, 0.7, wallHit.box.h - 0.2);
    state.bulletMarks.push({
      x: wallHit.x,
      y: hitY,
      z: wallHit.z,
      life: 14,
    });
    state.impactBursts.push({
      x: wallHit.x,
      y: hitY,
      z: wallHit.z,
      life: 0.14,
    });
    state.shotTraces.push({
      x: wallHit.x,
      y: hitY,
      z: wallHit.z,
      life: 0.05,
    });
  }
  updateHud();
}

function raycastWall(px, pz, dx, dz) {
  const result = { dist: 999, x: 0, z: 0, box: { h: 4 } };
  for (const box of world) {
    const hit = rayAabb(px, pz, dx, dz, box);
    if (hit > 0 && hit < result.dist) {
      result.dist = hit;
      result.x = px + dx * hit;
      result.z = pz + dz * hit;
      result.box = box;
    }
  }
  return result;
}

function rayAabb(px, pz, dx, dz, box) {
  const minX = box.x - box.w / 2;
  const maxX = box.x + box.w / 2;
  const minZ = box.z - box.d / 2;
  const maxZ = box.z + box.d / 2;

  const invX = Math.abs(dx) < 1e-6 ? 1e6 : 1 / dx;
  const invZ = Math.abs(dz) < 1e-6 ? 1e6 : 1 / dz;

  const t1 = (minX - px) * invX;
  const t2 = (maxX - px) * invX;
  const t3 = (minZ - pz) * invZ;
  const t4 = (maxZ - pz) * invZ;

  const tMin = Math.max(Math.min(t1, t2), Math.min(t3, t4));
  const tMax = Math.min(Math.max(t1, t2), Math.max(t3, t4));

  if (tMax < 0 || tMin > tMax) {
    return -1;
  }
  return tMin > 0 ? tMin : tMax;
}

function rayHitsEnemy(px, pz, dx, dz, enemy) {
  const ex = enemy.x - px;
  const ez = enemy.z - pz;
  const proj = ex * dx + ez * dz;
  if (proj <= 0) {
    return -1;
  }
  const closestX = px + dx * proj;
  const closestZ = pz + dz * proj;
  const dist = Math.hypot(enemy.x - closestX, enemy.z - closestZ);
  return dist <= 0.9 ? proj : -1;
}

function updateEnemies(dt) {
  const player = state.player;
  for (const enemy of enemies) {
    if (!enemy.alive) {
      continue;
    }

    enemy.cooldown -= dt;
    enemy.flash -= dt;
    enemy.bob += dt * 4;

    const dx = player.x - enemy.x;
    const dz = player.z - enemy.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 4.5) {
      const step = 2.9 * dt;
      const nx = enemy.x + (dx / dist) * step;
      const nz = enemy.z + (dz / dist) * step;
      if (!collides(nx, nz, 0.75)) {
        enemy.x = nx;
        enemy.z = nz;
      }
    }

    if (dist < 24 && enemy.cooldown <= 0 && hasSight(enemy.x, enemy.z, player.x, player.z)) {
      enemy.cooldown = 0.7 + Math.random() * 0.35;
      const hitChance = dist < 10 ? 0.62 : 0.34;
      if (Math.random() < hitChance) {
        player.hp = Math.max(0, player.hp - (8 + Math.random() * 9));
        player.damageFlash = 0.5;
        if (player.hp <= 0) {
          respawn();
          return;
        }
      }
    }
  }
}

function hasSight(x1, z1, x2, z2) {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const len = Math.hypot(dx, dz);
  const steps = Math.floor(len / 0.4);
  for (let i = 1; i < steps; i += 1) {
    const t = i / steps;
    const sx = x1 + dx * t;
    const sz = z1 + dz * t;
    for (const box of world) {
      if (Math.abs(sx - box.x) <= box.w / 2 && Math.abs(sz - box.z) <= box.d / 2) {
        return false;
      }
    }
  }
  return true;
}

function aimHeightAtDistance(distance, minY, maxY) {
  // Solve the current projection equation for the center of the screen.
  const player = state.player;
  const centeredY = player.y + (player.pitch * state.height * distance) / state.focal;
  return clamp(centeredY, minY, maxY);
}

function respawn() {
  state.player.x = 0;
  state.player.z = 18;
  state.player.y = state.player.standY;
  state.player.angle = Math.PI;
  state.player.hp = 100;
  state.player.mag = 30;
  state.player.reserve = 120;
  state.player.wave = 1;
  state.player.kills = 0;
  state.player.shootCooldown = 0;
  state.player.reloadTimer = 0;
  spawnWave(1);
  updateHud();
  showToast("RESPAWN");
}

function render(time) {
  drawSkyAndGround();
  drawWorld();
  drawTreeSprites();
  drawEnemySprites();
  drawBulletMarks();
  drawImpactBursts();
  drawShotTraces();
  drawWeapon(time);
  if (state.player.damageFlash > 0) {
    ctx.fillStyle = `rgba(180, 22, 22, ${state.player.damageFlash * 0.25})`;
    ctx.fillRect(0, 0, state.width, state.height);
  }
}

function drawSkyAndGround() {
  const sky = ctx.createLinearGradient(0, 0, 0, state.height * 0.62);
  sky.addColorStop(0, "#dae1ea");
  sky.addColorStop(1, "#c9d2de");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, state.width, state.height * 0.6);

  const ground = ctx.createLinearGradient(0, state.height * 0.55, 0, state.height);
  ground.addColorStop(0, "#dedcd7");
  ground.addColorStop(1, "#bdb7ae");
  ctx.fillStyle = ground;
  ctx.fillRect(0, state.height * 0.55, state.width, state.height * 0.45);
}

function drawWorld() {
  const polys = [];
  for (const box of world) {
    polys.push(...buildBoxPolys(box.x, 0, box.z, box.w, box.h, box.d, box.color, box.kind || "solid"));
  }

  polys.sort((a, b) => b.depth - a.depth);
  for (const poly of polys) {
    if (poly.points.length < 3) {
      continue;
    }
    ctx.beginPath();
    ctx.moveTo(poly.points[0].x, poly.points[0].y);
    for (let i = 1; i < poly.points.length; i += 1) {
      ctx.lineTo(poly.points[i].x, poly.points[i].y);
    }
    ctx.closePath();
    ctx.fillStyle = poly.color;
    ctx.fill();
    if (poly.stroke) {
      ctx.strokeStyle = poly.stroke;
      ctx.lineWidth = poly.lineWidth || 1;
      ctx.stroke();
    }
  }
}

function drawTreeSprites() {
  const sprites = [];
  for (const tree of trees) {
    const dx = tree.x - state.player.x;
    const dz = tree.z - state.player.z;
    const dist = Math.hypot(dx, dz);
    if (dist <= 0.2) {
      continue;
    }

    const dirX = dx / dist;
    const dirZ = dz / dist;
    const wallHit = raycastWall(state.player.x, state.player.z, dirX, dirZ);
    if (wallHit.dist < dist - 1) {
      continue;
    }

    const top = project(tree.x, tree.trunkH + tree.crownR * 1.1, tree.z);
    const mid = project(tree.x, tree.trunkH * 0.6, tree.z);
    if (!top.visible || !mid.visible) {
      continue;
    }

    sprites.push({
      x: tree.x,
      z: tree.z,
      depth: mid.depth,
      screenX: mid.x,
      screenY: mid.y,
      crownY: top.y,
      trunkH: clamp(460 / mid.depth, 28, 170),
      crownR: clamp(190 / top.depth, 18, 90),
    });
  }

  sprites.sort((a, b) => b.depth - a.depth);
  for (const tree of sprites) {
    ctx.fillStyle = "#50331f";
    ctx.beginPath();
    ctx.moveTo(tree.screenX - tree.trunkH * 0.08, tree.screenY + tree.trunkH * 0.48);
    ctx.lineTo(tree.screenX + tree.trunkH * 0.08, tree.screenY + tree.trunkH * 0.48);
    ctx.lineTo(tree.screenX + tree.trunkH * 0.05, tree.screenY - tree.trunkH * 0.5);
    ctx.lineTo(tree.screenX - tree.trunkH * 0.05, tree.screenY - tree.trunkH * 0.5);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#2f6d2f";
    ctx.beginPath();
    ctx.arc(tree.screenX, tree.crownY, tree.crownR, 0, Math.PI * 2);
    ctx.arc(tree.screenX - tree.crownR * 0.72, tree.crownY + tree.crownR * 0.2, tree.crownR * 0.66, 0, Math.PI * 2);
    ctx.arc(tree.screenX + tree.crownR * 0.72, tree.crownY + tree.crownR * 0.16, tree.crownR * 0.62, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "rgba(255,255,255,0.08)";
    ctx.beginPath();
    ctx.arc(tree.screenX - tree.crownR * 0.18, tree.crownY - tree.crownR * 0.22, tree.crownR * 0.34, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawEnemySprites() {
  const sprites = [];
  for (const enemy of enemies) {
    if (!enemy.alive) {
      continue;
    }

    const dx = enemy.x - state.player.x;
    const dz = enemy.z - state.player.z;
    const dist = Math.hypot(dx, dz);
    if (dist <= 0.2) {
      continue;
    }

    const dirX = dx / dist;
    const dirZ = dz / dist;
    const wallHit = raycastWall(state.player.x, state.player.z, dirX, dirZ);
    if (wallHit.dist < dist - 0.8) {
      continue;
    }

    const bob = Math.sin(enemy.bob) * 0.04;
    const head = project(enemy.x, 2.45 + bob, enemy.z);
    const chest = project(enemy.x, 1.45 + bob, enemy.z);
    const feet = project(enemy.x, 0.0, enemy.z);
    if (!head.visible || !chest.visible || !feet.visible) {
      continue;
    }

    const fullHeight = Math.max(42, feet.y - head.y);
    sprites.push({
      enemy,
      x: chest.x,
      y: chest.y,
      headY: head.y,
      feetY: feet.y,
      depth: chest.depth,
      scale: clamp(fullHeight, 48, 260),
    });
  }

  sprites.sort((a, b) => b.depth - a.depth);
  for (const sprite of sprites) {
    drawHumanSprite(sprite);
  }
}

function drawHumanSprite(sprite) {
  const { enemy, x, y, headY, feetY, scale } = sprite;
  const bodyColor = enemy.flash > 0 ? "#ff8e73" : "#263b6d";
  const headColor = enemy.flash > 0 ? "#ffd2c6" : "#d2a989";
  const limbColor = enemy.flash > 0 ? "#f97a60" : "#1e3158";

  const bodyW = scale * 0.22;
  const bodyH = scale * 0.42;
  const shoulderY = headY + scale * 0.18;
  const torsoY = shoulderY;
  const headW = scale * 0.17;
  const headH = scale * 0.19;
  const armW = Math.max(5, scale * 0.055);
  const armH = scale * 0.28;
  const legW = Math.max(6, scale * 0.06);
  const legH = Math.max(16, feetY - (torsoY + bodyH * 0.5));
  const hipY = torsoY + bodyH * 0.44;

  ctx.strokeStyle = "rgba(0,0,0,0.25)";
  ctx.lineWidth = 1.5;

  // Body
  ctx.fillStyle = bodyColor;
  ctx.fillRect(x - bodyW / 2, torsoY, bodyW, bodyH);
  ctx.strokeRect(x - bodyW / 2, torsoY, bodyW, bodyH);

  // Head
  ctx.fillStyle = headColor;
  ctx.fillRect(x - headW / 2, headY - headH / 2, headW, headH);
  ctx.strokeRect(x - headW / 2, headY - headH / 2, headW, headH);

  // Arms
  ctx.fillStyle = limbColor;
  ctx.fillRect(x - bodyW / 2 - armW * 0.95, torsoY + bodyH * 0.02, armW, armH);
  ctx.fillRect(x + bodyW / 2 - armW * 0.05, torsoY + bodyH * 0.04, armW, armH);

  // Legs
  ctx.fillRect(x - legW - 2, hipY, legW, legH);
  ctx.fillRect(x + 2, hipY, legW, legH);

  // Feet
  ctx.fillRect(x - legW - 4, feetY - 4, legW + 4, 4);
  ctx.fillRect(x + 2, feetY - 4, legW + 4, 4);

  // Health bar
  const hpRatio = clamp(enemy.hp / 100, 0, 1);
  const barW = scale * 0.34;
  const barH = Math.max(4, scale * 0.04);
  const barX = x - barW / 2;
  const barY = headY - headH * 1.15;
  ctx.fillStyle = "rgba(30,34,40,0.75)";
  ctx.fillRect(barX, barY, barW, barH);
  ctx.fillStyle = "#72db7e";
  ctx.fillRect(barX, barY, barW * hpRatio, barH);
}

function drawBulletMarks() {
  const marks = [];
  for (const mark of state.bulletMarks) {
    const p = project(mark.x, mark.y, mark.z);
    if (!p.visible) {
      continue;
    }
    marks.push({
      x: p.x,
      y: p.y,
      r: clamp(90 / p.depth, 3, 12),
      a: clamp(mark.life / 14, 0.24, 0.95),
      depth: p.depth,
    });
  }
  marks.sort((a, b) => b.depth - a.depth);
  for (const mark of marks) {
    ctx.fillStyle = `rgba(18, 14, 12, ${mark.a})`;
    ctx.beginPath();
    ctx.arc(mark.x, mark.y, mark.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(238, 238, 238, ${mark.a * 0.45})`;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}

function drawImpactBursts() {
  for (const burst of state.impactBursts) {
    const p = project(burst.x, burst.y, burst.z);
    if (!p.visible) {
      continue;
    }
    const alpha = clamp(burst.life / 0.14, 0, 1);
    const r = clamp(120 / p.depth, 4, 18) * alpha;
    ctx.strokeStyle = `rgba(255, 220, 150, ${alpha * 0.95})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.x - r, p.y);
    ctx.lineTo(p.x + r, p.y);
    ctx.moveTo(p.x, p.y - r);
    ctx.lineTo(p.x, p.y + r);
    ctx.stroke();
  }
}

function drawShotTraces() {
  const sx = state.width / 2;
  const sy = state.height / 2;
  for (const trace of state.shotTraces) {
    const p = project(trace.x, trace.y, trace.z);
    if (!p.visible) {
      continue;
    }
    ctx.strokeStyle = `rgba(255, 232, 170, ${clamp(trace.life / 0.05, 0, 1)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
  }
}

function buildEnemyPolys(enemy, bob) {
  const bodyColor = enemy.flash > 0 ? "#ff8e73" : "#263b6d";
  const headColor = enemy.flash > 0 ? "#ffd2c6" : "#d2a989";
  return [
    ...buildBoxPolys(enemy.x, 0 + bob, enemy.z, 0.6, 0.9, 0.34, bodyColor),
    ...buildBoxPolys(enemy.x, 0.95 + bob, enemy.z, 0.32, 0.34, 0.28, headColor),
    ...buildBoxPolys(enemy.x - 0.12, 0 + bob, enemy.z, 0.14, 0.75, 0.14, bodyColor),
    ...buildBoxPolys(enemy.x + 0.12, 0 + bob, enemy.z, 0.14, 0.75, 0.14, bodyColor),
  ];
}

function buildBoxPolys(x, y, z, w, h, d, color, kind = "solid") {
  const hw = w / 2;
  const hd = d / 2;
  const bottom = y;
  const top = y + h;
  const verts = [
    project(x - hw, bottom, z - hd),
    project(x + hw, bottom, z - hd),
    project(x + hw, bottom, z + hd),
    project(x - hw, bottom, z + hd),
    project(x - hw, top, z - hd),
    project(x + hw, top, z - hd),
    project(x + hw, top, z + hd),
    project(x - hw, top, z + hd),
  ];

  const faces = [
    [0, 1, 5, 4, shade(color, -10)],
    [1, 2, 6, 5, shade(color, -24)],
    [2, 3, 7, 6, shade(color, -6)],
    [3, 0, 4, 7, shade(color, 10)],
    [4, 5, 6, 7, shade(color, 22)],
  ];

  const polys = [];
  for (const face of faces) {
    const points = [];
    let valid = true;
    let depth = 0;
    for (let i = 0; i < 4; i += 1) {
      const p = verts[face[i]];
      if (!p.visible) {
        valid = false;
        break;
      }
      points.push({ x: p.x, y: p.y });
      depth += p.depth;
    }
    if (valid) {
      let stroke = "";
      let lineWidth = 1;
      if (kind === "wall") {
        stroke = "rgba(205, 215, 232, 0.18)";
        lineWidth = 1.3;
      } else if (kind === "crate") {
        stroke = "rgba(24, 14, 10, 0.22)";
        lineWidth = 1.1;
      } else if (kind === "pillar") {
        stroke = "rgba(240, 240, 240, 0.06)";
      }
      polys.push({ points, depth: depth / 4, color: face[4], stroke, lineWidth });
    }
  }
  return polys;
}

function project(x, y, z) {
  const player = state.player;
  const dx = x - player.x;
  const dz = z - player.z;
  const sin = Math.sin(-player.angle);
  const cos = Math.cos(-player.angle);
  const rx = dx * cos - dz * sin;
  const rz = dx * sin + dz * cos;
  if (rz <= 0.2) {
    return { visible: false, depth: rz };
  }
  const screenX = state.width / 2 + (rx / rz) * state.focal;
  const vertical = (player.y - y) / rz;
  const screenY = state.height / 2 + vertical * state.focal + player.pitch * state.height;
  return { visible: true, x: screenX, y: screenY, depth: rz };
}

function shade(hex, amount) {
  const value = parseInt(hex.slice(1), 16);
  const r = clamp(((value >> 16) & 255) + amount, 0, 255);
  const g = clamp(((value >> 8) & 255) + amount, 0, 255);
  const b = clamp((value & 255) + amount, 0, 255);
  return `rgb(${r}, ${g}, ${b})`;
}

function drawWeapon(time) {
  const bob = Math.sin(time * 8) * 3;
  const baseX = state.width * 0.78 + bob * 0.4;
  const baseY = state.height * 0.87 + Math.abs(bob) * 0.8 - state.weaponKick * 12;

  const drawPoly = (points, fill) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i += 1) {
      ctx.lineTo(points[i][0], points[i][1]);
    }
    ctx.closePath();
    ctx.fill();
  };

  // Rear hand and sleeve.
  drawPoly(
    [
      [baseX + 20, baseY + 74],
      [baseX + 54, baseY + 46],
      [baseX + 84, baseY + 70],
      [baseX + 78, baseY + 130],
      [baseX + 32, baseY + 138],
      [baseX + 10, baseY + 106],
    ],
    "#8a6249"
  );
  drawPoly(
    [
      [baseX - 12, baseY + 116],
      [baseX + 30, baseY + 110],
      [baseX + 38, baseY + 156],
      [baseX - 8, baseY + 166],
      [baseX - 24, baseY + 140],
    ],
    "#232a33"
  );

  // Grip and backstrap.
  drawPoly(
    [
      [baseX + 44, baseY + 30],
      [baseX + 74, baseY + 22],
      [baseX + 96, baseY + 126],
      [baseX + 58, baseY + 136],
    ],
    "#1d232b"
  );
  drawPoly(
    [
      [baseX + 36, baseY + 28],
      [baseX + 48, baseY + 24],
      [baseX + 60, baseY + 136],
      [baseX + 46, baseY + 140],
      [baseX + 28, baseY + 48],
    ],
    "#10151c"
  );

  // Trigger guard.
  ctx.strokeStyle = "#37414d";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(baseX + 78, baseY + 38);
  ctx.quadraticCurveTo(baseX + 102, baseY + 38, baseX + 110, baseY + 64);
  ctx.quadraticCurveTo(baseX + 92, baseY + 76, baseX + 70, baseY + 58);
  ctx.stroke();

  // Frame above the hand.
  drawPoly(
    [
      [baseX + 34, baseY + 22],
      [baseX + 74, baseY + 2],
      [baseX + 118, baseY - 18],
      [baseX + 140, baseY - 28],
      [baseX + 132, baseY - 10],
      [baseX + 104, baseY + 12],
      [baseX + 76, baseY + 28],
      [baseX + 46, baseY + 34],
      [baseX + 28, baseY + 30],
    ],
    "#1c232d"
  );

  // Main slide: angled toward screen center, so the muzzle points forward instead of sideways.
  drawPoly(
    [
      [baseX + 46, baseY + 8],
      [baseX + 88, baseY - 8],
      [baseX + 128, baseY - 28],
      [baseX + 158, baseY - 54],
      [baseX + 184, baseY - 82],
      [baseX + 206, baseY - 118],
      [baseX + 218, baseY - 152],
      [baseX + 230, baseY - 184],
      [baseX + 248, baseY - 202],
      [baseX + 266, baseY - 190],
      [baseX + 250, baseY - 160],
      [baseX + 232, baseY - 126],
      [baseX + 214, baseY - 96],
      [baseX + 190, baseY - 68],
      [baseX + 160, baseY - 38],
      [baseX + 124, baseY - 12],
      [baseX + 82, baseY + 12],
      [baseX + 50, baseY + 22],
    ],
    "#303846"
  );

  // Top plane of the slide for depth.
  drawPoly(
    [
      [baseX + 60, baseY + 2],
      [baseX + 96, baseY - 12],
      [baseX + 136, baseY - 32],
      [baseX + 166, baseY - 56],
      [baseX + 190, baseY - 84],
      [baseX + 210, baseY - 118],
      [baseX + 222, baseY - 150],
      [baseX + 236, baseY - 178],
      [baseX + 248, baseY - 186],
      [baseX + 232, baseY - 154],
      [baseX + 216, baseY - 122],
      [baseX + 194, baseY - 92],
      [baseX + 170, baseY - 64],
      [baseX + 140, baseY - 40],
      [baseX + 100, baseY - 18],
      [baseX + 64, baseY - 4],
    ],
    "#4d5663"
  );

  // Dust cover / underbarrel.
  drawPoly(
    [
      [baseX + 88, baseY + 16],
      [baseX + 118, baseY + 6],
      [baseX + 144, baseY - 8],
      [baseX + 138, baseY + 10],
      [baseX + 118, baseY + 24],
      [baseX + 94, baseY + 30],
    ],
    "#1f2630"
  );

  // Front muzzle block, visibly facing forward.
  drawPoly(
    [
      [baseX + 248, baseY - 206],
      [baseX + 272, baseY - 208],
      [baseX + 278, baseY - 186],
      [baseX + 258, baseY - 178],
    ],
    "#151a22"
  );

  // Rear serrations and ejection port.
  ctx.strokeStyle = "rgba(15,18,24,0.45)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(baseX + 78, baseY + 2);
  ctx.lineTo(baseX + 88, baseY + 18);
  ctx.moveTo(baseX + 90, baseY - 4);
  ctx.lineTo(baseX + 100, baseY + 12);
  ctx.moveTo(baseX + 102, baseY - 10);
  ctx.lineTo(baseX + 112, baseY + 6);
  ctx.stroke();
  drawPoly(
    [
      [baseX + 138, baseY - 32],
      [baseX + 164, baseY - 46],
      [baseX + 170, baseY - 30],
      [baseX + 144, baseY - 18],
    ],
    "#121820"
  );

  // Sights.
  drawPoly(
    [
      [baseX + 88, baseY - 12],
      [baseX + 100, baseY - 18],
      [baseX + 106, baseY - 4],
      [baseX + 94, baseY + 2],
    ],
    "#0d1116"
  );
  drawPoly(
    [
      [baseX + 228, baseY - 150],
      [baseX + 238, baseY - 160],
      [baseX + 244, baseY - 148],
      [baseX + 234, baseY - 140],
    ],
    "#0d1116"
  );

  // Slide highlight.
  ctx.strokeStyle = "rgba(255,255,255,0.16)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(baseX + 70, baseY + 2);
  ctx.lineTo(baseX + 236, baseY - 168);
  ctx.stroke();

  // Trigger.
  ctx.strokeStyle = "#4f5966";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(baseX + 88, baseY + 48);
  ctx.lineTo(baseX + 84, baseY + 62);
  ctx.stroke();

  // Thumb/palm overlap to sell the hold.
  drawPoly(
    [
      [baseX + 30, baseY + 52],
      [baseX + 52, baseY + 42],
      [baseX + 72, baseY + 64],
      [baseX + 64, baseY + 108],
      [baseX + 30, baseY + 96],
    ],
    "#946b50"
  );

  // Muzzle opening.
  ctx.fillStyle = "#050608";
  ctx.beginPath();
  ctx.ellipse(baseX + 261, baseY - 194, 6, 5, -0.35, 0, Math.PI * 2);
  ctx.fill();

  if (state.weaponKick > 0.08) {
    const alpha = state.weaponKick * 0.95;
    drawPoly(
      [
        [baseX + 270, baseY - 214],
        [baseX + 304, baseY - 228],
        [baseX + 288, baseY - 198],
        [baseX + 310, baseY - 188],
        [baseX + 274, baseY - 182],
      ],
      `rgba(255, 210, 120, ${alpha})`
    );
  }
}
