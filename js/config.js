export const CONFIG = {
  squadNames: ['Đội Trưởng Hùng', 'Cảnh Sát Minh'],
  weapons: {
    ak47: { name: 'AK-47', magSize: 30, fireRate: 0.11, recoilPitch: 0.025, damage: 34 },
    pistol: { name: 'Pistol', magSize: 15, fireRate: 0.22, recoilPitch: 0.015, damage: 26 },
  },
  models: {
    police: './assets/models/police/scene.gltf',
    terrorist: './assets/models/terrorist/scene.gltf',
  },
  dropChance: 0.35,
};
