# Pesquisa — jogos de dublagem e fluxo de salas (09/12/2026)

Fontes lidas: página Steam do Dub Party (store.steampowered.com/app/5259730) e playdubparty.com; guia/conquistas de What the Dub?!
(trueachievements); wiki do Dub Together (dubtogether.wiki); dubnightlive.org (Dub Night Live); partydub.com/how-to-play;
wiki do Gartic Phone (lobby e configurações) + vídeos oficiais "How to host a Gartic Phone lobby" e "Gartic Help Line #1/#10".

## Estrutura de rodada (comum a todos)
1. **Sala** — anfitrião cria sala e compartilha código/link/QR, ou jogadores entram por lista pública (Dub Party, Dub Night Live).
   Gartic: anônimo ou logado, anfitrião escolhe nº máx. de jogadores, modo e ajustes (tempo, turnos, segredo); pode expulsar;
   se o anfitrião sai, o primeiro a entrar vira anfitrião. Gartic **não** tem salas públicas (moderação) — nós teremos, com denúncia/expulsão.
2. **Cena** — escolher clipe da biblioteca (já marcado) ou importar vídeo e marcar falas na linha do tempo; "Auto Dub" separa diálogo,
   transcreve e sugere quem fala quando, tudo editável (Dub Party). Clipes bons: 30–90 s (PartyDub).
3. **Elenco** — cada jogador reivindica um personagem ou o anfitrião arrasta/sorteia; papéis sem dono mantêm a voz original;
   dois jogadores no mesmo papel = "Versus" (Dub Night Live).
4. **Gravação** — clipe sem as vozes; falas aparecem uma por vez com o tempo original; ouvir original, gravar, ouvir, regravar;
   efeito de voz opcional (Dub Party tem 24: Telefone, Esquilo, Robô, Fantasma, Megafone, 8-bit, Multidão...).
   Em geral todos gravam ao mesmo tempo sem ouvir os outros ("Green Room" com chat/minijogos para quem termina).
5. **Estreia** — todos assistem juntos o resultado, com reações jogadas na tela; rolo de erros (bloopers) com prêmios.
6. **Votação/pontuação** — What the Dub: cada um escreve a fala, todos votam na mais engraçada (não em si mesmo), pontos por voto;
   Dub Night Live: voto "Melhor Voz" + "Dub Score" só de sincronia (não julga atuação). Parallel/Showdown: cada um faz sua versão e vota-se na melhor.

## Modos observados
Classic Dub (papéis, um resultado), Dub Along (fala a fala, todos assistindo), Improv (ninguém ouve/lê o original),
Solo Showdown / Parallel (todos dublam a cena inteira, voto), Sound Telephone (corrente: grava, o próximo imita/adivinha).
Regras extras do anfitrião: só 1 take, legendas ocultas, limite de tempo, sortear elenco.

## Nossa versão: "Dublagem — Sessão da Meia-Noite" (nome e arte próprios)
- Visual de cinema: sala escura, letreiro com lâmpadas, claquete, rolo de filme, grão e letterbox; estreia com cortina e luzes.
- Salas: criar (privada com código/link/QR ou pública), lista pública com filtros, anfitrião controla modo, cena, elenco, início, expulsão;
  convidado joga sem conta; login Google guarda pontos e desbloqueios.
- Chamada de voz na sala (WebRTC), ligável/desligável pela sala e mutável por jogador, com efeitos e supressão de ruído.
- Modos: Clássico, Improviso, Duelo (todos dublam tudo, voto na melhor versão), Relâmpago (1 take, tempo curto),
  Corrente (telefone sem fio: cada um ouve só a fala anterior e continua a história) e Equipes (time A x time B).
- Pontuação: participação + falas gravadas + sincronia (duração da fala x marcação) + votos recebidos + reações; vencedor ganha bônus.
  Efeitos de voz desbloqueados com pontos, poucos grátis, os melhores caros (progressão longa).
- Estúdio: contagem 3-2-1, fala atual com barra de tempo, grava sobre o clipe só com o fundo (música/efeitos), regravar, ouvir.
- Separação de voz: IA no navegador (MDX-Net/ONNX) ao enviar vídeo; biblioteca pré-processada com Demucs; alternativa rápida por
  cancelamento do canal central; YouTube sem acesso ao áudio (abaixa o volume do player nas falas).
