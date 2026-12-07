/* Interface KNX — Maison Schneider Electric : logique de la page (simulateur.html) */
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
function el(t, a = {}, ...kids) {
  const e = document.createElement(t);
  for (const [k, v] of Object.entries(a)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') e.className = v; else if (k === 'html') e.innerHTML = v;
    else if (k.startsWith('on') && typeof v === 'function') e[k] = v; else e.setAttribute(k, v);
  }
  for (const c of kids.flat(Infinity)) if (c !== null && c !== undefined && c !== false) e.append(c);
  return e;
}
const svgEl = (t, a = {}) => { const e = document.createElementNS('http://www.w3.org/2000/svg', t); for (const [k, v] of Object.entries(a)) e.setAttribute(k, v); return e; };

// ------------------------------------------------------------------ icônes (traits, 24×24)
const ICONS = {
  home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20h14V9.5"/><path d="M10 20v-6h4v6"/>',
  activity: '<path d="M3 12h4l3-8 4 16 3-8h4"/>',
  send: '<path d="M4 12 20 4l-5 16-3-7-8-1z"/><path d="m12 13 8-9"/>',
  cpu: '<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>',
  check: '<path d="M4 12.5 9 17.5 20 6.5"/>',
  shield: '<path d="M12 3 4 6v6c0 4.5 3.4 8.2 8 9 4.6-.8 8-4.5 8-9V6z"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
  flask: '<path d="M9 3h6M10 3v6L4.5 18.5A1.7 1.7 0 0 0 6 21h12a1.7 1.7 0 0 0 1.5-2.5L14 9V3"/><path d="M7.5 15h9"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7v.5"/><path d="M12 17.2v.1"/>',
  bulb: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
  blind: '<rect x="4" y="3" width="16" height="18" rx="1.5"/><path d="M4 7h16M4 11h16M4 15h16"/>',
  flame: '<path d="M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5.3 1.5 1 2.5 2 3C11 9 11 6 12 3z"/>',
  thermo: '<path d="M14 14.8V5a2 2 0 0 0-4 0v9.8a4 4 0 1 0 4 0z"/><path d="M12 9v7"/>',
  power: '<path d="M12 3v8"/><path d="M6.4 7.4a8 8 0 1 0 11.2 0"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
  snow: '<path d="M12 2v20M4 7l16 10M20 7 4 17"/><path d="m9 4 3 2 3-2M9 20l3-2 3 2"/>',
  leaf: '<path d="M5 19c0-8 5-14 15-14 0 10-6 15-14 15"/><path d="M5 19c3-4 6-6 10-8"/>',
  up: '<path d="m6 15 6-6 6 6"/>', down: '<path d="m6 9 6 6 6-6"/>',
  stop: '<rect x="7" y="7" width="10" height="10" rx="1.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
  rotL: '<path d="M4 12a8 8 0 1 0 2.3-5.7L4 8.6"/><path d="M4 4v4.6h4.6"/>',
  rotR: '<path d="M20 12a8 8 0 1 1-2.3-5.7L20 8.6"/><path d="M20 4v4.6h-4.6"/>',
  cube: '<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9z"/><path d="m4 7.5 8 4.5 8-4.5M12 12v9"/>',
  map: '<path d="m9 4-6 2.5v13.5l6-2.5 6 2.5 6-2.5V4l-6 2.5z"/><path d="M9 4v13.5M15 6.5V20"/>',
  door: '<path d="M6 21V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17"/><path d="M3 21h18"/><circle cx="14.5" cy="12" r=".6"/>',
  window: '<rect x="4" y="3" width="16" height="18" rx="1.5"/><path d="M12 3v18M4 12h16"/>',
  person: '<circle cx="12" cy="6" r="3"/><path d="M6 21v-5a6 6 0 0 1 12 0v5"/>',
  plug: '<path d="M9 3v5M15 3v5"/><path d="M6 8h12v3a6 6 0 0 1-12 0z"/><path d="M12 17v4"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.1"/>',
  warn: '<path d="M12 3 2 20h20z"/><path d="M12 10v4.5M12 17.5v.1"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  play: '<path d="M7 4.5v15l12-7.5z"/>', pause: '<path d="M8 5v14M16 5v14"/>',
  refresh: '<path d="M20 11a8 8 0 0 0-14.6-4.5L4 8"/><path d="M4 4v4h4"/><path d="M4 13a8 8 0 0 0 14.6 4.5L20 16"/><path d="M20 20v-4h-4"/>',
  wifi: '<path d="M2 9a15 15 0 0 1 20 0M5.5 12.5a10 10 0 0 1 13 0M9 16a5 5 0 0 1 6 0"/><path d="M12 19.5v.1"/>',
  bus: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 9h2M7 13h2M11 9h6M11 13h6"/>',
  sofa: '<path d="M4 11V8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v3"/><path d="M2 12a2 2 0 0 1 4 0v2h12v-2a2 2 0 0 1 4 0v5H2z"/><path d="M5 17v2M19 17v2"/>',
  chef: '<path d="M6 13.9A4 4 0 0 1 7.5 6a4.5 4.5 0 0 1 9 0A4 4 0 0 1 18 13.9V20H6z"/><path d="M6 17h12"/>',
  bed: '<path d="M3 18V6M3 13h18v5M21 13a3 3 0 0 0-3-3h-7v3"/><circle cx="7" cy="10.5" r="1.6"/>',
  bath: '<path d="M4 12h16v3a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z"/><path d="M6 12V5a2 2 0 0 1 3.5-1.3M6 19l-1 2M18 19l1 2"/>',
  tree: '<path d="M12 3 6 11h3l-4 6h14l-4-6h3z"/><path d="M12 17v4"/>',
  panel: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 7h8M8 11h8M8 15h3"/>',
  scene: '<path d="M12 3v3M5.6 5.6l2.1 2.1M3 12h3M18 12h3M16.3 7.7l2.1-2.1"/><path d="M8 21a4 4 0 1 1 8 0"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  router: '<rect x="3" y="13" width="18" height="7" rx="2"/><path d="M7 16.5h.1M11 16.5h.1"/><path d="M8 9.5a6 6 0 0 1 8 0M5.5 7a10 10 0 0 1 13 0"/>',
  touch: '<rect x="4" y="3" width="16" height="13" rx="2"/><path d="M9 21h6M12 16v5"/>',
  dial: '<circle cx="12" cy="12" r="8"/><path d="M12 12 15 8"/>',
  sliders: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>'
};
function ic(name, cls) {
  const s = document.createElement('span'); s.className = 'ic' + (cls ? ' ' + cls : ''); s.setAttribute('aria-hidden', 'true');
  s.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICONS[name] || ''}</svg>`;
  return s;
}

// ------------------------------------------------------------------ données de présentation
const ROOMS_UI = [
  ['Sejour', 'Séjour', 'sofa'], ['Cuisine', 'Cuisine', 'chef'], ['Chambre', 'Chambre', 'bed'],
  ["Toilettes / Salle d'eau", "Toilettes", 'bath'], ['Veranda', 'Véranda', 'tree'], ['Tableau electrique', 'Tableau', 'panel']];
const LBL = Object.fromEntries(ROOMS_UI.map(r => [r[0], r[1]]));
LBL["Toilettes / Salle d'eau"] = "Toilettes / salle d'eau"; LBL['Tableau electrique'] = 'Tableau électrique';
const lbl = r => LBL[r] || r;
const SP = {
  SP1: { name: 'Éclairage', color: 'var(--sp1)', icon: 'bulb', text: 'Boutons, détecteur des toilettes, relais et variateur des lumières.' },
  SP2: { name: 'Volets roulants', color: 'var(--sp2)', icon: 'blind', text: 'Actionneurs des 5 volets et boutons de commande (dont la commande centrale).' },
  SP3: { name: 'Chauffage', color: 'var(--sp3)', icon: 'flame', text: 'Capteurs de température Pro T et contrôleur de vannes avec les 3 régulateurs.' },
  SP4: { name: 'Supervision', color: 'var(--sp4)', icon: 'touch', text: 'Écran tactile, présence du séjour, contacts de fenêtres, prise véranda, interface IP.' }
};
const DOMAINS = {
  0: { name: 'Commandes centrales', icon: 'home', color: 'var(--sp4)' }, 1: { name: 'Éclairage', icon: 'bulb', color: 'var(--sp1)' },
  2: { name: 'Volets roulants', icon: 'blind', color: 'var(--sp2)' }, 3: { name: 'Chauffage', icon: 'flame', color: 'var(--sp3)' },
  4: { name: 'Prise et ventilation', icon: 'plug', color: 'var(--sp4)' }
};
const domOf = ga => DOMAINS[ga.split('/')[0]] || DOMAINS[0];
const DPT_TXT = {
  'DPST-1-1': 'Marche / arrêt', 'DPST-1-7': 'Arrêt du mouvement', 'DPST-1-8': 'Montée / descente', 'DPST-1-18': 'Présence', 'DPST-1-19': 'Ouvert / fermé',
  'DPST-3-7': 'Variation (plus / moins)', 'DPST-5-1': 'Pourcentage 0 à 100 %', 'DPST-9-1': 'Température en °C', 'DPST-9-4': 'Luminosité en lux',
  'DPST-17-1': 'Numéro de scène', 'DPST-20-102': 'Mode de chauffage'
};
const dptCode = d => (d || '').replace('DPST-', '').replace('-', '.');
const MODEL_TXT = {
  'Actionneur de commutation': ['Dans le tableau électrique : ses relais allument et éteignent les circuits de lumière quand un bouton le demande.', 'power'],
  'Variateur': ['Dans le tableau électrique : fait varier l\'intensité des plafonniers du séjour et de la chambre.', 'sliders'],
  'Actionneur volets': ['Dans le tableau électrique : alimente les moteurs de 4 volets roulants (monter, descendre, position).', 'blind'],
  'Actionneur encastré + entrées': ['Petit module caché derrière un appareil : une sortie (volet ou prise) et 3 entrées pour boutons ou contacts de fenêtre.', 'window'],
  'Interface boutons-poussoirs': ['Placé derrière des boutons classiques : chaque appui devient un télégramme KNX (8 canaux).', 'touch'],
  'Détecteur de présence': ['Allume la lumière des toilettes quand quelqu\'un entre, l\'éteint 30 s après le dernier mouvement.', 'eye'],
  'Détecteur de présence + luminosité': ['Indique au chauffage qu\'il y a du monde dans le séjour et mesure la lumière du jour.', 'eye'],
  'Bouton-poussoir Pro T (capteur de température)': ['Bouton mural avec capteur intégré : envoie la température de la pièce au régulateur toutes les variations de 0,2 °C.', 'thermo'],
  'Écran tactile 4"': ['Écran mural de supervision : icônes pour les lumières, la prise, les volets et « tout éteint ».', 'touch'],
  'Contrôleur de vannes + régulateurs': ['Contient les 3 régulateurs de chauffage : il compare température et consigne et ouvre plus ou moins chaque radiateur.', 'flame']
};
function modelTxt(d) {
  if (d.model === 'infrastructure') return /^MTN6502/.test(d.product)
    ? ['Interface IP : la porte d\'entrée d\'ETS et de cette interface. Vos commandes partent d\'ici.', 'wifi']
    : [`Routeur IP : relie la ligne ${d.line} au réseau IP. C'est par là que les 4 sous-projets se parlent.`, 'router'];
  return MODEL_TXT[d.model] || ['', 'cpu'];
}
const HTTP = location.protocol.startsWith('http');
const fmtNum = v => (v === null || v === undefined || isNaN(v)) ? '—' : (Math.round(v * 10) / 10).toFixed(1).replace('.', ',');
const now = () => new Date().toTimeString().slice(0, 8);
const N = s => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const shortName = n => n.replace(/^(Cuisine|Toilettes|Séjour|Chambre|Véranda)\s*/i, '').replace(/^./, c => c.toUpperCase());

