/* Installation KNX virtuelle sur le réseau (KNXnet/IP routage, multicast 224.0.23.12:3671).
 *
 * Joue le rôle des 19 vrais appareils Schneider : elle écoute les télégrammes du réseau, fait réagir
 * les appareils (même comportement que la simulation, moteur.js) et renvoie leurs vraies réponses
 * (retours d'état, positions des volets, températures, vannes) sur le réseau.
 * Sert à tester le mode « Bus KNX réel » de l'interface sans matériel.
 *
 * Lancement : node installation_virtuelle.js   (ou double-clic sur Lancer_installation_virtuelle.bat)
 * Dans la fenêtre, tapez le numéro d'un bouton ou capteur pour l'actionner « physiquement ».
 */
'use strict';
const dgram = require('dgram');
const fs = require('fs');
const http = require('http');
const path = require('path');
const readline = require('readline');
const { Simulator, fmtValue } = require('./moteur.js');

const MCAST = '224.0.23.12', PORT = 3671;

// ------------------------------------------------------------------ codage des télégrammes (comme serveur_live.py)
function dptEncode(dpt, v) {
  if (dpt === 'DPST-3-7') {
    const step = Math.abs((v && v.step) || 25);
    const code = Math.max(1, Math.min(7, Math.round(1 + Math.log2(100 / Math.max(step, 1)))));
    return [((v && v.dir) > 0 ? 8 : 0) | code, []];
  }
  if (dpt === 'DPST-5-1') return [0, [Math.round(Math.max(0, Math.min(100, +v)) * 255 / 100)]];
  if (/^DPST-9/.test(dpt)) {
    let m = Math.round(+v * 100), e = 0;
    while (m < -2048 || m > 2047) { m = Math.floor(m / 2); e++; }
    const raw = (e << 11) | (m & 0x07FF) | (m < 0 ? 0x8000 : 0);
    return [0, [raw >> 8, raw & 0xFF]];
  }
  if (dpt === 'DPST-17-1') return [0, [Math.max(0, (v | 0) - 1) & 0x3F]];
  if (/^DPST-(20|5)/.test(dpt)) return [0, [(v | 0) & 0xFF]];
  return [v ? 1 : 0, []];
}
function dptDecode(dpt, short, data) {
  if (!data.length) {
    if (dpt === 'DPST-3-7') { const c = short & 7; return { dir: short & 8 ? 1 : -1, step: c ? Math.round(100 / 2 ** (c - 1)) : 0 }; }
    return short & 1;
  }
  if (dpt === 'DPST-5-1') return Math.round(data[0] * 100 / 255);
  if (/^DPST-9/.test(dpt) && data.length >= 2) {
    const raw = (data[0] << 8) | data[1]; let m = raw & 0x07FF; if (raw & 0x8000) m -= 2048;
    return Math.round(0.01 * m * 2 ** ((raw >> 11) & 0x0F) * 100) / 100;
  }
  if (dpt === 'DPST-17-1') return (data[0] & 0x3F) + 1;
  return data.length === 1 ? data[0] : data.reduce((a, b) => a * 256 + b, 0);
}
const paInt = s => { const [a, b, c] = s.split('.').map(Number); return (a << 12) | (b << 8) | c; };
const gaInt = s => { const [a, b, c] = s.split('/').map(Number); return (a << 11) | (b << 8) | c; };
const paStr = v => `${v >> 12}.${(v >> 8) & 15}.${v & 255}`;
function buildFrame(src, ga, short, data, apci = 0x80) {
  const apdu = [0x00, apci | (short & 0x3F), ...data];
  const s = paInt(src), g = gaInt(ga);
  const cemi = [0x29, 0x00, 0xBC, 0xE0, s >> 8, s & 255, g >> 8, g & 255, apdu.length - 1, ...apdu];
  const len = 6 + cemi.length;
  return Buffer.from([0x06, 0x10, 0x05, 0x30, len >> 8, len & 255, ...cemi]);
}
function parseFrame(p) {
  if (p.length < 16 || p[0] !== 0x06 || p[2] !== 0x05 || p[3] !== 0x30) return null;
  let c = p.subarray(6);
  if (c[0] !== 0x29 && c[0] !== 0x11) return null;
  c = c.subarray(2 + c[1]);
  const ctrl2 = c[1], src = (c[2] << 8) | c[3], dst = (c[4] << 8) | c[5], ln = c[6];
  if (!(ctrl2 & 0x80)) return null;
  const apdu = c.subarray(7, 8 + ln);
  if (apdu.length < 2) return null;
  const apci = (((apdu[0] & 3) << 8) | apdu[1]) & 0x3C0;
  const kind = { 0x080: 'write', 0x040: 'response', 0x000: 'read' }[apci];
  if (!kind) return null;
  return { src: paStr(src), ga: `${dst >> 11}/${(dst >> 8) & 7}/${dst & 255}`, kind, short: apdu[1] & 0x3F, data: [...apdu.subarray(2)] };
}

