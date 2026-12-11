// Arte do jogo desenhada em SVG (feita para este projeto; livre de direitos de terceiros).
export const ICONE = {
  mic: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v5M8 22h8"/></svg>',
  micOff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 3l18 18M9 9v1a3 3 0 0 0 5 2.2M15 9.3V5a3 3 0 0 0-5.7-1.3M5 10a7 7 0 0 0 11.5 5.4M19 10a7 7 0 0 1-.6 2.8M12 17v5M8 22h8"/></svg>',
  fone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 18v-6a9 9 0 0 1 18 0v6"/><rect x="2" y="15" width="5" height="7" rx="2"/><rect x="17" y="15" width="5" height="7" rx="2"/></svg>',
  play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4l13 8-13 8z"/></svg>',
  pause: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>',
  rec: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8" fill="#ff3b3b"/></svg>',
  stop: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>',
  refazer: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5"/></svg>',
  copiar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>',
  cadeado: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>',
  coroa: '<svg viewBox="0 0 24 24" fill="#e8b04b"><path d="M3 8l4 4 5-7 5 7 4-4-2 11H5z"/></svg>',
  sair: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/></svg>',
  google: '<svg viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 3l5.7-5.7C34.1 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3 0 5.8 1.1 7.9 3l5.7-5.7C34.1 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>',
};
export const CLAQUETE = `<svg class="claquete" viewBox="0 0 64 56"><g transform="rotate(-12 8 14)"><rect x="4" y="6" width="56" height="12" rx="2" fill="#f4ecd8"/>
<path d="M10 6l8 12M24 6l8 12M38 6l8 12M52 6l8 12" stroke="#111" stroke-width="6"/></g><rect x="4" y="20" width="56" height="32" rx="3" fill="#15121a" stroke="#f4ecd8" stroke-width="2"/>
<path d="M4 20l8 0 0 0M4 30h56M28 30v22" stroke="#f4ecd8" stroke-width="1.5"/><rect x="4" y="18" width="56" height="5" fill="#f4ecd8"/>
<path d="M10 18l6 5M22 18l6 5M34 18l6 5M46 18l6 5" stroke="#111" stroke-width="4"/><text x="8" y="44" font-family="Bebas Neue" font-size="10" fill="#e8b04b">CENA</text><text x="32" y="44" font-family="Bebas Neue" font-size="10" fill="#e8b04b">TAKE</text></svg>`;
export const ROLO = `<svg viewBox="0 0 64 64" width="56" height="56"><circle cx="32" cy="32" r="29" fill="#2a2630" stroke="#e8b04b" stroke-width="3"/><circle cx="32" cy="32" r="5" fill="#e8b04b"/>
${[0, 60, 120, 180, 240, 300].map(a => { const r = a * Math.PI / 180; return `<circle cx="${32 + Math.cos(r) * 16}" cy="${32 + Math.sin(r) * 16}" r="7" fill="#07080d"/>`; }).join('')}</svg>`;

// Reações desenhadas
export const REACAO_SVG = {
  aplauso: '<svg viewBox="0 0 48 48"><path d="M14 30l8-16a3 3 0 0 1 5 2l-3 8 9-12a3 3 0 0 1 5 3l-8 12 6-5a3 3 0 0 1 4 4l-10 10c-6 6-14 4-17-2z" fill="#f6c27a" stroke="#7a4a16" stroke-width="2"/><path d="M8 12l3 4M14 6l1 5M4 20l5 1" stroke="#e8b04b" stroke-width="2.5" stroke-linecap="round"/></svg>',
  risada: '<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="20" fill="#ffd34d" stroke="#8a5a00" stroke-width="2"/><path d="M13 19q4-5 8 0M27 19q4-5 8 0" stroke="#3a2600" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M12 26h24q-2 12-12 12t-12-12z" fill="#7a1020"/><path d="M6 22q-3 4 0 8M42 22q3 4 0 8" stroke="#4fa3d9" stroke-width="3" fill="none"/></svg>',
  chorei: '<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="20" fill="#ffd34d" stroke="#8a5a00" stroke-width="2"/><path d="M14 20q4 3 8 0M26 20q4 3 8 0" stroke="#3a2600" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M17 35q7-6 14 0" stroke="#3a2600" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M15 23q-2 8 1 12M33 23q2 8-1 12" stroke="#4fa3d9" stroke-width="4" fill="none" stroke-linecap="round"/></svg>',
  tomate: '<svg viewBox="0 0 48 48"><circle cx="24" cy="28" r="16" fill="#e0402e" stroke="#7a1508" stroke-width="2"/><path d="M24 12l-6-4 4 6-8 0 8 3-3 6 5-5 5 5-3-6 8-3-8 0 4-6z" fill="#3f9b3a"/><ellipse cx="18" cy="24" rx="4" ry="2.5" fill="#ff8a7a" opacity=".7"/></svg>',
  estrela: '<svg viewBox="0 0 48 48"><path d="M24 4l6 13 14 1-11 9 4 14-13-8-13 8 4-14L4 18l14-1z" fill="#f6d58e" stroke="#b07a1a" stroke-width="2" stroke-linejoin="round"/></svg>',
  pipoca: '<svg viewBox="0 0 48 48"><path d="M11 20h26l-4 24H15z" fill="#f4ecd8"/><path d="M15 20l2 24M24 20v24M33 20l-2 24" stroke="#c42b3c" stroke-width="4"/><g fill="#fff6d6" stroke="#d9b56a" stroke-width="1.5"><circle cx="15" cy="17" r="5"/><circle cx="23" cy="13" r="6"/><circle cx="31" cy="16" r="5"/><circle cx="19" cy="9" r="4"/><circle cx="28" cy="8" r="4"/></g></svg>',
};
export const NOME_REACAO = { aplauso: 'Aplausos', risada: 'Risada', chorei: 'Chorei', tomate: 'Tomate', estrela: 'Estrela', pipoca: 'Pipoca' };