// ------------------------------------------------------------------ état global
let sim = null, rawData = null, dataVersion = 0, busOn = false, selRoom = 'Sejour', paused = false, speed = 1;
let page = 'maison', view = null, use3d = true, refs = {};
const seen = new Set(); // adresses déjà vues sur le vrai bus (mode bus réel)
const myLog = [];      // envois faits depuis « Envoyer une commande »

const regOf = r => sim.regulators.find(x => x.room === r) || (r === 'Cuisine' ? sim.regulators.find(x => x.room === 'Sejour') : null);
const devOf = pa => sim.devices.find(d => d.pa === pa);
const devShort = pa => { const d = devOf(pa); if (!d) return /^(0.0.|15.15.)/.test(pa) ? 'ETS (moniteur de groupe)' : 'Appareil ' + pa; return d.name.split(' - ')[0]; };
const isIp = pa => { const d = devOf(pa); return d && /^MTN6502/.test(d.product); };
function loadUnknown(L) {
  if (!busOn) return false;
  return ![L.ga, L.gaStatus, L.gaVal, ...(L.fbs || []).map(o => o && o.send)].some(g => g && seen.has(g));
}
function shutUnknown(S) { return busOn && ![S.gaMove, S.gaPos, S.fb && S.fb.send].some(g => g && seen.has(g)); }
function tempUnknown(room) {
  if (!busOn) return false;
  const s = (sim.sensors || []).find(x => x.room === room);
  return !s || !seen.has(s.obj.send);
}
const tempText = room => /Sejour|Chambre|Cuisine|Toilettes/.test(room) ? (tempUnknown(room) ? '— °C' : fmtNum(sim.rooms[room].temp) + ' °C') : '';

// ------------------------------------------------------------------ navigation
const PAGES = {
  maison: ['Maison', 'home', 'Pilotez la maison comme un habitant : touchez une pièce, puis ses lumières, volets ou chauffage.'],
  activite: ['Activité du bus', 'activity', 'Chaque ligne est un télégramme : qui a parlé, ce qu\'il a demandé, et quels appareils l\'ont reçu.'],
  commande: ['Envoyer une commande', 'send', 'Envoyez vous-même un ordre sur le bus, en 3 étapes, comme le moniteur de groupe d\'ETS.'],
  installation: ['Installation', 'cpu', 'Les 4 sous-projets ETS, leurs 19 appareils et ce que fait chacun.'],
  verification: ['Vérification', 'shield', 'Contrôle automatique des 72 adresses de groupe : chaque ordre a-t-il un émetteur et un récepteur ?'],
  tests: ['Tests', 'flask', 'Scénarios de l\'énoncé joués automatiquement sur la simulation.'],
  aide: ['Aide', 'help', 'Comment fonctionne cette interface et le vocabulaire KNX en mots simples.']
};
function buildNav() {
  const nav = $('#nav'); nav.innerHTML = '';
  for (const [k, [t, i]] of Object.entries(PAGES)) {
    const b = el('button', { class: 'nav-btn', 'data-page': k, onclick: () => go(k), 'aria-label': t }, ic(i), el('span', {}, t));
    if (k === 'activite') b.append(el('span', { class: 'nav-badge', id: 'actBadge', hidden: true }));
    nav.append(b);
  }
}
function go(k) {
  if (!PAGES[k]) k = 'maison';
  page = k;
  for (const b of $$('.nav-btn')) b.setAttribute('aria-current', b.dataset.page === k ? 'page' : 'false');
  for (const s of $$('.page')) s.hidden = s.id !== 'p-' + k;
  $('#pageTitle').textContent = PAGES[k][0]; $('#pageSub').textContent = PAGES[k][2];
  if (k === 'activite') { unread = 0; renderBadge(); }
  if (k === 'verification') buildCheck();
  if (k === 'commande') renderCmd();
  try { history.replaceState(null, '', '#' + k); } catch (e) { /* fichier local */ }
  if (k === 'maison' && view && view.ok) setTimeout(() => window.dispatchEvent(new Event('resize')), 0);
  render();
}

// ------------------------------------------------------------------ vue maison (3D ou plan 2D)
function buildHouseView() {
  const box = $('#house'); if (view && view.dispose) view.dispose(); box.innerHTML = ''; view = null;
  const opts = { getSim: () => sim, getSel: () => selRoom, onRoom: selectRoom, onLamp: name => { const L = sim.loads.find(l => l.name === name); if (L) { selectRoom(L.room); toggleLoad(L); } },
    tempText, isUnknown: loadUnknown };
  if (use3d && window.Vue3D) view = window.Vue3D.create(box, opts);
  if (!view || !view.ok) { view = plan2D(box, opts); if (use3d) $('#viewNote').textContent = 'Vue 3D indisponible sur ce navigateur : plan 2D affiché.'; }
  for (const b of $$('#viewSwitch button')) b.setAttribute('aria-pressed', (b.dataset.v === '3d') === (view.kind !== '2d'));
  $('#view3dTools').hidden = view.kind === '2d'; $('#viewTools').hidden = view.kind === '2d';
}

