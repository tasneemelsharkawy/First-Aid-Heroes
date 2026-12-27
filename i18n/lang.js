// The language of the whole game (English or Egyptian Arabic).
//   tr('Play')                              the text in the chosen language; without a translation the English stays
//   tr('Step {n} of {total}', { n: 1, total: 4 })   with values filled in
//   fill('{name} fell', 'Bakkar', false)    texts about a person. English: {he} {his} {him}; Arabic: {وقع|وقعت} = boy|girl
// The Arabic words are in ar.json: "English text": "Arabic text".
import AR from './ar.json';

export const lang = { ar: false };
const listeners = [];

export function tr(text, values) {
  let out = (lang.ar && AR[text]) || text;
  if (values) for (const k in values) out = out.replaceAll(`{${k}}`, values[k]);
  return out;
}

export function fill(text, name, girl) {
  const w = { name: tr(name), he: girl ? 'she' : 'he', He: girl ? 'She' : 'He', his: girl ? 'her' : 'his', His: girl ? 'Her' : 'His', him: girl ? 'her' : 'him' };
  return tr(text).replace(/\{([^{}|]*)\|([^{}|]*)\}/g, (all, boy, her) => (girl ? her : boy)).replace(/\{(\w+)\}/g, (all, k) => w[k] ?? all);
}

/** fn(isArabic) runs now and after every change of language. */
export function onLang(fn) { listeners.push(fn); fn(lang.ar); }

export function setLang(isArabic) {
  lang.ar = isArabic;
  try { localStorage.setItem('fah-lang', isArabic ? 'ar' : 'en'); } catch (e) { /* ignore */ }
  listeners.forEach((fn) => fn(isArabic));
}

/** The two buttons "English | عربي". after() draws the screen again. */
export function langButtons(after) {
  const box = document.createElement('div'); box.className = 'story-lang'; box.dir = 'ltr';
  for (const [name, isAr] of [['English', false], ['عربي', true]]) {
    const b = document.createElement('button'); b.textContent = name; b.lang = isAr ? 'ar' : 'en';
    b.className = lang.ar === isAr ? 'on' : ''; b.setAttribute('aria-pressed', lang.ar === isAr);
    b.onclick = () => { if (lang.ar !== isAr) { setLang(isAr); after(); } };
    box.append(b);
  }
  return box;
}

try { lang.ar = localStorage.getItem('fah-lang') === 'ar'; } catch (e) { /* ignore */ }
