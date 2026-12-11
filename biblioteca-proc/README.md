# Biblioteca oficial — como os clipes foram preparados

A biblioteca pública do jogo tem 6 clipes de domínio público ou Creative Commons, com a **voz separada da trilha de fundo**.
Os arquivos de mídia (`site/biblioteca/<slug>/video.mp4`, `fundo.m4a`, `voz.m4a`) não estão no repositório por serem grandes
(cerca de 29 MB no total). As miniaturas (`thumb.jpg`) estão incluídas. O site publicado em https://dubla.vercel.app já tem todos os arquivos.

## Arquivos

| Arquivo | Função |
|---|---|
| `processar.py` | Corta o trecho do filme, gera `video.mp4` em 480p e a miniatura, separa voz e fundo com **Demucs** (htdemucs, `--two-stems vocals`) e transcreve a voz isolada com **faster-whisper** (tempos por palavra). |
| `transcrever.py` | Transcreve os filmes inteiros para escolher os trechos. |
| `segmentar.py` | Detecta os trechos de fala (VAD por energia) na voz isolada. |
| `linhas.py` | Agrupa as palavras em falas. |
| `semente.json` | Dados finais de cada clipe: título, duração, personagens, falas traduzidas, créditos e licença. |

## Regenerar

1. Baixe os filmes de origem (Internet Archive / Blender Foundation) para `biblioteca-src/`:
   `ed.mp4` (Elephants Dream), `notld.mp4` (Night of the Living Dead), `hgf.mp4` (His Girl Friday),
   `tos.mp4` (Tears of Steel), `sintel.mp4` (Sintel), `bbb.ogv` (Big Buck Bunny).
2. Crie um ambiente Python com `demucs`, `faster-whisper`, `soundfile` e `numpy`, e tenha o `ffmpeg` instalado.
3. Rode, dentro de `biblioteca-proc/`: `python processar.py` (ou passe os nomes dos clipes). A saída vai para `out/<slug>/`.
4. Copie `video.mp4`, `fundo.m4a`, `voz.m4a` e `thumb.jpg` de cada `out/<slug>/` para `site/biblioteca/<slug>/`.
5. Semeie o banco: `cd site && node --env-file=.env.local scripts/semear.mjs`.

Créditos e licenças dos clipes: página **Créditos** do jogo (`site/creditos.html`) e o README principal.