function plan2D(box, opts) {
  const G = window.MAISON, M = 100, OX = 20, OY = 20, P = (x, y) => `${OX + x * M},${OY + y * M}`;
  const s = svgEl('svg', { viewBox: `0 0 ${G.size.w * M + 40} ${G.size.d * M + 40}`, class: 'plan2d', role: 'img', 'aria-label': 'Plan de la maison' });
  const defs = svgEl('defs'); defs.innerHTML = '<radialGradient id="halo2"><stop offset="0" stop-color="#ffc24a" stop-opacity=".8"/><stop offset="1" stop-color="#ffc24a" stop-opacity="0"/></radialGradient>';
  s.append(defs);
  const R = { rooms: {}, lamps: [], wins: {}, rads: {}, tags: {} };
  for (const [name, r] of Object.entries(G.rooms)) {
    const p = svgEl('polygon', { points: r.poly.map(q => P(...q)).join(' '), class: 'room2d' + (r.outdoor ? ' out' : ''), fill: r.color, tabindex: 0, role: 'button', 'aria-label': lbl(name), 'data-room': name });
    p.addEventListener('click', () => opts.onRoom(name));
    p.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); opts.onRoom(name); } });
    s.append(p); R.rooms[name] = p;
  }
  for (const L of sim.loads) {
    const pos = G.lampPos(L); if (!pos) continue;
    const halo = svgEl('circle', { cx: OX + pos[0] * M, cy: OY + pos[1] * M, r: 75, fill: 'url(#halo2)', class: 'halo2d' });
    s.append(halo); R.lamps.push({ L, halo, pos });
  }
  for (const w of G.walls) s.append(svgEl('line', { x1: OX + w.a[0] * M, y1: OY + w.a[1] * M, x2: OX + w.b[0] * M, y2: OY + w.b[1] * M, class: 'wall2d', 'stroke-width': w.t * M }));
  const openings = Object.entries(G.windows).concat([['contact:Sejour', G.contacts.Sejour]]);
  for (const [k, w] of openings) {
    const a = { x1: OX + w.a[0] * M, y1: OY + w.a[1] * M, x2: OX + w.b[0] * M, y2: OY + w.b[1] * M };
    const glass = svgEl('line', Object.assign({ class: 'glass2d' }, a));
    const len = Math.hypot(a.x2 - a.x1, a.y2 - a.y1);
    const shut = svgEl('line', Object.assign({ class: 'shut2d', 'stroke-dasharray': `0 ${len}` }, a));
    s.append(glass, shut); R.wins[k] = { glass, shut, len };
  }
  for (const [room, r] of Object.entries(G.radiators)) {
    const x = Math.min(r.a[0], r.b[0]) * M + OX - 5, y = Math.min(r.a[1], r.b[1]) * M + OY - 5;
    const rect = svgEl('rect', { x, y, width: Math.abs(r.b[0] - r.a[0]) * M + 10, height: Math.abs(r.b[1] - r.a[1]) * M + 10, rx: 4, class: 'rad2d' });
    s.append(rect); R.rads[room] = rect;
  }
  for (const it of R.lamps) {
    const g = svgEl('g', { class: 'lamp2d', tabindex: 0, role: 'switch', 'aria-label': it.L.name });
    g.append(svgEl('circle', { cx: OX + it.pos[0] * M, cy: OY + it.pos[1] * M, r: 15 }));
    const t = svgEl('title'); t.textContent = it.L.name; g.append(t);
    g.addEventListener('click', e => { e.stopPropagation(); opts.onLamp(it.L.name); });
    s.append(g); it.g = g;
  }
  for (const [name, r] of Object.entries(G.rooms)) {
    const g = svgEl('g', { class: 'tag2d' });
    const t1 = svgEl('text', { x: OX + r.center[0] * M, y: OY + r.center[1] * M - 4, 'text-anchor': 'middle', class: 'tag2d-n' }); t1.textContent = r.label;
    const t2 = svgEl('text', { x: OX + r.center[0] * M, y: OY + r.center[1] * M + 20, 'text-anchor': 'middle', class: 'tag2d-t' });
    g.append(t1, t2); s.append(g); R.tags[name] = t2;
  }
  const person = svgEl('g', { class: 'person2d' }); person.innerHTML = `<circle cx="${OX + 2.7 * M}" cy="${OY + 2.5 * M}" r="13"/>`; s.append(person);
  const personWc = svgEl('g', { class: 'person2d' }); personWc.innerHTML = `<circle cx="${OX + 3.0 * M}" cy="${OY + 1.05 * M}" r="11"/>`; s.append(personWc);
  box.append(s);
  return {
    ok: true, kind: '2d', R, rebuild() { buildHouseView(); },
    update() {
      const sel = opts.getSel();
      for (const [n, p] of Object.entries(R.rooms)) p.classList.toggle('sel', n === sel);
      for (const it of R.lamps) {
        const on = it.L.on && !loadUnknown(it.L), lvl = it.L.kind === 'dimmer' ? it.L.level / 100 : 1;
        it.g.classList.toggle('on', on); it.g.setAttribute('aria-checked', on); it.g.classList.toggle('socket', it.L.kind === 'socket');
        it.halo.style.opacity = on && it.L.kind !== 'socket' ? 0.35 + 0.65 * lvl : 0;
      }
      for (const S of sim.shutters) { const w = R.wins[S.name]; if (w) w.shut.setAttribute('stroke-dasharray', `${S.pos / 100 * w.len} ${w.len}`); }
      for (const C of sim.controls.filter(c => c.type === 'contact')) {
        const w = R.wins[C.room === 'Sejour' ? 'contact:Sejour' : G.contacts[C.room]]; if (w) w.glass.classList.toggle('open', !!C.state);
      }
      for (const [room, rect] of Object.entries(R.rads)) { const V = sim.valves.find(v => v.room === room); rect.style.fill = `color-mix(in srgb, var(--ember) ${Math.round(V ? V.value : 0)}%, #d7dde6)`; }
      for (const [n, t] of Object.entries(R.tags)) t.textContent = tempText(n);
      person.style.opacity = sim.rooms.Sejour.presence ? 1 : 0;
      const mot = sim.controls.find(c => c.type === 'motion'); personWc.style.opacity = mot && mot.timer > 0 ? 1 : 0;
    },
    dispose() { box.innerHTML = ''; }
  };
}

// ------------------------------------------------------------------ barre des pièces et scènes
function buildRoomBar() {
  const bar = $('#roomBar'); bar.innerHTML = '';
  for (const [k, t, i] of ROOMS_UI) {
    const b = el('button', { class: 'room-chip', 'data-room': k, onclick: () => selectRoom(k) }, ic(i), el('span', { class: 'rc-t' }, t), el('span', { class: 'rc-s' }));
    bar.append(b);
  }
}
function renderRoomBar() {
  for (const b of $$('#roomBar .room-chip')) {
    const r = b.dataset.room; b.setAttribute('aria-pressed', r === selRoom);
    const on = sim.loads.filter(l => l.room === r && l.on && !loadUnknown(l)).length;
    const txt = [tempText(r), on ? `${on} allumée${on > 1 ? 's' : ''}` : ''].filter(Boolean).join(' · ');
    b.querySelector('.rc-s').textContent = r === 'Tableau electrique' ? `${sim.devices.filter(d => d.room === r).length} appareils` : (txt || (r === 'Veranda' ? 'extérieur' : ''));
  }
}
function buildScenes() {
  const box = $('#scenes'); box.innerHTML = '';
  const sc = (icon, t, sub, fn, cls) => el('button', { class: 'scene-btn ' + (cls || ''), onclick: fn }, ic(icon), el('span', {}, el('b', {}, t), el('small', {}, sub)));
  box.append(
    sc('power', 'Tout éteindre', 'toutes les lumières', () => sim.command('0/0/1', 0), 'dark'),
    sc('up', 'Ouvrir les volets', 'les 5 volets', () => sim.command('0/0/2', 0)),
    sc('down', 'Fermer les volets', 'les 5 volets', () => sim.command('0/0/2', 1)));
  const modes = el('div', { class: 'mode-box' }, el('span', { class: 'mode-t' }, 'Chauffage de toute la maison'));
  const row = el('div', { class: 'seg', id: 'houseModes' });
  for (const [v, t, i] of [[1, 'Confort', 'sun'], [2, 'Veille', 'leaf'], [3, 'Nuit', 'moon'], [4, 'Hors-gel', 'snow']])
    row.append(el('button', { 'data-v': v, onclick: () => sim.command('0/0/5', v), title: 'Envoie le mode ' + t + ' sur 0/0/5' }, ic(i), el('span', {}, t)));
  modes.append(row); box.append(modes);
}
function renderScenes() {
  const m = sim.regulators.length && sim.regulators.every(r => r.mode === sim.regulators[0].mode) ? sim.regulators[0].mode : 0;
  for (const b of $$('#houseModes button')) b.setAttribute('aria-pressed', !busOn && +b.dataset.v === m);
}

