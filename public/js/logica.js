// Regras do Hit, Stay. Nada de tela aqui.
// A partida inteira sai da semente + lista de jogadas: assim todo celular monta a mesma mesa.
// Jogadas (texto curto): p passa · c acompanha · a5 aumenta 5 · t all-in · d desiste · h HIT · s STAY · n próxima mão
export const FICHAS = 30, MENOR = 5, MAIOR = 12, VALORES = [1, 2, 3, 4, 5, 6], COPIAS = 4;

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

// sobe: a entrada aumenta 1 ficha a cada 5 mãos (opção da mesa, pra partida acabar mais cedo)
export function novoJogo(n, semente, gravar = true, sobe = false) {
  const g = { n, semente, sobe, entrada: 1, mao: 0, jogadas: 0, inicio: n - 1, fichas: Array(n).fill(FICHAS), elim: Array(n).fill(false), ev: gravar ? [] : null };
  comecarMao(g); return g;
}
function comecarMao(g) {
  g.mao++; if (g.sobe) g.entrada = 1 + Math.floor((g.mao - 1) / 5);
  const sorte = sorteador(g.semente + g.mao * 7919);
  do g.inicio = (g.inicio + 1) % g.n; while (g.elim[g.inicio]);
  const zero = v => Array.from({ length: g.n }, () => (typeof v === 'function' ? v() : v));
  Object.assign(g, { limite: 0, posto: zero(0), cartas: zero(() => []), fora: zero(false), est: zero(false), parou: zero(false), feito: zero(''), fila: [], vez: -1, fase: 'aposta1', aumentos: 0, res: null });
  for (const p of lista(g)) if (!g.elim[p]) pagar(g, p, g.entrada);
  contar(g, 'entrada');
  g.limite = MENOR + Math.floor(sorte() * (MAIOR - MENOR + 1)); contar(g, 'dado');
  const b = VALORES.flatMap(v => Array(COPIAS).fill(v));
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(sorte() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  g.baralho = b;
  for (const aberta of [true, false]) for (const p of lista(g)) if (!g.elim[p]) g.cartas[p].push({ v: b.pop(), ab: aberta });
  contar(g, 'dar'); abrirAposta(g, 'aposta1');
}
function abrirAposta(g, fase) {
  g.fase = fase; g.aumentos = 0; g.feito.fill(''); g.fila = vivos(g).filter(p => g.fichas[p] > 0);
  contar(g, 'fase'); seguirAposta(g);
}
function seguirAposta(g) {
  const v = vivos(g); if (v.length < 2) return acertar(g);
  g.fila = g.fila.filter(p => naMao(g, p) && g.fichas[p] > 0);
  // sobrou só um com fichas e ele não deve nada: não há contra quem apostar
  const sozinho = v.filter(p => g.fichas[p] > 0).length < 2 && g.fila.every(p => falta(g, p) === 0);
  if (g.fila.length && !sozinho) { g.vez = g.fila[0]; return; }
  g.vez = -1; if (g.fase === 'aposta1') abrirCartas(g); else acertar(g);
}
function abrirCartas(g) {
  g.fase = 'cartas'; g.feito.fill(''); contar(g, 'fase');
  const ps = vivos(g).filter(p => soma(g.cartas[p]) > g.limite); // as 2 primeiras já passavam: o blefe acaba aqui
  if (ps.length) estourar(g, ps);
  seguirCartas(g);
}
function estourar(g, ps) { for (const p of ps) { g.est[p] = true; g.cartas[p].forEach(c => { c.ab = true; }); } contar(g, 'estouro', { ps }); }
function seguirCartas(g) {
  const v = vivos(g); if (v.length < 2) return acertar(g);
  const p = v.find(x => !g.parou[x]);
  if (p === undefined) return abrirAposta(g, 'aposta2');
  g.vez = p;
}
// Divide o pote em camadas: quem deu all-in com menos fichas só disputa a parte que conseguiu cobrir.
export function dividir(g) {
  const ganhos = Array(g.n).fill(0); let antes = 0, quem = null;
  for (const nivel of [...new Set(g.posto)].filter(x => x > 0).sort((a, b) => a - b)) {
    const deu = lista(g).filter(p => g.posto[p] >= nivel), valor = (nivel - antes) * deu.length; antes = nivel;
    const el = deu.filter(p => !g.fora[p]), bons = el.filter(p => !g.est[p]);
    let ven = bons.length ? bons : el; // todo mundo estourou: empate entre eles
    if (bons.length) { const m = Math.max(...bons.map(p => soma(g.cartas[p]))); ven = bons.filter(p => soma(g.cartas[p]) === m); }
    ven.forEach((p, i) => { ganhos[p] += Math.floor(valor / ven.length) + (i < valor % ven.length ? 1 : 0); });
    quem ??= ven;
  }
  return { ganhos, quem };
}
function acertar(g) {
  g.vez = -1; g.fila = []; const v = vivos(g);
  if (v.length > 1) { v.forEach(p => g.cartas[p].forEach(c => { c.ab = true; })); g.fase = 'mostrar'; contar(g, 'mostrar'); }
  const total = pote(g), d = dividir(g);
  g.res = { ...d, pote: total, posto: g.posto.slice(), motivo: v.length > 1 ? 'perto' : v.length ? 'sozinho' : 'todos' };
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
  if (g.fase === 'cartas') {
    if (cod === 's') { g.parou[p] = true; g.feito[p] = 'STAY'; g.jogadas++; contar(g, 'acao', { p, cod, valor: 0 }); }
    else if (cod === 'h') { g.jogadas++; g.feito[p] = 'HIT'; g.cartas[p].push({ v: g.baralho.pop(), ab: true }); contar(g, 'carta', { p }); if (soma(g.cartas[p]) > g.limite) estourar(g, [p]); }
    else return false;
    seguirCartas(g); return true;
  }
  const f = falta(g, p); let valor = 0;
  if (cod === 'p') { if (f) return false; g.feito[p] = 'passou'; }
  else if (cod === 'c') { if (!f) return false; valor = pagar(g, p, f); g.feito[p] = g.fichas[p] ? 'acompanhou' : 'all-in'; }
  else if (cod === 'd') { if (!f) return false; g.fora[p] = true; g.feito[p] = 'desistiu'; }
  else if (cod === 't' || (k === 'a' && Number.isInteger(x) && x >= 1 && f + x <= g.fichas[p])) {
    valor = pagar(g, p, cod === 't' ? g.fichas[p] : f + x); g.feito[p] = g.fichas[p] ? `aumentou ${x}` : 'all-in';
  } else return false;
  g.jogadas++; g.fila.shift();
  if (valor > f) { const l = lista(g), i = l.indexOf(p); g.aumentos++; g.fila = [...l.slice(i + 1), ...l.slice(0, i)].filter(q => naMao(g, q) && g.fichas[q] > 0); } // aumentou: todos respondem
  contar(g, 'acao', { p, cod, valor }); seguirAposta(g); return true;
}
// maior aumento que ainda faz sentido (o que o adversário mais rico consegue cobrir)
export function maxAumento(g, p) {
  const topo = Math.max(...g.posto), outros = vivos(g).filter(q => q !== p).map(q => g.fichas[q] + g.posto[q]);
  return Math.max(0, Math.min(g.fichas[p] - falta(g, p), Math.max(0, ...outros) - topo));
}
// O que o jogador p enxerga: as cartas dele, as abertas dos outros e quantas de cada ainda não apareceram.
export function visao(g, p) {
  const resta = [0, ...VALORES.map(() => COPIAS)], minhas = g.cartas[p].map(c => c.v); minhas.forEach(v => resta[v]--);
  const outros = [];
  for (let q = 0; q < g.n; q++) {
    if (q === p || g.elim[q]) continue;
    const ab = g.cartas[q].filter(c => c.ab).map(c => c.v); ab.forEach(v => resta[v]--);
    outros.push({ q, abertas: ab, fechadas: g.cartas[q].length - ab.length, naMao: naMao(g, q), parou: g.parou[q], fichas: g.fichas[q] });
  }
  return { minhas, total: minhas.reduce((a, b) => a + b, 0), outros, resta, limite: g.limite, fase: g.fase, pote: pote(g), falta: falta(g, p), fichas: g.fichas[p], aumentos: g.aumentos, max: maxAumento(g, p) };
}
export function chanceEstourar(v) { // de 0 a 1, no próximo HIT
  const tudo = v.resta.reduce((a, b) => a + b, 0); let ruim = 0;
  v.resta.forEach((q, c) => { if (v.total + c > v.limite) ruim += q; });
  return tudo ? ruim / tudo : 1;
}
