// Lighting: three different light types, with soft shadows from the sun.
import * as THREE from 'three';

export function createLights(scene) {
  // 1) AmbientLight: gentle fill so nothing is ever too dark or scary.
  const ambient = new THREE.AmbientLight(0xffffff, 1.15);
  scene.add(ambient);

  // 2) DirectionalLight: the sun. It casts the shadows.
  const sun = new THREE.DirectionalLight(0xfff4d6, 2.4);
  sun.position.set(-26, 42, 24);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -48;
  sun.shadow.camera.right = 48;
  sun.shadow.camera.top = 48;
  sun.shadow.camera.bottom = -48;
  sun.shadow.camera.near = 5;
  sun.shadow.camera.far = 140;
  sun.shadow.bias = -0.0004;
  sun.shadow.radius = 3;
  scene.add(sun);

  // 3) SpotLight: a warm "stage light" that follows the level being played.
  const spot = new THREE.SpotLight(0xfff0c8, 0, 40, 0.65, 0.8, 1.2);
  spot.position.set(0, 16, 12);
  scene.add(spot, spot.target);

  return { ambient, sun, spot };
}
