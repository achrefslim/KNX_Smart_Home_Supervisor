/* Vue 3D de la maison (three.js r128, dossier vendor/).
 * Vue3D.create(conteneur, { getSim, getSel, onRoom, onLamp }) -> { ok, rebuild, resetView, topView, dispose }
 * Si WebGL n'est pas disponible, retourne { ok:false } et l'interface utilise le plan 2D. */
(function () {
  'use strict';
  const G = window.MAISON;
  const VS = 0.6, H = 2.1 * VS;     // maquette « maison de poupée » : murs coupés à 1,26 m pour voir l'intérieur
  const T = new THREE.Vector3(3.7, 0, 2.5);

  function webglOk() {
    try { const c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl') || c.getContext('experimental-webgl'))); }
    catch (e) { return false; }
  }

  function glowTexture() {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, 'rgba(255,214,120,1)'); r.addColorStop(0.35, 'rgba(255,190,80,.45)'); r.addColorStop(1, 'rgba(255,180,60,0)');
    g.fillStyle = r; g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  }

  function create(container, opts) {
    if (!window.THREE || !webglOk()) return { ok: false };
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); }
    catch (e) { return { ok: false }; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputEncoding = THREE.sRGBEncoding; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
    container.append(renderer.domElement);
    const labels = document.createElement('div'); labels.className = 'labels3d'; container.append(labels);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
    const view = { theta: -0.42, phi: 0.78, r: 11.2, tTheta: -0.42, tPhi: 0.78, tR: 11.2 };

    // lumières
    scene.add(new THREE.HemisphereLight(0xffffff, 0x9aa6b8, 0.5));
    const sun = new THREE.DirectionalLight(0xfff6ea, 0.55);
    sun.position.set(-4, 9, 7); sun.target.position.copy(T); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 30 });
    sun.shadow.bias = -0.0008; scene.add(sun, sun.target);

    const mat = (color, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: new THREE.Color(color).convertSRGBToLinear(), roughness: 0.85, metalness: 0 }, o));
    const wallMat = mat(0xffffff, { roughness: 0.95 });
    const capMat = mat(0x2b3550);
    const glassMat = mat(0x9fd3f7, { transparent: true, opacity: 0.45, roughness: 0.1 });
    const shutMat = mat(0x5f6b80, { roughness: 0.6 });

    // sol extérieur
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), mat(0xe3ebe0));
    ground.rotation.x = -Math.PI / 2; ground.position.set(T.x, -0.02, T.z); ground.receiveShadow = true; scene.add(ground);

    const floors = {}, pickables = [];
    for (const [name, r] of Object.entries(G.rooms)) {
      const s = new THREE.Shape(r.poly.map(([x, y]) => new THREE.Vector2(x, -y)));
      const m = new THREE.Mesh(new THREE.ShapeGeometry(s), mat(r.color, { side: THREE.DoubleSide }));
      m.rotation.x = -Math.PI / 2; m.position.y = 0.005; m.receiveShadow = true; m.userData.room = name;
      scene.add(m); floors[name] = m; pickables.push(m);
    }

    // murs avec ouvertures (fenêtres, porte-fenêtre)
    const openings = Object.entries(G.windows).map(([k, w]) => Object.assign({ key: k }, w, { sill: w.sill * VS, top: w.top * VS }));
    openings.push(Object.assign({ key: 'contact:Sejour' }, G.contacts.Sejour, { sill: 0, top: H }));
    function box(a, b, t, y0, y1, material, cast = true) {
      const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
      if (len < 0.01 || y1 - y0 < 0.01) return null;
      const m = new THREE.Mesh(new THREE.BoxGeometry(len, y1 - y0, t), material);
      m.position.set((a[0] + b[0]) / 2, (y0 + y1) / 2, (a[1] + b[1]) / 2);
      m.rotation.y = -Math.atan2(dz, dx); m.castShadow = cast; m.receiveShadow = true;
      scene.add(m); return m;
    }
    const onSeg = (w, o) => {
      const cross = (p) => (w.b[0] - w.a[0]) * (p[1] - w.a[1]) - (w.b[1] - w.a[1]) * (p[0] - w.a[0]);
      if (Math.abs(cross(o.a)) > 1e-6 || Math.abs(cross(o.b)) > 1e-6) return null;
      const L = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]);
      const proj = p => ((p[0] - w.a[0]) * (w.b[0] - w.a[0]) + (p[1] - w.a[1]) * (w.b[1] - w.a[1])) / L;
      const s0 = Math.min(proj(o.a), proj(o.b)), s1 = Math.max(proj(o.a), proj(o.b));
      return s1 > 0 && s0 < L ? [Math.max(0, s0), Math.min(L, s1)] : null;
    };
    for (const w of G.walls) {
      const L = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]);
      const at = s => [w.a[0] + (w.b[0] - w.a[0]) * s / L, w.a[1] + (w.b[1] - w.a[1]) * s / L];
      const spans = openings.map(o => ({ o, s: onSeg(w, o) })).filter(x => x.s).sort((p, q) => p.s[0] - q.s[0]);
      let cur = 0;
      for (const { o, s } of spans) {
        box(at(cur), at(s[0]), w.t, 0, H, wallMat);
        if (o.sill > 0) box(at(s[0]), at(s[1]), w.t, 0, o.sill, wallMat);
        if (o.top < H) box(at(s[0]), at(s[1]), w.t, o.top, H, wallMat);
        cur = s[1];
      }
      box(at(cur), at(L), w.t, 0, H, wallMat);
      box(w.a, w.b, w.t + 0.002, H, H + 0.03, capMat, false); // arase foncée : lecture du plan
    }

    // fenêtres (vitre + volet) et porte-fenêtre
    const wins = {};
    for (const o of openings) {
      const dx = o.b[0] - o.a[0], dz = o.b[1] - o.a[1], len = Math.hypot(dx, dz), ang = -Math.atan2(dz, dx);
      const hinge = new THREE.Group(); hinge.position.set(o.a[0], 0, o.a[1]); hinge.rotation.y = ang; scene.add(hinge);
      const pane = new THREE.Mesh(new THREE.BoxGeometry(len, o.top - o.sill, 0.03), glassMat.clone());
      pane.position.set(len / 2, (o.sill + o.top) / 2, 0); hinge.add(pane);
      const frame = { hinge, pane, len, o };
      if (!o.door) {
        const sh = new THREE.Mesh(new THREE.BoxGeometry(len + 0.06, 1, 0.05), shutMat);
        sh.castShadow = true;
        const g = new THREE.Group(); g.position.set((o.a[0] + o.b[0]) / 2, 0, (o.a[1] + o.b[1]) / 2); g.rotation.y = ang;
        g.add(sh); scene.add(g);
        const outward = (o.a[1] === 0 && o.b[1] === 0) ? -0.1 : (o.a[0] === 0 && o.b[0] === 0) ? 0.1 : 0.1;
        sh.position.z = outward;
        frame.shutter = sh;
        const caisson = new THREE.Mesh(new THREE.BoxGeometry(len + 0.1, 0.14, 0.12), shutMat); caisson.position.set(0, o.top + 0.07, outward); g.add(caisson);
      }
      wins[o.key] = frame;
    }

    // radiateurs
    const rads = {};
    for (const [room, r] of Object.entries(G.radiators)) {
      rads[room] = box(r.a, r.b, 0.09, 0.08, 0.42, mat(0xd7dde6, { roughness: 0.5 }));
    }

    // véranda : garde-corps vitré
    const rail = mat(0x9aa7b9);
    box([3.5, 5.0], [7.4, 5.0], 0.05, 0.9, 0.95, rail); box([7.4, 3.5], [7.4, 5.0], 0.05, 0.9, 0.95, rail);
    const railGlass = mat(0xbfe1f6, { transparent: true, opacity: 0.25 });
    box([3.5, 5.0], [7.4, 5.0], 0.02, 0.05, 0.9, railGlass, false); box([7.4, 3.5], [7.4, 5.0], 0.02, 0.05, 0.9, railGlass, false);

    // personnes (présence)
    function person(color) {
      const g = new THREE.Group(), m = mat(color, { roughness: 0.6 });
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 0.7, 18), m); body.position.y = 0.36; body.castShadow = true;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 20, 16), m); head.position.y = 0.84; head.castShadow = true;
      g.add(body, head); g.visible = false; scene.add(g); return g;
    }
    const personSejour = person(0x2e7cf6); personSejour.position.set(2.7, 0, 2.4);
    const personWc = person(0x2e7cf6); personWc.position.set(3.0, 0, 1.0);

    // lampes et prise (reconstruites quand les projets ETS changent)
    const glowTex = glowTexture();
    let lamps = [];
    function rebuild() {
      for (const l of lamps) { scene.remove(l.group); }
      lamps = [];
      for (let i = pickables.length - 1; i >= 0; i--) if (pickables[i].userData.load) pickables.splice(i, 1);
      const sim = opts.getSim(); if (!sim) return;
      for (const L of sim.loads) {
        const pos = G.lampPos(L); if (!pos) continue;
        const group = new THREE.Group(); scene.add(group);
        if (L.kind === 'socket') {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.5, 0.12), mat(0x4b5568)); post.position.set(pos[0], 0.25, pos[1]); post.castShadow = true;
          const led = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 10), mat(0x9aa3b2, { emissive: 0x000000 })); led.position.set(pos[0], 0.42, pos[1] + 0.07);
          post.userData.load = L.name; led.userData.load = L.name;
          group.add(post, led); pickables.push(post);
          lamps.push({ name: L.name, group, kind: 'socket', led }); continue;
        }
        const y = L.name.match(/miroir|appliques|chevets/i) ? 0.95 : 1.15;
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 24, 18), mat(0xe9edf3, { emissive: 0x000000, roughness: 0.3 }));
        bulb.position.set(pos[0], y, pos[1]); bulb.userData.load = L.name;
        const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
        glow.position.copy(bulb.position); glow.scale.set(1.8, 1.8, 1);
        const light = new THREE.PointLight(0xffc56b, 0, 4.2, 2); light.position.set(pos[0], y - 0.1, pos[1]);
        const pool = new THREE.Mesh(new THREE.CircleGeometry(0.8, 40), new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0, depthWrite: false }));
        pool.rotation.x = -Math.PI / 2; pool.position.set(pos[0], 0.02, pos[1]);
        group.add(bulb, glow, light, pool); pickables.push(bulb);
        lamps.push({ name: L.name, group, bulb, glow, light, pool });
      }
    }
    rebuild();

    // étiquettes HTML des pièces
    const tags = {};
    for (const [name, r] of Object.entries(G.rooms)) {
      const d = document.createElement('button'); d.className = 'tag3d'; d.type = 'button';
      d.innerHTML = `<b>${r.label}</b><span></span>`; d.onclick = () => opts.onRoom(name);
      labels.append(d); tags[name] = { el: d, temp: d.querySelector('span'), pos: new THREE.Vector3(r.center[0], H + 0.35, r.center[1]) };
    }

    // caméra : orbite à la souris / au doigt
    let drag = null;
    const el = renderer.domElement;
    el.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, moved: 0 }; el.setPointerCapture(e.pointerId); });
    el.addEventListener('pointermove', e => {
      if (!drag) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.moved += Math.abs(dx) + Math.abs(dy);
      view.tTheta -= dx * 0.006; view.tPhi = Math.max(0.05, Math.min(1.35, view.tPhi - dy * 0.005));
      drag.x = e.clientX; drag.y = e.clientY;
    });
    el.addEventListener('pointerup', e => {
      if (drag && drag.moved < 6) pick(e);
      drag = null;
    });
    el.addEventListener('wheel', e => { e.preventDefault(); view.tR = Math.max(6, Math.min(20, view.tR * (e.deltaY > 0 ? 1.1 : 0.9))); }, { passive: false });
    const ray = new THREE.Raycaster(), mouse = new THREE.Vector2();
    function pick(e) {
      const r = el.getBoundingClientRect();
      mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(mouse, camera);
      const hit = ray.intersectObjects(pickables, false)[0];
      if (!hit) return;
      if (hit.object.userData.load) opts.onLamp(hit.object.userData.load);
      else if (hit.object.userData.room) opts.onRoom(hit.object.userData.room);
    }

    function resize() {
      const w = container.clientWidth || 600, h = container.clientHeight || 400;
      renderer.setSize(w, h, false); renderer.domElement.style.width = w + 'px'; renderer.domElement.style.height = h + 'px';
      camera.aspect = w / h; camera.updateProjectionMatrix();
    }
    const ro = window.ResizeObserver ? new ResizeObserver(resize) : null; if (ro) ro.observe(container); resize();

    const cHeat = new THREE.Color(0xef5b3b), cCold = new THREE.Color(0xd7dde6), cOpen = new THREE.Color(0x3ba3f5);
    const v = new THREE.Vector3();
    let raf = 0, alive = true;
    function frame() {
      if (!alive) return;
      raf = requestAnimationFrame(frame);
      view.theta += (view.tTheta - view.theta) * 0.15; view.phi += (view.tPhi - view.phi) * 0.15; view.r += (view.tR - view.r) * 0.15;
      camera.position.set(T.x + view.r * Math.sin(view.phi) * Math.sin(view.theta), view.r * Math.cos(view.phi), T.z + view.r * Math.sin(view.phi) * Math.cos(view.theta));
      camera.lookAt(T);
      const sim = opts.getSim(), sel = opts.getSel();
      if (sim) {
        for (const [name, f] of Object.entries(floors)) {
          f.material.emissive = f.material.emissive || new THREE.Color();
          f.material.emissive.setHex(name === sel ? 0x1d4ed8 : 0x000000); f.material.emissiveIntensity = name === sel ? 0.16 : 0;
        }
        const unknown = opts.isUnknown || (() => false);
        for (const l of lamps) {
          const L = sim.loads.find(x => x.name === l.name); if (!L) continue;
          const on = L.on && !unknown(L), lvl = L.kind === 'dimmer' ? L.level / 100 : 1;
          if (l.kind === 'socket') { l.led.material.color.setHex(on ? 0x3dcd58 : 0x9aa3b2); l.led.material.emissive.setHex(on ? 0x2a9c41 : 0x000000); continue; }
          l.bulb.material.color.setHex(on ? 0xffd27a : 0xe9edf3); l.bulb.material.emissive.setHex(on ? 0xffb43a : 0x000000);
          l.bulb.material.emissiveIntensity = on ? 0.6 + lvl * 0.6 : 0;
          l.glow.material.opacity += ((on ? 0.55 + 0.45 * lvl : 0) - l.glow.material.opacity) * 0.2;
          l.light.intensity += ((on ? 1.4 * lvl + 0.4 : 0) - l.light.intensity) * 0.2;
          l.pool.material.opacity += ((on ? 0.14 + 0.18 * lvl : 0) - l.pool.material.opacity) * 0.2;
        }
        for (const S of sim.shutters) {
          const f = wins[S.name]; if (!f || !f.shutter) continue;
          const hh = (f.o.top - f.o.sill), k = Math.max(0.02, S.pos / 100);
          f.shutter.scale.y = hh * k; f.shutter.position.y = f.o.top - (hh * k) / 2;
        }
        for (const C of sim.controls.filter(c => c.type === 'contact')) {
          const key = C.room === 'Sejour' ? 'contact:Sejour' : G.contacts[C.room];
          const f = wins[key]; if (!f) continue;
          const target = C.state ? -0.9 : 0;
          f.hinge.userData.a = (f.hinge.userData.a || 0) + (target - (f.hinge.userData.a || 0)) * 0.15;
          f.pane.rotation.y = f.hinge.userData.a; f.pane.position.x = f.len / 2 * Math.cos(f.hinge.userData.a); f.pane.position.z = -f.len / 2 * Math.sin(f.hinge.userData.a);
          f.pane.material.color.copy(C.state ? cOpen : new THREE.Color(0x9fd3f7));
        }
        for (const [room, m] of Object.entries(rads)) {
          const V = sim.valves.find(x => x.room === room); const p = V ? V.value / 100 : 0;
          m.material.color.copy(cCold).lerp(cHeat, p);
        }
        personSejour.visible = !!(sim.rooms.Sejour && sim.rooms.Sejour.presence);
        const mot = sim.controls.find(c => c.type === 'motion'); personWc.visible = !!(mot && mot.timer > 0);
        for (const [name, t] of Object.entries(tags)) {
          v.copy(t.pos).project(camera);
          const w = renderer.domElement.clientWidth, h = renderer.domElement.clientHeight;
          t.el.style.transform = `translate(-50%,-50%) translate(${(v.x * 0.5 + 0.5) * w}px,${(-v.y * 0.5 + 0.5) * h}px)`;
          t.el.classList.toggle('sel', name === sel);
          const st = sim.rooms[name];
          t.temp.textContent = opts.tempText ? opts.tempText(name) : '';
        }
      }
      renderer.render(scene, camera);
    }
    frame();

    return {
      ok: true, rebuild,
      resetView() { Object.assign(view, { tTheta: -0.42, tPhi: 0.78, tR: 11.2 }); },
      topView() { Object.assign(view, { tTheta: 0, tPhi: 0.05, tR: 10.5 }); },
      rotate(d) { view.tTheta += d; },
      dispose() { alive = false; cancelAnimationFrame(raf); if (ro) ro.disconnect(); renderer.dispose(); container.innerHTML = ''; }
    };
  }
  window.Vue3D = { create };
})();
