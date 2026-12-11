# Dublagem · Sessão da Meia-Noite — PROGRESSO
Pedido do Renan (t292–t294): jogo de dublagem grátis estilo Dub Party/What's a Dub com fluxo de salas do Gartic, chamada de voz, efeitos
desbloqueáveis (difíceis), supressão de ruído, cenas/atores, marcação manual e automática, YouTube + upload + biblioteca pública,
remover voz e manter fundo, estreia estilo cinema, modos de jogo, UI cinematográfica, Vercel + banco + login Google. Pesquisa em PESQUISA.md.

## Arquitetura
- `site/` estático (HTML + JS módulos, sem build) + funções `/api/*.js` (Node) na Vercel. Projeto Vercel `dublagem-cinema` (time renandias-projects).
- Banco: Neon Postgres NOVO `dublagem-db` (integração Vercel, região gru1, Neon Auth ligado). Tabelas `dub_*` criadas sozinhas (api/_lib/db.js).
- Login: Neon Auth (Better Auth gerenciado), Google com chaves compartilhadas de desenvolvimento do Neon. Cliente: `/vendor/auth.js`
  (bundle de @neondatabase/auth) → `getJWTToken()` → Bearer → servidor verifica com JWKS (`api/_lib/auth.js`).
- Arquivos: Vercel Blob `dublagem-midia` (público, gru1) via upload direto do navegador (`/api/upload`, limites por pasta).
- Biblioteca oficial: 6 clipes em `site/biblioteca/<slug>/` (vídeo 480p, fundo.m4a e voz.m4a separados com Demucs, thumb).
  Fonte/processamento: `biblioteca-src/` (filmes baixados do Internet Archive), `biblioteca-proc/` (processar.py, semente.json com falas traduzidas).
  Semear banco: `cd site && node --env-file=.env.local scripts/semear.mjs`.
- Sala: estado JSON em `dub_salas` com versão otimista; polling ~1–1,4 s (`GET /api/sala`); presença em `dub_presenca`; sinais WebRTC em `dub_sinais`.
- Áudio: `js/mic.js` (getUserMedia com noiseSuppression/echoCancellation + RNNoise WASM), `js/efeitos.js` + `js/efeitos-worklet.js` (15 efeitos),
  `js/motor.js` (Tela vídeo/YouTube + Mixagem sincronizada no relógio do Web Audio), `js/voz.js` (WebRTC malha, STUN grátis, sem TURN).
- Separação no navegador: `js/analise.js` (MDX-Net ONNX via web-audio-separation; alternativa cancelamento central) + marcação automática (VAD + k-means de timbre)
  + transcrição opcional (Whisper tiny via transformers.js).

## Etapas
- [x] E0 pesquisa (PESQUISA.md)
- [x] E1 infra: projeto Vercel, Neon+Auth, Blob, alias https://dubla.vercel.app (domínio do projeto, segue a produção)
- [x] E2 backend (sala, cenas, upload, eu, config) + JWT testado em localhost
- [x] E3 biblioteca oficial processada e semeada
- [x] E4 front: saguão, sala (saguão/elenco/cabine/estreia/votação/resultado), editor, biblioteca, camarim, créditos
- [x] E5 testes locais (testes/e2e.py, editor.py, camarim.py, mic.py, voz.py). Bugs corrigidos: gravação muda (a chamada desligava a
  trilha do microfone → agora usa trilha clonada), ordem das faixas da IA invertida (biblioteca devolve [instrumental, vocals]),
  token JWT (getJWTToken não existe no cliente vanilla → session.token/`/token`), cabeçalho no celular, avanço automático de fala
  atropelando a escolha manual, texto de status da estreia.
- [x] E6 deploy em https://dubla.vercel.app; e2e em produção (clássico) OK, 0 erros JS; editor com separação IA em produção OK
  (205 s p/ 38 s de vídeo, voz conferida por correlação 0,999 com Demucs). Capturas em capturas/.
  Login Google em produção: BLOQUEADO até o Renan adicionar https://dubla.vercel.app nos domínios confiáveis do Neon Auth
  (resposta atual: INVALID_CALLBACKURL). Login+JWT+pontos+compra de efeito testados em localhost (domínio já confiável).
  Chamada de voz: sinalização testada (offer/answer chegam); mídia não testável na caixa (política do Chrome gerenciado bloqueia UDP).
- [x] E7 relatório entregue (09/12/2026 ~21h, horário de Brasília)

## Como retomar
Dev local: `cd site && node scripts/dev.mjs` (porta 3000; localhost já é aceito pelo Neon Auth). Deploy: `sh site/scripts/publicar.sh`.
Cuidado: o shell pode ter variáveis velhas de .env.local; o dev.mjs só preenche as que faltam.
