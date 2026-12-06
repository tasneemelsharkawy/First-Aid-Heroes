// Small helpers so the four Three.js material families are used consistently:
//  Lambert  -> soft matte look (characters, buildings, trees)
//  Phong    -> shiny props (soap, bandage, kettle)
//  Standard -> physically based surfaces (ground, tray, water)
//  Basic    -> unlit details (eyes, stars, sun)
import * as THREE from 'three';

export const lambert = (color, opts = {}) => new THREE.MeshLambertMaterial({ color, ...opts });
export const phong = (color, opts = {}) =>
  new THREE.MeshPhongMaterial({ color, shininess: 70, specular: 0x555555, ...opts });
export const standard = (color, opts = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, ...opts });
export const basic = (color, opts = {}) => new THREE.MeshBasicMaterial({ color, ...opts });

/** Creates a mesh at a position that casts and receives shadows. */
export function mesh(geometry, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

/** Turns shadows on (or off) for a whole object tree. */
export function shadowAll(obj, cast = true, receive = true) {
  obj.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = cast;
      o.receiveShadow = receive;
    }
  });
}
