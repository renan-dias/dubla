# Histórico de mudanças

Todas as mudanças relevantes deste projeto são registradas aqui.
O formato segue o [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e o versionamento segue o [Versionamento Semântico](https://semver.org/lang/pt-BR/).

## [Não lançado]

### Adicionado
- Modelos de issue (relato de bug e sugestão de melhoria) e de pull request em `.github/`.
- Este histórico de mudanças.
- `site/.env.example` com as variáveis de ambiente usadas pelo servidor local, citado no README mas ausente do repositório (o `site/.gitignore` ignorava `.env*`; foi adicionada a exceção `!.env.example`).

## [1.0.0] - 2026-12-10

Primeira versão pública, disponível em [dubla.vercel.app](https://dubla.vercel.app).

### Adicionado
- Salas no estilo Gartic: salas públicas ou privadas, entrada por código, link ou QR code e lista de salas públicas no saguão.
- Modo convidado e login com Google (Neon Auth), que guarda pontos e desbloqueios.
- Cenas a partir da biblioteca pública, de vídeos enviados do computador ou de links do YouTube.
- Biblioteca pública com 6 clipes de domínio público ou Creative Commons, com a voz separada da trilha de fundo (Demucs).
- Separação de voz e trilha no próprio navegador para vídeos enviados (MDX-Net via ONNX), com alternativa por cancelamento do canal central.
- Editor de cenas com marcação manual ou automática das falas e transcrição opcional (Whisper).
- Elenco: cada jogador escolhe um personagem; papéis sem dono ficam com a voz original.
- Cabine de gravação com contagem regressiva, fala na tela, barra de tempo, opção de ouvir e regravar.
- Supressão de ruído (RNNoise) e 15 efeitos de voz, 4 gratuitos e os demais desbloqueados com pontos do jogo.
- Chamada de voz entre os jogadores (WebRTC), que pode ser desligada.
- Estreia no cinema com cortinas, reações, votação, pontos e pódio.
- 6 modos de jogo: Clássico, Improviso, Duelo, Relâmpago, Corrente e Equipes.
- Interface com visual de cinema e instalação como aplicativo (PWA).
- Backend em funções serverless na Vercel, com Neon Postgres e Vercel Blob.

### Limitações conhecidas
- O login com Google em produção depende de o domínio `https://dubla.vercel.app` estar na lista de domínios confiáveis do Neon Auth.
- Em vídeos do YouTube não é possível separar a voz, porque o player não libera o áudio; o som original é apenas reduzido durante as falas.
- A chamada de voz usa apenas STUN; algumas redes de celular ou corporativas podem não conectar sem um servidor TURN.

[Não lançado]: https://github.com/renan-dias/dubla/compare/main...HEAD
[1.0.0]: https://github.com/renan-dias/dubla/commits/main
