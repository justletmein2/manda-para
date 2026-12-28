// Regras do Manda, Pára: as mesmas do Hit, Stay (Devil's Plan, temporada 3, episódio 13). Nada de tela aqui.
// A partida inteira sai da semente + lista de jogadas: assim todo celular monta a mesma mesa.
// Jogadas (texto curto): m0 m1 m2 escolhe a carta que mostra · p passa · c acompanha · a5 aumenta 5 · t aposta o máximo · d desiste · h MANDA · s PÁRA · n próxima mão
export const FICHAS = 30, MENOR = 5, MAIOR = 12, CARTAS = 3;
export const BARALHO = [[-1, 7], [1, 7], [2, 6], [3, 5], [4, 4], [5, 3], [6, 2], [7, 1]]; // [valor, quantas] = 35 cartas

export function sorteador(s) { // números "aleatórios" que se repetem com a mesma semente
  s >>>= 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const soma = cs => cs.reduce((a, c) => a + c.v, 0);
export const pote = g => g.posto.reduce((a, b) => a + b, 0);
export const falta = (g, p) => Math.max(...g.posto) - g.posto[p];           // quanto precisa pôr pra acompanhar
export const naMao = (g, p) => !g.elim[p] && !g.fora[p] && !g.est[p];        // ainda disputa esta mão
const lista = g => Array.from({ length: g.n }, (_, i) => (g.inicio + i) % g.n); // lugares, a partir de quem começa a mão
const vivos = g => lista(g).filter(p => naMao(g, p));

export function foto(g) { const { ev, baralho, semente, ...r } = g; return structuredClone(r); }
function contar(g, tipo, d = {}) { if (g.ev) g.ev.push({ tipo, ...d, foto: foto(g) }); }

// A entrada sobe 1 ficha a cada 10 mãos, como no programa. sobe = true: a cada 5 (partida mais rápida)
export function novoJogo(n, semente, gravar = true, sobe = false) {
  const g = { n, semente, sobe, entrada: 1, mao: 0, jogadas: 0, inicio: Math.floor(sorteador(semente)() * n), fichas: Array(n).fill(FICHAS), elim: Array(n).fill(false), ev: gravar ? [] : null };
  comecarMao(g); return g;
}
function comecarMao(g) {
  g.mao++; g.entrada = 1 + Math.floor((g.mao - 1) / (g.sobe ? 5 : 10));
  const sorte = sorteador(g.semente + g.mao * 7919);
  do g.inicio = (g.inicio + 1) % g.n; while (g.elim[g.inicio]);
  const zero = v => Array.from({ length: g.n }, () => (typeof v === 'function' ? v() : v));
  Object.assign(g, { limite: 0, posto: zero(0), cartas: zero(() => []), fora: zero(false), est: zero(false), parou: zero(false), escolha: zero(-1), feito: zero(''), fila: [], vez: -1, fase: 'aposta1', aumentos: 0, res: null });
  for (const p of lista(g)) if (!g.elim[p]) pagar(g, p, g.entrada);
  contar(g, 'entrada');
  g.limite = MENOR + Math.floor(sorte() * (MAIOR - MENOR + 1)); contar(g, 'dado');
  const b = BARALHO.flatMap(([v, q]) => Array(q).fill(v));
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(sorte() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  g.baralho = b;
  for (let i = 0; i < CARTAS; i++) for (const p of lista(g)) if (!g.elim[p]) g.cartas[p].push({ v: b.pop(), ab: false });
  g.fase = 'mostra'; g.fila = vivos(g); g.vez = g.fila[0]; contar(g, 'dar');
}
function abrirAposta(g, fase) {
  g.fase = fase; g.aumentos = 0; g.feito.fill(''); g.fila = vivos(g).filter(p => g.fichas[p] > 0);
  contar(g, 'fase'); seguirAposta(g);
}
function seguirAposta(g) {
  const v = vivos(g); if (v.length < 2) return acertar(g);
  g.fila = g.fila.filter(p => naMao(g, p) && g.fichas[p] > 0);
  // alguém já está sem fichas: ninguém pode aumentar. Se também ninguém deve nada, não há o que decidir
  const nada = maxAumento(g, v[0]) === 0 && g.fila.every(p => falta(g, p) === 0);
  if (g.fila.length && !nada) { g.vez = g.fila[0]; return; }
  g.vez = -1; g.fila = []; if (g.fase === 'aposta1') abrirCartas(g); else acertar(g);
}
function abrirCartas(g) { g.fase = 'cartas'; g.feito.fill(''); g.fila = vivos(g); contar(g, 'fase'); seguirCartas(g); }
// Uma carta por vez, em roda, até todos pararem (ou o baralho acabar). Passar do limite não tira ninguém: um -1 pode salvar.
function seguirCartas(g) {
  if (!g.baralho.length || !g.fila.length) { g.vez = -1; return abrirAposta(g, 'aposta2'); }
  g.vez = g.fila[0];
}
// Mais perto do limite ganha; na mesma soma, quem tem mais cartas; igual nos dois, empate.
const forca = (g, p) => soma(g.cartas[p]) * 100 + g.cartas[p].length;
// As camadas só importam pra quem não tinha fichas nem pra entrada inteira: ele disputa a parte que cobriu.
export function dividir(g) {
  const ganhos = Array(g.n).fill(0); let antes = 0, quem = null;
  for (const nivel of [...new Set(g.posto)].filter(x => x > 0).sort((a, b) => a - b)) {
    const deu = lista(g).filter(p => g.posto[p] >= nivel), valor = (nivel - antes) * deu.length; antes = nivel;
    const el = deu.filter(p => !g.fora[p]), bons = el.filter(p => !g.est[p]);
    let ven = bons.length ? bons : el; // todo mundo passou do limite: empate entre eles
    if (bons.length) { const m = Math.max(...bons.map(p => forca(g, p))); ven = bons.filter(p => forca(g, p) === m); }
    ven.forEach((p, i) => { ganhos[p] += Math.floor(valor / ven.length) + (i < valor % ven.length ? 1 : 0); });
    quem ??= ven;
  }
  return { ganhos, quem };
}
function acertar(g) {
  g.vez = -1; g.fila = []; const v = vivos(g);
  if (v.length > 1) {
    v.forEach(p => g.cartas[p].forEach(c => { if (!c.ab) c.ab = c.fim = true; })); g.fase = 'mostrar'; contar(g, 'mostrar');
    const ps = v.filter(p => soma(g.cartas[p]) > g.limite); ps.forEach(p => { g.est[p] = true; }); if (ps.length) contar(g, 'estouro', { ps });
  }
  const total = pote(g), d = dividir(g);
  g.res = { ...d, pote: total, posto: g.posto.slice(), motivo: v.length < 2 ? 'sozinho' : v.every(p => g.est[p]) ? 'todos' : 'perto', cartas: v.some(p => !d.quem.includes(p) && !g.est[p] && soma(g.cartas[p]) === soma(g.cartas[d.quem[0]])) };
  d.ganhos.forEach((x, p) => { g.fichas[p] += x; }); g.posto = g.posto.map(() => 0); g.fase = 'fimMao'; contar(g, 'ganha');
  const sai = lista(g).filter(p => !g.elim[p] && g.fichas[p] === 0);
  if (sai.length) { sai.forEach(p => { g.elim[p] = true; }); contar(g, 'elimina', { ps: sai }); }
  if (g.elim.filter(x => !x).length === 1) { g.fase = 'fimJogo'; contar(g, 'fim'); }
}
function pagar(g, p, x) { x = Math.min(x, g.fichas[p]); g.fichas[p] -= x; g.posto[p] += x; return x; }

// Faz uma jogada. Devolve false (sem mudar nada) se ela não vale agora.
export function jogar(g, cod) {
  const p = g.vez, k = String(cod)[0], x = Number(String(cod).slice(1));
  if (g.ev) g.ev = [];
  if (g.fase === 'fimMao') { if (cod !== 'n') return false; g.jogadas++; comecarMao(g); return true; }
  if (p < 0) return false;
  if (g.fase === 'mostra') { // cada um escolhe em segredo; as escolhidas viram todas juntas
    if (k !== 'm' || !(x >= 0 && x < CARTAS) || !Number.isInteger(x) || String(cod).length !== 2) return false;
    g.escolha[p] = x; g.feito[p] = 'escolheu'; g.jogadas++; g.fila.shift(); contar(g, 'acao', { p, cod: 'm', valor: 0 });
    if (g.fila.length) { g.vez = g.fila[0]; return true; }
    g.vez = -1; vivos(g).forEach(q => { g.cartas[q][g.escolha[q]].ab = true; }); contar(g, 'abrir'); abrirAposta(g, 'aposta1'); return true;
  }
  if (g.fase === 'cartas') {
    if (cod === 's') { g.parou[p] = true; g.feito[p] = 'PÁRA'; g.fila.shift(); g.jogadas++; contar(g, 'acao', { p, cod, valor: 0 }); }
    else if (cod === 'h') { g.jogadas++; g.feito[p] = 'MANDA'; g.fila.push(g.fila.shift()); g.cartas[p].push({ v: g.baralho.pop(), ab: true }); contar(g, 'carta', { p }); }
    else return false;
    seguirCartas(g); return true;
  }
  const f = falta(g, p); let valor = 0;
  if (cod === 'p') { if (f) return false; g.feito[p] = 'passou'; }
  else if (cod === 'c') { if (!f) return false; valor = pagar(g, p, f); g.feito[p] = g.fichas[p] ? 'acompanhou' : 'all-in'; }
  else if (cod === 'd') { if (!f) return false; g.fora[p] = true; g.feito[p] = 'desistiu'; }
  else if ((cod === 't' && maxAumento(g, p) > 0) || (k === 'a' && Number.isInteger(x) && x >= 1 && x <= maxAumento(g, p))) {
    valor = pagar(g, p, f + (cod === 't' ? maxAumento(g, p) : x)); g.feito[p] = g.fichas[p] ? `aumentou ${valor - f}` : 'all-in';
  } else return false;
  g.jogadas++; g.fila.shift();
  if (valor > f) { const l = lista(g), i = l.indexOf(p); g.aumentos++; g.fila = [...l.slice(i + 1), ...l.slice(0, i)].filter(q => naMao(g, q) && g.fichas[q] > 0); } // aumentou: todos respondem
  contar(g, 'acao', { p, cod, valor }); seguirAposta(g); return true;
}
// Teto do programa: ninguém aposta mais do que quem tem menos fichas na mão consegue cobrir.
export function maxAumento(g, p) { return Math.max(0, Math.min(...vivos(g).map(q => g.fichas[q] + g.posto[q])) - Math.max(...g.posto)); }
// O que o jogador p enxerga: as cartas dele, as abertas dos outros e quantas de cada ainda não apareceram.
export function visao(g, p) {
  const conta = new Map(BARALHO), tira = v => conta.set(v, conta.get(v) - 1), minhas = g.cartas[p].map(c => c.v); minhas.forEach(tira);
  const outros = [];
  for (let q = 0; q < g.n; q++) {
    if (q === p || g.elim[q]) continue;
    const ab = g.cartas[q].filter(c => c.ab).map(c => c.v); ab.forEach(tira);
    outros.push({ q, abertas: ab, fechadas: g.cartas[q].length - ab.length, naMao: naMao(g, q), parou: g.parou[q], aumentou: g.feito[q].startsWith('aumentou'), fichas: g.fichas[q] });
  }
  return { minhas, total: minhas.reduce((a, b) => a + b, 0), outros, resta: [...conta], limite: g.limite, fase: g.fase, pote: pote(g), falta: falta(g, p), fichas: g.fichas[p], aumentos: g.aumentos, max: maxAumento(g, p) };
}
export function chanceEstourar(v) { // só os bots usam
  let ruim = 0, tudo = 0; for (const [c, q] of v.resta) { tudo += q; if (v.total + c > v.limite) ruim += q; }
  return tudo ? ruim / tudo : 1;
}