// Avatares de personagens de cinema (10)
const rosto = (pele, extra, olhos = '<circle cx="25" cy="30" r="2.6" fill="#111"/><circle cx="39" cy="30" r="2.6" fill="#111"/>', boca = '<path d="M25 41q7 5 14 0" stroke="#111" stroke-width="2.5" fill="none" stroke-linecap="round"/>') =>
  `<svg viewBox="0 0 64 64"><rect width="64" height="64" fill="#1a1218"/><path d="M8 64q24-22 48 0" fill="#2b2433"/><circle cx="32" cy="33" r="17" fill="${pele}"/>${olhos}${boca}${extra}</svg>`;
export const AVATARES = [
  rosto('#f1c9a5', '<path d="M14 22q18-16 36 0q-6-6-18-6t-18 6z" fill="#7a1020"/><circle cx="32" cy="12" r="3" fill="#7a1020"/>'), // diretor de boina
  rosto('#c98e62', '<path d="M18 26h12v6H18zM34 26h12v6H34z" fill="#111"/><path d="M30 28h4" stroke="#111" stroke-width="2"/><path d="M14 30q2-20 18-20t18 20q-4-14-18-14T14 30z" fill="#f6d58e"/>', ''), // diva de óculos
  `<svg viewBox="0 0 64 64"><rect width="64" height="64" fill="#1a1218"/><rect x="16" y="18" width="32" height="30" rx="6" fill="#9aa7b8" stroke="#5d6878" stroke-width="2"/><circle cx="25" cy="31" r="4" fill="#4fd1c5"/><circle cx="39" cy="31" r="4" fill="#4fd1c5"/><rect x="24" y="40" width="16" height="3" fill="#5d6878"/><path d="M32 18v-7" stroke="#5d6878" stroke-width="2"/><circle cx="32" cy="10" r="3" fill="#e05a47"/></svg>`, // robô
  rosto('#e8b48a', '<path d="M10 24h44l-6-3q-2-10-16-10T16 21z" fill="#8a5a2b"/><path d="M10 24h44" stroke="#5a3a1a" stroke-width="3"/>'), // caubói
  rosto('#f3d2b3', '<path d="M12 23h40q-2-12-20-12T12 23z" fill="#3a3a44"/><path d="M12 23h40" stroke="#222" stroke-width="3"/><path d="M22 44q10-4 20 0" stroke="#5a3a1a" stroke-width="3"/>', undefined, '<path d="M26 40q6 2 12 0" stroke="#111" stroke-width="2" fill="none"/>'), // detetive
  rosto('#dfe3ea', '<path d="M15 26q2-16 17-16t17 16l-9-4-8 6-8-6z" fill="#111"/><path d="M27 41l2 4 2-4M33 41l2 4 2-4" fill="#fff"/>', '<circle cx="25" cy="31" r="2.6" fill="#a3192a"/><circle cx="39" cy="31" r="2.6" fill="#a3192a"/>', '<path d="M24 40h16" stroke="#111" stroke-width="2.5"/>'), // vampiro
  `<svg viewBox="0 0 64 64"><rect width="64" height="64" fill="#1a1218"/><circle cx="32" cy="32" r="21" fill="#e9eef5" stroke="#9aa7b8" stroke-width="2"/><rect x="18" y="22" width="28" height="20" rx="9" fill="#1b2a44"/><path d="M22 28q5-4 9 0" stroke="#4fa3d9" stroke-width="2" fill="none"/><rect x="28" y="50" width="8" height="4" fill="#e05a47"/></svg>`, // astronauta
  rosto('#e2a878', '<path d="M14 24q18-14 36 0z" fill="#111"/><circle cx="32" cy="17" r="3" fill="#fff"/><path d="M20 26h12v8H20z" fill="#111"/>', '<circle cx="39" cy="30" r="2.6" fill="#111"/>'), // pirata
  rosto('#ffffff', '<path d="M14 22q18-14 36 0z" fill="#111"/><path d="M22 26l6 3M42 26l-6 3" stroke="#111" stroke-width="2"/><circle cx="32" cy="44" r="3" fill="#c42b3c"/>', undefined, ''), // mímico
  `<svg viewBox="0 0 64 64"><rect width="64" height="64" fill="#1a1218"/><ellipse cx="32" cy="34" rx="18" ry="20" fill="#7bc96f"/><ellipse cx="24" cy="32" rx="6" ry="8" fill="#111"/><ellipse cx="40" cy="32" rx="6" ry="8" fill="#111"/><path d="M28 46q4 2 8 0" stroke="#2d5a28" stroke-width="2" fill="none"/><path d="M22 16l-4-8M42 16l4-8" stroke="#7bc96f" stroke-width="3"/><circle cx="18" cy="8" r="3" fill="#e8b04b"/><circle cx="46" cy="8" r="3" fill="#e8b04b"/></svg>`, // alien
];
export function avatarHTML(j, tam = 44) {
  const cor = j?.cor || '#e8b04b';
  const inner = j?.foto ? `<img src="${j.foto}" alt="" referrerpolicy="no-referrer">` : AVATARES[(j?.avatar || 0) % AVATARES.length];
  return `<span class="av" style="color:${cor};width:${tam}px;height:${tam}px">${inner}</span>`;
}