// ------------------------------------------------------------------ panneau de la pièce
function selectRoom(r) { selRoom = r; buildRoomPanel(); render(); }
function toggleLoad(L) { sim.command(L.ga, (L.on && !loadUnknown(L)) ? 0 : 1); }
function section(icon, title, help, cls) {
  const s = el('section', { class: 'card sec ' + (cls || '') }, el('header', {}, ic(icon), el('h3', {}, title)));
  if (help) s.append(el('p', { class: 'help' }, help));
  return s;
}
function buildRoomPanel() {
  const p = $('#roomPanel'); p.innerHTML = ''; refs.panel = [];
  const r = selRoom, ui = ROOMS_UI.find(x => x[0] === r) || [r, r, 'home'], geo = (window.MAISON.rooms[r] || {});
  const head = el('div', { class: 'room-head' }, ic(ui[2], 'big'), el('div', {}, el('h2', {}, lbl(r)),
    el('p', { class: 'muted' }, geo.area ? `${String(geo.area).replace('.', ',')} m² · ${sim.devices.filter(d => d.room === r).length} appareil(s) KNX dans la pièce` : 'Appareils montés sur rail DIN')));
  const tempBig = el('div', { class: 'room-temp' });
  head.append(tempBig); p.append(head);
  refs.panel.push(() => { tempBig.textContent = tempText(r); });

  if (r === 'Tableau electrique') return buildTableau(p);

  const loads = sim.loads.filter(l => l.room === r);
  if (loads.length) {
    const s = section('bulb', r === 'Veranda' ? 'Lumière et prise' : 'Lumières', 'Touchez une lampe pour l\'allumer ou l\'éteindre. Le curseur règle l\'intensité des plafonniers à variateur.');
    const grid = el('div', { class: 'tiles' });
    for (const L of loads) {
      const state = el('small', { class: 'st' });
      const tile = el('button', { class: 'tile lamp', role: 'switch', 'aria-label': L.name, onclick: () => toggleLoad(L) }, ic(L.kind === 'socket' ? 'plug' : 'bulb', 'tile-ic'), el('b', {}, shortName(L.name)), state);
      const wrap = el('div', { class: 'tile-wrap' }, tile);
      let range = null, rv = null;
      if (L.kind === 'dimmer' && L.gaVal) {
        rv = el('span', { class: 'rv' });
        range = el('input', { type: 'range', min: 0, max: 100, step: 5, 'aria-label': 'Intensité ' + L.name });
        range.addEventListener('input', () => rv.textContent = range.value + ' %');
        range.addEventListener('change', () => sim.command(L.gaVal, +range.value));
        wrap.append(el('label', { class: 'dim' }, ic('sun'), range, rv));
      }
      grid.append(wrap);
      refs.panel.push(() => {
        const u = loadUnknown(L), on = L.on && !u;
        tile.classList.toggle('on', on); tile.classList.toggle('unknown', u); tile.setAttribute('aria-checked', on);
        state.textContent = u ? 'état inconnu' : L.kind === 'dimmer' ? (on ? `allumé ${L.level} %` : 'éteint') : (on ? (L.kind === 'socket' ? 'sous tension' : 'allumé') : (L.kind === 'socket' ? 'coupée' : 'éteint'));
        if (range && document.activeElement !== range) { range.value = on ? L.level : 0; rv.textContent = range.value + ' %'; }
      });
    }
    s.append(grid); p.append(s);
  }

  const shutters = sim.shutters.filter(x => x.room === r);
  if (shutters.length) {
    const s = section('blind', shutters.length > 1 ? 'Volets roulants' : 'Volet roulant', 'Monter, arrêter ou descendre. Le curseur envoie une position précise (0 % = ouvert, 100 % = fermé).');
    for (const S of shutters) {
      const fill = el('div', { class: 'win-fill' }), state = el('small', { class: 'st' });
      const win = el('div', { class: 'win-viz', 'aria-hidden': 'true' }, el('div', { class: 'win-sky' }), fill);
      const btn = (i, t, fn) => el('button', { class: 'round', 'aria-label': t, title: t, onclick: fn }, ic(i));
      const range = el('input', { type: 'range', min: 0, max: 100, step: 10, 'aria-label': 'Position ' + S.name });
      const rv = el('span', { class: 'rv' });
      range.addEventListener('input', () => rv.textContent = range.value + ' %');
      range.addEventListener('change', () => S.gaPos && sim.command(S.gaPos, +range.value));
      const nm = S.name.replace(/\s*volet/i, '').replace(/^(Cuisine|Toilettes|Chambre)$/, 'Fenêtre').replace(/^Séjour /, 'Fenêtre ');
      s.append(el('div', { class: 'shutter' }, win, el('div', { class: 'sh-body' },
        el('div', { class: 'sh-top' }, el('b', {}, nm), state),
        el('div', { class: 'sh-btns' }, btn('up', 'Monter', () => sim.command(S.gaMove, 0)), btn('stop', 'Arrêter', () => S.gaStop && sim.command(S.gaStop, 1)), btn('down', 'Descendre', () => sim.command(S.gaMove, 1))),
        S.gaPos ? el('label', { class: 'dim' }, el('span', { class: 'mini' }, 'Position'), range, rv) : null)));
      refs.panel.push(() => {
        const u = shutUnknown(S), pos = Math.round(S.pos);
        fill.style.height = (u ? 0 : pos) + '%'; win.classList.toggle('unknown', u);
        state.textContent = u ? 'position inconnue' : S.moving ? (S.moving > 0 ? `descend… ${pos} %` : `monte… ${pos} %`) : pos === 0 ? 'ouvert' : pos === 100 ? 'fermé' : `fermé à ${pos} %`;
        if (document.activeElement !== range) { range.value = pos; rv.textContent = pos + ' %'; }
      });
    }
    p.append(s);
  }

  const reg = regOf(r);
  if (reg && /Sejour|Chambre|Cuisine|Toilettes/.test(r)) {
    const s = section('flame', 'Chauffage', r === 'Cuisine' ? 'La cuisine n\'a pas de capteur : son radiateur suit le régulateur du séjour.' : 'Le régulateur compare la température mesurée à la consigne et ouvre la vanne du radiateur en conséquence.');
    const gauge = el('div', { class: 'gauge' }), cur = el('b', { class: 'g-cur' }), sub = el('small', { class: 'g-sub' });
    gauge.append(el('div', { class: 'g-in' }, cur, sub));
    const setv = el('b', { class: 'set-v' });
    const stepper = el('div', { class: 'stepper' },
      el('button', { class: 'round', 'aria-label': 'Baisser la consigne', onclick: () => reg.gaBasic && sim.command(reg.gaBasic, Math.round((reg.basic - 0.5) * 10) / 10) }, ic('minus')),
      el('div', {}, el('small', {}, 'Consigne confort'), setv),
      el('button', { class: 'round', 'aria-label': 'Monter la consigne', onclick: () => reg.gaBasic && sim.command(reg.gaBasic, Math.round((reg.basic + 0.5) * 10) / 10) }, ic('plus')));
    const modes = el('div', { class: 'seg small' });
    for (const [v, t, i] of [[1, 'Confort', 'sun'], [2, 'Veille', 'leaf'], [3, 'Nuit', 'moon'], [4, 'Hors-gel', 'snow']])
      modes.append(el('button', { 'data-v': v, onclick: () => reg.gaMode && sim.command(reg.gaMode, v) }, ic(i), el('span', {}, t)));
    const valve = el('div', { class: 'bar' }, el('i')), valveT = el('small', { class: 'st' });
    const why = el('p', { class: 'why' });
    s.append(el('div', { class: 'heat' }, gauge, el('div', { class: 'heat-r' }, stepper, el('small', { class: 'mini' }, 'Mode de cette pièce'), modes)),
      el('div', { class: 'valve' }, ic('flame'), el('span', {}, 'Vanne du radiateur'), valve, valveT), why);
    refs.panel.push(() => {
      const V = sim.valves.find(v => v.room === r), pct = Math.round(V ? V.value : 0), T = sim.rooms[r].temp, u = tempUnknown(r);
      cur.textContent = u ? '— °C' : fmtNum(T) + ' °C'; sub.textContent = `consigne ${fmtNum(reg.setpoint)} °C`;
      const ratio = Math.max(0, Math.min(1, ((u ? 15 : T) - 15) / 10));
      gauge.style.setProperty('--p', ratio); gauge.classList.toggle('hot', pct > 0);
      setv.textContent = fmtNum(reg.basic) + ' °C';
      for (const b of modes.children) b.setAttribute('aria-pressed', +b.dataset.v === reg.mode);
      valve.firstChild.style.width = pct + '%'; valveT.textContent = pct + ' %';
      const mode = (KnxSim.HVAC[reg.mode] || '').toLowerCase();
      why.innerHTML = '';
      why.append(ic(reg.window ? 'warn' : 'info'), el('span', {}, reg.window ? 'Fenêtre ouverte : le chauffage passe en hors-gel (7 °C) pour ne pas chauffer dehors.'
        : u ? 'En attente de la température envoyée par le capteur réel.'
        : pct > 0 ? `Il fait ${fmtNum(T)} °C pour ${fmtNum(reg.setpoint)} °C demandés (mode ${mode}${reg.presence && reg.mode === 2 ? ', présence → confort' : ''}) : le radiateur chauffe.`
        : `Température atteinte (${fmtNum(T)} °C, consigne ${fmtNum(reg.setpoint)} °C, mode ${mode}) : vanne fermée.`));
      why.classList.toggle('alert', !!reg.window);
    });
    p.append(s);
  }

  const sensors = sim.controls.filter(c => c.room === r && (c.type === 'contact' || c.type === 'motion' || (c.type === 'toggle' && /Présence/.test(c.label)) || c.type === 'slider'));
  if (sensors.length) {
    const s = section('eye', 'Capteurs (simulation)', 'Ces boutons imitent ce qui se passe dans la vraie pièce : ouvrir une fenêtre, entrer… Le capteur envoie alors lui-même son télégramme.', 'sensors');
    for (const C of sensors) {
      const state = el('small', { class: 'st' });
      let ctrl;
      if (C.type === 'slider') {
        const rv = el('span', { class: 'rv' }, C.value + ' lux');
        ctrl = el('input', { type: 'range', min: C.min, max: C.max, step: 50, value: C.value, 'aria-label': C.label });
        ctrl.addEventListener('input', () => rv.textContent = ctrl.value + ' lux'); ctrl.addEventListener('change', () => C.set(+ctrl.value));
        s.append(el('div', { class: 'sensor' }, ic('sun', 'sq'), el('div', { class: 'sn' }, el('b', {}, 'Lumière du jour'), state), el('label', { class: 'dim grow' }, ctrl, rv)));
        refs.panel.push(() => { ctrl.disabled = busOn; state.textContent = 'mesurée par le détecteur 1.4.1'; });
        continue;
      }
      const b = el('button', { class: 'btn', onclick: () => C.press() });
      const icon = C.type === 'contact' ? (C.room === 'Sejour' ? 'door' : 'window') : 'person';
      const name = C.type === 'motion' ? 'Détecteur de présence' : C.type === 'contact' ? (C.room === 'Sejour' ? 'Porte-fenêtre vers la véranda' : 'Fenêtre de la chambre') : 'Présence dans le séjour';
      const row = el('div', { class: 'sensor' }, ic(icon, 'sq'), el('div', { class: 'sn' }, el('b', {}, name), state), b);
      s.append(row);
      refs.panel.push(() => {
        if (C.type === 'contact') { state.textContent = C.state ? 'ouverte' : 'fermée'; b.textContent = C.state ? 'Fermer' : 'Ouvrir'; row.classList.toggle('alert', !!C.state); }
        else if (C.type === 'motion') { state.textContent = C.timer > 0 ? `quelqu'un est là (lumière encore ${Math.ceil(C.timer)} s)` : 'personne'; b.textContent = 'Passer devant'; row.classList.toggle('on', C.timer > 0); }
        else { state.textContent = C.state ? 'quelqu\'un est présent' : 'personne'; b.textContent = C.state ? 'Sortir' : 'Entrer'; row.classList.toggle('on', !!C.state); }
        b.disabled = busOn;
      });
    }
    const note = el('p', { class: 'help bus-only' }, ic('info'), 'Mode bus réel : ce sont les vrais capteurs qui envoient ces informations.');
    s.append(note);
    p.append(s);
  }

  const devs = sim.devices.filter(d => d.room === r);
  if (devs.length) {
    const s = section('cpu', 'Appareils KNX de la pièce', null, 'devs');
    for (const d of devs) s.append(devRow(d));
    p.append(s);
  }
  renderRoomPanel();
}
function devRow(d) {
  const [txt, icon] = modelTxt(d);
  return el('button', { class: 'dev-row', onclick: () => openDevice(d.pa), style: `--c:${SP[d.sp].color}` }, ic(icon, 'sq'),
    el('span', { class: 'dr-t' }, el('b', {}, d.name.split(' - ')[0]), el('small', {}, txt)), el('span', { class: 'pa' }, d.pa));
}
function buildTableau(p) {
  const s = section('panel', 'Appareils sur rail DIN', 'Ces appareils sont dans le tableau électrique : ils alimentent les lampes, les moteurs et les vannes. Touchez-en un pour voir ses détails.');
  for (const d of sim.devices.filter(d => d.room === 'Tableau electrique').sort((a, b) => a.pa.localeCompare(b.pa, undefined, { numeric: true }))) s.append(devRow(d));
  p.append(s); renderRoomPanel();
}
function renderRoomPanel() { for (const f of refs.panel || []) f(); }

