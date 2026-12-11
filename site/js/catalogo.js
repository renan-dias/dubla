// Catálogo compartilhado (cliente e servidor): efeitos de voz, modos de jogo e níveis.
// Preço em pontos: poucos grátis, os melhores bem caros (progressão longa de propósito).
export const EFEITOS = [
  { id: 'natural',  nome: 'Natural',        preco: 0,     desc: 'Sua voz, só com o filtro de ruído.' },
  { id: 'radio',    nome: 'Rádio AM',       preco: 0,     desc: 'Voz de locutor de rádio antigo.' },
  { id: 'eco',      nome: 'Eco',            preco: 0,     desc: 'Repete no fundo do vale.' },
  { id: 'grave',    nome: 'Grave',          preco: 0,     desc: 'Voz de trailer de cinema.' },
  { id: 'telefone', nome: 'Telefone',       preco: 300,   desc: 'Ligação chiada de orelhão.' },
  { id: 'megafone', nome: 'Megafone',       preco: 600,   desc: 'Atenção, atenção, set de filmagem!' },
  { id: 'esquilo',  nome: 'Esquilo',        preco: 1000,  desc: 'Agudo e acelerado.' },
  { id: 'caverna',  nome: 'Caverna',        preco: 1500,  desc: 'Reverberação enorme de gruta.' },
  { id: 'robo',     nome: 'Robô',           preco: 2500,  desc: 'Metálico, modulado, sem alma.' },
  { id: 'monstro',  nome: 'Monstro',        preco: 4000,  desc: 'Grave distorcido de criatura.' },
  { id: 'alien',    nome: 'Alienígena',     preco: 6000,  desc: 'Transmissão de outra galáxia.' },
  { id: 'fantasma', nome: 'Fantasma',       preco: 8000,  desc: 'Sussurro trêmulo do além.' },
  { id: 'oitobits', nome: '8 bits',         preco: 12000, desc: 'Fliperama dos anos 80.' },
  { id: 'coral',    nome: 'Coral',          preco: 16000, desc: 'Você vira uma multidão.' },
  { id: 'demonio',  nome: 'Demônio',        preco: 25000, desc: 'Lendário. Poucos chegam aqui.' },
];
export const GRATIS = EFEITOS.filter(e => e.preco === 0).map(e => e.id);

export const MODOS = [
  { id: 'classico',  nome: 'Clássico',   min: 1, max: 16, desc: 'Cada um pega um personagem e grava as próprias falas. No fim, a sala assiste a dublagem completa e vota no melhor dublador.' },
  { id: 'improviso', nome: 'Improviso',  min: 1, max: 16, desc: 'Sem roteiro e sem ouvir o original: só a marcação de tempo. Invente as falas.' },
  { id: 'duelo',     nome: 'Duelo',      min: 2, max: 8,  desc: 'Todos dublam a cena inteira, todos os papéis. A sala assiste cada versão e vota na melhor.' },
  { id: 'relampago', nome: 'Relâmpago',  min: 1, max: 16, desc: 'Um único take por fala e só 90 segundos para gravar tudo. Sem regravação!' },
  { id: 'corrente',  nome: 'Corrente',   min: 2, max: 12, desc: 'Telefone sem fio: as falas passam em ordem; cada um só ouve a fala anterior (sem texto) e continua a história.' },
  { id: 'equipes',   nome: 'Equipes',    min: 2, max: 16, desc: 'Time Vermelho contra Time Azul: cada time dubla a cena inteira, dividindo os papéis. Vota-se no melhor time.' },
];

export const NIVEIS = [
  [0, 'Figurante'], [200, 'Ponta'], [600, 'Elenco de apoio'], [1500, 'Dublador júnior'], [3500, 'Dublador'],
  [7000, 'Voz principal'], [12000, 'Diretor de dublagem'], [20000, 'Estrela do estúdio'], [35000, 'Lenda da dublagem'],
];
export function nivel(total) { let n = NIVEIS[0][1]; for (const [p, nome] of NIVEIS) if (total >= p) n = nome; return n; }

export const REACOES = ['aplauso', 'risada', 'chorei', 'tomate', 'estrela', 'pipoca'];
export const LIMITE_DIARIO = 600; // teto de pontos por conta por dia (anti-farm)
