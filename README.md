<div align="center">

# Dublagem · Sessão da Meia-Noite

### Pegue um personagem, grave sua voz em cima da cena e assista à estreia com a turma numa sala de cinema.

Jogo de dublagem em grupo, gratuito, direto no navegador (celular ou PC). Inspirado em jogos como Dub Party e What the Dub?!,
com o fluxo de salas do Gartic.

[![Jogar](https://img.shields.io/badge/jogar-dubla.vercel.app-e0b24a?style=for-the-badge)](https://dubla.vercel.app)
[![Licença](https://img.shields.io/badge/licen%C3%A7a-MIT-2ea44f)](LICENSE)
[![Vercel](https://img.shields.io/badge/hospedagem-Vercel-000000?logo=vercel)](https://vercel.com)
[![Neon](https://img.shields.io/badge/banco-Neon%20Postgres-00e599)](https://neon.tech)
[![WebRTC](https://img.shields.io/badge/voz-WebRTC-333333)](https://webrtc.org/)

<img src="docs/capturas/01-saguao.webp" alt="Saguão do jogo Dublagem, com letreiro de cinema" width="880">

</div>

---

## Como funciona

1. **Sala**: abra uma sala pública ou privada e mande o link, o código ou o QR code para a turma.
2. **Cena**: escolha um clipe da biblioteca pública, envie um vídeo do computador ou cole um link do YouTube. A voz original sai e a trilha de fundo fica.
3. **Elenco**: cada um pega um personagem. Os papéis sem dono ficam com a voz original.
4. **Cabine**: contagem regressiva, fala na tela e barra de tempo. Grave, ouça, regrave e aplique efeitos de voz.
5. **Estreia**: as cortinas abrem e todo mundo assiste junto, com reações, votos e pontos.

## Capturas

| Sala e chamada de voz | Elenco |
|---|---|
| <img src="docs/capturas/04a-chamada-de-voz.webp" alt="Sala com a chamada de voz"> | <img src="docs/capturas/05-elenco.webp" alt="Escolha do elenco"> |
| **Cabine de gravação** | **Estreia no cinema** |
| <img src="docs/capturas/06-cabine-gravando-A.webp" alt="Cabine de gravação"> | <img src="docs/capturas/09-estreia-cinema.webp" alt="Estreia com cortinas de cinema"> |
| **Editor de cenas** | **Camarim: efeitos de voz** |
| <img src="docs/capturas/14-editor-auto-marcacao.webp" alt="Editor com marcação automática"> | <img src="docs/capturas/17-camarim-efeito-liberado.webp" alt="Camarim com efeitos de voz"> |

Mais capturas, inclusive do celular, em [`docs/capturas/`](docs/capturas/).

## Recursos

- **Salas no estilo Gartic**: criar sala pública ou privada, entrar por código, link ou QR code, lista de salas públicas no saguão. O anfitrião escolhe modo e cena, começa a partida e pode remover jogadores. Dá para jogar como convidado; o login com Google guarda pontos e desbloqueios.
- **Chamada de voz** na sala (WebRTC), que pode ser ligada ou desligada, com microfone mutável, filtro de ruído e efeitos.
- **Supressão de ruído** com RNNoise (WASM), além do cancelamento de eco e ruído do próprio navegador.
- **15 efeitos de voz**: 4 grátis (Natural, Rádio AM, Eco, Grave) e 11 liberados com pontos, de 300 a 25.000 pontos. Há teto diário de 600 pontos por conta, para a progressão ser longa.
- **Cenas**: YouTube, upload de vídeo do computador ou biblioteca pública com 6 clipes oficiais já marcados.
- **Editor de cenas (Estúdio de cenas)**: personagens e falas marcados à mão na linha do tempo ou **automaticamente** (detecção de fala + agrupamento por timbre de voz), com transcrição opcional.
- **Separação de voz e fundo**: a voz original é removida e a música e os efeitos ficam. A biblioteca oficial foi separada com **Demucs**; os vídeos enviados são separados **no próprio navegador** com **MDX-Net** (ONNX), com alternativa rápida por cancelamento do canal central.
- **Estreia no cinema**: cortinas, tela com letterbox, reações (aplauso, risada, tomate...), votação e resultado.
- **6 modos de jogo**: Clássico, Improviso, Duelo, Relâmpago, Corrente e Equipes.
- **Interface cinematográfica**: sala escura, letreiro com lâmpadas, claquete, rolo de filme e grão de película. Funciona no celular e pode ser instalado como aplicativo web.

## Tecnologias

| Camada | Tecnologia |
|---|---|
| Front-end | HTML, CSS e JavaScript (módulos ES), sem etapa de build; Web Audio API e AudioWorklet para efeitos |
| Back-end | Funções serverless Node.js na Vercel (`site/api/`), estado das salas em JSON com versão otimista e polling |
| Banco de dados | Neon Postgres (tabelas `dub_*`, criadas automaticamente) |
| Login | Neon Auth (Better Auth gerenciado) com Google; o servidor valida o JWT com JWKS |
| Arquivos | Vercel Blob, com upload direto do navegador |
| Voz entre jogadores | WebRTC em malha, sinalização pelo banco, STUN público |
| Áudio e IA | RNNoise, 15 efeitos próprios, MDX-Net via web-audio-separation e ONNX Runtime Web, Whisper via transformers.js; Demucs e faster-whisper no preparo da biblioteca |

```
site/
├── index.html, sala.html, editor.html, biblioteca.html, camarim.html, creditos.html
├── api/            funções serverless (sala, cenas, upload, eu, config)
│   └── _lib/       banco, autenticação e regras do jogo
├── js/             sala, cabine, motor de vídeo/mixagem, microfone, efeitos, voz (WebRTC), análise de áudio
├── vendor/         bundles de terceiros usados no navegador
├── biblioteca/     miniaturas dos clipes oficiais (vídeos e áudios ficam fora do repositório)
└── scripts/        servidor de desenvolvimento, semeadura da biblioteca e publicação
biblioteca-proc/    scripts que prepararam a biblioteca oficial
testes/             testes ponta a ponta com Playwright
docs/               pesquisa e registro de progresso
```

## Rodar localmente

Requisitos: Node.js 20 ou mais recente e um projeto Neon com Postgres e Neon Auth (login Google) e um armazenamento Vercel Blob.

```sh
git clone https://github.com/renan-dias/dubla.git
cd dubla/site
npm install
cp .env.example .env.local      # preencha com os valores do seu projeto
node scripts/dev.mjs            # http://localhost:3000
```

Variáveis de ambiente (somente os nomes):

| Variável | Para que serve |
|---|---|
| `DATABASE_URL` | conexão com o Neon Postgres |
| `NEON_AUTH_BASE_URL` | endereço do Neon Auth usado pelo navegador |
| `NEON_AUTH_JWKS_URL` | chaves públicas para validar o JWT no servidor |
| `BLOB_READ_WRITE_TOKEN` | token do Vercel Blob para uploads |

As tabelas são criadas sozinhas na primeira chamada da API. Para colocar os clipes oficiais na biblioteca,
regenere os arquivos de mídia conforme [`biblioteca-proc/README.md`](biblioteca-proc/README.md) e rode
`node --env-file=.env.local scripts/semear.mjs`.

## Publicar na Vercel

1. Crie um projeto na Vercel com a pasta `site/` como raiz (não há build; é um site estático com funções em `api/`).
2. Conecte o Neon (Postgres + Auth) e o Vercel Blob ao projeto; as variáveis acima são criadas pela integração.
3. No Neon Auth, adicione o domínio de produção à lista de domínios confiáveis, senão o login com Google falha.
4. Publique: `vercel deploy --prod` dentro de `site/` (ou `sh scripts/publicar.sh`).

## Limitações conhecidas

- **Login com Google em produção**: depende de o domínio estar liberado nos domínios confiáveis do Neon Auth. A tela de permissão do Google mostra "Neon" enquanto forem usadas as credenciais compartilhadas do Neon.
- **Chamada de voz**: a sinalização foi testada, mas o áudio ponta a ponta ainda precisa ser testado com aparelhos reais. Sem servidor TURN, algumas redes de celular ou de empresa podem não conectar.
- **YouTube**: o player do YouTube não libera o áudio, então não dá para separar a voz; durante cada fala, o som original só é abaixado quase até o fim.
- **Separação no navegador**: na primeira vez baixa cerca de 67 MB de modelo e leva de 1 a 5 minutos por minuto de vídeo.
- **Modos testados**: Clássico e Duelo foram jogados ponta a ponta em produção; Improviso, Relâmpago, Corrente e Equipes ainda não passaram por teste completo.
- No iPhone, o login pode não ficar salvo.

## Créditos

**Clipes da biblioteca oficial**
- *Elephants Dream* (2006), Orange Open Movie Project / Blender Foundation: CC BY 2.5.
- *Big Buck Bunny* (2008), *Sintel* (2010) e *Tears of Steel* (2012), Blender Foundation: CC BY 3.0.
- *Night of the Living Dead* (1968), dir. George A. Romero: domínio público.
- *His Girl Friday* (1940), dir. Howard Hawks: domínio público nos EUA.

Alterações: corte de trechos, separação de voz e trilha (Demucs) e roteiro traduzido para o português.

**Bibliotecas de terceiros**: web-audio-separation (MIT), ONNX Runtime Web (MIT), modelo UVR-MDX-NET (comunidade Ultimate Vocal Remover),
Demucs (MIT), Whisper (MIT), RNNoise (BSD) via web-noise-suppressor (MIT), @neondatabase/auth, @vercel/blob e jose.
Fontes Bebas Neue, Limelight, DM Sans e Courier Prime (SIL OFL).

**Inspiração**: Dub Party, What the Dub?!, Dub Together, Dub Night Live e o fluxo de salas do Gartic Phone. Projeto independente, sem relação com eles.

A pesquisa que orientou o design está em [`docs/PESQUISA.md`](docs/PESQUISA.md).

O histórico de mudanças está em [`CHANGELOG.md`](CHANGELOG.md).

## Licença

Código sob a licença [MIT](LICENSE). Os clipes da biblioteca seguem as licenças das obras originais listadas acima.

## Autor

**Renan Barbono** · PEB - Téc. Desenvolvimento de Sistemas · E. E. Deputado Domingos de Figueiredo, Varginha, MG

[GitHub · renan-dias](https://github.com/renan-dias) · [X · @progidyoo](https://x.com/progidyoo) · [Jogar](https://dubla.vercel.app)