// ------------------------------------------------------------------ activité du bus (télégrammes en phrases)
let lastLog = 0, unread = 0, actPaused = false;
const actFilter = { dom: 'all', q: '', hideStatus: true };
const isStatusGa = name => /état|mesurée|actuelle|grandeur de commande/i.test(name);
function buildActivity() {
  const chips = $('#actDom'); chips.innerHTML = '';
  const mk = (k, t, i) => el('button', { 'data-d': k, onclick: () => { actFilter.dom = k; applyActFilter(); } }, i ? ic(i) : null, el('span', {}, t));
  chips.append(mk('all', 'Tout'));
  for (const [k, d] of Object.entries(DOMAINS)) chips.append(mk(k, d.name, d.icon));
  $('#actSearch').oninput = e => { actFilter.q = N(e.target.value.trim()); applyActFilter(); };
  $('#actStatus').onchange = e => { actFilter.hideStatus = e.target.checked; applyActFilter(); };
  $('#actPause').onclick = () => { actPaused = !actPaused; $('#actPause').replaceChildren(ic(actPaused ? 'play' : 'pause'), el('span', {}, actPaused ? 'Reprendre' : 'Figer la liste')); if (!actPaused) renderActivity(); };
  $('#actClear').onclick = () => { $('#feed').innerHTML = ''; feedEmpty(); };
  feedEmpty(); applyActFilter();
}
function feedEmpty() { if (!$('#feed').children.length) $('#feed').append(el('div', { class: 'empty', id: 'feedEmpty' }, ic('activity', 'big'), el('b', {}, 'Aucun télégramme pour l\'instant'), el('span', {}, 'Allumez une lampe dans « Maison » : le télégramme apparaîtra ici.'))); }
function telCard(t) {
  const D = domOf(t.ga), status = isStatusGa(t.name), me = t.origin === 'vous' || isIp(t.src);
  const who = me ? 'Vous (interface IP ' + t.src + ')' : devShort(t.src) + ' ' + t.src;
  const verb = status ? 'informe' : 'demande';
  const card = el('article', { class: 'tel' + (status ? ' status' : '') + (t.warn ? ' warn' : ''), style: `--c:${D.color}`, 'data-d': t.ga.split('/')[0],
    'data-k': N(`${t.ga} ${t.name} ${t.src} ${devShort(t.src)} ${t.rx.map(devShort).join(' ')} ${t.text}`) },
  el('div', { class: 'tel-ic' }, ic(D.icon)),
  el('div', { class: 'tel-b' },
    el('p', { class: 'tel-s' }, el('b', {}, who), ` ${verb} `, el('b', {}, t.name.replace(/\s*(ON\/OFF)$/, '')), ' : ', el('span', { class: 'val' }, t.text || String(t.value))),
    el('div', { class: 'tel-m' },
      el('span', { class: 'ga', title: 'Adresse de groupe' }, t.ga),
      el('span', { class: 'path', title: 'Lignes traversées' }, t.lines.map((l, i) => [i ? ic('arrow') : null, el('span', {}, 'ligne ' + l)])),
      t.rx.length ? el('span', { class: 'rx' }, ic('check'), 'reçu par ' + t.rx.map(pa => `${devShort(pa)} (${pa})`).join(', '))
        : el('span', { class: 'rx none' }, ic(status ? 'eye' : 'warn'), status ? 'lu par la supervision' : 'aucun appareil ne l\'écoute'))),
  el('div', { class: 'tel-r' }, el('time', {}, now()), t.origin === 'bus' ? el('span', { class: 'badge live' }, 'bus réel') : t.origin === 'vous' ? el('span', { class: 'badge me' }, 'envoyé') : null));
  return card;
}
function renderActivity() {
  const fresh = sim.log.filter(t => t.n > lastLog);
  if (!fresh.length) return;
  lastLog = fresh[fresh.length - 1].n;
  if (page !== 'activite') { unread += fresh.length; renderBadge(); }
  $('#actCount').textContent = String(+($('#actCount').textContent || 0) + fresh.length);
  const lines = {}; for (const t of fresh) for (const l of t.lines) lines[l] = 1;
  if (actPaused) return;
  const feed = $('#feed'); const e = $('#feedEmpty'); if (e) e.remove();
  for (const t of fresh) { const c = telCard(t); filterCard(c); feed.prepend(c); }
  while (feed.children.length > 300) feed.lastChild.remove();
}
function filterCard(c) {
  c.hidden = (actFilter.dom !== 'all' && c.dataset.d !== actFilter.dom) || (actFilter.hideStatus && c.classList.contains('status')) || (!!actFilter.q && !c.dataset.k.includes(actFilter.q));
}
function applyActFilter() {
  for (const b of $$('#actDom button')) b.setAttribute('aria-pressed', b.dataset.d === actFilter.dom);
  for (const c of $$('#feed .tel')) filterCard(c);
}
function renderBadge() { const b = $('#actBadge'); if (!b) return; b.hidden = !unread; b.textContent = unread > 99 ? '99+' : unread; }

