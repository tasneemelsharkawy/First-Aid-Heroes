// Friendly DOM overlay: title card, speech bubble, progress dots, pins, labels, win cards and confetti.
import { CHARACTERS } from '../characters/egypt.js';
import * as THREE from 'three';
import { COLORS } from '../materials/palette.js';
import { sfx } from './sound.js';
import { tr, lang, onLang, langButtons } from '../i18n/lang.js';

const $ = (tag, cls, html) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html !== undefined) e.innerHTML = html;
  return e;
};
const STAR = (n, max = 3) => Array.from({ length: max }, (_, i) => `<span class="${i < n ? '' : 'off'}">⭐</span>`).join('');

export function createHud(root, camera, renderer) {
  const bar = $('div'); bar.id = 'bar';
  const home = $('button', 'round hit', '🏠'); home.title = 'Back to town';
  const dots = $('div', 'chip'); dots.id = 'dots';
  const spacer = $('div', 'spacer');
  const starChip = $('div', 'chip', '⭐ 0');
  const kitChip = $('div', 'chip', '🎒 0 / 0'); kitChip.classList.add('hidden');
  const snd = $('button', 'round hit', '🔊'); snd.title = 'Sound';
  const dark = $('button', 'round hit', '🌙'); dark.title = 'Dark mode';
  bar.append(home, dots, spacer, kitChip, starChip, snd, dark);
  const viewBtn = document.createElement('button');
  viewBtn.classList.add('hidden');
  const sayBox = $('div'); sayBox.id = 'say';
  const toastBox = $('div'); toastBox.id = 'toast';
  const layer = $('div'); layer.style.cssText = 'position:absolute;inset:0;overflow:hidden';
  const pinLayer = $('div'); pinLayer.style.cssText = 'position:absolute;inset:0';
  const overlay = $('div');
  const illBg = $('div'); illBg.id = 'ill-bg'; illBg.classList.add('hidden');
  const illBox = $('div'); illBox.id = 'ill'; illBox.classList.add('hidden');
  const capBox = $('div'); capBox.id = 'cap'; capBox.classList.add('hidden');
  const phoneBox = $('div'); phoneBox.id = 'phone'; phoneBox.classList.add('hidden');
  const creatorBox = $('div'); creatorBox.id = 'creator'; creatorBox.classList.add('hidden');
  root.append(layer, pinLayer, illBg, illBox, bar, sayBox, toastBox, capBox, phoneBox, creatorBox, overlay);
  [home, dots, sayBox, toastBox].forEach((e) => e.classList.add('hidden'));
  onLang((ar) => { // Arabic reads from right to left
    root.lang = ar ? 'ar' : 'en'; root.dir = ar ? 'rtl' : 'ltr';
    home.title = tr('Back to town'); snd.title = tr('Sound'); dark.title = tr('Dark mode');
  });
  starChip.classList.add('hidden');

  let labels = []; // {el, obj, dy}
  let pins = [];   // {el, pos}
  let bursts = []; // comic words that pop above characters
  let toastTimer = 0;
  const tmp = new THREE.Vector3();

  function project(pos) {
    tmp.copy(pos).project(camera);
    const w = renderer.domElement.clientWidth, h = renderer.domElement.clientHeight;
    return { x: (tmp.x * 0.5 + 0.5) * w, y: (-tmp.y * 0.5 + 0.5) * h, behind: tmp.z > 1 };
  }

  const api = {
    homeBtn: home, soundBtn: snd, darkBtn: dark, calmBtn: { onclick: null, style: {}, classList: { add() {}, remove() {} } },

    viewBtn,

    // ----- comic bursts ("HELP!", "SEE", ...) that follow a 3D object -----
    burst(obj, text, ms = 1600, color = '#ff6b6b', dy = 3.6) {
      const el = $('div', 'burst', tr(text)); el.dir = 'auto'; // Arabic bubbles read from right to left
      el.style.setProperty('--c', color);
      layer.append(el);
      bursts.push({ el, obj, dy, until: performance.now() + ms });
    },
    clearBursts() { bursts.forEach((b) => b.el.remove()); bursts = []; },

    // ----- the toy phone used in the lessons -----
    async phoneType(digits) {
      const shown = {};
      const run = (phoneBox.run = shown); // a newer call or hidePhone takes over
      const letters = { 2: 'ABC', 3: 'DEF', 4: 'GHI', 5: 'JKL', 6: 'MNO', 7: 'PQRS', 8: 'TUV', 9: 'WXYZ', 0: '+' };
      const keyPad = '123456789*0#'.split('').map((k) => `<i data-k="${k}">${k}<small>${letters[k] || ''}</small></i>`).join('');
      phoneBox.innerHTML = `<div class="glass"><div class="top"><span>10:30</span><span class="cam"></span><span class="bat"></span></div>
        <div class="number"></div><div class="keys">${keyPad}</div><div class="call">📞</div><div class="home-line"></div></div>`;
      phoneBox.classList.remove('hidden');
      const number = phoneBox.querySelector('.number'), pause = (ms) => new Promise((r) => setTimeout(r, ms));
      for (const digit of digits) {
        await pause(600);
        if (phoneBox.run !== run) return;
        number.textContent += digit; sfx.pop();
        const key = phoneBox.querySelector(`[data-k="${digit}"]`);
        if (key) { key.classList.add('on'); setTimeout(() => key.classList.remove('on'), 420); }
      }
      await pause(550);
      if (phoneBox.run !== run) return;
      phoneBox.querySelector('.call').classList.add('on'); sfx.pop();
      await pause(350);
      if (phoneBox.run !== run) return;
      phoneBox.querySelector('.glass').classList.add('calling');
      number.innerHTML = `<b class="who">🚑</b>${digits}<small>${tr('Calling…')}</small>`;
      phoneBox.querySelector('.call').className = 'call end';
      sfx.ring && sfx.ring();
      await pause(1100);
    },
    hidePhone() { phoneBox.run = null; phoneBox.classList.add('hidden'); },

    // ----- lesson caption card -----
    setCaption({ chip, text, note, step, total, onBack, onNext, onReplay, nextLabel }) {
      capBox.classList.remove('hidden');
      const noteHtml = note ? `<small>${tr(note)}</small>` : '';
      capBox.innerHTML = `
        <div class="chip2">${chip}</div>
        <p>${tr(text)}</p>
        ${noteHtml}
        <div class="row"></div>`;
      const row = capBox.querySelector('.row');
      const dotsEl = $('div', 'capdots');
      for (let i = 0; i < total; i++) {
        const cls = i < step ? 'done' : i === step ? 'on' : '';
        dotsEl.append($('i', cls));
      }
      const back = $('button', 'btn blue small', lang.ar ? '▶' : '◀');
      back.disabled = step === 0;
      back.onclick = onBack;
      const rep = $('button', 'btn blue small', '↻');
      rep.onclick = onReplay;
      rep.title = tr('Watch again');
      const next = $('button', 'btn small', tr(nextLabel || 'Next ▶'));
      next.onclick = onNext;
      row.append(back, rep, dotsEl, next);
    },
    hideCaption() { capBox.classList.add('hidden'); },
    showIllustration(svgMarkup) { illBg.classList.remove('hidden'); illBox.innerHTML = svgMarkup; illBox.classList.remove('hidden'); },
    hideIllustration() { illBg.classList.add('hidden'); illBox.classList.add('hidden'); illBox.innerHTML = ''; },

    // ----- main menu -----
    showMenu({ name, onLearn, onPlay, onHero, onRestart, onWheel, onMaze, onStory, onLanguage }) {
      overlay.className = 'overlay hit';
      overlay.innerHTML = `<div class="panel wide"><h1 class="logo">${tr('First Aid Heroes')}</h1><p>${tr('Hi {name}! What would you like to do?', { name: tr(name) })}</p><div class="cards"></div></div>`;
      const cards = overlay.querySelector('.cards');
      const mk = (emoji, title, sub, color, fn) => {
        const c = $('button', 'mcard', `<span>${emoji}</span><b>${tr(title)}</b><small>${tr(sub)}</small>`);
        c.style.setProperty('--c', color); c.onclick = () => { sfx.pop(); api.closeOverlay(); fn(); };
        cards.append(c);
      };
      mk('📖', 'Learn', 'Watch and see how', '#4aa3ff', onLearn);
      if (onStory) mk('📚', 'Story', 'Watch, listen and join in', '#00b3a4', onStory);
      mk('🎮', 'Play', 'Help your friends', '#3ed07a', onPlay);
      mk('🧑‍⚕️', 'My Hero', 'Change how I look', '#ff7aa8', onHero);
      mk('🎯', 'Spin & Try', 'Spin the first-aid wheel', '#ffb400', onWheel);
      if (onMaze) mk('🎒', 'Kit Hunt', 'Find kit items in the maze', '#8a63ff', onMaze);
      // Small restart link at the bottom of the menu panel
      const panel = overlay.querySelector('.panel');
      const restart = $('button', 'btn-link', tr('↻ Start over'));
      restart.onclick = () => {
        if (confirm(tr('Start over? This will clear your saved hero and learned lessons.'))) {
          sfx.pop(); onRestart && onRestart();
        }
      };
      const foot = $('div', 'menu-foot'); foot.append(restart, langButtons(() => { sfx.pop(); onLanguage(); }));
      panel.append(foot);
    },

    // ----- lesson picker -----
    showTopics({ topics, done, onPick, onBack }) {
      overlay.className = 'overlay hit';
      overlay.innerHTML = `<div class="panel wide topics"><h1 class="logo" style="font-size:42px">${tr('Learn First Aid')}</h1><p>${tr('Pick a lesson')}</p><div class="cards"></div></div>`;
      const cards = overlay.querySelector('.cards');
      topics.forEach((t, i) => {
        const c = $('button', 'mcard small', `<span>${t.emoji}</span><b>${tr(t.title)}</b>${done.has(t.id) ? '<em>✔</em>' : ''}`);
        c.style.setProperty('--c', t.color); c.onclick = () => { sfx.pop(); api.closeOverlay(); onPick(i); };
        cards.append(c);
      });
      const b = $('button', 'btn blue', tr('◀ Menu')); b.style.marginTop = '14px'; b.onclick = () => { api.closeOverlay(); onBack(); };
      overlay.firstChild.append(b);
    },

    // ----- hero creator (a side panel so the 3D hero stays visible) -----
    showCreator({ look, options, onChange, onDone }) {
      creatorBox.classList.remove('hidden');
      const swatchRow = (key, vals, colors) => {
        const buttons = vals.map((v, i) => {
          const selected = look[key] === i ? 'sel' : '';
          const hex = colors[i].toString(16).padStart(6, '0');
          return `<button data-k="${key}" data-i="${i}" class="${selected}" style="background:#${hex}"></button>`;
        }).join('');
        return `<div class="sw">${buttons}</div>`;
      };

      const textButtonRow = (key, vals, labels) => {
        const selectedValue = (i, v) => {
          if (key === 'outfit' || key === 'hat' || key === 'hairStyle') return v;
          if (key === 'cape') return i === 1;
          return i;
        };
        const buttons = vals.map((v, i) => {
          const selected = look[key] === selectedValue(i, v) ? 'sel' : '';
          return `<button data-k="${key}" data-i="${i}" class="txt ${selected}">${tr(labels[i])}</button>`;
        }).join('');
        return `<div class="sw">${buttons}</div>`;
      };

      // Click handler shared by every button in the creator.
      const applySelection = (key, i) => {
        if (key === 'character') {
          look.character = options.character[i];
        } else if (key === 'girl') {
          look.girl = i === 1;
          look.hairStyle = look.girl ? 1 : 0;
        } else if (key === 'outfit' || key === 'hat' || key === 'hairStyle') {
          look[key] = options[key][i];
        } else if (key === 'cape') {
          look.cape = i === 1;
        } else {
          look[key] = i;
        }
      };

      const render = () => {
        const keep = creatorBox.scrollTop;
        const scrubColorRow = look.outfit === 'coat'
          ? `<h3>${tr('Scrubs color')}</h3>${swatchRow('scrubColor', options.scrubColor, options.scrubColor)}`
          : '';
        creatorBox.innerHTML = `<h2>${tr('My Hero')}</h2>
          <label>${tr('Name')} <input id="hname" maxlength="12" value="${tr(look.name)}"></label>
          <h3>${tr('Who do you want to be?')}</h3>
          <div class="sw">${options.character.map((c, i) => `<button data-k="character" data-i="${i}" class="txt ${look.character === c ? 'sel' : ''}">${c ? CHARACTERS[c].emoji + ' ' + tr(CHARACTERS[c].name) : tr('✏️ My own hero')}</button>`).join('')}</div>
          ${look.character ? '' : `<div class="sw big">
            <button data-k="girl" data-i="0" class="txt ${!look.girl ? 'sel' : ''}">${tr('👦 Boy')}</button>
            <button data-k="girl" data-i="1" class="txt ${look.girl ? 'sel' : ''}">${tr('👧 Girl')}</button>
          </div>
          <h3>${tr('Skin')}</h3>${swatchRow('skin', options.skin, COLORS.skin)}
          <h3>${tr('Hair')}</h3>${swatchRow('hair', options.hair, COLORS.hair)}
          <h3>${tr('Top')}</h3>${swatchRow('shirt', options.shirt, COLORS.shirts)}
          <h3>${tr('Bottom')}</h3>${swatchRow('bottom', options.bottom, options.bottom)}
          <h3>${tr('Scrubs')}</h3>${textButtonRow('outfit', options.outfit, ['Off', '🩺 On'])}
          ${scrubColorRow}`}
          <h3>${tr('Hero cape')}</h3>${textButtonRow('cape', options.cape, ['Off', '🦸 On'])}
          ${look.character ? '' : `<h3>${tr('Doctor cap')}</h3>${textButtonRow('hat', options.hat, ['Off', '⚕️ On'])}`}
          <h3>${tr('When I grow up I want to be a…')}</h3>${textButtonRow('dream', options.dream, options.dream)}
          <button class="btn" id="hdone">${tr("Let's go! ▶")}</button>`;
        creatorBox.querySelector('#hname').oninput = (e) => {
          look.name = e.target.value.slice(0, 12) || 'Hero';
        };
        creatorBox.querySelectorAll('[data-k]').forEach((b) => {
          b.onclick = () => {
            applySelection(b.dataset.k, +b.dataset.i);
            sfx.pop();
            onChange();
            render();
          };
        });
        creatorBox.scrollTop = keep;
        creatorBox.querySelector('#hdone').onclick = () => {
          creatorBox.classList.add('hidden');
          sfx.good();
          onDone();
        };
      };
      render();
    },

    /** A spinning wheel that picks one of the lessons. The slices come from tutorials.json, so they always match. */
    showWheel({ topics, onBack, onLearn }) {
      let spinning = false;
      let currentRot = 0;
      overlay.className = 'overlay hit';
      overlay.innerHTML = `<div class="panel wide wheel-panel">
        <h1 class="logo">${tr('🎯 Spin & Try!').replace('🎯', '<span class="pic">🎯</span>')}</h1>
        <p>${tr('Spin the wheel! It picks a first-aid topic to learn.')}</p>
        <div class="wheel-wrap">
          <svg viewBox="-110 -110 220 220" class="wheel-svg" id="wheel-svg"></svg>
          <div class="wheel-arrow">▼</div>
        </div>
        <div class="wheel-action" id="wheel-action">${tr('Spin to begin!')}</div>
        <div class="wheel-row">
          <button class="btn" id="wheel-spin">${tr('Spin ⟳')}</button>
          <button class="btn green hidden" id="wheel-done">${tr('Learn this ▶')}</button>
        </div>
        <button class="btn blue small" id="wheel-back" style="margin-top:10px">${tr('◀ Back')}</button>
      </div>`;
      const svg = overlay.querySelector('#wheel-svg');
      const N = topics.length, step = (2 * Math.PI) / N;
      for (let i = 0; i < N; i++) {
        const a0 = -Math.PI / 2 + i * step - step / 2;
        const a1 = a0 + step;
        const r = 100;
        const x0 = Math.cos(a0) * r, y0 = Math.sin(a0) * r;
        const x1 = Math.cos(a1) * r, y1 = Math.sin(a1) * r;
        const path = `M0 0 L${x0.toFixed(2)} ${y0.toFixed(2)} A${r} ${r} 0 0 1 ${x1.toFixed(2)} ${y1.toFixed(2)} Z`;
        const slice = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        slice.setAttribute('d', path); slice.setAttribute('fill', topics[i].color);
        slice.setAttribute('stroke', '#fff'); slice.setAttribute('stroke-width', '3');
        svg.append(slice);
        const amid = -Math.PI / 2 + i * step;
        const tx = Math.cos(amid) * 68, ty = Math.sin(amid) * 68;
        const emoji = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        emoji.setAttribute('x', tx.toFixed(2)); emoji.setAttribute('y', ty.toFixed(2));
        emoji.setAttribute('text-anchor', 'middle'); emoji.setAttribute('dominant-baseline', 'middle');
        emoji.setAttribute('font-size', '22'); emoji.textContent = topics[i].emoji;
        svg.append(emoji);
      }
      const spinBtn = overlay.querySelector('#wheel-spin');
      const doneBtn = overlay.querySelector('#wheel-done');
      const action = overlay.querySelector('#wheel-action');
      const backBtn = overlay.querySelector('#wheel-back');
      let landedIdx = -1;
      spinBtn.onclick = () => {
        if (spinning) return;
        spinning = true; spinBtn.disabled = true; doneBtn.classList.add('hidden');
        action.textContent = '...';
        const pick = Math.floor(Math.random() * N);
        // whole turns only, so the arrow stops on the slice we announce (plus a small nudge inside it)
        const spins = 4 + Math.floor(Math.random() * 3);
        const nudge = (Math.random() - 0.5) * 0.6 * (360 / N);
        const targetRot = Math.ceil(currentRot / 360) * 360 + spins * 360 + ((N - pick) % N) * (360 / N) + nudge;
        currentRot = targetRot;
        svg.style.transition = 'transform 2.5s cubic-bezier(.17,.67,.1,1.02)';
        svg.style.transform = `rotate(${targetRot}deg)`;
        sfx.pop();
        setTimeout(() => {
          spinning = false; spinBtn.disabled = false;
          landedIdx = pick;
          action.innerHTML = `<b>${topics[pick].emoji}</b> ${tr(topics[pick].title)}`;
          doneBtn.classList.remove('hidden');
          sfx.good();
        }, 2600);
      };
      doneBtn.onclick = () => {
        sfx.good();
        api.closeOverlay();
        if (landedIdx >= 0 && onLearn) onLearn(landedIdx);
      };
      backBtn.onclick = () => { sfx.pop(); api.closeOverlay(); onBack && onBack(); };
    },
    hideCreator() { creatorBox.classList.add('hidden'); },

    // ----- the certificate -----
    showCertificate({ name, dream, onDone }) {
      overlay.className = 'overlay hit cert-overlay';
      const date = new Date().toLocaleDateString(lang.ar ? 'ar-EG-u-nu-latn' : undefined, { year: 'numeric', month: 'long', day: 'numeric' });
      overlay.innerHTML = `<div class="certificate">
        <div class="corner tl">✿</div><div class="corner tr">✿</div><div class="corner bl">✿</div><div class="corner br">✿</div>
        <div class="c-inner">
          <div class="c-top">${tr('✚ Hero Town First Aid School ✚')}</div>
          <h1>${tr('Certificate')}</h1><div class="c-sub">${tr('of Achievement')}</div>
          <div class="c-line">${tr('is proudly given to')}</div>
          <div class="c-name">${tr(name)}</div>
          <div class="c-line">${tr('for learning how to help friends who are hurt,<br>and for being kind, calm and brave.')}</div>
          <div class="c-title">${tr('Future ' + dream)}</div>
          <div class="c-row">
            <div class="c-sig"><span>${tr('The First Aid Heroes Team')}</span><i></i>${tr('Teachers of Kindness &amp; Care')}</div>
            <div class="seal"><b>✚</b><u></u><u class="r2"></u></div>
            <div class="c-sig"><span>${date}</span><i></i>${tr('Date')}</div>
          </div>
          <div class="c-hearts">💚 ⭐ 💚 ⭐ 💚</div>
        </div></div>
        <div class="c-btns"><button class="btn blue" id="cprint">${tr('🖨 Print')}</button><button class="btn" id="cdone">${tr('🏠 Menu')}</button></div>`;
      overlay.querySelector('#cdone').onclick = () => { api.closeOverlay(); onDone(); };
      overlay.querySelector('#cprint').onclick = () => { try { window.print(); } catch (e) { /* printing may be unavailable */ } };
      api.confetti(80);
    },

    showTitle(onPlay) {
      const again = () => api.showTitle(onPlay);
      overlay.className = 'overlay hit';
      overlay.innerHTML = `<div class="panel">
        <div style="font-size:54px">🧒🩹🚑👧</div>
        <h1 class="logo">${tr('First Aid Heroes')}</h1>
        <p>${tr('Help your friends and become a Hero of Hero Town!')}</p>
      </div>`;
      const b = $('button', 'btn', tr('▶ Play'));
      b.style.marginTop = '6px';
      overlay.firstChild.prepend(langButtons(again));
      overlay.firstChild.append(b);
      b.onclick = () => {
        overlay.className = '';
        overlay.innerHTML = '';
        onPlay();
      };
    },

    setStars(n) { starChip.innerHTML = `⭐ ${n}`; starChip.classList.remove('hidden'); },
    showKit(n, total, helped, people) { kitChip.innerHTML = `🎒 ${n} / ${total}${people ? ` &nbsp; ❤️ ${helped} / ${people}` : ''}`; kitChip.classList.remove('hidden'); },
    hideKit() { kitChip.classList.add('hidden'); },
    showHomeBar(on) { home.classList.toggle('hidden', !on); },

    setDots(total, current) {
      dots.classList.toggle('hidden', total === 0);
      dots.innerHTML = '';
      for (let i = 0; i < total; i++) dots.append($('i', i < current ? 'done' : i === current ? 'on' : ''));
    },

    say(text, emoji = '🦸', sub = '', low = false) {
      sayBox.classList.toggle('low', low);
      sayBox.innerHTML = `<div class="face">${emoji}</div><div>${tr(text)}${sub ? `<small>${tr(sub)}</small>` : ''}</div>`;
      sayBox.classList.remove('hidden');
      sayBox.style.animation = 'none'; void sayBox.offsetWidth; sayBox.style.animation = '';
    },
    hideSay() { sayBox.classList.add('hidden'); },

    toast(text, good = false, ms = 3800) {
      toastBox.textContent = tr(text);
      toastBox.className = good === 'bad' ? 'bad' : good ? 'good' : ''; // true = good news, 'bad' = a wrong choice
      toastBox.style.animation = 'none'; void toastBox.offsetWidth; toastBox.style.animation = '';
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => toastBox.classList.add('hidden'), ms);
    },
    hideToast() { toastBox.classList.add('hidden'); },

    // labels floating above 3D objects
    setLabels(list) {
      api.clearLabels();
      for (const { obj, text, color } of list) {
        const el = $('div', 'pill', tr(text));
        el.style.setProperty('--c', color || '#b48cff');
        layer.append(el);
        labels.push({ el, obj });
      }
    },
    glowLabel(obj) { labels.forEach((l) => l.el.classList.toggle('glow', l.obj === obj)); },
    clearLabels() { labels.forEach((l) => l.el.remove()); labels = []; },

    // hub pins that open levels
    setPins(items) {
      api.clearPins();
      for (const it of items) {
        const el = $('div', `pin${it.locked ? ' locked' : ''}${it.next ? ' next' : ''}`,
          `<div class="card"><div class="big">${it.locked ? '🔒' : it.emoji}</div><b>${tr(it.title)}</b><div class="stars">${it.locked ? tr('Locked') : '★'.repeat(it.stars) + '☆'.repeat(3 - it.stars)}</div></div><div class="tail"></div>`);
        el.style.setProperty('--c', it.color);
        el.classList.add('hit');
        el.onclick = () => it.onClick();
        pinLayer.append(el);
        pins.push({ el, pos: it.pos });
      }
    },
    clearPins() { pins.forEach((p) => p.el.remove()); pins = []; },

    showWin({ emoji, title, stars, nextLabel, onNext, onTown }) {
      overlay.className = 'overlay hit';
      overlay.innerHTML = `<div class="panel"><div style="font-size:52px">${emoji}</div><h1 class="logo" style="font-size:44px">${tr(title)}</h1>
        <p>${tr('You helped your friend!')}</p><div class="stars-big">${STAR(stars)}</div></div>`;
      const next = $('button', 'btn', tr(nextLabel)); const town = $('button', 'btn blue', tr('🏠 Town'));
      const row = $('div'); row.style.cssText = 'display:flex;gap:14px;justify-content:center;flex-wrap:wrap';
      row.append(town, next); overlay.firstChild.append(row);
      next.onclick = () => { api.closeOverlay(); onNext(); };
      town.onclick = () => { api.closeOverlay(); onTown(); };
      api.confetti();
    },

    /** End-of-hunt showcase: "Your first-aid kit includes:" with every item laid out. */
    showKitSummary(items, onDone) {
      overlay.className = 'overlay hit';
      const cards = items.map((it) =>
        `<div class="kit-tile"><div class="kit-emoji">${it.emoji}</div><div class="kit-name">${tr(it.label)}</div></div>`
      ).join('');
      overlay.innerHTML = `<div class="panel wide">
        <div style="font-size:48px">🎒</div>
        <h1 class="logo" style="font-size:36px">${tr('Your First Aid Kit')}</h1>
        <p>${tr('Great job!')}</p>
        <div class="kit-grid">${cards}</div>
      </div>`;
      const btn = $('button', 'btn', tr('🏠 Back to menu'));
      overlay.firstChild.append(btn);
      btn.onclick = () => { api.closeOverlay(); onDone && onDone(); };
      api.confetti(70);
    },

    showFinale({ stars, max, onReplay }) {
      overlay.className = 'overlay hit';
      overlay.innerHTML = `<div class="panel"><div class="cert"><div class="cross">💚</div><h2>Hero Certificate</h2>
        <p style="margin:6px 0">You know how to help in ${max / 3} situations!</p><div class="stars-big" style="font-size:40px">⭐ ${stars} / ${max}</div></div>
        <p style="font-size:18px">Remember: tell a grown-up and call <b>123</b> when it is serious.</p></div>`;
      const b = $('button', 'btn', '🔁 Play again'); overlay.firstChild.append(b);
      b.onclick = () => { api.closeOverlay(); onReplay(); };
      api.confetti(90);
    },

    closeOverlay() { overlay.className = ''; overlay.innerHTML = ''; },

    confetti(n = 60) {
      const cols = ['#ff7aa8', '#ffd23f', '#3ed07a', '#5aa9ff', '#b48cff', '#ff9d5c'];
      for (let i = 0; i < n; i++) {
        const c = $('div', 'confetti');
        c.style.left = Math.random() * 100 + '%';
        c.style.background = cols[i % cols.length];
        c.style.animationDuration = 2 + Math.random() * 2.4 + 's';
        c.style.animationDelay = Math.random() * 0.6 + 's';
        root.append(c);
        setTimeout(() => c.remove(), 5500);
      }
    },

    /** Called every frame so labels and pins follow their 3D positions. */
    update() {
      for (const l of labels) {
        const at = l.obj.userData.labelAt;
        if (at && l.obj.parent) l.obj.parent.localToWorld(tmp.copy(at));
        else { l.obj.getWorldPosition(tmp); tmp.y += 1.9 * (l.obj.scale.y || 1) + 0.3; }
        const p = project(tmp);
        l.el.style.left = p.x + 'px';
        l.el.style.top = p.y + (at ? l.el.offsetHeight : 0) + 'px'; // on the tray it hangs below its point
        l.el.style.display = p.behind ? 'none' : 'block';
      }
      const nowT = performance.now();
      bursts = bursts.filter((b) => {
        if (nowT > b.until) { b.el.remove(); return false; }
        if (b.obj.isObject3D) b.obj.getWorldPosition(tmp); else tmp.copy(b.obj);
        tmp.y += b.dy;
        const p = project(tmp);
        b.el.style.left = p.x + 'px'; b.el.style.top = p.y + 'px';
        return true;
      });
      for (const p of pins) {
        const s = project(p.pos);
        p.el.style.left = s.x + 'px';
        p.el.style.top = s.y + 'px';
      }
    },
  };
  return api;
}