// ------------------------------------------------------------------ données : projets ETS (via l'interface si elle tourne)
function loadData() {
  return new Promise(resolve => {
    const local = () => resolve({ data: JSON.parse(fs.readFileSync(path.join(__dirname, 'donnees_projets.json'), 'utf8')), from: 'fichier donnees_projets.json' });
    const req = http.get('http://127.0.0.1:8765/api/projects', r => {
      let b = ''; r.on('data', c => b += c);
      r.on('end', () => { try { resolve({ data: JSON.parse(b), from: 'projets ETS lus par l\'interface' }); } catch (e) { local(); } });
    });
    req.on('error', local); req.setTimeout(1500, () => { req.destroy(); });
  });
}

const t = () => new Date().toTimeString().slice(0, 8);
const C = { dim: s => `\x1b[90m${s}\x1b[0m`, in: s => `\x1b[36m${s}\x1b[0m`, out: s => `\x1b[33m${s}\x1b[0m`, ok: s => `\x1b[32m${s}\x1b[0m`, b: s => `\x1b[1m${s}\x1b[0m` };

(async () => {
  const { data, from } = await loadData();
  const sim = new Simulator(data);
  const devName = pa => { const d = sim.devices.find(x => x.pa === pa); return d ? d.name.split(' - ')[0] : (pa === '1.4.12' ? 'Interface IP' : 'appareil'); };
  const sock = dgram.createSocket({ type: 'udp4', reuseAddr: true });
  const sent = []; // empreintes des trames envoyées : la boucle multicast nous les renvoie
  let quiet = false;

  // tout télégramme émis par un appareil virtuel part sur le réseau
  function out(src, ga, value, apci) {
    const dpt = sim.dpt(ga), [short, bytes] = dptEncode(dpt, value), f = buildFrame(src, ga, short, bytes, apci);
    sent.push([f.toString('hex'), Date.now()]);
    sock.send(f, PORT, MCAST);
    if (!quiet) console.log(C.out(`${t()}  ${apci === 0x40 ? 'RÉPONSE ' : 'ENVOI   '}${src.padEnd(7)} ${ga.padEnd(6)} ${fmtValue(dpt, value).padEnd(12)}`) + C.dim(`${devName(src)} → ${sim.gaName(ga)}`));
  }
  const write = sim.write.bind(sim);
  sim.write = (src, ga, value, obj, opts) => {
    if (!(opts && opts.external)) out(src, ga, value);
    return write(src, ga, value, obj, opts);
  };

  // --- se présenter comme un routeur KNX IP : ETS le trouve dans « Interfaces trouvées » (connexion Routage)
  function dibs() {
    const name = Buffer.alloc(30); name.write('Maison KNX virtuelle (routage)', 'latin1');
    const dev = Buffer.concat([Buffer.from([0x36, 0x01, 0x02, 0x00, 0x1F, 0xF0, 0x00, 0x00, 0x00, 0x4B, 0x4E, 0x58, 0x56, 0x31, 224, 0, 23, 12, 0x02, 0x4B, 0x4E, 0x58, 0x56, 0x31]), name]);
    const fam = Buffer.from([0x08, 0x02, 0x02, 0x01, 0x03, 0x01, 0x05, 0x01]); // noyau, gestion, routage
    return Buffer.concat([dev, fam]);
  }
  function hpai(ip, port) { return Buffer.from([0x08, 0x01, ...ip.split('.').map(Number), port >> 8, port & 255]); }
  function knxip(service, body) { const len = 6 + body.length; return Buffer.concat([Buffer.from([0x06, 0x10, service >> 8, service & 255, len >> 8, len & 255]), body]); }
  function answerDiscovery(pkt, rinfo) {
    if (pkt.length < 14 || pkt[0] !== 0x06) return false;
    const svc = (pkt[2] << 8) | pkt[3];
    if (svc !== 0x0201 && svc !== 0x020B && svc !== 0x0203) return false;
    // adresse de réponse : celle indiquée dans la demande (ou l'expéditeur si elle vaut 0.0.0.0)
    let ip = `${pkt[8]}.${pkt[9]}.${pkt[10]}.${pkt[11]}`, port = (pkt[12] << 8) | pkt[13];
    if (ip === '0.0.0.0' || !port) { ip = rinfo.address; port = rinfo.port; }
    const me = rinfo.address; // ETS est sur ce PC : on répond avec la même adresse IP
    const resp = svc === 0x0203 ? knxip(0x0204, dibs()) : knxip(svc === 0x020B ? 0x020C : 0x0202, Buffer.concat([hpai(me, PORT), dibs()]));
    sock.send(resp, port, ip);
    console.log(C.ok(`${t()}  ${svc === 0x0203 ? 'Description demandée' : 'Recherche d\'interfaces'} par ${rinfo.address} : réponse envoyée (routeur virtuel).`));
    return true;
  }

  sock.on('message', (pkt, rinfo) => {
    if (answerDiscovery(pkt, rinfo)) return;
    const now = Date.now();
    while (sent.length && now - sent[0][1] > 3000) sent.shift();
    if (sent.some(([h]) => h === pkt.toString('hex'))) return; // notre propre trame
    const f = parseFrame(pkt); if (!f) return;
    if (f.kind === 'read') { // lecture : l'appareil qui émet sur cette adresse répond avec son état
      const o = sim.objects.find(x => x.send === f.ga && x.flags.includes('R') && x.value !== undefined);
      if (o) out(o.dev.pa, f.ga, o.value, 0x40);
      return;
    }
    const dpt = sim.dpt(f.ga), value = dptDecode(dpt, f.short, f.data);
    console.log(C.in(`${t()}  REÇU    ${f.src.padEnd(7)} ${f.ga.padEnd(6)} ${fmtValue(dpt, value).padEnd(12)}`) + C.dim(`${devName(f.src)} → ${sim.gaName(f.ga) || 'adresse inconnue'}`));
    sim.write(f.src, f.ga, value, null, { external: true }); // les appareils virtuels réagissent
  });
  sock.on('error', e => { console.error('Erreur réseau :', e.message); process.exit(1); });
  sock.bind(PORT, () => {
    sock.addMembership(MCAST); sock.setMulticastTTL(16); sock.setMulticastLoopback(true);
    console.log(C.b('\nInstallation KNX virtuelle — maison Schneider (4 sous-projets, ' + sim.devices.length + ' appareils)'));
    console.log(C.dim(`Données : ${from}. Réseau : routage KNXnet/IP ${MCAST}:${PORT}.`));
    console.log('Dans l\'interface, choisissez « Bus KNX réel » : vos commandes arrivent ici et les appareils répondent.\n');
    menu();
    // état initial publié comme au démarrage d'une vraie installation (retours d'état, températures)
    quiet = true;
    for (const L of sim.loads) { if (L.fbObj) sim.send(L.fbObj, 0); for (const o of L.fbs || []) if (o) sim.send(o, 0); }
    for (const S of sim.shutters) if (S.fb) sim.send(S.fb, 0);
    for (const C of sim.controls) if (C.type === 'contact') sim.send(C.obj, 0);
    quiet = false;
    console.log(C.ok(`${t()}  Retours d'état initiaux publiés (lampes éteintes, volets ouverts).`));
    setInterval(() => sim.step(0.25), 250); // volets, détecteur, températures, régulateurs
  });

  // ------------------------------------------------------------------ appuis « physiques » depuis le clavier
  const ctrls = sim.controls.filter(c => c.type !== 'scene');
  function menu() {
    console.log(C.b('Appareils à actionner (tapez le numéro puis Entrée) :'));
    ctrls.forEach((c, i) => {
      const what = { toggle: 'appui', dim: 'appui', updown: 'monter/descendre', motion: 'passer devant', contact: 'ouvrir/fermer', slider: 'luminosité' }[c.type] || '';
      console.log(`  ${String(i + 1).padStart(2)}  ${c.dev.pa.padEnd(7)} ${c.label.padEnd(38)} ${C.dim(what)}`);
    });
    console.log(C.dim('  m = afficher ce menu   e = état des appareils   q = quitter\n'));
  }
  function etat() {
    for (const L of sim.loads) console.log(`  ${L.name.padEnd(32)} ${L.on ? C.ok(L.kind === 'dimmer' ? 'allumé ' + L.level + ' %' : 'allumé') : 'éteint'}`);
    for (const S of sim.shutters) console.log(`  ${S.name.padEnd(32)} fermé à ${Math.round(S.pos)} %`);
    for (const R of sim.regulators) console.log(`  ${R.name.padEnd(32)} ${R.temp === null ? '—' : R.temp.toFixed(1)} °C, consigne ${R.setpoint} °C, vanne ${R.out} %`);
  }
  const rl = readline.createInterface({ input: process.stdin });
  rl.on('line', line => {
    const [cmd, arg] = line.trim().split(/\s+/);
    if (!cmd) return;
    if (cmd === 'q') process.exit(0);
    if (cmd === 'm') return menu();
    if (cmd === 'e') return etat();
    const c = ctrls[+cmd - 1];
    if (!c) return console.log('Numéro inconnu. Tapez m pour le menu.');
    if (c.type === 'updown') { c._down = !c._down; c._down ? c.down() : c.up(); }
    else if (c.type === 'slider') c.set(arg ? +arg : (c.value > 500 ? 100 : 1200));
    else c.press();
  });
})();
