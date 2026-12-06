// Friendly DOM overlay: title card, speech bubble, progress dots, pins, labels, win cards and confetti.
import * as THREE from 'three';
import { COLORS } from '../materials/palette.js';
import { sfx } from './sound.js';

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
  bar.append(home, dots, spacer, kitChip, starChip, snd);
  // view-toggle button removed - keep a hidden stub so code that references viewBtn still works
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
    homeBtn: home, soundBtn: snd, calmBtn: { onclick: null, style: {}, classList: { add() {}, remove() {} } },

    viewBtn,

    // ----- comic bursts ("HELP!", "SEE", ...) that follow a 3D object -----
    burst(obj, text, ms = 1600, color = '#ff6b6b', dy = 3.6) {
      const el = $('div', 'burst', text);
      el.style.setProperty('--c', color);
      layer.append(el);
      bursts.push({ el, obj, dy, until: performance.now() + ms });
    },
    clearBursts() { bursts.forEach((b) => b.el.remove()); bursts = []; },

    // ----- the toy phone used in the lessons -----
    async phoneType(digits) {
      const keyPad = '123456789*0#'
        .split('')
        .map((k) => `<i data-k="${k}">${k}</i>`)
        .join('');
      phoneBox.innerHTML = `<div class="screen"></div><div class="keys">${keyPad}</div>`;
      phoneBox.classList.remove('hidden');
      const screen = phoneBox.querySelector('.screen');
      for (const digit of digits) {
        await new Promise((r) => setTimeout(r, 650));
        screen.textContent += digit;
        sfx.pop();
        const key = phoneBox.querySelector(`[data-k="${digit}"]`);
        if (key) key.classList.add('on');
      }
      await new Promise((r) => setTimeout(r, 400));
      sfx.ring();
    },
    hidePhone() { phoneBox.classList.add('hidden'); },

    // ----- lesson caption card -----
    setCaption({ chip, text, note, step, total, onBack, onNext, onReplay, nextLabel }) {
      capBox.classList.remove('hidden');
      const noteHtml = note ? `<small>${note}</small>` : '';
      capBox.innerHTML = `
        <div class="chip2">${chip}</div>
        <p>${text}</p>
        ${noteHtml}
        <div class="row"></div>`;
      const row = capBox.querySelector('.row');
      const dotsEl = $('div', 'capdots');
      for (let i = 0; i < total; i++) {
        const cls = i < step ? 'done' : i === step ? 'on' : '';
        dotsEl.append($('i', cls));
      }
      const back = $('button', 'btn blue small', '◀');
      back.disabled = step === 0;
      back.onclick = onBack;
      const rep = $('button', 'btn blue small', '↻');
      rep.onclick = onReplay;
      rep.title = 'Watch again';
      const next = $('button', 'btn small', nextLabel || 'Next ▶');
      next.onclick = onNext;
      row.append(back, rep, dotsEl, next);
    },
    hideCaption() { capBox.classList.add('hidden'); },
    showIllustration(svgMarkup) { illBg.classList.remove('hidden'); illBox.innerHTML = svgMarkup; illBox.classList.remove('hidden'); },
    hideIllustration() { illBg.classList.add('hidden'); illBox.classList.add('hidden'); illBox.innerHTML = ''; },

    // ----- main menu -----
    showMenu({ name, onLearn, onPlay, onHero, onRestart, onWheel, onMaze }) {
      overlay.className = 'overlay hit';
      overlay.innerHTML = `<div class="panel wide"><h1 class="logo">First Aid Heroes</h1><p>Hi ${name}! What would you like to do?</p><div class="cards"></div></div>`;
      const cards = overlay.querySelector('.cards');
      const mk = (emoji, title, sub, color, fn) => {
        const c = $('button', 'mcard', `<span>${emoji}</span><b>${title}</b><small>${sub}</small>`);
        c.style.setProperty('--c', color); c.onclick = () => { sfx.pop(); api.closeOverlay(); fn(); };
        cards.append(c);
      };
      mk('📖', 'Learn', 'Watch and see how', '#4aa3ff', onLearn);
      mk('🎮', 'Play', 'Help your friends', '#3ed07a', onPlay);
      mk('🧑‍⚕️', 'My Hero', 'Change how I look', '#ff7aa8', onHero);
      mk('🎯', 'Spin & Try', 'Spin the first-aid wheel', '#ffb400', onWheel);
      if (onMaze) mk('🎒', 'Kit Hunt', 'Find kit items in the maze', '#8a63ff', onMaze);
      // Small restart link at the bottom of the menu panel
      const panel = overlay.querySelector('.panel');
      const restart = $('button', 'btn-link', '↻ Start over');
      restart.onclick = () => {
        if (confirm('Start over? This will clear your saved hero and learned lessons.')) {
          sfx.pop(); onRestart && onRestart();
        }
      };
      panel.append(restart);
    },

    // ----- lesson picker -----
    showTopics({ topics, done, onPick, onBack }) {
      overlay.className = 'overlay hit';
      overlay.innerHTML = '<div class="panel wide topics"><h1 class="logo" style="font-size:42px">Learn First Aid</h1><p>Pick a lesson</p><div class="cards"></div></div>';
      const cards = overlay.querySelector('.cards');
      topics.forEach((t, i) => {
        const c = $('button', 'mcard small', `<span>${t.emoji}</span><b>${t.title}</b>${done.has(t.id) ? '<em>✔</em>' : ''}`);
        c.style.setProperty('--c', t.color); c.onclick = () => { sfx.pop(); api.closeOverlay(); onPick(i); };
        cards.append(c);
      });
      const b = $('button', 'btn blue', '◀ Menu'); b.style.marginTop = '14px'; b.onclick = () => { api.closeOverlay(); onBack(); };
      overlay.firstChild.append(b);
    },

    // ----- hero creator (a side panel so the 3D hero stays visible) -----
    showCreator({ look, options, onChange, onDone }) {
      creatorBox.classList.remove('hidden');
      // A row of colour-swatch buttons (circles / squares filled with a specific hue).
      const swatchRow = (key, vals, colors) => {
        const buttons = vals.map((v, i) => {
          const selected = look[key] === i ? 'sel' : '';
          const hex = colors[i].toString(16).padStart(6, '0');
          return `<button data-k="${key}" data-i="${i}" class="${selected}" style="background:#${hex}"></button>`;
        }).join('');
        return `<div class="sw">${buttons}</div>`;
      };

      // A row of text buttons. The selection rule varies per key (outfit, hat,
      // hairStyle store the value itself; cape stores a boolean; everything
      // else stores the index).
      const textButtonRow = (key, vals, labels) => {
        const selectedValue = (i, v) => {
          if (key === 'outfit' || key === 'hat' || key === 'hairStyle') return v;
          if (key === 'cape') return i === 1;
          return i;
        };
        const buttons = vals.map((v, i) => {
          const selected = look[key] === selectedValue(i, v) ? 'sel' : '';
          return `<button data-k="${key}" data-i="${i}" class="txt ${selected}">${labels[i]}</button>`;
        }).join('');
        return `<div class="sw">${buttons}</div>`;
      };

      // Click handler shared by every button in the creator.
      const applySelection = (key, i) => {
        if (key === 'girl') {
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
          ? `<h3>Scrubs color</h3>${swatchRow('scrubColor', options.scrubColor, options.scrubColor)}`
          : '';
        creatorBox.innerHTML = `<h2>My Hero</h2>
          <label>Name <input id="hname" maxlength="12" value="${look.name}"></label>
          <div class="sw big">
            <button data-k="girl" data-i="0" class="txt ${!look.girl ? 'sel' : ''}">👦 Boy</button>
            <button data-k="girl" data-i="1" class="txt ${look.girl ? 'sel' : ''}">👧 Girl</button>
          </div>
          <h3>Skin</h3>${swatchRow('skin', options.skin, COLORS.skin)}
          <h3>Hair</h3>${swatchRow('hair', options.hair, COLORS.hair)}
          <h3>Top</h3>${swatchRow('shirt', options.shirt, COLORS.shirts)}
          <h3>Bottom</h3>${swatchRow('bottom', options.bottom, options.bottom)}
          <h3>Scrubs</h3>${textButtonRow('outfit', options.outfit, ['Off', '🩺 On'])}
          ${scrubColorRow}
          <h3>Hero cape</h3>${textButtonRow('cape', options.cape, ['Off', '🦸 On'])}
          <h3>Doctor cap</h3>${textButtonRow('hat', options.hat, ['Off', '⚕️ On'])}
          <h3>When I grow up I want to be a…</h3>${textButtonRow('dream', options.dream, options.dream)}
          <button class="btn" id="hdone">Let's go! ▶</button>`;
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

    /** CPR WHEEL - a spinning wheel of 10 first-aid actions (based on the IFRC Global First Aid CPR Wheel). */
    showWheel({ onBack, onLearn }) {
      // Each slice points at a tutorial topic index (matches content/tutorials.json).
      const ACTIONS = [
        { emoji: '🆘', label: 'What is first aid?', topic: 0 },
        { emoji: '🙋', label: 'Ways to get help', topic: 1 },
        { emoji: '📞', label: 'What to do in an emergency', topic: 2 },
        { emoji: '🩹', label: 'Someone is bleeding', topic: 3 },
        { emoji: '👃', label: 'A nose bleed', topic: 4 },
        { emoji: '🛌', label: 'Someone is lying on the floor', topic: 5 },
        { emoji: '❤️', label: 'Someone is not breathing', topic: 6 },
        { emoji: '🫁', label: 'Someone is choking', topic: 7 },
        { emoji: '🔥', label: 'Someone is burnt', topic: 8 },
        { emoji: '🧊', label: 'A lump or bump', topic: 9 },
      ];
      let score = 0, spinning = false;
      let currentRot = 0;
      overlay.className = 'overlay hit';
      overlay.innerHTML = `<div class="panel wide wheel-panel">
        <h1 class="logo">🎯 Spin & Try!</h1>
        <p>Spin the wheel! It picks a first-aid topic to learn.</p>
        <div class="wheel-wrap">
          <svg viewBox="-110 -110 220 220" class="wheel-svg" id="wheel-svg"></svg>
          <div class="wheel-arrow">▼</div>
        </div>
        <div class="wheel-action" id="wheel-action">Spin to begin!</div>
        <div class="wheel-row">
          <button class="btn" id="wheel-spin">Spin ⟳</button>
          <button class="btn green hidden" id="wheel-done">Learn this ▶</button>
          
        </div>
        <button class="btn blue small" id="wheel-back" style="margin-top:10px">◀ Back</button>
      </div>`;
      const svg = overlay.querySelector('#wheel-svg');
      const colors = ['#ff6b6b', '#4aa3ff', '#3ed07a', '#ffb400', '#b48cff', '#6fe0d2', '#ff7aa8', '#ff9d5c', '#5aa9ff', '#d12b4a'];
      // Build 10 slices
      const N = ACTIONS.length, step = (2 * Math.PI) / N;
      for (let i = 0; i < N; i++) {
        const a0 = -Math.PI / 2 + i * step - step / 2;
        const a1 = a0 + step;
        const r = 100;
        const x0 = Math.cos(a0) * r, y0 = Math.sin(a0) * r;
        const x1 = Math.cos(a1) * r, y1 = Math.sin(a1) * r;
        const path = `M0 0 L${x0.toFixed(2)} ${y0.toFixed(2)} A${r} ${r} 0 0 1 ${x1.toFixed(2)} ${y1.toFixed(2)} Z`;
        const slice = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        slice.setAttribute('d', path); slice.setAttribute('fill', colors[i]);
        slice.setAttribute('stroke', '#fff'); slice.setAttribute('stroke-width', '3');
        svg.append(slice);
        const amid = -Math.PI / 2 + i * step;
        const tx = Math.cos(amid) * 68, ty = Math.sin(amid) * 68;
        const emoji = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        emoji.setAttribute('x', tx.toFixed(2)); emoji.setAttribute('y', ty.toFixed(2));
        emoji.setAttribute('text-anchor', 'middle'); emoji.setAttribute('dominant-baseline', 'middle');
        emoji.setAttribute('font-size', '22'); emoji.textContent = ACTIONS[i].emoji;
        svg.append(emoji);
      }
      const spinBtn = overlay.querySelector('#wheel-spin');
      const doneBtn = overlay.querySelector('#wheel-done');
      const action = overlay.querySelector('#wheel-action');
      const scoreEl = overlay.querySelector('#wheel-score');
      const backBtn = overlay.querySelector('#wheel-back');
      let landedIdx = -1;
      spinBtn.onclick = () => {
        if (spinning) return;
        spinning = true; spinBtn.disabled = true; doneBtn.classList.add('hidden');
        action.textContent = '...';
        const pick = Math.floor(Math.random() * N);
        const spins = 4 + Math.random() * 3;
        const targetRot = currentRot + spins * 360 + ((N - pick) % N) * (360 / N);
        currentRot = targetRot;
        svg.style.transition = 'transform 2.5s cubic-bezier(.17,.67,.1,1.02)';
        svg.style.transform = `rotate(${targetRot}deg)`;
        sfx.pop();
        setTimeout(() => {
          spinning = false; spinBtn.disabled = false;
          landedIdx = pick;
          action.innerHTML = `<b>${ACTIONS[pick].emoji}</b> ${ACTIONS[pick].label}`;
          doneBtn.classList.remove('hidden');
          sfx.good();
        }, 2600);
      };
      doneBtn.onclick = () => {
        sfx.good();
        api.closeOverlay();
        if (landedIdx >= 0 && onLearn) onLearn(ACTIONS[landedIdx].topic);
      };
      backBtn.onclick = () => { sfx.pop(); api.closeOverlay(); onBack && onBack(); };
    },
    hideCreator() { creatorBox.classList.add('hidden'); },

    // ----- the certificate -----
    showCertificate({ name, dream, onDone }) {
      overlay.className = 'overlay hit cert-overlay';
      const date = new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
      overlay.innerHTML = `<div class="certificate">
        <div class="corner tl">✿</div><div class="corner tr">✿</div><div class="corner bl">✿</div><div class="corner br">✿</div>
        <div class="c-inner">
          <div class="c-top">✚ Hero Town First Aid School ✚</div>
          <h1>Certificate</h1><div class="c-sub">of Achievement</div>
          <div class="c-line">is proudly given to</div>
          <div class="c-name">${name}</div>
          <div class="c-line">for learning how to help friends who are hurt,<br>and for being kind, calm and brave.</div>
          <div class="c-title">Future ${dream}</div>
          <div class="c-row">
            <div class="c-sig"><span>The First Aid Heroes Team</span><i></i>Teachers of Kindness &amp; Care</div>
            <div class="seal"><b>✚</b><u></u><u class="r2"></u></div>
            <div class="c-sig"><span>${date}</span><i></i>Date</div>
          </div>
          <div class="c-hearts">💚 ⭐ 💚 ⭐ 💚</div>
        </div></div>
        <div class="c-btns"><button class="btn blue" id="cprint">🖨 Print</button><button class="btn" id="cdone">🏠 Menu</button></div>`;
      overlay.querySelector('#cdone').onclick = () => { api.closeOverlay(); onDone(); };
      overlay.querySelector('#cprint').onclick = () => { try { window.print(); } catch (e) { /* printing may be unavailable */ } };
      api.confetti(80);
    },

    showTitle(onPlay) {
      overlay.className = 'overlay hit';
      overlay.innerHTML = `<div class="panel">
        <div style="font-size:54px">🧒🩹🚑👧</div>
        <h1 class="logo">First Aid Heroes</h1>
        <p>Help your friends and become a Hero of Hero Town!</p>
      </div>`;
      const b = $('button', 'btn', '▶ Play');
      b.style.marginTop = '6px';
      overlay.firstChild.append(b);
      b.onclick = () => {
        overlay.className = '';
        overlay.innerHTML = '';
        onPlay();
      };
    },

    setStars(n) { starChip.innerHTML = `⭐ ${n}`; starChip.classList.remove('hidden'); },
    showKit(n, total) { kitChip.innerHTML = `🎒 ${n} / ${total}`; kitChip.classList.remove('hidden'); },
    hideKit() { kitChip.classList.add('hidden'); },
    showHomeBar(on) { home.classList.toggle('hidden', !on); },

    setDots(total, current) {
      dots.classList.toggle('hidden', total === 0);
      dots.innerHTML = '';
      for (let i = 0; i < total; i++) dots.append($('i', i < current ? 'done' : i === current ? 'on' : ''));
    },

    say(text, emoji = '🦸', sub = '', low = false) {
      sayBox.classList.toggle('low', low);
      sayBox.innerHTML = `<div class="face">${emoji}</div><div>${text}${sub ? `<small>${sub}</small>` : ''}</div>`;
      sayBox.classList.remove('hidden');
      sayBox.style.animation = 'none'; void sayBox.offsetWidth; sayBox.style.animation = '';
    },
    hideSay() { sayBox.classList.add('hidden'); },

    toast(text, good = false, ms = 3800) {
      toastBox.textContent = text;
      toastBox.className = good ? 'good' : '';
      toastBox.style.animation = 'none'; void toastBox.offsetWidth; toastBox.style.animation = '';
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => toastBox.classList.add('hidden'), ms);
    },
    hideToast() { toastBox.classList.add('hidden'); },

    // labels floating above 3D objects
    setLabels(list) {
      api.clearLabels();
      for (const { obj, text, color } of list) {
        const el = $('div', 'pill', text);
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
          `<div class="card"><div class="big">${it.locked ? '🔒' : it.emoji}</div><b>${it.title}</b><div class="stars">${it.locked ? 'Locked' : '★'.repeat(it.stars) + '☆'.repeat(3 - it.stars)}</div></div><div class="tail"></div>`);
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
      overlay.innerHTML = `<div class="panel"><div style="font-size:52px">${emoji}</div><h1 class="logo" style="font-size:44px">${title}</h1>
        <p>You helped your friend!</p><div class="stars-big">${STAR(stars)}</div></div>`;
      const next = $('button', 'btn', nextLabel); const town = $('button', 'btn blue', '🏠 Town');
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
        `<div class="kit-tile"><div class="kit-emoji">${it.emoji}</div><div class="kit-name">${it.label}</div></div>`
      ).join('');
      overlay.innerHTML = `<div class="panel wide">
        <div style="font-size:48px">🎒</div>
        <h1 class="logo" style="font-size:36px">Your First Aid Kit</h1>
        <p>Great job!</p>
        <div class="kit-grid">${cards}</div>
      </div>`;
      const btn = $('button', 'btn', '🏠 Back to menu');
      overlay.firstChild.append(btn);
      btn.onclick = () => { api.closeOverlay(); onDone && onDone(); };
      api.confetti(70);
    },

    showFinale({ stars, max, onReplay }) {
      overlay.className = 'overlay hit';
      overlay.innerHTML = `<div class="panel"><div class="cert"><div class="cross">💚</div><h2>Hero Certificate</h2>
        <p style="margin:6px 0">You know how to help in 4 situations!</p><div class="stars-big" style="font-size:40px">⭐ ${stars} / ${max}</div></div>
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
        l.obj.getWorldPosition(tmp);
        tmp.y += 1.9 * (l.obj.scale.y || 1) + 0.3;
        const p = project(tmp);
        l.el.style.left = p.x + 'px';
        l.el.style.top = p.y + 'px';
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
