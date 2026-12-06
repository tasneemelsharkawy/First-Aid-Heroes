// The child's own hero: look options, saving and building the 3D character.
import { makeKid } from './characters.js';

export const OPTIONS = {
  skin: [0, 1, 2, 3],
  hair: [0, 1, 2, 3],
  hairStyle: [0, 1, 3],
  shirt: [0, 1, 2, 3, 4],
  bottom: [0x6a7bd9, 0xff9bb8, 0x3ed07a, 0x2b2340, 0xffb347],
  outfit: [null, 'coat'],
  hat: [null, 'cap'],
  cape: [false, true],
  scrubColor: [0x3aa8a0, 0x4a89d6, 0x7bb86f, 0xb46eb5, 0xff8a5c],
  dream: ['Doctor', 'Nurse', 'Paramedic'],
};

export const look = { girl: false, skin: 0, hair: 1, hairStyle: 0, shirt: 1, bottom: 0, outfit: null, hat: null, cape: false, scrubColor: 0, dream: 0, name: 'Hero' };

try { // remember the hero between visits (optional)
  const saved = JSON.parse(localStorage.getItem('fah-hero') || 'null');
  if (saved) Object.assign(look, saved);
} catch (e) { /* ignore */ }

export function saveLook() { try { localStorage.setItem('fah-hero', JSON.stringify(look)); } catch (e) { /* ignore */ } }

/** Builds the hero from the current look. */
export function buildHero() {
  return makeKid({
    girl: look.girl, skin: look.skin, hair: look.hair, hairStyle: look.hairStyle, shirt: look.shirt,
    bottom: OPTIONS.bottom[look.bottom], outfit: look.outfit, hat: look.hat, cape: look.cape, scrubColor: OPTIONS.scrubColor[look.scrubColor],
  });
}

export const dreamJob = () => OPTIONS.dream[look.dream] || 'Doctor';