// ------------------------------------------------------------------ envoyer une commande (3 étapes)
const cmd = { dom: '1', ga: null, value: null, showStatus: false };
function gaList() {
  const rows = sim.check();
  return rows.map(r => Object.assign({}, r, { cmdable: r.rx.length > 0 && !isStatusGa(r.name) }));
}
function buildCmd() {
  const tabs = $('#cmdDom'); tabs.innerHTML = '';
  for (const [k, d] of Object.entries(DOMAINS)) tabs.append(el('button', { class: 'dom-tab', 'data-d': k, style: `--c:${d.color}`, onclick: () => { cmd.dom = k; renderCmd(); } }, ic(d.icon, 'big'), el('b', {}, d.name)));
  $('#cmdStatus').onchange = e => { cmd.showStatus = e.target.checked; renderCmd(); };
  $('#cmdSearch').oninput = () => renderCmd();
}
function renderCmd() {
  if (!sim) return;
  for (const b of $$('#cmdDom .dom-tab')) b.setAttribute('aria-pressed', b.dataset.d === cmd.dom);
  const q = N($('#cmdSearch').value.trim());
  const list = $('#cmdList'); list.innerHTML = '';
  const all = gaList().filter(r => q ? N(r.ga + ' ' + r.name).includes(q) : r.ga.split('/')[0] === cmd.dom).filter(r => cmd.showStatus || r.cmdable || q);
  if (!all.length) list.append(el('p', { class: 'muted' }, 'Aucune fonction ici. Cochez « afficher aussi les retours d\'état » pour tout voir.'));
  const byRoom = {};
  for (const r of all) { const k = (r.name.match(/^(Cuisine|Toilettes|Séjour|Chambre|Véranda|Salle d'eau)/) || [, 'Toute la maison'])[1]; (byRoom[k] = byRoom[k] || []).push(r); }
  for (const [room, rows] of Object.entries(byRoom)) {
    list.append(el('h4', { class: 'grp' }, room));
    for (const r of rows) {
      const b = el('button', { class: 'fn' + (r.ga === cmd.ga ? ' sel' : '') + (r.cmdable ? '' : ' ro'), onclick: () => { cmd.ga = r.ga; cmd.value = defaultValue(r.dpt); renderCmd(); } },
        el('span', { class: 'fn-t' }, el('b', {}, r.name.replace(/^(Cuisine|Toilettes|Séjour|Chambre|Véranda|Salle d'eau)\s*/, '').replace(/^./, c => c.toUpperCase())), el('small', {}, DPT_TXT[r.dpt] || r.dpt)),
        el('span', { class: 'ga' }, r.ga));
      if (!r.cmdable) b.append(el('span', { class: 'badge ro' }, 'état'));
      list.append(b);
    }
  }
  renderCmdValue(); renderCmdPreview();
}
function defaultValue(dpt) {
  return { 'DPST-1-8': 1, 'DPST-1-7': 1, 'DPST-1-19': 1, 'DPST-1-18': 1, 'DPST-3-7': 1, 'DPST-5-1': 50, 'DPST-9-1': 21, 'DPST-9-4': 300, 'DPST-17-1': 1, 'DPST-20-102': 1 }[dpt] ?? 1;
}
function renderCmdValue() {
  const box = $('#cmdValue'); box.innerHTML = '';
  if (!cmd.ga) { box.append(el('p', { class: 'muted' }, 'Choisissez d\'abord une fonction à l\'étape 1.')); return; }
  const dpt = sim.dpt(cmd.ga);
  const choice = opts => { const seg = el('div', { class: 'choice' }); for (const [v, t, i] of opts) seg.append(el('button', { 'aria-pressed': cmd.value === v, onclick: () => { cmd.value = v; renderCmdValue(); renderCmdPreview(); } }, i ? ic(i, 'big') : null, el('b', {}, t))); return seg; };
  const OPT = {
    'DPST-1-1': [[1, 'Allumer (ON)', 'power'], [0, 'Éteindre (OFF)', 'moon']], 'DPST-1-8': [[0, 'Monter', 'up'], [1, 'Descendre', 'down']],
    'DPST-1-7': [[1, 'Arrêter', 'stop']], 'DPST-1-19': [[1, 'Ouverte', 'window'], [0, 'Fermée', 'window']], 'DPST-1-18': [[1, 'Occupé', 'person'], [0, 'Inoccupé', 'person']],
    'DPST-3-7': [[1, 'Plus clair', 'sun'], [-1, 'Plus sombre', 'moon']], 'DPST-20-102': [[1, 'Confort', 'sun'], [2, 'Veille', 'leaf'], [3, 'Nuit', 'moon'], [4, 'Hors-gel', 'snow']]
  }[dpt];
  if (OPT) box.append(choice(OPT));
  else {
    const cfg = { 'DPST-5-1': [0, 100, 5, '%'], 'DPST-9-1': [5, 30, 0.5, '°C'], 'DPST-9-4': [0, 2000, 50, 'lux'], 'DPST-17-1': [1, 64, 1, ''] }[dpt] || [0, 255, 1, ''];
    const out = el('b', { class: 'big-val' }, (dpt === 'DPST-9-1' ? fmtNum(cmd.value) : cmd.value) + ' ' + cfg[3]);
    const r = el('input', { type: 'range', min: cfg[0], max: cfg[1], step: cfg[2], value: cmd.value, 'aria-label': 'Valeur' });
    r.addEventListener('input', () => { cmd.value = +r.value; out.textContent = (dpt === 'DPST-9-1' ? fmtNum(cmd.value) : cmd.value) + ' ' + cfg[3]; renderCmdPreview(); });
    box.append(el('div', { class: 'val-slider' }, out, r, el('div', { class: 'range-lbl' }, el('span', {}, cfg[0] + ' ' + cfg[3]), el('span', {}, cfg[1] + ' ' + cfg[3]))));
  }
  box.append(el('p', { class: 'help' }, ic('info'), `Type de donnée KNX : ${DPT_TXT[dpt] || dpt} (DPT ${dptCode(dpt)}).`));
}
function renderCmdPreview() {
  const box = $('#cmdPreview'); box.innerHTML = '';
  const send = $('#cmdSend'); send.disabled = !cmd.ga;
  if (!cmd.ga) { box.append(el('p', { class: 'muted' }, 'Le résumé de l\'envoi apparaîtra ici.')); return; }
  const dpt = sim.dpt(cmd.ga), rx = sim.receivers(cmd.ga, null), devs = [...new Set(rx.map(o => o.dev))];
  const ip = sim.devices.find(d => /^MTN6502/.test(d.product)), vtxt = KnxSim.fmtValue(dpt, dpt === 'DPST-3-7' ? { dir: cmd.value, step: 20 } : cmd.value);
  box.append(el('p', { class: 'sum' }, 'Envoyer ', el('span', { class: 'val' }, vtxt), ' sur ', el('b', {}, sim.gaName(cmd.ga)), ' ', el('span', { class: 'ga' }, cmd.ga)));
  const path = el('div', { class: 'route' });
  path.append(el('div', { class: 'hop', style: '--c:var(--sp4)' }, ic('wifi'), el('b', {}, 'Interface IP'), el('small', {}, (ip ? ip.pa : '1.4.12') + ' · ligne 1.4')));
  const lines = [...new Set(devs.map(d => d.line))].sort();
  path.append(ic('arrow', 'hop-arr'), el('div', { class: 'hop', style: '--c:var(--sky)' }, ic('router'), el('b', {}, 'Réseau IP'), el('small', {}, 'routeurs ' + (lines.map(l => l + '.0').join(', ') || '—'))));
  path.append(ic('arrow', 'hop-arr'));
  const recv = el('div', { class: 'hop rcv' });
  if (devs.length) for (const d of devs) recv.append(el('div', { class: 'rcv-d', style: `--c:${SP[d.sp].color}` }, el('b', {}, d.name.split(' - ')[0]), el('small', {}, `${d.pa} · ${d.sp}`)));
  else recv.append(el('div', { class: 'rcv-d none' }, el('b', {}, 'Aucun récepteur'), el('small', {}, 'retour d\'état : rien ne sera commandé')));
  path.append(recv); box.append(path);
  const eff = effectOf(cmd.ga);
  if (eff) box.append(el('p', { class: 'help' }, ic('eye'), 'Actuellement : ' + eff));
}
function effectOf(ga) {
  const L = sim.loads.find(l => [l.ga, l.gaVal, l.gaDim, l.gaStatus].includes(ga));
  if (L) return loadUnknown(L) ? `${L.name} : état inconnu` : `${L.name} ${L.on ? (L.kind === 'dimmer' ? `allumé à ${L.level} %` : 'allumé') : 'éteint'}`;
  const S = sim.shutters.find(s => [s.gaMove, s.gaPos, s.gaStop, s.fb && s.fb.send].includes(ga));
  if (S) return `${S.name} ${shutUnknown(S) ? 'position inconnue' : 'fermé à ' + Math.round(S.pos) + ' %'}`;
  const R = sim.regulators.find(r => [r.gaBasic, r.gaMode, r.o.set && r.o.set.send, r.o.out && r.o.out.send].includes(ga));
  if (R) return `${R.name} : consigne ${fmtNum(R.setpoint)} °C, mode ${(KnxSim.HVAC[R.mode] || '').toLowerCase()}, vanne ${R.out} %`;
  if (ga === '0/0/1') return `${sim.loads.filter(l => l.on && l.kind !== 'socket').length} lumière(s) allumée(s)`;
  if (ga === '0/0/2' || ga === '0/0/3') return sim.shutters.map(s => `${s.name.replace(/ volet/, '')} ${Math.round(s.pos)} %`).join(', ');
  if (ga === '0/0/5') return sim.regulators.map(r => `${r.room === 'Sejour' ? 'Séjour' : r.room.split(' ')[0]} ${(KnxSim.HVAC[r.mode] || '').toLowerCase()}`).join(', ');
  return '';
}
function sendCmd() {
  if (!cmd.ga) return;
  const dpt = sim.dpt(cmd.ga); const v = dpt === 'DPST-3-7' ? { dir: cmd.value, step: 20 } : cmd.value;
  sim.command(cmd.ga, v);
  const res = $('#cmdResult');
  const entry = { t: now(), ga: cmd.ga, name: sim.gaName(cmd.ga), text: KnxSim.fmtValue(dpt, v) };
  myLog.unshift(entry); myLog.splice(6);
  res.innerHTML = '';
  res.append(el('div', { class: 'ok-box' }, ic('check', 'big'), el('div', {}, el('b', {}, `Envoyé à ${entry.t}`),
    el('p', {}, busOn ? 'Télégramme parti sur le vrai bus. L\'état se mettra à jour quand l\'appareil répondra.' : 'Résultat : ' + (effectOf(cmd.ga) || 'télégramme distribué.')))));
  const hist = el('ul', { class: 'hist' });
  for (const h of myLog) hist.append(el('li', {}, el('time', {}, h.t), el('span', { class: 'ga' }, h.ga), el('span', {}, h.name), el('span', { class: 'val' }, h.text)));
  res.append(el('h4', { class: 'grp' }, 'Vos derniers envois'), hist);
  setTimeout(renderCmdPreview, 400);
}

// ------------------------------------------------------------------ installation
function buildInstall() {
  const box = $('#install'); box.innerHTML = '';
  const backbone = el('div', { class: 'backbone' }, ic('router'), el('div', {}, el('b', {}, 'Réseau IP commun (dorsale)'), el('small', {}, 'Les 4 routeurs IP échangent les télégrammes en multicast 224.0.23.12, port 3671. Chaque routeur ne laisse passer que les adresses utiles à sa ligne (table de filtrage).')));
  box.append(backbone);
  const cols = el('div', { class: 'sp-grid' });
  const bySp = {}; for (const d of sim.devices) (bySp[d.sp] = bySp[d.sp] || []).push(d);
  for (const sp of Object.keys(bySp).sort()) {
    const info = SP[sp] || { name: sp, color: 'var(--muted)', icon: 'cpu', text: '' }, devs = bySp[sp];
    const meter = el('div', { class: 'meter' }); for (let i = 0; i < 5; i++) meter.append(el('i', { class: i < devs.length ? 'f' : '' }));
    const card = el('section', { class: 'card sp-card', style: `--c:${info.color}` },
      el('header', {}, ic(info.icon, 'big'), el('div', {}, el('h3', {}, `${sp} · ${info.name}`), el('small', {}, `Projet ETS « ${devs[0].project} » · ligne ${devs[0].line}`))),
      el('p', { class: 'help' }, info.text),
      el('div', { class: 'cap' }, meter, el('small', {}, `${devs.length} participants sur 5 autorisés (ETS5 Demo)`)));
    for (const d of devs.sort((a, b) => a.pa.localeCompare(b.pa, undefined, { numeric: true }))) card.append(devRow(d));
    cols.append(card);
  }
  box.append(cols);
}
function openDevice(pa) {
  const d = devOf(pa); if (!d) return;
  const dr = $('#drawer'), body = $('#drawerBody'); body.innerHTML = '';
  const [txt, icon] = modelTxt(d);
  body.append(el('div', { class: 'dw-head', style: `--c:${SP[d.sp].color}` }, ic(icon, 'big'), el('div', {}, el('h2', {}, d.name.split(' - ')[0]), el('p', { class: 'muted' }, d.name.split(' - ').slice(1).join(' - ')))),
    el('p', { class: 'dw-role' }, txt),
    el('dl', { class: 'facts' },
      el('dt', {}, 'Adresse physique'), el('dd', {}, el('span', { class: 'pa' }, d.pa)),
      el('dt', {}, 'Sous-projet'), el('dd', {}, `${d.sp} · ${SP[d.sp].name} (ligne ${d.line})`),
      el('dt', {}, 'Emplacement'), el('dd', {}, lbl(d.room)),
      el('dt', {}, 'Référence Schneider'), el('dd', {}, d.product)));
  const ctls = sim.controls.filter(c => c.dev === d);
  if (ctls.length) {
    const s = el('div', { class: 'dw-sec' }, el('h4', {}, 'Tester l\'appareil (comme un appui réel)'));
    for (const C of ctls) s.append(physControl(C));
    if (busOn) s.append(el('p', { class: 'help' }, ic('info'), 'En mode bus réel, appuyez sur le vrai appareil.'));
    body.append(s);
  }
  const objs = d.objects.filter(o => o.links.length);
  const s2 = el('div', { class: 'dw-sec' }, el('h4', {}, `Objets de communication liés (${objs.length})`),
    el('p', { class: 'help' }, 'Un objet est une « prise » logicielle de l\'appareil. Il est relié à une ou plusieurs adresses de groupe : la première est celle sur laquelle il émet.'));
  const tb = el('div', { class: 'objs' });
  for (const o of objs) {
    const role = [o.flags.includes('T') ? el('span', { class: 'badge tx' }, 'émet') : null, o.flags.includes('W') ? el('span', { class: 'badge rx' }, 'reçoit') : null];
    tb.append(el('div', { class: 'obj' }, el('div', { class: 'o-t' }, el('b', {}, o.text), el('small', {}, o.func || '')), el('div', { class: 'o-r' }, role),
      el('div', { class: 'o-g' }, o.links.map((g, i) => el('span', { class: 'ga' + (i === 0 ? ' main' : ''), title: sim.gaName(g) }, g + ' ' + sim.gaName(g))))));
  }
  s2.append(tb); body.append(s2);
  dr.hidden = false; dr.classList.add('open'); refs.drawerCtl = ctls;
  $('#drawerClose').focus();
}
function physControl(C) {
  const row = el('div', { class: 'phys' }), led = el('i', { class: 'led' });
  const lab = el('span', { class: 'ph-l' }, C.label.replace(/^Canal (\d+)\s*/, 'Canal $1 · ').replace(/^Écran 1\s*/, ''));
  const b = (i, t, fn) => el('button', { class: 'round sm', title: t, 'aria-label': t, onclick: fn, disabled: busOn }, ic(i));
  row.append(led, lab);
  if (C.type === 'toggle' || C.type === 'dim') { row.append(el('button', { class: 'btn sm', onclick: () => C.press(), disabled: busOn }, C.mode === 'off' ? 'Appui (OFF)' : 'Appui')); if (C.type === 'dim') row.append(b('minus', 'Plus sombre', () => C.dimDown()), b('plus', 'Plus clair', () => C.dimUp())); }
  else if (C.type === 'updown') row.append(b('up', 'Monter', () => C.up()), b('stop', 'Arrêter', () => C.stop()), b('down', 'Descendre', () => C.down()));
  else if (C.type === 'motion') row.append(el('button', { class: 'btn sm', onclick: () => C.press(), disabled: busOn }, 'Passer devant'));
  else if (C.type === 'contact') row.append(el('button', { class: 'btn sm', onclick: () => C.press(), disabled: busOn }, 'Ouvrir / fermer'));
  else if (C.type === 'slider') { const r = el('input', { type: 'range', min: C.min, max: C.max, step: 50, value: C.value, disabled: busOn }); r.onchange = () => C.set(+r.value); row.append(r); }
  row._upd = () => led.classList.toggle('on', C.type === 'motion' ? C.timer > 0 : !!C.state);
  (refs.phys = refs.phys || []).push(row);
  return row;
}
function closeDrawer() { const dr = $('#drawer'); dr.classList.remove('open'); dr.hidden = true; refs.phys = []; }

// ------------------------------------------------------------------ vérification
const chk = { level: 'all' };
function buildCheck() {
  if (!sim) return;
  const rows = sim.check(), n = l => rows.filter(r => r.level === l).length;
  const sum = $('#chkSum'); sum.innerHTML = '';
  const tile = (v, t, i, cls) => sum.append(el('div', { class: 'stat ' + (cls || '') }, ic(i), el('b', {}, String(v)), el('span', {}, t)));
  tile(sim.data.projects.length, 'sous-projets ETS', 'cpu'); tile(sim.devices.length, 'participants', 'router');
  tile(rows.length, 'adresses de groupe', 'bus'); tile(n('ok'), 'liaisons complètes', 'check', 'ok');
  tile(n('info'), 'visualisation ou réserve', 'info', 'info'); tile(n('warn'), 'avertissements', 'warn', n('warn') ? 'warn' : 'ok');
  for (const b of $$('#chkFilter button')) { b.setAttribute('aria-pressed', b.dataset.l === chk.level); b.onclick = () => { chk.level = b.dataset.l; buildCheck(); }; }
  const box = $('#chkList'); box.innerHTML = '';
  const names = pas => pas.map(pa => `${devShort(pa)} (${pa})`).join(', ') || '—';
  for (const [k, D] of Object.entries(DOMAINS)) {
    const rs = rows.filter(r => r.ga.split('/')[0] === k && (chk.level === 'all' || r.level === chk.level));
    if (!rs.length) continue;
    const s = el('section', { class: 'card chk-grp', style: `--c:${D.color}` }, el('header', {}, ic(D.icon), el('h3', {}, `${k} · ${D.name}`), el('small', {}, `${rs.length} adresse(s)`)));
    for (const r of rs) {
      s.append(el('div', { class: 'chk-row lvl-' + r.level },
        el('span', { class: 'ga' }, r.ga),
        el('span', { class: 'c-n' }, el('b', {}, r.name), el('small', {}, `${DPT_TXT[r.dpt] || ''} · DPT ${dptCode(r.dpt)} · ${r.projects.join(', ') || 'aucun projet'}`)),
        el('span', { class: 'c-f' }, el('small', {}, 'Émis par'), el('span', {}, names(r.tx))),
        el('span', { class: 'c-f' }, el('small', {}, 'Reçu par'), el('span', {}, names(r.rx))),
        el('span', { class: 'badge lvl ' + r.level }, r.level === 'ok' ? 'OK' : r.status)));
    }
    box.append(s);
  }
}

// ------------------------------------------------------------------ tests automatiques
const ctl = (pa, re) => sim.controls.find(c => c.dev.pa === pa && re.test(c.label));
const load = re => sim.loads.find(l => re.test(l.name));
const SCEN = [
  ['Commande entre sous-projets', 'L\'écran tactile (SP4) allume le plafonnier du séjour (SP1).', () => { sim.command(load(/Séjour plafonnier/).ga, 0); ctl('1.4.3', /Lum. Sejour/).press(); return () => load(/Séjour plafonnier/).on; }],
  ['Tout éteindre', 'Le bouton « tout éteint » de l\'entrée éteint toutes les lumières.', () => { ctl('1.1.1', /Canal 1/).press(); ctl('1.1.1', /Canal 8/).press(); return () => sim.loads.filter(l => l.kind !== 'socket').every(l => !l.on); }],
  ['Détecteur des toilettes', 'Un passage allume la lumière, elle s\'éteint seule 30 s plus tard.', () => { ctl('1.1.11', /Mouvement/).press(); const on = load(/Toilettes plafonnier/).on; return t => t > 31 ? (on && !load(/Toilettes plafonnier/).on) : null; }],
  ['Commande centrale des volets', 'Un appui ferme les 5 volets de la maison (2 sous-projets d\'actionneurs).', () => { ctl('1.2.11', /Tous volets/).down(); return t => t > 21 ? sim.shutters.every(s => s.pos === 100) : null; }],
  ['Fenêtre ouverte = hors-gel', 'Le contact de la fenêtre (SP4) met le chauffage de la chambre (SP3) à 7 °C.', () => { const c = ctl('1.4.2', /chambre/i); if (!c.state) c.press(); return () => regOf('Chambre').setpoint === 7; }],
  ['Mode Nuit pour toute la maison', 'L\'adresse centrale 0/0/5 baisse les 3 régulateurs de 4 °C.', () => { const c = ctl('1.4.2', /chambre/i); if (c.state) c.press(); sim.command('0/0/5', 3); return () => sim.regulators.every(r => r.setpoint === r.basic - 4); }]
];
function buildTests() {
  const box = $('#tests'); box.innerHTML = '';
  refs.tests = SCEN.map(([t, d, fn], i) => {
    const res = el('span', { class: 'badge' }, 'pas encore lancé'), btn = el('button', { class: 'btn', onclick: () => runTest(i) }, ic('play'), 'Lancer');
    box.append(el('article', { class: 'card test' }, el('div', { class: 'tn' }, String(i + 1)), el('div', { class: 'tb' }, el('b', {}, t), el('p', { class: 'muted' }, d)), res, btn));
    return { fn, res, btn };
  });
  $('#testAll').onclick = async () => { if (busOn) return; for (let i = 0; i < SCEN.length; i++) await runTest(i); };
}
function runTest(i) {
  if (busOn) return Promise.resolve(false);
  const T = refs.tests[i];
  return new Promise(done => {
    T.res.className = 'badge run'; T.res.textContent = 'en cours…';
    const prev = speed; setSpeed(Math.max(speed, 4));
    const check = T.fn(), t0 = sim.time;
    const poll = () => {
      const r = check(sim.time - t0);
      if (r === null) return setTimeout(poll, 200);
      setSpeed(prev);
      T.res.className = 'badge ' + (r ? 'ok' : 'warn'); T.res.textContent = r ? 'Réussi' : 'Échec'; done(r);
    };
    setTimeout(poll, 300);
  });
}
function renderTestsMode() { $('#testsBus').hidden = !busOn; $('#testAll').disabled = busOn; for (const T of refs.tests || []) T.btn.disabled = busOn; }

// ------------------------------------------------------------------ données et temps réel
async function fetchData() {
  if (HTTP) { const r = await fetch('/api/projects', { cache: 'no-store' }); if (!r.ok) throw new Error('Serveur indisponible'); return r.json(); }
  return window.KNX_DATA;
}
function carryOver(old, neu) {
  if (!old) return;
  for (const L of neu.loads) { const o = old.loads.find(x => x.name === L.name); if (o) { L.on = o.on; L.level = o.level; L.lastLevel = o.lastLevel; } }
  for (const S of neu.shutters) { const o = old.shutters.find(x => x.name === S.name); if (o) { S.pos = o.pos; S.target = o.pos; } }
  for (const r of Object.keys(neu.rooms)) Object.assign(neu.rooms[r], { temp: old.rooms[r].temp, window: old.rooms[r].window, presence: old.rooms[r].presence });
  for (const R of neu.regulators) { const o = old.regulators.find(x => x.name === R.name); if (o) Object.assign(R, { basic: o.basic, mode: o.mode, temp: o.temp, integ: o.integ, window: o.window, presence: o.presence, setpoint: o.setpoint }); }
  for (const V of neu.valves) { const o = old.valves.find(x => x.name === V.name); if (o) V.value = o.value; }
  for (const C of neu.controls) { const o = old.controls.find(x => x.dev.pa === C.dev.pa && x.label === C.label); if (o) { if ('state' in o) C.state = o.state; if (o.timer) C.timer = o.timer; } }
  for (const s of neu.sensors || []) { const o = (old.sensors || []).find(x => x.dev.pa === s.dev.pa); if (o) s.last = o.last; }
  neu.simMinutes = old.simMinutes; neu.time = old.time; neu._n = old._n;
}
function start(data, keep = true) {
  const old = keep ? sim : null;
  rawData = data;
  sim = new KnxSim.Simulator(JSON.parse(JSON.stringify(data)));
  carryOver(old, sim);
  sim.busMode = busOn; sim.outbound = busWrite;
  lastLog = sim._n || 0;
  if (!ROOMS_UI.some(r => r[0] === selRoom)) selRoom = 'Sejour';
  if (view && view.ok && view.kind !== '2d') view.rebuild(); else buildHouseView();
  buildRoomPanel(); buildInstall(); buildCmd(); renderCmd(); buildTests(); if (page === 'verification') buildCheck();
  sim.on(scheduleRender); render();
}
function setSync(live, text) { $('#sync').classList.toggle('live', live); $('#syncText').textContent = text; }
function toast(title, items, kind) {
  const t = el('div', { class: 'toast ' + (kind || '') }, ic(kind === 'err' ? 'warn' : kind === 'ok' ? 'check' : 'refresh'), el('div', {}, el('b', {}, title), items && items.length ? el('ul', {}, items.slice(0, 8).map(i => el('li', {}, i))) : null),
    el('button', { class: 'x', 'aria-label': 'Fermer', onclick: () => t.remove() }, ic('x')));
  $('#toasts').append(t);
  setTimeout(() => t.remove(), kind === 'err' ? 15000 : 9000);
}
function connectLive() {
  if (!HTTP) { setSync(false, 'Fichier ouvert directement : pas de synchronisation ETS'); return; }
  const es = new EventSource('/api/events');
  es.addEventListener('hello', e => { const d = JSON.parse(e.data); setSync(true, 'Synchronisé avec ETS'); if (d.bus !== busOn) setBus(d.bus); if (d.version !== dataVersion) reload([]); });
  es.addEventListener('projects', e => { const d = JSON.parse(e.data); reload(d.changes, d.updated); });
  es.addEventListener('telegram', e => { if (!busOn) return; const t = JSON.parse(e.data); if (t.ga && t.kind !== 'read') seen.add(t.ga); sim.receiveExternal(t); });
  es.addEventListener('sent', e => { if (!busOn) return; const t = JSON.parse(e.data); sim.note(t.src, t.ga, t.value, 'vous'); });
  es.addEventListener('bus', e => { const d = JSON.parse(e.data); setBus(d.on, d.error); });
  es.onerror = () => setSync(false, 'Connexion au serveur perdue, nouvelle tentative…');
}
async function reload(changes, when) {
  try {
    const data = await fetchData(); dataVersion = data.version || 0; start(data);
    setSync(true, `Synchronisé avec ETS · ${data.updated || now()}`);
    if (when) toast(`Projet modifié dans ETS à ${when}`, changes && changes.length ? changes : ['Enregistrement détecté, sans changement d\'appareil, de liaison ou d\'adresse.']);
  } catch (e) { toast('Impossible de relire les projets', [String(e.message || e)], 'err'); }
}
function busWrite(src, ga, value) {
  fetch('/api/write', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ src, ga, value }) })
    .then(r => r.json()).then(r => { if (!r.ok) toast('Envoi impossible sur le bus', [r.error], 'err'); })
    .catch(e => toast('Envoi impossible sur le bus', [String(e)], 'err'));
}
/** Demande à tous les appareils leur état actuel (lecture de groupe), comme une vraie visualisation au démarrage */
function readStates() {
  if (!busOn || !HTTP || !sim) return;
  const gas = new Set();
  for (const L of sim.loads) { if (L.gaStatus) gas.add(L.gaStatus); const fv = (L.fbs || [])[1]; if (fv && fv.send) gas.add(fv.send); }
  for (const S of sim.shutters) if (S.fb && S.fb.send) gas.add(S.fb.send);
  for (const s of sim.sensors || []) gas.add(s.obj.send);
  for (const R of sim.regulators) for (const o of [R.o.set, R.o.out]) if (o && o.send) gas.add(o.send);
  for (const C of sim.controls) if (C.type === 'contact' && C.obj) gas.add(C.obj.send);
  fetch('/api/read', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ gas: [...gas] }) }).catch(() => {});
}
function setBus(on, error) {
  const was = busOn; busOn = !!on; if (sim) sim.busMode = busOn;
  if (busOn && !was) { seen.clear(); setTimeout(readStates, 300); }
  for (const b of $$('#modeSeg button, #modeSegM button')) b.setAttribute('aria-pressed', (b.dataset.m === 'bus') === busOn);
  document.body.classList.toggle('bus', busOn);
  $('#modeHint').textContent = busOn ? 'Les ordres partent sur le vrai bus KNX/IP ; l\'affichage suit les vrais télégrammes. Un état reste « inconnu » tant que l\'appareil n\'a rien envoyé.'
    : 'Les 19 appareils sont simulés à partir de leurs liaisons ETS. Rien ne part sur le réseau.';
  if (error) toast('Bus KNX réel indisponible', [error, 'Le PC doit être sur le même réseau que les routeurs IP, et le pare-feu doit autoriser Python.'], 'err');
  if (sim) { buildRoomPanel(); renderTestsMode(); render(); }
}
async function chooseMode(m) {
  if (m === 'bus') {
    if (!HTTP) return toast('Le mode bus réel demande le serveur', ['Lancez « Lancer_interface.bat » puis rouvrez la page.'], 'err');
    const r = await fetch('/api/bus', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ on: true }) }).then(r => r.json());
    setBus(r.on, r.error);
    if (r.on) toast('Connecté au bus KNX/IP', ['Multicast 224.0.23.12 : vos commandes partent sur le vrai bus.'], 'ok');
  } else {
    if (HTTP && busOn) await fetch('/api/bus', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ on: false }) });
    setBus(false);
  }
}
function setSpeed(v) { speed = v; for (const b of $$('#speedSeg button')) b.setAttribute('aria-pressed', +b.dataset.s === v); }

