// Cartas e fichas (desenho próprio, em HTML/CSS e SVG)
// estado: 'aberta' | 'minha' (só o dono vê) | 'fechada'   efeito: '' | 'entra' | 'vira'
const n = v => String(v).replace('-', '−');
export const carta = (v, estado = 'aberta', efeito = '', atraso = 0) => `<div class="carta ${estado} ${efeito}" style="--at:${atraso}ms" role="img" aria-label="${estado === 'fechada' ? 'carta fechada' : `carta ${n(v)}${estado === 'minha' ? ', só você vê' : ''}`}"><div class="giro">${estado === 'fechada' ? '' : `<div class="frente v${v < 0 ? 'm' : v}"><i>${n(v)}</i><b>${v < 0 ? `<em>−</em>${-v}` : v}</b></div>`}<div class="verso"></div></div></div>`;
export const CORES = ['#c6a15b', '#c6a15b', '#c6a15b', '#c6a15b'];
const COR_FICHA = ['#8f1a22', '#d9ceb6', '#4a4142', '#c6a15b'];
export function pilhas(n) { // monte do pote: até 4 pilhas de 6
  const q = Math.min(24, n), cols = []; for (let i = 0; i < q; i += 6) cols.push(Math.min(6, q - i));
  return cols.map((k, c) => `<span class="pilha">${Array.from({ length: k }, (_, i) => `<i style="--f:${COR_FICHA[c % 4]};--i:${i}"></i>`).join('')}</span>`).join('');
}
export const fichinha = '<i class="fi" aria-hidden="true"></i>';
