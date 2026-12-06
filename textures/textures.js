// External image textures (PNG files in /assets/textures).
import * as THREE from 'three';
import grassUrl from './grass.png';
import woodUrl from './wood.png';
import brickUrl from './brick.png';
import pathUrl from './path.png';

const loader = new THREE.TextureLoader();

function load(url, repeatX, repeatY) {
  const t = loader.load(url);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeatX, repeatY);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export const TEX = {
  grass: (x = 1, y = 1) => load(grassUrl, x, y),
  wood: (x = 1, y = 1) => load(woodUrl, x, y),
  brick: (x = 1, y = 1) => load(brickUrl, x, y),
  path: (x = 1, y = 1) => load(pathUrl, x, y),
};
