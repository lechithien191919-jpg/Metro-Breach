import * as THREE from 'three';

export function buildCityWorld(scene) {
  scene.background = new THREE.Color(0x87ceeb);
  scene.fog = new THREE.Fog(0x9bd3f5, 28, 120);

  scene.add(new THREE.HemisphereLight(0xffffff, 0x475569, 1.15));

  const sun = new THREE.DirectionalLight(0xfff3d1, 2.0);
  sun.position.set(30, 50, 22);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  const d = 45;
  sun.shadow.camera.left = -d;
  sun.shadow.camera.right = d;
  sun.shadow.camera.top = d;
  sun.shadow.camera.bottom = -d;
  scene.add(sun);

  const colliders = [];

  // Mặt đường nhựa
  const road = new THREE.Mesh(
    new THREE.PlaneGeometry(140, 140),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.9 })
  );
  road.rotation.x = -Math.PI / 2;
  road.receiveShadow = true;
  scene.add(road);

  // Vạch kẻ đường
  const stripeGeo = new THREE.BoxGeometry(0.4, 0.04, 5);
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc });
  for (let z = -50; z <= 50; z += 10) {
    const stripe = new THREE.Mesh(stripeGeo, stripeMat);
    stripe.position.set(0, 0.02, z);
    scene.add(stripe);
  }

  // Các tòa nhà bao quanh
  const buildingColors = [0x94a3b8, 0x64748b, 0x78716c, 0x475569];
  const buildingSpots = [
    [-26, -24, 14, 24, 14], [0, -28, 18, 30, 14], [26, -24, 14, 22, 14],
    [-28, 2, 14, 20, 14], [28, 2, 14, 26, 14], [-26, 26, 14, 18, 14], [26, 26, 14, 20, 14],
  ];
  buildingSpots.forEach(([x, z, w, h, dep], i) => {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, dep),
      new THREE.MeshStandardMaterial({ color: buildingColors[i % buildingColors.length], roughness: 0.8 })
    );
    mesh.position.set(x, h / 2, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    colliders.push(new THREE.Box3().setFromObject(mesh));
  });

  // Rào chắn / thùng chắn để núp bắn
  const coverSpots = [
    [-5, 7, 3.2, 1.2, 0.9], [5, 7, 3.2, 1.2, 0.9],
    [-9, -6, 2.4, 1.3, 1.2], [0, -10, 4.0, 1.2, 1.0], [9, -6, 2.4, 1.3, 1.2],
  ];
  const coverMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.7 });
  coverSpots.forEach(([x, z, w, h, dep]) => {
    const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, dep), coverMat);
    box.position.set(x, h / 2, z);
    box.castShadow = true;
    box.receiveShadow = true;
    scene.add(box);
    colliders.push(new THREE.Box3().setFromObject(box));
  });

  return { colliders };
}
