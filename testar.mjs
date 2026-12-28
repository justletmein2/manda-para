// node testar.mjs : confere as regras e joga milhares de partidas entre bots
import assert from 'node:assert';
import * as L from './public/js/logica.js';
import { pensar } from './public/js/bots.js';
const total = g => g.fichas.reduce((a, b) => a + b, 0) + L.pote(g);
// mesa montada na mão: cartas (1ª aberta, 2ª fechada), limite e próximas cartas do baralho
function mesa(limite, cartas, vem = [], fichas) {
  const g = L.novoJogo(cartas.length, 1); g.inicio = 0; g.limite = limite; g.cartas = cartas.map(([a, b]) => [{ v: a, ab: true }, { v: b, ab: false }]); g.baralho = vem.slice().reverse();
  if (fichas) g.fichas = fichas.slice(); g.fila = cartas.map((_, i) => i); g.vez = 0; return g;
}
const faz = (g, ...cs) => cs.forEach(c => assert(L.jogar(g, c), `${c} deveria valer em ${g.fase}`));
// começo
let g = L.novoJogo(4, 77); assert.deepEqual(g.posto, [1, 1, 1, 1]); assert.deepEqual(g.fichas, [29, 29, 29, 29]); assert(g.limite >= 5 && g.limite <= 12); assert(g.cartas.every(c => c.length === 2 && c[0].ab && !c[1].ab));
const vistos = new Set(); for (let s = 0; s < 400; s++) { const x = L.novoJogo(2, s * 31); vistos.add(x.limite); assert.equal(x.baralho.length, 20); } assert.equal(vistos.size, 8);
// mais perto ganha
g = mesa(10, [[4, 3], [5, 3]], [2]); faz(g, 'p', 'p', 'h', 's', 's', 'p', 'p'); assert.deepEqual(g.res.quem, [0]); assert.deepEqual(g.fichas, [31, 29]); assert.equal(g.fase, 'fimMao');
// aumentar, acompanhar, desistir; quem desiste perde o que pôs
g = mesa(10, [[4, 3], [5, 3], [1, 1]]); assert(!L.jogar(g, 'c')); assert(!L.jogar(g, 'd')); assert(!L.jogar(g, 'a99')); faz(g, 'a3'); assert(!L.jogar(g, 'p')); faz(g, 'c', 'a2'); assert.equal(g.vez, 0); faz(g, 'd', 'c'); assert.equal(g.fase, 'cartas'); assert.equal(g.vez, 1); faz(g, 's', 's', 'p', 'p'); assert.deepEqual(g.fichas, [26, 40, 24]);
// todos desistem: leva sem mostrar
g = mesa(10, [[4, 3], [5, 3]]); faz(g, 'a5', 'd'); assert.equal(g.fichas[0], 31); assert(!g.cartas[0][1].ab);
// estouro na hora
g = mesa(8, [[4, 3], [2, 2]], [6]); faz(g, 'p', 'p', 'h'); assert(g.est[0]); assert.deepEqual(g.res.quem, [1]);
// duas primeiras cartas já passam: segredo na 1ª aposta, estouro na fase de cartas
g = mesa(5, [[4, 3], [2, 2], [1, 2]]); assert(!g.est[0]); faz(g, 'p', 'p', 'p'); assert(g.est[0]); assert.equal(g.vez, 1);
g = mesa(5, [[4, 3], [2, 6]]); faz(g, 'p', 'p'); assert.equal(g.res.motivo, 'todos'); assert.deepEqual(g.fichas, [30, 30]);
// empate divide
g = mesa(9, [[4, 3], [5, 2]]); faz(g, 'a4', 'c', 's', 's', 'p', 'p'); assert.deepEqual(g.fichas, [30, 30]);
// all-in com menos fichas: só leva a parte que cobriu
g = mesa(10, [[5, 5], [5, 4], [5, 3]], [], [4, 29, 29]); faz(g, 't', 'a10', 'c', 's', 's', 's', 'p', 'p'); assert.deepEqual(g.res.quem, [0]); assert.deepEqual(g.fichas, [15, 35, 15]);
g = mesa(10, [[5, 5], [5, 3]], [], [29, 3]); faz(g, 't', 'c', 's', 's'); assert.equal(g.fase, 'fimJogo'); assert.deepEqual(g.elim, [false, true]);
g = mesa(10, [[5, 3], [5, 5]], [], [29, 3]); faz(g, 't', 'c', 's', 's'); assert.deepEqual(g.fichas, [26, 8]); // o excesso volta
// chance de estourar
g = mesa(8, [[4, 3], [6, 6]]); const v = L.visao(g, 0); assert.equal(v.resta.reduce((a, b) => a + b), 21); assert(Math.abs(L.chanceEstourar(v) - 17 / 21) < 1e-9);
assert(!JSON.stringify(v.outros).includes('"v"')); assert.deepEqual(v.outros[0].abertas, [6]); // carta fechada do outro não aparece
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
console.log('com a entrada subindo: metade até', curtas[20][1], 'maior', curtas.at(-1)[1], '| entrada fixa: metade até', maos[75], '· maior', maos.at(-1), '| jogadas máx', Math.max(...jogs), '| pior tempo do bot', pior.toFixed(0) + ' ms', '| blefes com mão estourada', blefes);
console.log('tudo certo');
