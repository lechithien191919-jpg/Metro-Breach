import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const loader = new GLTFLoader();
const cache = new Map();

function loadTemplate(url) {
  if (cache.has(url)) return cache.get(url);
  const promise = new Promise((resolve, reject) => {
    loader.load(url, resolve, undefined, reject);
  });
  cache.set(url, promise);
  return promise;
}

export async function createCharacter({ url, name, tintHex, position, scene }) {
  const gltf = await loadTemplate(url);
  const model = gltf.scene.clone(true);
  model.name = name;
  model.position.copy(position);

  const parts = { arms: [], legs: [], head: null, gun: null };
  model.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
      obj.material = obj.material.clone();
      if (tintHex) obj.material.color.multiply(new THREE.Color(tintHex));
    }
    const n = obj.name.toLowerCase();
    if (n.includes('arm') || n.includes('hand')) parts.arms.push(obj);
    else if (n.includes('leg') || n.includes('foot')) parts.legs.push(obj);
    else if (n.includes('head')) parts.head = obj;
    else if (n.includes('gun') || n.includes('weapon')) parts.gun = obj;
  });

  scene.add(model);

  const mixer = gltf.animations?.length ? new THREE.AnimationMixer(model) : null;
  const actions = {};
  if (mixer) {
    gltf.animations.forEach((clip) => {
      actions[clip.name.toLowerCase()] = mixer.clipAction(clip);
    });
  }

  let mode = 'idle';
  let phase = 0;
  let recoil = 0;

  return {
    model,
    setMode(next) {
      if (mode === next) return;
      mode = next;
      if (!mixer) return;
      const key = Object.keys(actions).find((k) => k.includes(next));
      if (key) {
        Object.values(actions).forEach((a) => a.fadeOut(0.12));
        actions[key].reset().fadeIn(0.12).play();
      }
    },
    shoot() {
      recoil = 1;
      if (parts.gun) parts.gun.position.z += 0.08;
    },
    update(dt, speed = 0) {
      if (mixer) return mixer.update(dt);
      recoil = Math.max(0, recoil - dt * 6);
      const moving = speed > 0.2 && mode !== 'dead';
      phase += dt * (moving ? 10 : 2.2);

      if (mode === 'dead') {
        model.rotation.x = THREE.MathUtils.lerp(model.rotation.x, -Math.PI / 2.2, dt * 8);
        return;
      }
      parts.legs.forEach((leg, i) => {
        leg.rotation.x = moving ? Math.sin(phase) * 0.55 * (i % 2 ? -1 : 1) : 0;
      });
      parts.arms.forEach((arm, i) => {
        arm.rotation.x = moving ? -Math.sin(phase) * 0.3 * (i % 2 ? -1 : 1) : -0.2;
      });
      if (parts.gun) {
        parts.gun.position.z = THREE.MathUtils.lerp(parts.gun.position.z, -recoil * 0.12, dt * 18);
      }
    },
  };
}
