// Cartas e fichas (desenho próprio, em HTML/CSS e SVG)
// estado: 'aberta' | 'minha' (só o dono vê) | 'fechada'   efeito: '' | 'entra' | 'vira'
export const carta = (v, estado = 'aberta', efeito = '', atraso = 0) => `<div class="carta ${estado} ${efeito}" style="--at:${atraso}ms" role="img" aria-label="${estado === 'fechada' ? 'carta fechada' : `carta ${v}${estado === 'minha' ? ', só você vê' : ''}`}"><div class="giro">${estado === 'fechada' ? '' : `<div class="frente v${v}"><i>${v}</i><b>${v}</b></div>`}<div class="verso"></div></div></div>`;
export const CORES = ['#ff6a4d', '#4fa3ff', '#ffb52e', '#7fd069'];
const COR_FICHA = ['#e5402a', '#1f6fd1', '#22343c', '#e08a00'];
export function pilhas(n) { // monte do pote: até 4 pilhas de 6
  const q = Math.min(24, n), cols = []; for (let i = 0; i < q; i += 6) cols.push(Math.min(6, q - i));
  return cols.map((k, c) => `<span class="pilha">${Array.from({ length: k }, (_, i) => `<i style="--f:${COR_FICHA[c % 4]};--i:${i}"></i>`).join('')}</span>`).join('');
}
export const fichinha = '<i class="fi" aria-hidden="true"></i>';
