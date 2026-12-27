import * as THREE from 'three';

export class AIController {
  constructor(scene, sound) {
    this.scene = scene;
    this.sound = sound;
    this.enemies = [];
    this.pickups = [];
    this.wave = 1;
    this.score = 0;
  }

  spawnWave(count, createCharFn, zombieUrl) {
    const spawns = [
      new THREE.Vector3(-12, 0, -20),
      new THREE.Vector3(0, 0, -24),
      new THREE.Vector3(12, 0, -20),
      new THREE.Vector3(-16, 0, -8),
      new THREE.Vector3(16, 0, -8),
    ];

    const tasks = [];
    for (let i = 0; i < count; i++) {
      const pos = spawns[i % spawns.length]
        .clone()
        .add(new THREE.Vector3((Math.random() - 0.5) * 4, 0, (Math.random() - 0.5) * 4));
      tasks.push(
        createCharFn({
          url: zombieUrl,
          name: `Zombie_${this.wave}_${i + 1}`,
          tintHex: 0xdcfce7,
          position: pos,
          scene: this.scene,
        }).then((char) => {
          this.enemies.push({
            char,
            hp: 95 + (this.wave - 1) * 18,
            dead: false,
            attackCooldown: 0.8 + Math.random() * 0.8,
          });
        })
      );
    }
    return Promise.all(tasks);
  }

  spawnPickup(pos) {
    const isHeal = Math.random() < 0.65;
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.7, 0.45, 0.7),
      new THREE.MeshStandardMaterial({
        color: isHeal ? 0x22c55e : 0x3b82f6,
        emissive: isHeal ? 0x14532d : 0x1e3a8a,
      })
    );
    mesh.position.set(pos.x, 0.35, pos.z);
    this.scene.add(mesh);
    this.pickups.push({ mesh, type: isHeal ? 'hp' : 'armor' });
  }

  update(dt, playerPos, squad, onPlayerHit, onPlayerPickup, createCharFn, zombieUrl, dropChance) {
    // 2 đồng đội bám theo & bắn Zombie gần nhất
    squad.forEach((npc, idx) => {
      const anchor = playerPos.clone().add(new THREE.Vector3(idx === 0 ? -3.2 : 3.2, -1.7, -2.5));
      const toAnchor = anchor.clone().sub(npc.model.position);
      toAnchor.y = 0;
      const dist = toAnchor.length();
      if (dist > 1.2) {
        toAnchor.normalize();
        npc.model.position.addScaledVector(toAnchor, Math.min(dist, 5.4 * dt));
        npc.setMode('run');
      } else {
        npc.setMode('idle');
      }

      const target = this.enemies.find((e) => !e.dead);
      if (target) {
        npc.model.lookAt(target.char.model.position.x, npc.model.position.y, target.char.model.position.z);
        npc.shootCooldown = (npc.shootCooldown || 0.7) - dt;
        if (npc.shootCooldown <= 0) {
          npc.shootCooldown = 0.65 + Math.random() * 0.35;
          npc.shoot();
          target.hp -= 16;
          if (target.hp <= 0 && !target.dead) {
            this._killZombie(target, dropChance);
          }
        }
      }
      npc.update(dt, dist > 1.2 ? 4.2 : 0);
    });

    // Zombie lao tới cào/đánh cận chiến
    for (const z of this.enemies) {
      if (z.dead) continue;
      const toPlayer = new THREE.Vector3(playerPos.x, 0, playerPos.z).sub(
        new THREE.Vector3(z.char.model.position.x, 0, z.char.model.position.z)
      );
      const dist = toPlayer.length();
      z.char.model.lookAt(playerPos.x, z.char.model.position.y, playerPos.z);

      if (dist > 1.8) {
        toPlayer.normalize();
        const speed = 2.9 + Math.min(2.2, this.wave * 0.18);
        z.char.model.position.addScaledVector(toPlayer, speed * dt);
        z.char.model.rotation.z = Math.sin(performance.now() * 0.008) * 0.08; // lảo đảo kiểu zombie
        z.char.setMode('run');
        z.char.update(dt, speed);
      } else {
        z.char.setMode('idle');
        z.char.update(dt, 0);
        z.attackCooldown -= dt;
        if (z.attackCooldown <= 0) {
          z.attackCooldown = Math.max(0.55, 1.25 - this.wave * 0.06);
          z.char.shoot();
          onPlayerHit(10 + Math.min(12, this.wave * 2));
        }
      }
    }

    // Nhặt hòm máu/giáp
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      p.mesh.rotation.y += dt * 2.2;
      const d = p.mesh.position.distanceTo(new THREE.Vector3(playerPos.x, 0.35, playerPos.z));
      if (d < 2.2) {
        onPlayerPickup(p.type);
        this.scene.remove(p.mesh);
        this.pickups.splice(i, 1);
      }
    }

    // Hết wave -> qua wave mới
    if (this.enemies.length > 0 && this.enemies.every((e) => e.dead)) {
      this.enemies.forEach((e) => this.scene.remove(e.char.model));
      this.enemies = [];
      this.wave += 1;
      this.spawnWave(4 + this.wave * 2, createCharFn, zombieUrl).catch(() => {});
    }
  }

  _killZombie(enemy, dropChance) {
    enemy.dead = true;
    enemy.char.setMode('dead');
    this.score += 100;
    this.sound.hit(true);
    if (Math.random() < dropChance) {
      this.spawnPickup(enemy.char.model.position);
    }
  }
}
