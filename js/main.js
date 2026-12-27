window.addEventListener('error', (e) => {
  const box = document.createElement('pre');
  box.style.cssText = 'position:fixed;inset:12px;z-index:9999;background:rgba(0,0,0,.85);color:#f87171;padding:12px;border-radius:8px;overflow:auto;font-size:12px;';
  box.textContent = `ERR: ${e.message}\n${e.filename}:${e.lineno}`;
  document.body.appendChild(box);
});
window.addEventListener('unhandledrejection', (e) => {
  console.error('Promise err:', e.reason);
});
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { buildCityWorld } from './world.js';
import { SoundEngine } from './audio.js';
import { WeaponSystem } from './weapons.js';
import { Controls } from './controls.js';
import { createCharacter } from './entities.js';
import { AIController } from './ai.js';

// 1. Khởi tạo Scene, Camera, Renderer
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, 0.1, 300);
camera.position.set(0, 1.7, 14);
scene.add(camera);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);

// 2. Xây thành phố & lấy danh sách collider
const { colliders } = buildCityWorld(scene);

// 3. Hệ thống âm thanh, vũ khí, AI
const sound = new SoundEngine();
const weapons = new WeaponSystem(camera, sound);
const ai = new AIController(scene, sound);

// 4. Trạng thái người chơi & HUD
const player = {
  hp: 100,
  armor: 100,
  speed: 7.2,
  radius: 0.45,
};

const hudWave = document.getElementById('wave-info');
const hudScore = document.getElementById('score-info');
const hudHp = document.getElementById('hp-text');
const hudAmmo = document.getElementById('ammo-text');

function updateHUD() {
  if (hudWave) hudWave.textContent = `WAVE ${ai.wave}`;
  if (hudScore) hudScore.textContent = `SCORE: ${ai.score}`;
  if (hudHp) hudHp.textContent = `HP: ${Math.max(0, Math.round(player.hp))} | ARMOR: ${Math.max(0, Math.round(player.armor))}`;
  if (hudAmmo) {
    const ammo = weapons.ammo[weapons.currentKey];
    const maxMag = weapons.spec.magSize;
    hudAmmo.textContent = weapons.reloading
      ? `${weapons.spec.name}: Đang nạp...`
      : `${weapons.spec.name}: ${ammo}/${maxMag}`;
  }
}

// 5. Xử lý bắn súng trúng khủng bố
function handleShotHit(raycaster, baseDamage) {
  const alive = ai.enemies.filter((e) => !e.dead);
  const targets = alive.map((e) => e.char.model);
  const hits = raycaster.intersectObjects(targets, true);
  if (!hits.length) return;

  const hit = hits[0];
  const enemy = alive.find((e) => {
    let curr = hit.object;
    while (curr) {
      if (curr === e.char.model) return true;
      curr = curr.parent;
    }
    return false;
  });
  if (!enemy) return;

  const isHeadshot = hit.point.y > enemy.char.model.position.y + 1.35;
  const dmg = isHeadshot ? baseDamage * 2 : baseDamage;
  enemy.hp -= dmg;
  sound.hit(isHeadshot);

  if (enemy.hp <= 0 && !enemy.dead) {
    ai._killEnemy(enemy, CONFIG.dropChance);
  }
}

// 6. Điều khiển PC + Mobile
const controls = new Controls(
  camera,
  (isFiring) => {
    if (isFiring) weapons.tryFire(handleShotHit);
  },
  (isADS) => weapons.setADS(isADS),
  () => weapons.reload(),
  () => weapons.swap()
);

// 7. Đồng đội & Wave đầu tiên
const squad = [];
async function initEntities() {
  const tints = [0x93c5fd, 0x67e8f9];
  const offsets = [-3, 3];

  for (let i = 0; i < CONFIG.squadNames.length; i++) {
    try {
      const npc = await createCharacter({
        url: CONFIG.models.police,
        name: CONFIG.squadNames[i],
        tintHex: tints[i],
        position: new THREE.Vector3(offsets[i], 0, 10),
        scene,
      });
      squad.push(npc);
    } catch (err) {
      console.warn('Không load được model cảnh sát:', err);
    }
  }

  // Nếu chưa có model khủng bố riêng thì tạm dùng model cảnh sát đổi màu đỏ nhạt để test game chạy ngay
  const enemyUrl = CONFIG.models.terrorist;
  try {
    await ai.spawnWave(4, createCharacter, enemyUrl);
  } catch {
    console.warn('Chưa có model terrorist, dùng tạm model police đổi màu đỏ.');
    await ai.spawnWave(4, createCharacter, CONFIG.models.police);
  }
}
initEntities();

// 8. Kiểm tra va chạm tường / rào chắn
function isBlocked(nextPos) {
  const playerBox = new THREE.Box3(
    new THREE.Vector3(nextPos.x - player.radius, 0.1, nextPos.z - player.radius),
    new THREE.Vector3(nextPos.x + player.radius, 1.8, nextPos.z + player.radius)
  );
  return colliders.some((box) => box.intersectsBox(playerBox));
}

// 9. Xử lý khi bị trúng đạn & nhặt đồ
function onPlayerHit(dmg) {
  if (player.armor > 0) {
    const absorbed = Math.min(player.armor, dmg * 0.65);
    player.armor -= absorbed;
    player.hp -= dmg - absorbed;
  } else {
    player.hp -= dmg;
  }

  if (player.hp <= 0) {
    player.hp = 100;
    player.armor = 100;
    ai.wave = 1;
    ai.score = 0;
    camera.position.set(0, 1.7, 14);
  }
}

function onPlayerPickup(type) {
  if (type === 'hp') player.hp = Math.min(100, player.hp + 35);
  else player.armor = Math.min(100, player.armor + 40);
  sound.hit(false);
}

// 10. Vòng lặp game chính
const clock = new THREE.Clock();
const forward = new THREE.Vector3();
const right = new THREE.Vector3();
const moveDelta = new THREE.Vector3();
const pitchRef = { value: 0 };

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);

  // Di chuyển theo hướng camera
  const input = controls.getMoveInput();
  if (input.x !== 0 || input.z !== 0) {
    forward.set(-Math.sin(controls.yaw), 0, -Math.cos(controls.yaw)).normalize();
    right.set(Math.cos(controls.yaw), 0, -Math.sin(controls.yaw)).normalize();
    moveDelta.set(0, 0, 0)
      .addScaledVector(forward, -input.z)
      .addScaledVector(right, input.x)
      .normalize()
      .multiplyScalar(player.speed * dt);

    const nextPos = camera.position.clone().add(moveDelta);
    if (!isBlocked(nextPos)) {
      camera.position.x = THREE.MathUtils.clamp(nextPos.x, -45, 45);
      camera.position.z = THREE.MathUtils.clamp(nextPos.z, -45, 45);
    }
  }

  // Bắn liên thanh khi giữ nút
  if (controls.firing) {
    weapons.tryFire(handleShotHit);
  }

  // Áp dụng độ giật súng lên góc nhìn
  pitchRef.value = controls.pitch;
  weapons.update(dt, pitchRef);
  controls.pitch = pitchRef.value;
  controls.applyCameraRotation();

  // Cập nhật AI đồng đội & khủng bố
  ai.update(
    dt,
    camera.position,
    squad,
    onPlayerHit,
    onPlayerPickup,
    createCharacter,
    CONFIG.models.terrorist,
    CONFIG.dropChance
  );

  updateHUD();
  renderer.render(scene, camera);
}
animate();

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
