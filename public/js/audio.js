// Sons curtos feitos na hora (sem arquivos) e um botão só de mudo.
let ctx, geral, chiado, ligado = true;
try { ligado = localStorage.getItem('hs_som') !== '0'; } catch {}
export const temSom = () => ligado;
export function setSom(v) { ligado = v; try { localStorage.setItem('hs_som', v ? '1' : '0'); } catch {} }
export function acordar() { // o celular só deixa tocar depois do primeiro toque
  if (!ctx) try {
    ctx = new (window.AudioContext || window.webkitAudioContext)(); geral = ctx.createGain(); geral.gain.value = .5; geral.connect(ctx.destination);
    chiado = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = chiado.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  } catch { return; }
  if (ctx.state === 'suspended') ctx.resume();
}
function nota(f, t, d, v = .2, tipo = 'triangle', f2 = f) {
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = tipo; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + d);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(geral); o.start(t); o.stop(t + d + .02);
}
function sopro(t, d, v, f, f2 = f, q = 1) {
  const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = chiado; b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(f2, t + d);
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(b).connect(g).connect(geral); s.start(t, Math.random() * .4, d + .02);
}
const SONS = {
  toque: t => nota(560, t, .05, .14),
  carta: t => { sopro(t, .13, .5, 1800, 5200); nota(190, t + .1, .06, .22, 'triangle', 120); },
  ficha: t => [0, .055, .1].forEach((a, i) => { nota(2300 + i * 260, t + a, .05, .12, 'sine'); sopro(t + a, .03, .25, 4800, 4200, 4); }),
  dado: t => { [0, .09, .19, .31, .46].forEach(a => { nota(420 + Math.random() * 160, t + a, .04, .2, 'square', 260); }); nota(660, t + .66, .22, .25, 'triangle', 880); },
  stay: t => { nota(330, t, .09, .24); nota(247, t + .09, .16, .24); },
  desiste: t => nota(300, t, .22, .16, 'triangle', 150),
  vez: t => { nota(523, t, .12, .18); nota(784, t + .1, .18, .18); },
  estouro: t => { sopro(t, .7, 1, 900, 60, .6); nota(150, t, .6, .6, 'sawtooth', 32); nota(95, t + .03, .7, .6, 'sine', 28); [0, .12, .24].forEach((a, i) => nota(420 - i * 90, t + .22 + a, .14, .16, 'square', 300 - i * 90)); },
  ganha: t => [523, 659, 784, 1047].forEach((f, i) => nota(f, t + i * .075, .22, .2)),
  fim: t => [523, 523, 659, 784, 659, 784, 1047].forEach((f, i) => nota(f, t + i * .12, .34, .22)),
};
export function som(q) { if (ligado && ctx?.state === 'running') SONS[q](ctx.currentTime); }
