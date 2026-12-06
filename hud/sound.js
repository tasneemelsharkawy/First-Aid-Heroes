// Tiny WebAudio sound effects (no audio files needed). Audio starts only after the first click.
let ctx = null;
export const sound = { on: true };

function blip(freq, start, dur, type = 'sine', vol = 0.14) {
  if (!ctx || !sound.on) return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, ctx.currentTime + start);
  g.gain.setValueAtTime(0.0001, ctx.currentTime + start);
  g.gain.exponentialRampToValueAtTime(vol, ctx.currentTime + start + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + start + dur);
  o.connect(g).connect(ctx.destination);
  o.start(ctx.currentTime + start);
  o.stop(ctx.currentTime + start + dur + 0.05);
}

export function unlockAudio() {
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
  } catch (e) { /* audio is optional */ }
}

export const sfx = {
  pop: () => blip(620, 0, 0.1, 'triangle'),
  good: () => { blip(523, 0, 0.12, 'triangle'); blip(784, 0.1, 0.2, 'triangle'); },
  bad: () => { blip(220, 0, 0.18, 'sine', 0.12); blip(180, 0.14, 0.22, 'sine', 0.1); },
  ring: () => { for (let i = 0; i < 3; i++) { blip(880, i * 0.28, 0.12, 'square', 0.05); blip(660, i * 0.28 + 0.12, 0.12, 'square', 0.05); } },
  siren: () => { for (let i = 0; i < 4; i++) blip(i % 2 ? 700 : 520, i * 0.3, 0.28, 'sawtooth', 0.04); },
  win: () => [523, 659, 784, 1047].forEach((f, i) => blip(f, i * 0.12, 0.3, 'triangle', 0.14)),
  splash: () => { for (let i = 0; i < 6; i++) blip(900 + Math.random() * 500, i * 0.05, 0.05, 'sine', 0.04); },
};
