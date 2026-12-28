# Instruções para o Claude neste repositório
- Fale em português simples com o Lucas (não é programador). Mostre prévia antes de pôr em `main` (publica no GitHub Pages).
- Manda, Pára (nome escolhido pelo Lucas, com acento em "Pára"; não usar "Hit, Stay" na tela). As regras copiam o Hit, Stay do Devil's Plan, temporada 3, episódio 13, a pedido dele:
  35 cartas (7x1, 6x2, 5x3, 4x4, 3x5, 2x6, 1x7, -1x7); 30 fichas; 3 cartas fechadas, cada um escolhe 1 pra mostrar; dado de 5 a 12; aposta; uma carta por vez em roda até todos pararem; aposta; mostra.
  Passar do limite NÃO encerra a mão (um -1 pode salvar). Desempate: mais cartas; depois divide. Todos passaram: dividem. Sobra vai a partir do primeiro jogador. Teto da aposta: fichas de quem tem menos. Entrada +1 a cada 10 mãos.
- Diferenças do programa: até 4 jogadores (lá eram 5); a escolha da carta é em segredo mas em fila; dá pra "passar" sem apostar; opção "Mais rápida" (entrada +1 a cada 5 mãos).
- Visual (28/12): o Lucas achou a versão colorida demais e pediu a cara do Devil's Plan. Sala escura, carmim, latão, cartas marfim; -1 em carmim. Só tema escuro. Letras: Bodoni Moda e Archivo. Não usar logotipo nem imagens do programa.
- `public/js/logica.js` regras; `bots.js` os 3 bots; `desenho.js` cartas e fichas; `main.js` telas e animações; `net.js` salas (cópia adaptada do Meu Quintal); `audio.js` sons feitos na hora, sem música.
- A partida inteira sai da semente + lista de jogadas (`m0 p c a5 t d h s n`). `L.jogar` devolve os acontecimentos em `g.ev`, cada um com uma `foto` da mesa; `rodar()` no main.js anima um por um. Todo celular precisa da mesma versão.
- Bots recebem só `L.visao()` (sem carta fechada dos outros). Mantenha assim.
- Nada de mostrar a chance de estourar: o Lucas mandou tirar.
- Carta fechada: `S.visto` diz de quem são as cartas que podem aparecer. No mesmo celular, a tela `#passe` cobre tudo na troca de pessoa.
- Online: cada um grava só as próprias jogadas (`players/{uid}/jogadas/r{rodada}n{jogada}`); o anfitrião joga pelos bots e por quem caiu. A semente fica na sala: quem programa conseguiria espiar as cartas (aceitável entre amigos).
- Firebase: projeto do Forma Palavras, caminho `mandapara/rooms`, regras em `regras-firebase.txt` (só o bloco).
- Sala fixa CALU. Testes: `node testar.mjs`. Prévia: `node previa.mjs <public do forma-palavras> <saida.html>`. Várias abas no mesmo navegador: `?local=1`.
