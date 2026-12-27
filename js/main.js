import * as THREE from 'three';
import { CONFIG } from './config.js';
import { createCharacter } from './entities.js';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87ceeb);

const camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, 0.1, 300);
camera.position.set(0, 1.7, 12);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xffffff, 0x475569, 1.1));
const sun = new THREE.DirectionalLight(0xfff4d6, 1.8);
sun.position.set(25, 45, 20);
sun.castShadow = true;
scene.add(sun);

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(140, 140),
  new THREE.MeshStandardMaterial({ color: 0x334155 })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

const squad = [];
async function initSquad() {
  const tints = [0x93c5fd, 0x67e8f9];
  const offsets = [-3, 3];
  for (let i = 0; i < CONFIG.squadNames.length; i++) {
    const npc = await createCharacter({
      url: CONFIG.models.police,
      name: CONFIG.squadNames[i],
      tintHex: tints[i],
      position: new THREE.Vector3(offsets[i], 0, 4),
      scene,
    });
    squad.push(npc);
  }
}
initSquad();

const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const dt = clock.getDelta();
  squad.forEach((npc) => npc.update(dt, 0));
  renderer.render(scene, camera);
}
animate();

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
