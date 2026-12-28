// Os três bots. Eles recebem só a "visao" (o que um jogador de verdade enxergaria): não espiam carta fechada.
import { chanceEstourar } from './logica.js';
export const NIVEIS = { facil: 'Fácil', medio: 'Médio', dificil: 'Difícil' };

export function pensar(v, nivel, r = Math.random) {
  const cod = { facil, medio, dificil }[nivel](v, r);
  if (v.fase === 'cartas') return cod;
  // arruma jogadas que não cabem na situação
  if (cod[0] === 'a') { const x = Math.min(Math.round(Number(cod.slice(1))), v.max); return x >= 1 ? 'a' + x : v.falta ? 'c' : 'p'; }
  if (cod === 'c' && !v.falta) return 'p';
  if ((cod === 'd' || cod === 'p') && !v.falta) return 'p';
  return cod === 'p' ? 'c' : cod;
}
function facil(v, r) { // quase no acaso
  if (v.fase === 'cartas') return r() < (chanceEstourar(v) > .85 ? .15 : .5) ? 'h' : 's';
  const x = r();
  if (v.falta) return x < .25 + Math.min(.35, v.falta / 40) ? 'd' : x < .93 || v.aumentos > 2 ? 'c' : 'a' + (1 + Math.floor(r() * 4));
  return x < .75 ? 'p' : x < .99 ? 'a' + (1 + Math.floor(r() * 4)) : 't';
}
function medio(v, r) { // para perto do limite e aposta quando está perto
  const dist = v.limite - v.total;
  if (v.fase === 'cartas') return dist >= 3 ? 'h' : 's';
  if (dist < 0) return v.falta ? 'd' : 'p';
  const bom = v.fase === 'aposta2' ? dist <= 1 : dist <= 1 || (dist >= 4 && dist <= 6), caro = v.falta > Math.max(3, v.fichas * .25);
  if (v.falta) return bom ? (r() < .2 && v.aumentos < 2 ? 'a2' : dist === 0 || !caro || r() < .5 ? 'c' : 'd') : caro || r() < .35 ? 'd' : 'c';
  return bom && r() < .6 ? 'a' + (2 + Math.floor(r() * 3)) : 'p';
}
// Simula as cartas que faltam e devolve W[t] = chance de ganhar parando em t
export function chances(v, r = Math.random, vezes = 350) {
  const W = Array(v.limite + 1).fill(0), pool0 = v.resta.flatMap((q, c) => Array(q).fill(c)), rivais = v.outros.filter(o => o.naMao);
  for (let k = 0; k < vezes; k++) {
    const pool = pool0.slice(), tira = teto => {
      for (let t = 0; t < 12; t++) { const i = Math.floor(r() * pool.length); if (pool[i] <= teto) { const c = pool[i]; pool[i] = pool[pool.length - 1]; pool.pop(); return c; } }
      return Math.max(0, Math.min(teto, 1));
    };
    let melhor = -1, iguais = 0;
    for (const o of rivais) {
      let t = o.abertas.reduce((a, b) => a + b, 0);
      for (let i = 0; i < o.fechadas; i++) t += tira(v.fase === 'aposta1' ? 9 : v.limite - t);
      if (!o.parou && v.fase !== 'aposta2') while (t <= v.limite - 3 && pool.length) t += tira(9);
      if (t > v.limite) continue;
      if (t > melhor) { melhor = t; iguais = 1; } else if (t === melhor) iguais++;
    }
    for (let t = 0; t <= v.limite; t++) W[t] += t > melhor ? 1 : t === melhor ? 1 / (iguais + 1) : 0;
  }
  return W.map(x => x / vezes);
}
// valor de pedir mais uma carta (jogando bem depois dela)
export function valores(v, W) {
  const tudo = v.resta.reduce((a, b) => a + b, 0) || 1, V = [], H = [];
  for (let t = v.limite; t >= 0; t--) { H[t] = 0; v.resta.forEach((q, c) => { if (q && t + c <= v.limite) H[t] += q / tudo * V[t + c]; }); V[t] = Math.max(W[t], H[t]); }
  return { V, H };
}
function dificil(v, r) {
  if (v.fase === 'cartas') { const W = chances(v, r), { H } = valores(v, W); return H[v.total] > W[v.total] ? 'h' : 's'; }
  let forca = 0; const rivais = v.outros.filter(o => o.naMao).length;
  if (v.total <= v.limite) { const W = chances(v, r); forca = v.fase === 'aposta2' ? W[v.total] : valores(v, W).V[v.total]; }
  const justo = 1 / (rivais + 1), blefe = r(), tam = f => 'a' + Math.max(1, Math.round(Math.max(v.pote * f, 2 + v.fichas * f * .14) * (.7 + r() * .6)));
  if (v.falta) {
    const preco = Math.min(v.falta, v.fichas) / (v.pote + Math.min(v.falta, v.fichas)), f = forca - .06 * v.aumentos * (1 - forca) * 2; // quem aumentou costuma ter mão
    if (v.aumentos < 3 && (f > justo + .3 || (blefe < .05 && v.falta <= 4))) return f > .9 && v.fichas <= v.pote ? 't' : tam(.6);
    return f > preco + .03 ? 'c' : 'd';
  }
  if (forca > .88 && v.fichas <= v.pote * 1.5) return 't';
  if (forca > justo + .15) return r() < .85 ? tam(forca > .75 ? .7 : .4) : 'p'; // às vezes esconde a mão boa
  return blefe < .13 ? tam(.55) : 'p';
}