// ------------------------------------------------------------------ boucle d'affichage
let pending = false;
function scheduleRender() { if (!pending) { pending = true; requestAnimationFrame(() => { pending = false; render(); }); } }
function render() {
  if (!sim) return;
  const m = Math.floor(sim.simMinutes) % 1440;
  $('#clock').textContent = String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  renderActivity();
  if (page === 'maison') { if (view && view.update) view.update(); renderRoomBar(); renderScenes(); renderRoomPanel(); }
  if (page === 'commande' && document.activeElement && !document.activeElement.matches('input[type=range]')) { /* aperçu mis à jour à la demande */ }
  for (const r of refs.phys || []) r._upd();
}
setInterval(() => { if (sim && !paused) sim.step(0.25 * speed); }, 250);

// ------------------------------------------------------------------ démarrage
function decorate() {
  for (const s of $$('[data-i]')) s.replaceWith(ic(s.dataset.i, s.className.replace(/^ic\s*/, '')));
  $('#logo').append(ic('home')); $('#pause').append(ic('pause')); $('#reset').append(ic('refresh')); $('#drawerClose').append(ic('x'));
  $('#actPause').append(ic('pause'), el('span', {}, 'Figer la liste'));
  $('#busBanner').append(ic('wifi'), 'Mode bus KNX réel : vos commandes partent sur la vraie installation, l\'affichage suit les vrais appareils.');
  for (const [id, i, t] of [['vL', 'rotL', 'Tourner à gauche'], ['vR', 'rotR', 'Tourner à droite'], ['vTop', 'map', 'Vue de dessus'], ['vReset', 'cube', 'Vue 3D initiale']])
    $('#viewTools').append(el('button', { id, class: 'round', title: t, 'aria-label': t }, ic(i)));
  for (const b of $$('#modeSeg button')) $('#modeSegM').append(b.cloneNode(true));
}
function wire() {
  decorate();
  buildNav(); buildRoomBar(); buildScenes(); buildActivity();
  for (const b of $$('#modeSeg button, #modeSegM button')) b.onclick = () => chooseMode(b.dataset.m);
  for (const b of $$('#speedSeg button')) b.onclick = () => setSpeed(+b.dataset.s);
  for (const b of $$('#viewSwitch button')) b.onclick = () => { use3d = b.dataset.v === '3d'; $('#viewNote').textContent = ''; buildHouseView(); render(); };
  $('#vReset').onclick = () => view.resetView && view.resetView();
  $('#vTop').onclick = () => view.topView && view.topView();
  $('#vL').onclick = () => view.rotate && view.rotate(0.6);
  $('#vR').onclick = () => view.rotate && view.rotate(-0.6);
  $('#pause').onclick = () => { paused = !paused; $('#pause').replaceChildren(ic(paused ? 'play' : 'pause')); $('#pause').title = paused ? 'Reprendre le temps' : 'Mettre le temps en pause'; };
  $('#reset').onclick = () => { if (rawData) { start(rawData, false); $('#feed').innerHTML = ''; feedEmpty(); $('#actCount').textContent = '0'; toast('Simulation remise à zéro', ['Lumières éteintes, volets ouverts, 18,5 °C partout.'], 'ok'); } };
  $('#cmdSend').onclick = sendCmd;
  $('#drawerClose').onclick = closeDrawer;
  $('#drawer').addEventListener('click', e => { if (e.target.id === 'drawer') closeDrawer(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeDrawer(); });
  setBus(false); setSpeed(1);
  go((location.hash || '#maison').slice(1));
}
(async () => {
  wire();
  try { const d = await fetchData(); dataVersion = d.version || 0; start(d); if (HTTP) setSync(true, `Synchronisé avec ETS · ${d.updated || now()}`); }
  catch (e) { if (window.KNX_DATA) start(window.KNX_DATA); toast('Serveur indisponible : données locales utilisées', [String(e.message || e)], 'err'); }
  connectLive();
})();
