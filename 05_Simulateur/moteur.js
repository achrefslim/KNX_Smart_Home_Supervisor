/* Moteur de simulation KNX - Projet maison Schneider Electric (4 sous-projets ETS5)
 * Les participants, objets et liaisons viennent des fichiers .knxproj (donnees_projets.js).
 * Ce fichier ne contient que le comportement des appareils (modèles) et le bus.
 * Fonctionne dans le navigateur (window.KnxSim) et dans Node (module.exports) pour les tests.
 */
(function (global) {
  'use strict';

  // ---------- Paramètres ETS qui changent le comportement (réglés dans les onglets Paramètres) ----------
  // clé = adresse physique | début du nom de canal ; valeur = mode du bouton
  const PARAM_BOUTONS = {
    '1.1.1|Canal 8': 'off',            // Interface boutons SP1 canal 8 : "Arrêt" à l'appui (Tout éteint)
    '1.4.3|Écran 1 Tout eteint': 'off'   // Écran tactile : icône "Sortie de valeur" 1 bit = Arrêt
  };

  const ROOMS = ['Cuisine', "Toilettes / Salle d'eau", 'Sejour', 'Chambre', 'Veranda', 'Tableau electrique'];
  const ROOM_KEYS = [
    [/s[ée]jour/i, 'Sejour'], [/chambre/i, 'Chambre'], [/cuisine/i, 'Cuisine'],
    [/toilette|salle d.eau/i, "Toilettes / Salle d'eau"], [/v[ée]randa/i, 'Veranda']];
  function roomOf(txt, fallback) {
    for (const [re, r] of ROOM_KEYS) if (re.test(txt || '')) return r;
    return fallback || '';
  }

  const HVAC = { 1: 'Confort', 2: 'Veille', 3: 'Nuit', 4: 'Hors-gel' };

  function fmtValue(dpt, v) {
    if (v === undefined || v === null) return '';
    switch (dpt) {
      case 'DPST-1-8': return v ? 'Descente' : 'Montée';
      case 'DPST-1-7': return 'Stop';
      case 'DPST-1-19': return v ? 'Ouvert' : 'Fermé';
      case 'DPST-1-18': return v ? 'Occupé' : 'Inoccupé';
      case 'DPST-3-7': return v.dir > 0 ? 'Plus clair ' + v.step + '%' : 'Plus sombre ' + v.step + '%';
      case 'DPST-5-1': return Math.round(v) + ' %';
      case 'DPST-9-1': return Number(v).toFixed(1) + ' °C';
      case 'DPST-9-4': return Math.round(v) + ' lux';
      case 'DPST-17-1': return 'Scène ' + v;
      case 'DPST-20-102': return HVAC[v] || String(v);
      default: return v ? 'ON' : 'OFF';
    }
  }

  function chanKey(text) {
    let t = (text || '').trim();
    let m = t.match(/^(R[ée]gulateur \d+)/); if (m) return m[1];
    m = t.match(/^(Sortie de valve \d+)/); if (m) return m[1];
    return t.replace(/\s*-\s*(Entr[ée]e|Sortie)\s*$/, '').trim();
  }
  function groupBy(objs, f) {
    const m = new Map();
    for (const o of objs) { const k = f(o); if (!m.has(k)) m.set(k, []); m.get(k).push(o); }
    return m;
  }
  const has = (o, re) => re.test(o.func || '');
  const mainGa = links => links.find(g => !g.startsWith('0/')) || links[0]; // ignore les commandes centrales
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

  // ======================================================================
  class Simulator {
    constructor(data) {
      this.data = data;
      this.time = 0;            // secondes réelles
      this.simMinutes = 6 * 60; // horloge thermique (06:00)
      this.log = [];
      this.queue = [];
      this.listeners = [];
      this.gaInfo = {};
      this.devices = [];
      this.objects = [];
      this.loads = [];       // lampes, prise
      this.shutters = [];
      this.valves = [];
      this.regulators = [];
      this.controls = [];    // commandes manuelles (boutons, capteurs)
      this.rooms = {};
      this.outdoor = 5;
      for (const r of ROOMS) this.rooms[r] = { name: r, temp: 18.5, window: false, presence: false, lux: 250 };

      for (const p of data.projects) {
        for (const g of p.gas) this.gaInfo[g.ga] = g;
        for (const d of p.devices) {
          d.project = p.name;
          d.sp = p.name.slice(0, 3);
          d.line = d.pa.split('.').slice(0, 2).join('.');
          this.devices.push(d);
          for (const o of d.objects) { o.dev = d; o.value = undefined; this.objects.push(o); }
        }
      }
      for (const d of this.devices) this._buildModel(d);
      this._markSenders();
    }

    // ------------------------------------------------------------- bus
    on(fn) { this.listeners.push(fn); }
    _emit() { for (const f of this.listeners) f(this); }
    gaName(ga) { return (this.gaInfo[ga] || {}).name || ''; }
    dpt(ga) { return (this.gaInfo[ga] || {}).dpt || ''; }
    receivers(ga, except) {
      return this.objects.filter(o => o !== except && o.flags.includes('W') && o.links.includes(ga));
    }
    senders(ga) { return this.objects.filter(o => o.tx && o.send === ga); }

    /** Marque les objets qu'un modèle utilise pour émettre (sorties, retours d'état, capteurs). */
    _markSenders() {
      const m = o => { if (o) o.tx = true; };
      for (const L of this.loads) { m(L.fbObj); (L.fbs || []).forEach(m); }
      for (const S of this.shutters) m(S.fb);
      for (const C of this.controls) { m(C.obj); (C.objs || []).forEach(m); }
      for (const s of (this.sensors || [])) m(s.obj);
      for (const R of this.regulators) { m(R.o.out); m(R.o.set); }
    }

    /** Envoie un télégramme depuis un objet (son adresse d'émission = 1re liaison) */
    send(obj, value) {
      if (!obj || !obj.send) return null;
      obj.value = value;
      return this.write(obj.dev.pa, obj.send, value, obj);
    }

    /** Écriture de groupe (comme le moniteur de groupe ETS) */
    write(srcPa, ga, value, srcObj, opts) {
      opts = opts || {};
      if (this.busMode && !opts.external) {
        // Mode « bus réel » : ce sont les vrais appareils qui répondent ; la page n'émet que les actions de l'utilisateur
        if (this._pumping || this._inStep) return null;
        if (this.outbound) this.outbound(srcPa, ga, value);
        return null;
      }
      const rx = this.receivers(ga, srcObj);
      const lines = new Set([srcPa.split('.').slice(0, 2).join('.')]);
      for (const o of rx) lines.add(o.dev.line);
      const tel = {
        n: (this._n = (this._n || 0) + 1), t: this.time, src: srcPa, ga, name: this.gaName(ga), dpt: this.dpt(ga),
        value, text: fmtValue(this.dpt(ga), value),
        rx: [...new Set(rx.map(o => o.dev.pa))], lines: [...lines].sort(),
        warn: rx.length ? '' : 'aucun récepteur', origin: opts.external ? 'bus' : 'sim'
      };
      this.log.push(tel);
      if (this.log.length > 500) this.log.shift();
      for (const o of rx) this.queue.push([o, value, ga]);
      if (!this._pumping) {
        this._pumping = true;
        let guard = 0;
        while (this.queue.length && guard++ < 1000) {
          const [o, v, g] = this.queue.shift();
          o.value = v;
          if (o.onWrite) o.onWrite(v, g);
        }
        this._pumping = false;
      }
      this._emit();
      return tel;
    }

    /** Inscrit dans le journal un télégramme envoyé sur le vrai bus par l'interface (sans le distribuer) */
    note(srcPa, ga, value, origin) {
      const rx = this.receivers(ga, null);
      const lines = new Set([srcPa.split('.').slice(0, 2).join('.')]);
      for (const o of rx) lines.add(o.dev.line);
      const tel = { n: (this._n = (this._n || 0) + 1), t: this.time, src: srcPa, ga, name: this.gaName(ga), dpt: this.dpt(ga),
        value, text: fmtValue(this.dpt(ga), value), rx: [...new Set(rx.map(o => o.dev.pa))], lines: [...lines].sort(),
        warn: rx.length ? '' : 'aucun récepteur', origin: origin || 'vous' };
      this.log.push(tel); if (this.log.length > 500) this.log.shift();
      this._emit();
      return tel;
    }

    /** Télégramme reçu du vrai bus KNX (pont KNX/IP) : met à jour l'état affiché */
    receiveExternal(t) {
      if (t.kind === 'read') return null;
      // retours d'état des actionneurs : c'est la vérité du terrain
      for (const L of this.loads) {
        if (L.gaStatus === t.ga) { L.on = !!t.value; if (L.kind === 'dimmer') L.level = L.on ? (L.level || L.lastLevel || 80) : 0; }
        const fv = (L.fbs || [])[1];
        if (fv && fv.send === t.ga && typeof t.value === 'number') { L.level = t.value; L.on = t.value > 0; if (L.on) L.lastLevel = t.value; }
      }
      for (const S of this.shutters) if (S.fb && S.fb.send === t.ga && typeof t.value === 'number') { S.pos = S.target = t.value; S.moving = 0; }
      for (const s of (this.sensors || [])) if (s.obj.send === t.ga && typeof t.value === 'number') { this.rooms[s.room].temp = t.value; s.last = t.value; }
      for (const R of this.regulators) {
        if (R.o.set && R.o.set.send === t.ga) R.setpoint = t.value;
        if (R.o.out && R.o.out.send === t.ga) R.out = t.value;
      }
      for (const C of this.controls) if (C.obj && C.obj.send === t.ga && C.type === 'contact') { C.state = t.value ? 1 : 0; const r = this.rooms[C.room]; if (r) r.window = !!C.state; }
      return this.write(t.src, t.ga, t.value, null, { external: true });
    }

    /** Envoi par l'interface (comme une visualisation) depuis l'interface IP 1.4.12 */
    command(ga, value) {
      const ip = this.devices.find(d => /^MTN6502/.test(d.product));
      return this.write(ip ? ip.pa : '1.4.12', ga, value);
    }

    // ------------------------------------------------------------- modèles
    _buildModel(d) {
      const p = d.product;
      if (/^MTN6700/.test(p)) return this._switchActuator(d);
      if (/^MTN6710/.test(p)) return this._dimmer(d);
      if (/^MTN6705/.test(p)) return this._blindActuator(d);
      if (/^MTN6003/.test(p)) return this._flushActuator(d);
      if (/^MTN6002/.test(p)) return this._pushButtonInterface(d);
      if (/^MTN6303/.test(p)) return this._presenceMini(d);
      if (/^MTN6300/.test(p)) return this._presenceDI(d);
      if (/^MTN6185/.test(p)) return this._proT(d);
      if (/^MTN6215/.test(p)) return this._touch(d);
      if (/^MTN6730/.test(p)) return this._valveController(d);
      d.model = 'infrastructure'; // routeurs, interface IP
    }

    _loadName(ga) {
      if (Array.isArray(ga)) ga = ga.find(g => !g.startsWith('0/')) || ga[0]; // ignorer les commandes centrales
      return this.gaName(ga).replace(/\s*(ON\/OFF|Mont[ée]e\/Descente)\s*$/i, '').trim();
    }

    _relayChannel(d, inObj, fbObj, kind) {
      const L = { kind, name: this._loadName(inObj.links), on: false, level: 0, dev: d, inObj, fbObj,
        ga: mainGa(inObj.links), gaStatus: fbObj ? fbObj.send : null };
      L.room = roomOf(L.name, d.room);
      inObj.onWrite = v => { L.on = !!v; if (kind === 'dimmer') L.level = L.on ? (L.lastLevel || 80) : 0; if (fbObj) this.send(fbObj, L.on ? 1 : 0); };
      this.loads.push(L);
      return L;
    }

    _switchActuator(d) {
      d.model = 'Actionneur de commutation';
      for (const [, objs] of groupBy(d.objects, o => o.text)) {
        const inObj = objs.find(o => o.flags.includes('W') && has(o, /^switch$|switching$/i));
        const fb = objs.find(o => o.flags.includes('T') && has(o, /status|feedback/i));
        if (inObj) this._relayChannel(d, inObj, fb, 'light');
      }
    }

    _dimmer(d) {
      d.model = 'Variateur';
      for (const [, objs] of groupBy(d.objects, o => o.text)) {
        const sw = objs.find(o => has(o, /^switch$/i));
        if (!sw) continue;
        const dim = objs.find(o => has(o, /^dimming$/i));
        const val = objs.find(o => has(o, /^value$/i));
        const fbS = objs.find(o => has(o, /feedback switch/i));
        const fbV = objs.find(o => has(o, /feedback value/i));
        const L = { kind: 'dimmer', fbs: [fbS, fbV], name: this._loadName(sw.links).replace(/ variation$/, ''), on: false, level: 0, lastLevel: 80, dev: d,
          ga: mainGa(sw.links), gaStatus: fbS ? fbS.send : null, gaVal: val ? val.links[0] : null, gaDim: dim ? dim.links[0] : null };
        L.room = roomOf(L.name, d.room);
        const report = () => { if (fbS) this.send(fbS, L.on ? 1 : 0); if (fbV) this.send(fbV, L.level); };
        sw.onWrite = v => { L.on = !!v; L.level = L.on ? L.lastLevel : 0; report(); };
        if (dim) dim.onWrite = v => {
          L.level = clamp((L.on ? L.level : 0) + v.dir * v.step, 0, 100);
          L.on = L.level > 0; if (L.on) L.lastLevel = L.level; report();
        };
        if (val) val.onWrite = v => { L.level = clamp(v, 0, 100); L.on = L.level > 0; if (L.on) L.lastLevel = L.level; report(); };
        this.loads.push(L);
      }
    }

    _shutter(d, mv, stop, pos, fb, name) {
      const S = { name: name || this._loadName(mv.links), pos: 0, target: 0, moving: 0, dev: d, fb,
        gaMove: mainGa(mv.links), gaStop: stop ? mainGa(stop.links) : null, gaPos: pos ? pos.links[0] : null };
      S.room = roomOf(S.name, d.room);
      const go = t => { S.target = clamp(t, 0, 100); S.moving = Math.sign(S.target - S.pos); if (!S.moving) this._shutterReport(S); };
      mv.onWrite = v => go(v ? 100 : 0);
      if (stop) stop.onWrite = () => { S.target = S.pos; S.moving = 0; this._shutterReport(S); };
      if (pos) pos.onWrite = v => go(v);
      this.shutters.push(S);
    }
    _shutterReport(S) { if (S.fb) this.send(S.fb, Math.round(S.pos)); }

    _blindActuator(d) {
      d.model = 'Actionneur volets';
      for (const [, objs] of groupBy(d.objects, o => o.text)) {
        const mv = objs.find(o => has(o, /^movement/i));
        if (!mv) continue;
        this._shutter(d, mv, objs.find(o => has(o, /^stop/i)), objs.find(o => has(o, /height position/i)), objs.find(o => has(o, /feedback for height/i)));
      }
    }

    _flushActuator(d) {
      d.model = 'Actionneur encastré + entrées';
      for (const [key, objs] of groupBy(d.objects, o => chanKey(o.text))) {
        if (/^Entr/i.test(key)) { this._binaryInput(d, key, objs); continue; }
        const mv = objs.find(o => has(o, /long-time/i));
        if (mv) {
          this._shutter(d, mv, objs.find(o => has(o, /short time/i)), objs.find(o => has(o, /^position/i)), objs.find(o => has(o, /position feedback/i)));
          continue;
        }
        const sw = objs.find(o => o.flags.includes('W') && has(o, /^switching$/i));
        if (sw) this._relayChannel(d, sw, objs.find(o => has(o, /feedback/i)), /prise/i.test(this.gaName(sw.links[0])) ? 'socket' : 'light');
      }
    }

    _binaryInput(d, key, objs) {
      const out = objs.find(o => o.flags.includes('T') && has(o, /^switching$/i));
      if (!out) return;
      const fb = objs.find(o => has(o, /feedback/i));
      const isContact = /0\/1\//.test(out.send);
      const label = (key.match(/\((.*)\)/) || [])[1];
      const C = {
        dev: d, obj: out, type: isContact ? 'contact' : 'toggle', state: 0, fb,
        label: label && label !== '...' ? label : this.gaName(out.send),
        room: roomOf(label + ' ' + this.gaName(out.send), d.room)
      };
      if (fb) fb.onWrite = v => { C.state = v ? 1 : 0; };
      if (isContact) {
        C.press = () => {
          C.state = C.state ? 0 : 1; // 1 = ouvert
          const r = this.rooms[C.room]; if (r) r.window = !!C.state;
          this.send(out, C.state);
        };
      } else C.press = () => this.send(out, C.state ? 0 : 1);
      this.controls.push(C);
    }

    _toggleControl(d, chan, sw, fb, mode) {
      const C = { dev: d, obj: sw, type: 'toggle', label: chan, state: 0, mode: mode || 'toggle' };
      C.room = roomOf(chan, d.room);
      if (fb) { const prev = fb.onWrite; fb.onWrite = v => { C.state = v ? 1 : 0; if (prev) prev(v); }; }
      C.press = () => {
        const v = C.mode === 'off' ? 0 : C.mode === 'on' ? 1 : (C.state ? 0 : 1);
        if (!fb) C.state = v;
        this.send(sw, v);
      };
      this.controls.push(C);
      return C;
    }

    _pushButtonInterface(d) {
      d.model = 'Interface boutons-poussoirs';
      for (const [chan, objs] of groupBy(d.objects, o => o.text)) {
        const mode = Object.entries(PARAM_BOUTONS).find(([k]) => (d.pa + '|' + chan).startsWith(k));
        const sw = objs.find(o => has(o, /^switch$/i));
        const st = objs.find(o => has(o, /switch status/i));
        const dim = objs.find(o => has(o, /^dimming$/i));
        const mv = objs.find(o => has(o, /^movement$/i));
        const stp = objs.find(o => has(o, /stop/i));
        if (mv) {
          const C = { dev: d, type: 'updown', label: chan, room: roomOf(chan, d.room), objs: [mv, stp] };
          C.up = () => this.send(mv, 0); C.down = () => this.send(mv, 1); C.stop = () => stp && this.send(stp, 1);
          this.controls.push(C);
        } else if (sw) {
          const C = this._toggleControl(d, chan, sw, st, mode ? mode[1] : 'toggle');
          if (dim) { C.objs = [dim]; C.type = 'dim'; C.dimUp = () => this.send(dim, { dir: 1, step: 20 }); C.dimDown = () => this.send(dim, { dir: -1, step: 20 }); }
        }
      }
    }

    _presenceMini(d) {
      d.model = 'Détecteur de présence';
      const out = d.objects.find(o => o.flags.includes('T'));
      if (!out) return;
      const C = { dev: d, obj: out, type: 'motion', label: 'Mouvement détecté', room: d.room, timer: 0, holdSeconds: 30 };
      C.press = () => { if (!C.timer) this.send(out, 1); C.timer = C.holdSeconds; };
      this.controls.push(C);
    }

    _presenceDI(d) {
      d.model = 'Détecteur de présence + luminosité';
      const pres = d.objects.find(o => /0\/0\/6/.test(o.send));
      const lux = d.objects.find(o => /0\/1\/3/.test(o.send));
      if (pres) {
        const C = { dev: d, obj: pres, type: 'toggle', label: 'Présence séjour', room: d.room, state: 0 };
        C.press = () => { C.state = C.state ? 0 : 1; this.rooms[d.room].presence = !!C.state; this.send(pres, C.state); };
        this.controls.push(C);
      }
      if (lux) {
        const C = { dev: d, obj: lux, type: 'slider', label: 'Luminosité', unit: 'lux', min: 0, max: 2000, value: 250, room: d.room };
        C.set = v => { C.value = v; this.rooms[d.room].lux = v; this.send(lux, v); };
        this.controls.push(C);
      }
    }

    _proT(d) {
      d.model = 'Bouton-poussoir Pro T (capteur de température)';
      const sw = d.objects.find(o => has(o, /function 1/i) && o.flags.includes('T'));
      const st = d.objects.find(o => /status/i.test(o.text));
      if (sw) this._toggleControl(d, 'Touche 1 : ' + this._loadName(sw.send).replace(/ ON\/OFF/, ''), sw, st);
      const t = d.objects.find(o => has(o, /temperature sensor/i));
      if (t) this.sensors = (this.sensors || []).concat([{ dev: d, obj: t, room: d.room, last: null, age: 99 }]);
    }

    _touch(d) {
      d.model = 'Écran tactile 4"';
      for (const [chan, objs] of groupBy(d.objects, o => o.text)) {
        const label = chan.replace(/^Écran 1\s*/, '');
        const sc = objs.find(o => has(o, /scene/i));
        if (sc) {
          const C = { dev: d, obj: sc, type: 'scene', label, room: d.room };
          C.scene = n => this.send(sc, n);
          this.controls.push(C); continue;
        }
        const sw = objs.find(o => has(o, /^switch$|output 1bit value/i));
        const st = objs.find(o => has(o, /status/i));
        const mode = PARAM_BOUTONS[d.pa + '|' + chan] || (has(sw || {}, /value/i) ? 'off' : 'toggle');
        if (sw) this._toggleControl(d, label, sw, st, mode);
      }
    }

    _valveController(d) {
      d.model = 'Contrôleur de vannes + régulateurs';
      const groups = groupBy(d.objects, o => chanKey(o.text));
      for (const [key, objs] of groups) {
        if (/^Sortie de valve/.test(key)) {
          const o = objs[0];
          const name = ((o.text.match(/\((.*)\)/) || [])[1] || key).replace(/\s*\(.*$/, '').replace(/radiat.*$/i, 'radiateur');
          const V = { name: name.trim(), room: roomOf(name), value: 0, dev: d };
          o.onWrite = v => { V.value = v; };
          this.valves.push(V);
        }
      }
      for (const [key, objs] of groups) {
        if (!/^R[ée]gulateur/.test(key)) continue;
        const nm = (objs[0].text.match(/\((.*)\)\s*-/) || [])[1] || key;
        const find = re => objs.find(o => has(o, re));
        const R = {
          name: key + ' – ' + nm, room: roomOf(nm), dev: d,
          temp: null, basic: 21, mode: 1, window: false, presence: false, setpoint: 21, out: 0, integ: 0, lastOut: -99, lastSet: null, age: 0,
          o: { temp: find(/received temperature/i), basic: find(/basic setpoint/i), mode: find(/operating mode/i), win: find(/windows status/i),
            pres: find(/presence/i), out: find(/command value for heating/i), set: find(/set temperature/i) }
        };
        R.gaBasic = R.o.basic ? R.o.basic.links[0] : null;
        R.gaMode = R.o.mode ? R.o.mode.links[0] : null;
        if (R.o.temp) R.o.temp.onWrite = v => { R.temp = v; };
        if (R.o.basic) R.o.basic.onWrite = v => { R.basic = v; this._regulate(R, true); };
        if (R.o.mode) R.o.mode.onWrite = v => { R.mode = v; this._regulate(R, true); };
        if (R.o.win) R.o.win.onWrite = v => { R.window = !!v; this._regulate(R, true); };
        if (R.o.pres) R.o.pres.onWrite = v => { R.presence = !!v; this._regulate(R, true); };
        this.regulators.push(R);
      }
    }

    effectiveSetpoint(R) {
      if (R.window) return 7;                       // protection hors-gel par état des fenêtres
      let mode = R.mode;
      if (R.presence && mode === 2) mode = 1;       // présence : retour en confort
      return { 1: R.basic, 2: R.basic - 2, 3: R.basic - 4, 4: 7 }[mode] || R.basic;
    }

    _regulate(R, immediate) {
      const set = this.effectiveSetpoint(R);
      if (set !== R.setpoint || R.lastSet === null) { R.setpoint = set; R.lastSet = set; if (R.o.set) this.send(R.o.set, set); }
      if (R.temp === null) return;
      const e = R.setpoint - R.temp;
      if (!immediate) R.integ = clamp(R.integ + 2 * e, 0, 80);
      const out = Math.round(clamp(40 * e + R.integ, 0, 100));
      R.out = out;
      R.age++;
      if (Math.abs(out - R.lastOut) >= 3 || R.age >= 10 || immediate) {
        R.lastOut = out; R.age = 0;
        if (R.o.out) this.send(R.o.out, out);
      }
    }

    // ------------------------------------------------------------- horloge
    /** Avance la simulation de dt secondes réelles. 1 s réelle = 1 min de thermique. */
    step(dt) {
      this._inStep = true;
      try { this._step(dt); } finally { this._inStep = false; }
      this._emit();
    }

    _step(dt) {
      this.time += dt;
      // volets : course complète 20 s
      for (const S of this.shutters) {
        if (!S.moving) continue;
        S.pos = clamp(S.pos + S.moving * 5 * dt, 0, 100);
        if ((S.moving > 0 && S.pos >= S.target) || (S.moving < 0 && S.pos <= S.target)) {
          S.pos = S.target; S.moving = 0; this._shutterReport(S);
        }
      }
      // détecteur Mini : extinction après temporisation
      for (const C of this.controls) {
        if (C.type === 'motion' && C.timer > 0) { C.timer -= dt; if (C.timer <= 0) { C.timer = 0; this.send(C.obj, 0); } }
      }
      // thermique (minutes simulées) — en mode bus réel, ce sont les vrais capteurs qui donnent la température
      this._acc = (this._acc || 0) + dt * (this.thermalSpeed || 1);
      if (this.busMode) { while (this._acc >= 1) { this._acc -= 1; this.simMinutes += 1; } return; }
      while (this._acc >= 1) {
        this._acc -= 1; this.simMinutes += 1;
        for (const r of Object.values(this.rooms)) {
          if (!/Sejour|Chambre|Cuisine|Toilettes/.test(r.name)) continue;
          const v = this.valves.filter(V => V.room === r.name).reduce((a, V) => a + V.value, 0);
          r.temp += 0.0012 * Math.min(v, 100) - 0.003 * (r.temp - this.outdoor) - (r.window ? 0.03 * (r.temp - this.outdoor) : 0);
        }
        for (const s of (this.sensors || [])) {
          const T = Math.round(this.rooms[s.room].temp * 10) / 10;
          s.age++;
          if (s.last === null || Math.abs(T - s.last) >= 0.2 || s.age >= 5) { s.last = T; s.age = 0; this.send(s.obj, T); }
        }
        for (const R of this.regulators) this._regulate(R, false);
      }
    }

    // ------------------------------------------------------------- vérification du projet
    check() {
      const rows = [];
      for (const g of Object.values(this.gaInfo).sort((a, b) => a.ga.split('/').map(Number).reduce((x, y) => x * 4096 + y) - b.ga.split('/').map(Number).reduce((x, y) => x * 4096 + y))) {
        const tx = [...new Set(this.senders(g.ga).map(o => o.dev.pa))];
        const rx = [...new Set(this.objects.filter(o => o.flags.includes('W') && o.links.includes(g.ga) && !(o.tx && o.send === g.ga)).map(o => o.dev.pa))];
        const projects = [...new Set(this.objects.filter(o => o.links.includes(g.ga)).map(o => o.dev.sp))];
        // état, consigne, valeur, luminosité : adresses prévues pour la visualisation / ETS
        const visu = /état|consigne|valeur %|position %|luminosit|mode hvac/i.test(g.name);
        let status = 'ok', level = 'ok';
        if (!tx.length && !rx.length) { status = 'non utilisée (réserve)'; level = 'info'; }
        else if (!tx.length) { status = visu ? "réception seule (commande depuis ETS / visualisation)" : "pas d'émetteur"; level = visu ? 'info' : 'warn'; }
        else if (!rx.length) { status = visu ? 'retour d\'état (lu par ETS / visualisation)' : 'pas de récepteur'; level = visu ? 'info' : 'warn'; }
        rows.push({ ga: g.ga, name: g.name, dpt: g.dpt, tx, rx, projects, status, level });
      }
      return rows;
    }
  }

  const api = { Simulator, fmtValue, ROOMS, HVAC };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else global.KnxSim = api;
})(typeof window !== 'undefined' ? window : globalThis);
