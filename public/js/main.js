// Manda, Pára: telas e fluxo. As regras ficam em logica.js, os bots em bots.js.
import { avatarSVG, comemoracaoHTML, lookPadrao, normalizar, nivelDe } from '/forma-palavras/js/avatar.js';
import { abrirEditorBoneco } from '/forma-palavras/js/boneco-editor.js';
import * as L from './logica.js';
import { pensar, NIVEIS } from './bots.js';
import { carta, pilhas, fichinha, CORES } from './desenho.js';
import * as A from './audio.js';
import * as net from './net.js';

const PREVIA = !!globalThis.__PREVIA, $ = id => document.getElementById(id), params = new URLSearchParams(location.search);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const guardado = { ler(k) { try { return localStorage.getItem(k); } catch { return null; } }, por(k, v) { try { localStorage.setItem(k, v); } catch {} } };
const calmo = matchMedia('(prefers-reduced-motion:reduce)').matches, plural = n => `${n} ficha${n === 1 ? '' : 's'}`;
const ROBO = i => normalizar({ tipo: 'robo', corRobo: ['azul', 'cobre', 'verde'][i % 3], modeloRobo: ['quadrado', 'redondo', 'tv'][i % 3], olhos: 'normal', boca: 'sorriso', fundo: ['areia', 'areia', 'areia'][i % 3], comemora: 'danca', frase: 'ganhei' });
const GENTE = [null, { tipo: 'gato', fundo: 'pessego' }, { tipo: 'passaro', fundo: 'ceu' }, { tipo: 'alien', corAlien: 'verde', fundo: 'areia' }].map(l => l && normalizar(l));
const NOME_BOT = ['Zeca', 'Nina', 'Tuca'];
const S = {
  modo: null, fase: 'inicio',               // modo: 'local' | 'online'   fase: inicio | sala | jogo | fim
  code: null, meta: null, players: {}, sairSala: null, round: -1,
  g: null, f: null, jogs: [],               // motor, foto que está na tela, quem joga ({id,name,look,bot})
  visto: -1, foco: 0, ocupado: false, partida: 0, aumento: 2, armado: false, enviado: -1, desde: 0, feitas: [], vir: [],
};
const cfg = { lugares: { bots: ['pessoa', 'medio', 'medio', ''], junto: ['pessoa', 'pessoa', '', ''] }, nomes: ['', 'Jogador 2', 'Jogador 3', 'Jogador 4'], sobe: false, tipo: 'bots' };
try { Object.assign(cfg, JSON.parse(guardado.ler('hs_cfg') || '{}')); } catch {}
const salvarCfg = () => guardado.por('hs_cfg', JSON.stringify(cfg));
const agora = () => (S.modo === 'online' ? net.agora() : Date.now()), dormir = ms => new Promise(r => setTimeout(r, ms));
function mostrar(id) { document.querySelectorAll('.tela').forEach(t => t.classList.toggle('ativa', t.id === id)); document.body.classList.toggle('mesa', id === 'telaJogo'); corDaBarra(); scrollTo(0, 0); }
let toastT; function toast(m, ms = 2600) { const t = $('toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), ms); }
const erro = m => { $('erroInicio').textContent = m || ''; };

// ---------- som, tema e regras ----------
function corDaBarra() { document.querySelector('meta[name=theme-color]').content = getComputedStyle(document.documentElement).getPropertyValue(document.body.classList.contains('mesa') ? '--feltro2' : '--ceu').trim(); }
function porSom() { const s = A.temSom(); $('btnSom').innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9Z"/><path d="${s ? 'M16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11' : 'm17 9 5 6m0-6-5 6'}"/></svg>`; $('btnSom').setAttribute('aria-label', s ? 'Desligar o som' : 'Ligar o som'); }
$('btnSom').onclick = () => { A.setSom(!A.temSom()); porSom(); A.som('toque'); }; porSom();
document.addEventListener('pointerdown', A.acordar); document.addEventListener('click', A.acordar);
$('btnRegras').onclick = $('btnRegras2').onclick = () => $('regras').showModal();
$('btnRegrasOk').onclick = () => $('regras').close(); $('regras').onclick = e => { if (e.target === $('regras')) $('regras').close(); };
$('exemplo').innerHTML = [
  [[], '<b>O limite saiu 9.</b> Cada um tem 3 cartas e mostra uma.'],
  [[5, 4, 1], '<b>Você</b> soma 10: passou. Manda mais uma e vem <b>−1</b>: agora tem 9, na mosca. Pára.'],
  [[6, 2, 1], '<b>Bia</b> também soma 9 e pára.'],
  [[3, 2, 2], '<b>Caio</b> soma 7, manda e vem 4: foi pra 11 e desistiu de tentar.'],
  [[], 'Empate em 9, mas você tem 4 cartas e a Bia tem 3. <b>Mais cartas ganha: o pote é seu.</b>'],
].map(([c, t]) => `<div class="l">${c.length ? `<div class="cartas">${c.map(v => carta(v)).join('')}</div>` : ''}<p>${t}</p></div>`).join('');

$('baralho').innerHTML = L.BARALHO.map(([v, q]) => `<div>${carta(v)}<b>${q}x</b></div>`).join('');

// ---------- perfil: o mesmo de todos os jogos ----------
const PK = 'cp_perfil2', PS = () => (net.modoLocal() ? sessionStorage : localStorage);
let P = { tag: '', look: lookPadrao(), xp: 0, ach: {}, pagas: [] };
try { P = { ...P, ...JSON.parse(PS().getItem(PK) || '{}') }; } catch {}
P.look = normalizar(P.look);
const nivel = () => nivelDe(P.xp || 0), publico = () => ({ name: P.tag, look: P.look, lvl: nivel() });
function guardarLocal() { try { PS().setItem(PK, JSON.stringify({ ...JSON.parse(PS().getItem(PK) || '{}'), ...P })); } catch {} }
async function sincronizar() {
  if (!PREVIA && net.onlineDisponivel()) try {
    await net.conectar();
    const r = await net.lerPerfil();
    if (r && r.tag) { P = { ...P, ...r, look: normalizar(r.look), ach: { ...P.ach, ...r.ach }, pagas: r.pagas || [] }; guardarLocal(); }
    else if (P.tag) { if (await net.reservarTag(P.tag)) await net.salvarPerfil({ tag: P.tag, look: P.look, xp: P.xp || 0 }); else { P.tag = ''; guardarLocal(); } }
  } catch (e) { console.warn(e); erro('Sem conexão agora. Dá pra jogar contra bots ou no mesmo celular.'); }
  desenharInicio();
}
function desenharInicio() {
  $('btnSalaFixa').textContent = `Entrar na sala ${guardado.ler('hs_salaFixa') || 'CALU'}`;
  $('btnEditar').innerHTML = avatarSVG(P.look, 64); $('tagResumo').textContent = P.tag || 'Crie seu boneco'; $('nivelResumo').textContent = 'Nv ' + nivel();
}
async function editar() {
  const novo = await abrirEditorBoneco({ perfil: P, pedirNome: !P.tag, salvar: async ({ look, tag }) => {
    if (net.conectado()) {
      if (tag && tag !== P.tag && !(await net.reservarTag(tag, P.tag))) return 'Esse gamertag já tem dono. Tenta outro';
      await net.salvarPerfil(tag ? { look, tag } : { look });
    }
    return null;
  } });
  if (!novo) return false;
  P.look = novo.look; if (novo.tag) P.tag = novo.tag; guardarLocal(); desenharInicio(); return true;
}
$('btnEditar').onclick = $('btnEditar2').onclick = editar;
function darXP(venceu) {
  const chave = `hs:${S.code}:${S.meta.startAt}`; P.pagas = P.pagas || [];
  if (P.pagas.includes(chave)) return;
  P.xp = (P.xp || 0) + 15 + (venceu ? 25 : 0); P.pagas = [...P.pagas, chave].slice(-30); guardarLocal();
  net.salvarPerfil({ xp: P.xp, pagas: P.pagas }).catch(() => {});
}

// ---------- início e salas ----------
$('notaPrevia').hidden = !PREVIA; $('blocoOnline').hidden = PREVIA; if (PREVIA) $('linkHub').hidden = true;
$('codigo').oninput = () => { $('codigo').value = $('codigo').value.toUpperCase().replace(/[^A-Z]/g, ''); };
$('codigo').onkeydown = e => { if (e.key === 'Enter') $('btnEntrar').click(); };
if (params.get('sala')) $('codigo').value = params.get('sala').toUpperCase().slice(0, 4);
const online = (b, fn) => async () => {
  erro(); if (!P.tag && !(await editar())) return;
  b.disabled = true;
  try { await net.conectar(); await fn(); } catch (e) { console.warn(e); S.modo = null; S.fase = 'inicio'; mostrar('telaInicio'); erro(/permission/i.test(e.message || '') ? 'O banco ainda não liberou este jogo (faltam as regras do Firebase).' : 'Não deu certo: ' + (e.message || e)); }
  b.disabled = false;
};
$('btnCriar').onclick = online($('btnCriar'), async () => entrarSala(await net.criarSala()));
$('btnSalaFixa').onclick = online($('btnSalaFixa'), async () => { const c = guardado.ler('hs_salaFixa') || 'CALU'; await net.abrirSalaFixa(c); await entrarSala(c); });
$('btnEntrar').onclick = online($('btnEntrar'), async () => {
  const c = $('codigo').value;
  if (c.length !== 4) return erro('O código tem 4 letras');
  if (net.SALAS_FIXAS.includes(c)) await net.abrirSalaFixa(c); else if (!(await net.salaExiste(c))) return erro('Não achei essa sala');
  await entrarSala(c);
});
function porNaUrl(c) { if (PREVIA) return; const q = new URLSearchParams(location.search); c ? q.set('sala', c) : q.delete('sala'); history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '')); }
async function entrarSala(c) {
  Object.assign(S, { modo: 'online', code: c, round: -1, fase: 'sala', meta: null });
  if (net.SALAS_FIXAS.includes(c)) guardado.por('hs_salaFixa', c);
  porNaUrl(c); $('codigoSala').textContent = c; mostrar('telaSala');
  S.sairSala = await net.entrar(c, publico(), aoMudar);
}
function local(tipo) { cfg.tipo = tipo; Object.assign(S, { modo: 'local', code: null, fase: 'sala', players: {}, round: 0, meta: null }); mostrar('telaSala'); desenharSala(); }
$('btnBots').onclick = () => local('bots'); $('btnJunto').onclick = () => local('junto');
function sair() { S.partida++; S.sairSala?.(); $('passe').hidden = true; Object.assign(S, { modo: null, fase: 'inicio', code: null, meta: null, g: null, sairSala: null, round: -1, ocupado: false }); porNaUrl(null); desenharInicio(); mostrar('telaInicio'); }
$('btnSairSala').onclick = $('btnSairFim').onclick = sair;
let armado = 0; $('btnSairJogo').onclick = () => { if (Date.now() - armado < 2500) return sair(); armado = Date.now(); toast('Toque de novo pra sair da partida'); };
const souHost = () => S.modo !== 'online' || S.meta?.host === net.meuId();
let assumindo = false;
const naSala = () => Object.entries(S.players).filter(([, p]) => p.online).sort((a, b) => (a[1].joined || 0) - (b[1].joined || 0));
function verHost() { // o anfitrião saiu? quem está há mais tempo assume
  if (assumindo || S.players[S.meta.host]?.online) return;
  if (naSala()[0]?.[0] === net.meuId()) { assumindo = true; net.atualizarMeta(S.code, { host: net.meuId() }).catch(() => {}).finally(() => { assumindo = false; }); }
}
function aoMudar(e) {
  S.meta = e.meta; S.players = e.players; if (!S.meta || S.modo !== 'online') return;
  verHost(); const m = S.meta;
  if (m.status === 'lobby') { if (S.fase !== 'sala') { S.partida++; S.ocupado = false; S.fase = 'sala'; S.round = -1; mostrar('telaSala'); } desenharSala(); return; }
  if (!m.ordem || !S.players[net.meuId()]) return;
  if (m.round !== S.round) iniciarOnline(); else refazer();
}
const mudarMeta = d => net.atualizarMeta(S.code, d).catch(() => toast('Conexão fraca… tenta de novo'));
function opcoes(el, lista, atual, pode, ao) {
  el.innerHTML = lista.map(([v, t]) => `<button data-v="${v}" class="${v === atual ? 'on' : ''}" aria-pressed="${v === atual}" ${pode ? '' : 'disabled'}>${t}</button>`).join('');
  el.onclick = e => { const b = e.target.closest('button'); if (b && pode) { A.som('toque'); ao(lista.find(([v]) => String(v) === b.dataset.v)[0]); } };
}
const nomeLugar = i => (cfg.nomes[i] || '').trim() || (i ? `Jogador ${i + 1}` : P.tag || (cfg.lugares[cfg.tipo].filter(t => t === 'pessoa').length > 1 ? 'Jogador 1' : 'Você'));
function desenharSala() {
  const on = S.modo === 'online', h = souHost(), m = S.meta;
  $('cartaoCodigo').hidden = $('cartaoJogadores').hidden = $('cartaoTempo').hidden = $('cartaoBots').hidden = !on; $('cartaoMesa').hidden = on;
  let n;
  if (on) {
    const ls = naSala(), vagas = Math.max(0, 4 - ls.length), bots = Math.min(m.bots || 0, vagas); n = Math.min(4, ls.length) + bots;
    $('qtdJog').textContent = `(${ls.length})`;
    $('listaJog').innerHTML = ls.map(([id, p]) => `<li>${avatarSVG(p.look, 42)}${esc(p.name)}<small>${id === m.host ? 'anfitrião' : id === net.meuId() ? 'você' : 'Nv ' + (Number(p.lvl) || 1)}</small></li>`).join('');
    opcoes($('opBots'), Array.from({ length: vagas + 1 }, (_, i) => [i, i ? String(i) : 'Nenhum']), bots, h, v => mudarMeta({ bots: v }));
    opcoes($('opNivel'), bots ? Object.entries(NIVEIS) : [], m.nivel || 'medio', h, v => mudarMeta({ nivel: v }));
    opcoes($('opTempo'), [[30, '30 s'], [60, '1 min'], [0, 'Sem limite']], m.tempo ?? 60, h, v => mudarMeta({ tempo: v }));
  } else {
    const ls = cfg.lugares[cfg.tipo]; n = ls.filter(Boolean).length;
    $('lugares').innerHTML = ls.map((t, i) => { const gente = t === 'pessoa', look = !t ? null : gente ? (i ? GENTE[i] : P.look) : ROBO(i - 1);
      return `<div class="${t ? '' : 'vago'}">${look ? avatarSVG(look, 42) : '<span></span>'}${gente ? `<input id="nome${i}" data-i="${i}" maxlength="14" value="${esc(nomeLugar(i))}" aria-label="Nome do jogador ${i + 1}" autocomplete="off">` : `<b>${t ? NOME_BOT[i - 1] : 'Lugar vazio'}</b>`}${i ? `<select id="lugar${i}" data-i="${i}" aria-label="Lugar ${i + 1}">${[['pessoa', 'Pessoa'], ...Object.entries(NIVEIS).map(([k, x]) => [k, 'Bot ' + x.toLowerCase()]), ['', 'Vazio']].map(([v, x]) => `<option value="${v}" ${v === t ? 'selected' : ''}>${x}</option>`).join('')}</select>` : '<span class="so">Pessoa</span>'}</div>`; }).join('');
    $('mesaDica').textContent = ls.filter(t => t === 'pessoa').length > 1 ? 'Na troca de vez, uma tela esconde as cartas até o celular chegar na pessoa certa.' : 'De 2 a 4 na mesa. Dá pra misturar pessoas e bots.';
  }
  const sobe = on ? !!m.sobe : cfg.sobe;
  opcoes($('opEntrada'), [[false, 'Igual ao programa'], [true, 'Mais rápida']], sobe, h, v => { if (on) mudarMeta({ sobe: v }); else { cfg.sobe = v; salvarCfg(); desenharSala(); } });
  $('entradaDica').textContent = sobe ? 'A entrada sobe 1 ficha a cada 5 mãos: partida mais curta.' : 'Como no programa: a entrada sobe 1 ficha a cada 10 mãos.';
  $('btnComecar').hidden = !h; $('btnComecar').disabled = n < 2; $('btnComecar').textContent = n < 2 ? 'Falta alguém na mesa' : 'Começar!'; $('esperando').hidden = h;
}
$('lugares').onchange = e => { const i = +e.target.dataset.i; if (e.target.tagName === 'SELECT') cfg.lugares[cfg.tipo][i] = e.target.value; else cfg.nomes[i] = e.target.value.trim().slice(0, 14); salvarCfg(); if (e.target.tagName === 'SELECT') { desenharSala(); $('lugar' + i).focus(); } };
$('btnCompartilhar').onclick = async () => {
  const url = `${location.origin}${location.pathname}?sala=${S.code}`;
  try { if (!navigator.share) throw 0; await navigator.share({ title: 'Manda, Pára', text: `Bora jogar Manda, Pára! Sala ${S.code}`, url }); }
  catch (e) { if (e?.name === 'AbortError') return; try { await navigator.clipboard.writeText(url); toast('Link copiado! Manda pra galera'); } catch { toast('Mande este link: ' + url, 6000); } }
};
function comecar() {
  if (!souHost()) return;
  const semente = Math.floor(Math.random() * 2 ** 31);
  if (S.modo === 'online') {
    const ids = naSala().slice(0, 4).map(([id]) => id), m = S.meta; ids.push(...Array(Math.min(m.bots || 0, 4 - ids.length)).fill('bot:' + (m.nivel || 'medio')));
    if (ids.length < 2) return toast('Precisa de pelo menos 2 na mesa');
    return mudarMeta({ status: 'playing', round: (m.round || 0) + 1, startAt: agora(), semente, ordem: ids.join(','), quebra: null });
  }
  S.jogs = cfg.lugares[cfg.tipo].flatMap((t, i) => (!t ? [] : t === 'pessoa' ? [{ name: nomeLugar(i), look: i ? GENTE[i] : P.look }] : [{ name: NOME_BOT[i - 1], look: ROBO(i - 1), bot: t }]));
  if (S.jogs.length < 2) return;
  novaPartida(L.novoJogo(S.jogs.length, semente, true, cfg.sobe)); rodar(S.g.ev);
}
$('btnComecar').onclick = $('btnDeNovo').onclick = comecar;
$('btnConfig').onclick = () => { if (S.modo === 'online') mudarMeta({ status: 'lobby' }); else { S.fase = 'sala'; mostrar('telaSala'); desenharSala(); } };

// ---------- partida ----------
const gente = () => S.jogs.map((_, i) => i).filter(i => !S.jogs[i].bot);
const nome = p => (S.modo === 'online' && !S.jogs[p].bot ? S.players[S.jogs[p].id]?.name || 'Jogador' : S.jogs[p].name);
const lookDe = p => (S.modo === 'online' && !S.jogs[p].bot ? S.players[S.jogs[p].id]?.look : S.jogs[p].look);
const euSou = () => (S.modo === 'online' ? S.jogs.findIndex(j => j.id === net.meuId()) : gente().length === 1 ? gente()[0] : -1); // -1: celular compartilhado (ou assistindo)
function novaPartida(g) {
  const eu = euSou(); S.partida++; $('passe').hidden = true; $('bum').hidden = true;
  Object.assign(S, { fase: 'jogo', g, f: L.foto(g), visto: eu, foco: eu >= 0 ? eu : gente()[0] ?? 0, ocupado: false, enviado: -1, armado: false, aumento: 2, feitas: [], vir: [] });
  mostrar('telaJogo');
}
// Toca na tela, um por um, os acontecimentos que a última jogada causou
async function rodar(evs, rapido = false) {
  const vez = S.partida; S.ocupado = true;
  if (!rapido) for (const ev of evs) { if (ev.tipo === 'entrada' && euSou() < 0) { const v = gente().filter(p => !S.g.elim[p]); S.visto = S.modo === 'local' && v.length === 1 && gente().length > 1 ? S.foco = v[0] : -1; } // sobrou uma pessoa só: não precisa mais passar o celular
    S.f = ev.foto; await efeito(ev); if (vez !== S.partida) return; }
  S.ocupado = false; S.f = L.foto(S.g); depois();
}
function depois() {
  const g = S.g;
  if (S.modo === 'online' && S.vir.length) return drenar();
  if (g.fase === 'fimJogo') return acabou();
  S.armado = false; S.aumento = Math.min(2, Math.max(1, g.vez >= 0 ? L.maxAumento(g, g.vez) : 1));
  if (S.modo === 'local') {
    const vez = S.partida, q = g.vez;
    if (q >= 0 && S.jogs[q].bot) setTimeout(() => { if (vez === S.partida) fazer(pensar(L.visao(g, q), S.jogs[q].bot)); }, g.fase === 'mostra' ? 120 : 450 + Math.random() * 400);
    else if (q >= 0 && euSou() < 0) { S.foco = q; if (S.visto !== q) { S.visto = -1; pedirPasse(q); } }
  } else if (minhaVez()) { A.som('vez'); navigator.vibrate?.(20); }
  desenhar();
}
function pedirPasse(p) { $('passeBoneco').innerHTML = avatarSVG(lookDe(p), 120); $('passeNome').textContent = nome(p); $('btnPasse').textContent = 'Sou eu, ver minhas cartas'; $('passe').hidden = false; $('btnPasse').focus({ preventScroll: true }); }
$('btnPasse').onclick = () => { $('passe').hidden = true; S.visto = S.foco = S.g.vez; A.som('carta'); desenhar({ tipo: 'olhar' }); };
const minhaVez = () => S.fase === 'jogo' && !S.ocupado && S.g.vez >= 0 && !S.jogs[S.g.vez].bot && S.visto === S.g.vez && S.enviado !== S.g.jogadas;
function fazer(cod) {
  if (S.ocupado || S.fase !== 'jogo') return;
  if (S.modo === 'online') { S.enviado = S.g.jogadas; desenhar(); return enviar(S.g.jogadas, cod); }
  if (L.jogar(S.g, cod)) rodar(S.g.ev);
}

// ---------- online: cada celular remonta a mesa com a semente + as jogadas de cada um ----------
const enviar = (n, cod) => net.marcarJogada(S.code, S.round, n, cod).catch(() => { S.enviado = -1; toast('Conexão fraca… tente de novo'); desenhar(); });
function iniciarOnline() {
  const m = S.meta; S.round = m.round; let b = 0;
  S.jogs = m.ordem.split(',').map(id => (id.startsWith('bot:') ? { id, bot: Object.hasOwn(NIVEIS, id.slice(4)) ? id.slice(4) : 'medio', name: NOME_BOT[b % 3], look: ROBO(b++) } : { id }));
  const eu = S.players[net.meuId()], feitas = lerJogadas();
  if (euSou() >= 0 && eu.round !== m.round) net.atualizarEu(S.code, { ...publico(), round: m.round, jogadas: null, online: true }).catch(() => {});
  novaPartida(L.novoJogo(S.jogs.length, m.semente || 1, true, !!m.sobe));
  if (!feitas.length) return rodar(S.g.ev);
  alcancar(feitas);
}
function alcancar(feitas) { S.partida++; S.g = L.novoJogo(S.jogs.length, S.meta.semente || 1, true, !!S.meta.sobe); feitas.forEach(c => L.jogar(S.g, c)); S.feitas = feitas; S.vir = []; rodar([], true); } // entrou no meio: vai direto pro agora
function lerJogadas() {
  const m = S.meta, h = L.novoJogo(S.jogs.length, m.semente || 1, false, !!m.sobe), lista = []; S.desde = m.startAt || 0;
  const humanos = S.jogs.filter(j => !j.bot).map(j => j.id), extra = [...(m.quebra || '').split(','), m.host];
  while (h.fase !== 'fimJogo') {
    const k = `r${m.round}n${h.jogadas}`, dono = h.vez >= 0 && S.jogs[h.vez]; let ok = false;
    for (const id of new Set([...(dono && !dono.bot ? [dono.id] : humanos), ...extra])) {
      const t = S.players[id]?.jogadas?.[k]; if (!t) continue;
      const [cod, em] = String(t).split('|'); if (L.jogar(h, cod)) { lista.push(cod); S.desde = Math.max(S.desde, Number(em) || 0); ok = true; break; }
    }
    if (!ok) break;
  }
  return lista;
}
function refazer() {
  if (S.fase !== 'jogo') return;
  const l = lerJogadas(), tem = [...S.feitas, ...S.vir];
  if (l.length < tem.length || tem.some((c, i) => l[i] !== c)) return alcancar(l);
  S.vir.push(...l.slice(tem.length));
  if (S.ocupado) return; if (S.vir.length) drenar(); else desenhar();
}
function drenar() { if (S.vir.length > 6) return alcancar([...S.feitas, ...S.vir]); const c = S.vir.shift(); S.feitas.push(c); L.jogar(S.g, c); rodar(S.g.ev); }
let assumida = -1;
setInterval(() => { // relógio da jogada; o anfitrião joga pelos bots e por quem caiu
  const lim = (S.meta?.tempo ?? 60) * 1000, on = S.modo === 'online' && S.fase === 'jogo', g = S.g; $('tempo').hidden = !(on && lim && g?.vez >= 0 && !S.jogs[g.vez].bot);
  if (!on || S.ocupado || S.vir.length) return;
  const passou = agora() - S.desde, n = g.jogadas, auto = () => (g.fase === 'fimMao' ? 'n' : g.fase === 'mostra' ? 'm0' : g.fase === 'cartas' ? 's' : L.falta(g, g.vez) ? 'd' : 'p');
  $('tempo').firstElementChild.style.transform = `scaleX(${lim ? Math.max(0, 1 - passou / lim) : 1})`;
  if (minhaVez() && lim && passou > lim) { toast('Acabou o tempo: joguei por você'); return fazer(auto()); }
  if (!souHost() || assumida === n || S.enviado === n) return;
  const dono = g.vez >= 0 ? S.jogs[g.vez] : null; let cod = null;
  if (g.fase === 'fimMao') { if (passou > 15000) cod = 'n'; }
  else if (dono?.bot) { if (passou > (g.fase === 'mostra' ? 250 : 1000)) cod = pensar(L.visao(g, g.vez), dono.bot); }
  else if (dono && dono.id !== net.meuId() && (S.players[dono.id]?.online ? lim && passou > lim + 5000 : passou > 20000)) cod = auto();
  if (!cod) return;
  assumida = n; const antigos = (S.meta.quebra || '').split(',').filter(Boolean);
  if (!antigos.includes(net.meuId())) net.atualizarMeta(S.code, { quebra: [...antigos, net.meuId()].join(',') }).catch(() => {});
  enviar(n, cod); setTimeout(() => { if (assumida === n) assumida = -1; }, 8000);
}, 250);

// ---------- desenho da mesa ----------
const FASES = { mostra: 'Escolha', aposta1: '1ª aposta', cartas: 'Cartas', aposta2: '2ª aposta', mostrar: 'Mostrando', fimMao: 'Fim da mão', fimJogo: 'Fim de jogo' };
function selo(f, p) {
  if (f.elim[p]) return ['sem fichas', ''];
  if (f.est[p]) return ['ESTOUROU', 'ruim']; if (f.fora[p]) return ['desistiu', ''];
  if (f.fase === 'cartas' && f.parou[p]) return ['PÁRA', 'ruim'];
  return [f.feito[p] || (f.fichas[p] === 0 && f.fase !== 'fimMao' ? 'all-in' : ''), ''];
}
function cartasDe(f, p, ev) {
  const cs = f.cartas[p], ordem = [...Array(f.n).keys()].map(i => (f.inicio + i) % f.n).indexOf(p), escolhe = p === S.foco && p === S.visto && !S.ocupado && S.g.fase === 'mostra' && S.g.vez === p && S.enviado !== S.g.jogadas;
  return `<div class="cartas ${cs.length > (p === S.foco ? 3 : [0, 0, 6, 3, 2][f.n]) ? 'muitas' : ''} ${escolhe ? 'escolher' : ''}" style="--n:${Math.max(2, cs.length)}">${cs.map((c, i) => {
    const estado = c.ab ? 'aberta' : p === S.visto ? 'minha' : 'fechada', virou = p !== S.visto && ((ev?.tipo === 'abrir' && c.ab) || (ev?.tipo === 'mostrar' && c.fim)) || (ev?.tipo === 'olhar' && p === S.visto && !c.ab);
    const ef = ev?.tipo === 'dar' || (ev?.tipo === 'carta' && ev.p === p && i === cs.length - 1) ? 'entra' : virou ? 'vira' : ev?.tipo === 'abrir' && c.ab ? 'pula' : '';
    const h = carta(estado === 'fechada' ? 0 : c.v, estado, ef, ev?.tipo === 'dar' ? i * 220 + ordem * 80 : 0);
    return escolhe ? `<button class="pega" data-j="m${i}" aria-label="Mostrar a carta ${c.v}">${h}</button>` : h;
  }).join('')}</div>`;
}
function desenhar(ev) {
  const f = S.f; if (!f || S.fase !== 'jogo') return;
  const ganhou = f.fase === 'fimMao' || f.fase === 'fimJogo' ? f.res?.quem || [] : [], classe = p => `${f.vez === p && ganhou.length === 0 ? 'vez-dele' : ''} ${(f.elim[p] || f.fora[p] || f.est[p]) && !ganhou.includes(p) ? 'apagado' : ''} ${ganhou.includes(p) ? 'ganhou' : ''}`;
  $('maoTxt').textContent = `Mão ${f.mao} · ${FASES[f.fase]}${f.entrada > 1 ? ` · entrada ${f.entrada}` : ''}`;
  const outros = Array.from({ length: f.n - 1 }, (_, i) => (S.foco + 1 + i) % f.n);
  $('rivais').innerHTML = outros.map(p => { const [t, c] = selo(f, p); return `<div class="rival ${classe(p)}" data-p="${p}" style="--c:${CORES[p]}"><div class="quem">${avatarSVG(lookDe(p), f.n > 3 ? 30 : 38)}<div><span class="nome">${esc(nome(p))}</span><span class="fichas">${fichinha}${f.fichas[p]}</span></div></div>${cartasDe(f, p, ev)}<span class="selo ${c}">${esc(t)}</span><span class="aposta">${f.posto[p] ? `pôs ${f.posto[p]}` : '&nbsp;'}</span></div>`; }).join('');
  $('limiteN').textContent = f.limite || '?'; const pt = L.pote(f); $('poteN').textContent = pt; $('poteFichas').innerHTML = pilhas(pt);
  // eu (ou quem está com o celular)
  const p = S.foco, cs = f.cartas[p], ve = c => c.ab || p === S.visto, tot = L.soma(cs.filter(ve)), tudo = cs.every(ve), [t, c] = selo(f, p), passou = tudo && tot > f.limite && f.limite > 0;
  $('eu').className = `eu ${classe(p)}`; $('eu').dataset.p = p; $('eu').style.setProperty('--c', CORES[p]);
  $('eu').innerHTML = `<div class="quem">${avatarSVG(lookDe(p), 34)}<span class="nome">${esc(nome(p))}</span><span class="selo ${c}">${esc(t)}</span><span class="fichas">${fichinha}${f.fichas[p]}</span></div>
    <div class="meio">${cartasDe(f, p, ev)}${cs.length ? `<div class="total ${passou ? 'passou' : ''}">${tot}${tudo ? '' : '+?'}<small>de ${f.limite}</small></div>` : ''}</div>
    ${f.limite ? `<div class="medidor ${passou ? 'passou' : tudo && tot === f.limite ? 'cheio' : ''}" aria-hidden="true">${Array.from({ length: f.limite }, (_, i) => `<i class="${i < tot ? 'on' : ''}"></i>`).join('')}</div>` : ''}`;
  desenharAcoes(f, ev);
}
const lista = ns => (ns.length < 2 ? ns.join('') : ns.slice(0, -1).join(', ') + ' e ' + ns.at(-1));
function resumo(f) {
  const r = f.res, q = r.quem, pts = p => L.soma(f.cartas[p]), eu = euSou(), quem = p => (p === eu ? 'Você' : esc(nome(p)));
  let t = r.motivo === 'todos' ? `Todo mundo estourou: ${lista(q.map(quem))} dividem o pote.` : r.motivo === 'sozinho' ? `${quem(q[0])} levou ${plural(r.ganhos[q[0]])}: ninguém mais ficou na mão.` : q.length > 1 ? `Empate em ${pts(q[0])}! ${lista(q.map(quem))} dividem o pote.` : `${quem(q[0])} levou ${plural(r.ganhos[q[0]])} com ${pts(q[0])} de ${f.limite}${r.cartas ? ', no desempate: tinha mais cartas' : ''}.`;
  const volta = r.ganhos.map((x, p) => [x, p]).filter(([x, p]) => x && !q.includes(p));
  return t + (volta.length ? ` <small>${volta.map(([x, p]) => `${quem(p)} ficou com ${x} da parte que o outro não cobriu.`).join(' ')}</small>` : '');
}
function desenharAcoes(f, ev) {
  const el = $('acoes'), g = S.g, v = $('vezTxt');
  if (S.ocupado) { el.innerHTML = ''; v.textContent = legenda(ev) ?? v.textContent; return; }
  if (g.fase === 'fimMao') {
    const vivo = gente().some(p => !g.elim[p]); v.textContent = '';
    const sai = g.elim.map((x, p) => (x && f.cartas[p].length ? p : -1)).filter(p => p >= 0).map(p => nome(p));
    el.innerHTML = `<div class="placa"><p>${resumo(f)}${sai.length ? `<br>${esc(lista(sai))} ${sai.length > 1 ? 'ficaram' : 'ficou'} sem fichas.` : ''}</p>${S.modo === 'local' && !vivo ? '<div class="dupla"><button class="botao claro" data-v="ver">Ver quem ganha</button><button class="botao hit" data-v="novo">Novo jogo</button></div>' : S.enviado === g.jogadas || (S.modo === 'online' && euSou() < 0) ? '<p>Já já começa a próxima mão…</p>' : '<button class="botao hit" data-j="n">Próxima mão</button>'}</div>`; return;
  }
  if (!minhaVez()) { el.innerHTML = ''; v.textContent = g.vez >= 0 ? `Vez de ${nome(g.vez)}…` : ''; return; }
  const p = g.vez, quem = euSou() >= 0 ? 'Sua vez' : `Vez de ${nome(p)}`;
  if (g.fase === 'mostra') { v.textContent = `${quem}: mostre uma carta`; el.innerHTML = '<p class="recado">Toque na carta que os outros vão ver. As outras duas só você sabe.</p>'; return; }
  if (g.fase === 'cartas') {
    v.textContent = L.soma(g.cartas[p]) > g.limite ? `${quem}: passou! Um −1 ainda salva` : `${quem}: mais uma carta?`;
    el.innerHTML = '<div class="dupla"><button class="botao hit gigante" data-j="h">MANDA<small>mais uma carta</small></button><button class="gigante stay" data-j="s">PÁRA<small>fico assim</small></button></div>'; return;
  }
  const deve = L.falta(g, p), max = L.maxAumento(g, p), x = Math.max(1, Math.min(S.aumento, max)); S.aumento = x;
  const tenho = g.fichas[p]; v.textContent = deve ? `${quem}: faltam ${plural(deve)} pra acompanhar` : `${quem}: quer apostar?`;
  el.innerHTML = `<div class="${deve ? 'dupla' : 'acoes'}" style="min-height:0">${deve ? '<button class="botao stay" data-j="d">Desistir</button>' : ''}<button class="botao hit" data-j="${deve ? 'c' : 'p'}">${deve ? (deve >= tenho ? `Acompanhar (tudo: ${tenho})` : `Acompanhar ${deve}`) : 'Passar'}</button></div>
    ${max > 0 ? `<div class="sobe"><button class="botao papel" data-v="menos" aria-label="Diminuir o aumento" ${x <= 1 ? 'disabled' : ''}>−</button><button class="botao escuro" data-j="a${x}">Aumentar ${x}</button><button class="botao papel" data-v="mais" aria-label="Subir o aumento" ${x >= max ? 'disabled' : ''}>+</button><button class="botao allin ${S.armado ? 'arma' : ''}" data-v="tudo">${S.armado ? 'Confirma?' : deve + max >= tenho ? 'Tudo!' : `Teto ${max}`}</button></div>` : ''}`;
}
$('acoes').onclick = e => {
  const b = e.target.closest('button'); if (!b || S.ocupado) return;
  if (b.dataset.j) { A.som('toque'); return fazer(b.dataset.j); }
  const k = b.dataset.v; A.som('toque');
  if (k === 'ver') { // só sobraram bots: joga o resto de uma vez
    const g = S.g; for (let i = 0; i < 20000 && g.fase !== 'fimJogo'; i++) L.jogar(g, g.vez < 0 ? 'n' : pensar(L.visao(g, g.vez), S.jogs[g.vez].bot));
    return rodar([], true);
  }
  if (k === 'novo') return comecar();
  if (k === 'tudo') { if (S.armado) return fazer('t'); S.armado = true; } else { S.armado = false; S.aumento += k === 'mais' ? 1 : -1; }
  desenhar(); $('acoes').querySelector(`[data-v="${k}"]:not(:disabled)`)?.focus({ preventScroll: true });
};

$('eu').onclick = e => { const b = e.target.closest('.pega'); if (b && minhaVez()) fazer(b.dataset.j); };

// ---------- efeitos ----------
function legenda(ev) {
  if (!ev) return null; const n = ev.p !== undefined && nome(ev.p), f = ev.foto;
  return { entrada: `Todos põem ${plural(f?.entrada || 1)}`, dado: `Limite desta mão: ${f?.limite}`, dar: 'Três cartas pra cada um', abrir: 'Todo mundo mostra uma!', fase: f && { aposta1: '1ª aposta', cartas: 'Manda ou pára?', aposta2: '2ª aposta' }[f.fase], acao: n && `${n} ${{ p: 'passou', c: 'acompanhou', d: 'desistiu', s: 'disse: PÁRA!', m: 'escolheu', t: 'apostou o máximo!', a: `aumentou ${ev.cod?.slice(1)}` }[ev.cod?.[0]]}`, carta: n && `${n}: MANDA!`, estouro: '', mostrar: 'Cartas na mesa!', ganha: '', elimina: ev.ps && `${lista(ev.ps.map(nome))} ficou sem fichas` }[ev.tipo] ?? null;
}
const meio = el => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
const lugar = p => document.querySelector(`#telaJogo [data-p="${p}"] .fichas`);
function voar(de, para, n) {
  if (!de || !para || calmo || !n) return; const [x, y] = meio(de), [a, b] = meio(para);
  for (let i = 0; i < Math.min(8, n); i++) {
    const c = document.createElement('i'); c.className = 'voa'; c.style.left = x + 'px'; c.style.top = y + 'px'; document.body.append(c);
    const j = () => (Math.random() - .5) * 26;
    c.animate([{ transform: 'none' }, { transform: `translate(${(a - x) / 2 + j()}px,${(b - y) / 2 - 46}px) scale(1.3) rotate(160deg)`, offset: .5 }, { transform: `translate(${a - x + j()}px,${b - y + j() / 2}px) rotate(360deg)` }], { duration: 480, delay: i * 45, easing: 'ease-in-out', fill: 'both' }).onfinish = () => c.remove();
  }
}
function pular(el, cls) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
async function efeito(ev) {
  const f = ev.foto, meu = S.partida; desenhar(ev);
  switch (ev.tipo) {
    case 'entrada': f.posto.forEach((x, p) => voar(lugar(p), $('poteFichas'), x)); A.som('ficha'); return dormir(650);
    case 'dado': {
      A.som('dado'); pular($('limite'), 'rola'); const fim = Date.now() + (calmo ? 0 : 660);
      while (Date.now() < fim) { $('limiteN').textContent = 5 + Math.floor(Math.random() * 8); await dormir(70); if (meu !== S.partida) return; }
      $('limiteN').textContent = f.limite; $('limite').classList.remove('rola'); pular($('limite'), 'crava'); return dormir(650);
    }
    case 'dar': for (let i = 0; i < 3; i++) setTimeout(() => { if (meu === S.partida) A.som('carta'); }, i * 220); return dormir(1200);
    case 'abrir': A.som('carta'); return dormir(900);
    case 'fase': return dormir(f.fase === 'aposta1' ? 150 : 600);
    case 'acao':
      if (ev.cod === 'm') return dormir(120);
      if (ev.valor) { voar(lugar(ev.p), $('poteFichas'), ev.valor); pular($('pote'), 'pula'); }
      A.som(ev.valor ? 'ficha' : ev.cod === 's' ? 'stay' : ev.cod === 'd' ? 'desiste' : 'toque'); return dormir(ev.valor ? 800 : 600);
    case 'carta': A.som('carta'); return dormir(750);
    case 'estouro': {
      $('bumNome').textContent = lista(ev.ps.map(nome)); $('bum').hidden = false; pular($('telaJogo'), 'treme'); A.som('estouro'); navigator.vibrate?.([70, 40, 160]);
      if (!calmo) for (const p of ev.ps) {
        const el = document.querySelector(`#telaJogo [data-p="${p}"] .cartas`); if (!el) continue; const [x, y] = meio(el);
        for (let i = 0; i < 18; i++) { const c = document.createElement('i'), a = Math.random() * 6.28, d = 90 + Math.random() * 190; c.className = 'caco'; c.style.cssText = `left:${x}px;top:${y}px;background:${['#efe7d6', '#a51c26', '#5e1117'][i % 3]}`; document.body.append(c); c.animate([{ transform: 'scale(1.3)' }, { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d - 60}px) rotate(${a * 200}deg)`, opacity: 1, offset: .55 }, { transform: `translate(${Math.cos(a) * d * 1.2}px,${Math.sin(a) * d + 180}px) rotate(${a * 320}deg)`, opacity: 0 }], { duration: 1150, easing: 'cubic-bezier(.1,.7,.5,1)' }).onfinish = () => c.remove(); }
      }
      await dormir(1250); $('bum').hidden = true; $('telaJogo').classList.remove('treme'); return;
    }
    case 'mostrar': A.som('carta'); return dormir(1300);
    case 'ganha': f.res.ganhos.forEach((x, p) => voar($('poteFichas'), lugar(p), x)); A.som('ganha'); A.som('ficha'); return dormir(750);
    case 'elimina': return dormir(900);
    case 'fim': return dormir(700);
  }
}
function acabou() {
  desenhar(); S.fase = 'fim'; const q = S.g.elim.indexOf(false), eu = euSou();
  $('fimTxt').innerHTML = `${lookDe(q) ? comemoracaoHTML(lookDe(q), 130, false) : ''}<h2>${q === eu ? 'Você venceu!' : `${esc(nome(q))} venceu!`}</h2><p>Ficou com as ${S.g.fichas[q]} fichas da mesa, em ${S.g.mao} ${S.g.mao === 1 ? 'mão' : 'mãos'}.</p><p>${resumo(S.f)}</p>`;
  $('btnDeNovo').hidden = $('btnConfig').hidden = !souHost(); $('esperandoNovo').hidden = souHost();
  if (S.modo === 'online' && eu >= 0) darXP(q === eu);
  mostrar('telaFim'); A.som('fim');
}
if (net.modoLocal()) globalThis.__hs = S; // só no modo de teste
desenharInicio(); sincronizar();
