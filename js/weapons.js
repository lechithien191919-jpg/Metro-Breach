import * as THREE from 'three';
import { CONFIG } from './config.js';

export class WeaponSystem {
  constructor(camera, sound) {
    this.camera = camera;
    this.sound = sound;
    this.currentKey = 'ak47';
    this.ads = false;
    this.reloading = false;
    this.reloadTimer = 0;
    this.fireCooldown = 0;
    this.recoilOffset = 0;

    this.ammo = {
      ak47: CONFIG.weapons.ak47.magSize,
      pistol: CONFIG.weapons.pistol.magSize,
    };

    this.group = new THREE.Group();
    this.camera.add(this.group);

    this.akMesh = this._buildGun(0x1e293b, 0x92400e, 1.05);
    this.pistolMesh = this._buildGun(0x334155, 0x0f172a, 0.65);
    this.pistolMesh.visible = false;

    this.muzzle = new THREE.PointLight(0xffb703, 0, 6);
    this.muzzle.position.set(0, 0.06, -0.95);
    this.group.add(this.muzzle);
  }

  _buildGun(bodyColor, gripColor, lengthScale) {
    const g = new THREE.Group();
    const receiver = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.11, 0.45 * lengthScale),
      new THREE.MeshStandardMaterial({ color: bodyColor, metalness: 0.6, roughness: 0.35 })
    );
    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, 0.42 * lengthScale, 8),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.8, roughness: 0.25 })
    );
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.03, -0.36 * lengthScale);

    const stock = new THREE.Mesh(
      new THREE.BoxGeometry(0.07, 0.1, 0.24 * lengthScale),
      new THREE.MeshStandardMaterial({ color: gripColor, roughness: 0.75 })
    );
    stock.position.set(0, -0.02, 0.3 * lengthScale);

    g.add(receiver, barrel, stock);
    this.group.add(g);
    return g;
  }

  get spec() {
    return CONFIG.weapons[this.currentKey];
  }

  swap() {
    if (this.reloading) return;
    this.currentKey = this.currentKey === 'ak47' ? 'pistol' : 'ak47';
    this.akMesh.visible = this.currentKey === 'ak47';
    this.pistolMesh.visible = this.currentKey === 'pistol';
  }

  setADS(active) {
    this.ads = active;
  }

  reload() {
    const maxMag = this.spec.magSize;
    if (this.reloading || this.ammo[this.currentKey] >= maxMag) return;
    this.reloading = true;
    this.reloadTimer = 1.25;
    this.sound.reload();
  }

  tryFire(onHit) {
    if (this.reloading || this.fireCooldown > 0) return false;
    if (this.ammo[this.currentKey] <= 0) {
      this.reload();
      return false;
    }

    this.ammo[this.currentKey] -= 1;
    this.fireCooldown = this.spec.fireRate;
    this.recoilOffset = this.currentKey === 'ak47' ? 0.11 : 0.065;
    this.muzzle.intensity = 6;
    this.sound.shot(this.currentKey === 'ak47');

    // Raycast bắn theo tâm màn hình
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(new THREE.Vector2(0, 0), this.camera);
    if (onHit) onHit(raycaster, this.spec.damage);
    return true;
  }

  update(dt, pitchRef) {
    this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    this.recoilOffset = Math.max(0, this.recoilOffset - dt * 0.65);
    this.muzzle.intensity = Math.max(0, this.muzzle.intensity - dt * 55);

    if (this.reloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        this.ammo[this.currentKey] = this.spec.magSize;
        this.reloading = false;
      }
    }

    // Hất nhẹ tâm ngắm lên khi bắn
    if (pitchRef && this.recoilOffset > 0.02) {
      pitchRef.value = Math.min(1.2, pitchRef.value + this.spec.recoilPitch * dt * 14);
    }

    // Vị trí ADS vs hip-fire
    const targetPos = this.ads
      ? new THREE.Vector3(0, -0.14, -0.36)
      : new THREE.Vector3(0.28, -0.26, -0.52 + this.recoilOffset);

    this.group.position.lerp(targetPos, Math.min(1, dt * 16));
    this.group.rotation.x = THREE.MathUtils.lerp(
      this.group.rotation.x,
      (this.reloading ? -0.45 : 0.04) + this.recoilOffset * 1.4,
      Math.min(1, dt * 16)
    );

    const targetFov = this.ads ? 54 : 75;
    if (Math.abs(this.camera.fov - targetFov) > 0.1) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, Math.min(1, dt * 14));
      this.camera.updateProjectionMatrix();
    }
  }
}
