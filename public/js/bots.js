// Os três bots. Eles recebem só a "visao" (o que um jogador de verdade enxergaria): não espiam carta fechada.
// K: calibragem do bot difícil (medida contra o médio)
import { chanceEstourar } from './logica.js';
const K = { s: .1, d: .4, d2: .8, re: .25, m: .02, max: .8, va: .12, b: .08, ag: .08, pa: .18 };
export const NIVEIS = { facil: 'Fácil', medio: 'Médio', dificil: 'Difícil' };

export function pensar(v, nivel, r = Math.random) {
  const cod = { facil, medio, dificil }[nivel](v, r);
  if (v.fase === 'cartas' || v.fase === 'mostra') return cod;
  if (cod === 't') return v.max ? 't' : v.falta ? 'c' : 'p';
  // arruma jogadas que não cabem na situação
  if (cod[0] === 'a') { const x = Math.min(Math.round(Number(cod.slice(1))), v.max); return x >= 1 ? 'a' + x : v.falta ? 'c' : 'p'; }
  if (cod === 'c' && !v.falta) return 'p';
  if ((cod === 'd' || cod === 'p') && !v.falta) return 'p';
  return cod === 'p' ? 'c' : cod;
}
function facil(v, r) { // quase no acaso
  if (v.fase === 'mostra') return 'm' + Math.floor(r() * 3);
  if (v.fase === 'cartas') return v.minhas.length < 8 && r() < (chanceEstourar(v) > .85 ? .15 : .5) ? 'h' : 's';
  const x = r();
  if (v.falta) return x < .25 + Math.min(.35, v.falta / 40) ? 'd' : x < .93 || v.aumentos > 2 ? 'c' : 'a' + (1 + Math.floor(r() * 4));
  return x < .75 ? 'p' : x < .99 ? 'a' + (1 + Math.floor(r() * 4)) : 't';
}
const menor = v => 'm' + v.minhas.indexOf(Math.min(...v.minhas));
function medio(v, r) { // para perto do limite e aposta quando está perto
  const dist = v.limite - v.total;
  if (v.fase === 'mostra') return r() < .6 ? menor(v) : 'm' + Math.floor(r() * 3);
  if (v.fase === 'cartas') return dist >= 2 || (dist < 0 && dist >= -2 && v.minhas.length < 7) ? 'h' : 's'; // passou por pouco: tenta um -1
  const caro = v.falta > Math.max(3, v.fichas * .25);
  if (dist < 0) return v.falta && (v.fase === 'aposta2' || dist < -1 || caro) ? 'd' : 'c';
  const bom = v.fase === 'aposta2' ? dist <= 1 : dist <= 5;
  if (v.falta) return bom ? (r() < .2 && v.aumentos < 2 ? 'a2' : dist <= 1 || !caro || r() < .5 ? 'c' : 'd') : caro || r() < .35 ? 'd' : 'c';
  return bom && r() < .5 ? 'a' + (2 + Math.floor(r() * 3)) : 'p';
}
// Simula as cartas que faltam. Devolve ganha(total, quantas cartas) = chance de levar o pote parando assim
export function chances(v, r = Math.random, vezes = 300) {
  const pool0 = v.resta.flatMap(([c, q]) => Array(q).fill(c)), rivais = v.outros.filter(o => o.naMao), sims = [];
  for (let k = 0; k < vezes; k++) {
    const pool = pool0.slice(), tira = () => { const i = Math.floor(r() * pool.length), c = pool[i]; pool[i] = pool[pool.length - 1]; pool.pop(); return c; };
    let melhor = -1e9, iguais = 0;
    for (const o of rivais) {
      const visto = o.abertas.reduce((a, b) => a + b, 0); let t, n = o.abertas.length + o.fechadas;
      for (let k = 0; ; k++) { // quem parou ou aumentou provavelmente está perto do limite: sorteia de novo as mãos que não combinam
        const saiu = []; t = visto; for (let i = 0; i < o.fechadas; i++) { const c = tira(); saiu.push(c); t += c; }
        const perto = t <= v.limite && t >= v.limite - (o.parou ? 1 : 5);
        if (k > 9 || !(o.parou || o.aumentou) || perto || r() < (o.aumentou ? K.ag : K.pa)) break;
        pool.push(...saiu);
      }
      if (!o.parou && v.fase !== 'aposta2') while (pool.length && n < 9 && (t <= v.limite - 2 || (t > v.limite && t <= v.limite + 2 && n < 7))) { t += tira(); n++; }
      const f = t > v.limite ? -1e6 : t * 100 + n;
      if (f > melhor) { melhor = f; iguais = 1; } else if (f === melhor) iguais++;
    }
    sims.push([melhor, iguais]);
  }
  const memo = new Map();
  return (t, n) => {
    const f = t > v.limite ? -1e6 : t * 100 + n; if (memo.has(f)) return memo.get(f);
    const x = sims.reduce((a, [m, i]) => a + (f > m ? 1 : f === m ? 1 / (i + 1) : 0), 0) / vezes; memo.set(f, x); return x;
  };
}
// Valor da mão pedindo até "fundo" cartas e parando na melhor hora; e o valor de pedir agora
export function valores(v, ganha, fundo = 6) {
  const tudo = v.resta.reduce((a, [, q]) => a + q, 0) || 1, memo = new Map();
  const pedir = (t, n, f) => v.resta.reduce((a, [c, q]) => a + (q ? q / tudo * valor(t + c, n + 1, f - 1) : 0), 0);
  const valor = (t, n, f) => { const k = `${t}|${n}`; if (!memo.has(k)) memo.set(k, f ? Math.max(ganha(t, n), pedir(t, n, f)) : ganha(t, n)); return memo.get(k); };
  const n = v.minhas.length; return { valor: valor(v.total, n, fundo), pedir: pedir(v.total, n, fundo), parar: ganha(v.total, n) };
}
function dificil(v, r) {
  if (v.fase === 'mostra') return r() < .7 ? menor(v) : 'm' + Math.floor(r() * 3); // esconde quase sempre as cartas que contam a história
  const x = valores(v, chances(v, r));
  if (v.fase === 'cartas') return x.pedir > x.parar && v.minhas.length < 12 ? 'h' : 's';
  const forca = v.fase === 'aposta2' ? x.parar : x.valor, rivais = v.outros.filter(o => o.naMao).length;
  const justo = 1 / (rivais + 1), blefe = r(), tam = f => 'a' + Math.max(1, Math.round((v.pote * f + v.fichas * f * K.s) * (.7 + r() * .6)));
  if (v.falta) {
    // quem aumentou costuma ter mão boa: desconta um pouco, mais quando a aposta é grande
    const paga = Math.min(v.falta, v.fichas), preco = paga / (v.pote + paga), f = forca * (1 - Math.min(K.d, paga / (v.fichas + 1) * K.d2) * (1 - forca));
    if (v.aumentos < 3 && f > justo + K.re) return f > .85 ? 't' : tam(.6);
    return f > preco + K.m ? 'c' : 'd';
  }
  if (forca > K.max) return r() < .6 ? 't' : tam(.9);
  if (forca > justo + K.va) return r() < .9 ? tam(forca > .7 ? .9 : .5) : 'p'; // às vezes esconde a mão boa
  return blefe < K.b ? tam(.4) : 'p';
}
