// node testar.mjs : confere as regras e joga milhares de partidas entre bots
import assert from 'node:assert';
import * as L from './public/js/logica.js';
import { pensar } from './public/js/bots.js';
const total = g => g.fichas.reduce((a, b) => a + b, 0) + L.pote(g);
// mesa montada na mão: 3 cartas de cada (a 1ª é a mostrada), limite, próximas cartas e fichas
function mesa(limite, cartas, vem = [], fichas) {
  const g = L.novoJogo(cartas.length, 1); g.inicio = 0; g.limite = limite; g.cartas = cartas.map(c => c.map(v => ({ v, ab: false }))); g.baralho = [...Array(20).fill(1), ...vem.slice().reverse()];
  if (fichas) g.fichas = fichas.slice(); g.fila = cartas.map((_, i) => i); g.vez = 0; cartas.forEach(() => assert(L.jogar(g, 'm0'))); return g;
}
const faz = (g, ...cs) => cs.forEach(c => assert(L.jogar(g, c), `${c} deveria valer em ${g.fase}`));
assert.equal(L.BARALHO.reduce((a, [, q]) => a + q, 0), 35);
let g = L.novoJogo(4, 77); assert.deepEqual(g.posto, [1, 1, 1, 1]); assert.equal(g.fase, 'mostra'); assert(g.cartas.every(c => c.length === 3 && c.every(x => !x.ab)));
const vistos = new Set(), primeiros = new Set(); for (let s = 0; s < 400; s++) { const x = L.novoJogo(2, s * 31); vistos.add(x.limite); primeiros.add(x.inicio); assert.equal(x.baralho.length, 29); } assert.deepEqual([...vistos].sort((a, b) => a - b), [5, 6, 7, 8, 9, 10, 11, 12]); assert.equal(primeiros.size, 2);
// escolha da carta mostrada: em segredo até todos escolherem
g = L.novoJogo(2, 5); assert(!L.jogar(g, 'p')); assert(!L.jogar(g, 'm3')); assert(!L.jogar(g, 'm')); faz(g, 'm2'); assert(g.cartas.flat().every(c => !c.ab)); faz(g, 'm1'); assert.equal(g.cartas.flat().filter(c => c.ab).length, 2); assert.equal(g.fase, 'aposta1');
// passou do limite e continua: um -1 salva
g = mesa(8, [[4, 3, 2], [2, 2, 3]], [-1]); faz(g, 'p', 'p'); assert.equal(g.fase, 'cartas'); assert.equal(g.vez, 0); assert(!g.est[0]); faz(g, 'h', 's', 's', 'p', 'p'); assert.deepEqual(g.res.quem, [0]); assert.deepEqual(g.fichas, [31, 29]);
// uma carta por vez, em roda; quem parou não volta
g = mesa(12, [[1, 1, 1], [1, 1, 2], [2, 2, 2]], [3, 3, 3]); faz(g, 'p', 'p', 'p', 'h'); assert.equal(g.vez, 1); faz(g, 's', 'h'); assert.equal(g.vez, 0); faz(g, 'h'); assert.equal(g.vez, 2); faz(g, 's', 's'); assert.equal(g.fase, 'aposta2'); assert.equal(g.vez, 0);
// continua acima do limite e, no fim, perde
g = mesa(8, [[4, 3, 2], [2, 2, 2]], [5, 4]); faz(g, 'p', 'p', 'h', 's', 'h', 's'); assert.equal(g.fase, 'aposta2'); assert(!g.est[0]); faz(g, 'a3', 'c'); assert(g.est[0]); assert.deepEqual(g.fichas, [26, 34]);
// mesma soma: mais cartas ganha; igual nos dois: divide
g = mesa(9, [[4, 3, 2], [3, 3, 2]], [1]); faz(g, 'p', 'p', 's', 'h', 's', 'p', 'p'); assert.deepEqual(g.res.quem, [1]); assert(g.res.cartas);
g = mesa(9, [[4, 3, 2], [3, 3, 3]]); faz(g, 'a4', 'c', 's', 's', 'p', 'p'); assert.deepEqual(g.fichas, [30, 30]);
// todos passaram: divide, e a sobra começa por quem abriu a mão
g = mesa(5, [[4, 3, 2], [6, 1, 1], [3, 3, 3]]); faz(g, 'p', 'p', 'p', 's', 's', 's', 'p', 'p', 'p'); assert.equal(g.res.motivo, 'todos'); assert.deepEqual(g.fichas, [30, 30, 30]);
g = mesa(5, [[4, 3, 2], [6, 1, 1], [3, 3, 3]]); faz(g, 'a1', 'a1', 'd', 'd', ); assert.equal(g.res.motivo, 'sozinho'); assert(!g.cartas[1][1].ab); assert.deepEqual(g.fichas, [28, 33, 29]);
// teto da aposta: as fichas de quem tem menos
g = mesa(10, [[4, 3, 2], [3, 3, 2], [1, 1, 1]], [], [40, 20, 5]); assert.equal(L.maxAumento(g, 0), 5); assert(!L.jogar(g, 'a6')); faz(g, 't'); assert.equal(g.fichas[0], 35); faz(g, 'c', 'c'); assert.equal(g.fase, 'cartas'); faz(g, 's', 's', 's'); assert.equal(g.fase, 'fimMao'); assert.deepEqual(g.elim, [false, false, true]); // sem fichas não há 2ª aposta
g = mesa(10, [[4, 3, 2], [3, 3, 2], [1, 1, 1]], [], [40, 20, 5]); faz(g, 'a2', 'c', 'd'); faz(g, 's', 's'); assert.equal(L.maxAumento(g, 0), 18); // o mais pobre desistiu: o teto sobe
// entrada: 1, 2 na 11ª mão, 3 na 21ª
g = L.novoJogo(2, 9); const ent = []; for (let i = 0; i < 21; i++) { ent.push(g.entrada); g.fichas = [90, 90]; while (g.fase !== 'fimMao') L.jogar(g, { mostra: 'm0', cartas: 's' }[g.fase] || 'p'); L.jogar(g, 'n'); } assert.deepEqual([ent[0], ent[9], ent[10], ent[19], ent[20]], [1, 1, 2, 2, 3]);
// quem não tem a entrada inteira disputa só a parte que cobriu
g = mesa(10, [[5, 4, 1], [5, 3, 1], [4, 1, 1]], [], [0, 9, 9]); g.posto = [1, 3, 3]; faz(g, 's', 's', 's'); assert.deepEqual(g.fichas, [3, 13, 9]);
// o que o bot enxerga
g = mesa(8, [[4, 3, 1], [6, 5, 2]]); const v = L.visao(g, 0); assert.equal(v.resta.reduce((a, [, q]) => a + q, 0), 31); assert.deepEqual(v.outros[0].abertas, [6]); assert(!JSON.stringify(v.outros).includes('5')); assert.equal(v.outros[0].fechadas, 2);
// partidas inteiras
const vit = { facil: 0, medio: 0, dificil: 0 }, maos = []; let pior = 0, blefes = 0;
function partida(niveis, s, sobe = false) {
  const n = niveis.length, g = L.novoJogo(n, s, true, sobe), cods = []; let k = 0;
  while (g.fase !== 'fimJogo') {
    assert(++k < 40000, 'partida sem fim'); const p = g.vez, t = performance.now(), vis = p >= 0 && L.visao(g, p), c = p < 0 ? 'n' : pensar(vis, niveis[p]); pior = Math.max(pior, performance.now() - t);
    if (niveis[p] === 'dificil' && c[0] === 'a' && vis.total > vis.limite) blefes++;
    assert(L.jogar(g, c), `${niveis[p]} fez ${c} em ${g.fase}`); cods.push(c); assert.equal(total(g), 30 * n); assert(g.fichas.every(x => x >= 0));
  }
  const h = L.novoJogo(n, s, false, sobe); cods.forEach(c => assert(L.jogar(h, c))); assert.deepEqual(h.fichas, g.fichas); // replay igual: base do online
  return [g.fichas.findIndex(x => x > 0), g.mao, cods.length];
}
const jogs = [];
for (let s = 0; s < 150; s++) { const ns = [['facil', 'medio', 'dificil'], ['medio', 'dificil', 'facil'], ['dificil', 'facil', 'medio']][s % 3], [q, m, j] = partida(ns, s * 101); vit[ns[q]]++; maos.push(m); jogs.push(j); }
const duelo = (a, b) => { let x = 0; for (let s = 0; s < 150; s++) x += partida(s % 2 ? [a, b] : [b, a], s * 57)[0] === (s % 2 ? 0 : 1); return Math.round(x / 1.5) + '%'; };
maos.sort((a, b) => a - b);
console.log('3 na mesa, vitórias:', vit, '| difícil x médio', duelo('dificil', 'medio'), '| difícil x fácil', duelo('dificil', 'facil'), '| médio x fácil', duelo('medio', 'facil'));
const curtas = []; for (let s = 0; s < 40; s++) curtas.push(partida(['facil', 'medio', 'dificil', 'dificil'], s, true)); curtas.sort((a, b) => a[1] - b[1]);
assert(curtas.at(-1)[1] < 200);
console.log('com a entrada a cada 5: metade até', curtas[20][1], 'maior', curtas.at(-1)[1], '| a cada 10: metade até', maos[75], '· maior', maos.at(-1), '| jogadas máx', Math.max(...jogs), '| pior tempo do bot', pior.toFixed(0) + ' ms', '| blefes com mão passada', blefes);
console.log('tudo certo');
