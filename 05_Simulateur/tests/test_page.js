// Test de l'interface dans un navigateur sans écran (jsdom, sans WebGL : le plan 2D de secours est utilisé)
// node tests/test_page.js [chemin vers jsdom]
const path = require('path');
const { JSDOM, VirtualConsole } = require(process.argv[2] || 'jsdom');
const file = path.join(__dirname, '..', 'simulateur.html');
const errors = [];
const vc = new VirtualConsole();
vc.on('jsdomError', e => errors.push(e.message));
JSDOM.fromFile(file, { runScripts: 'dangerously', resources: 'usable', pretendToBeVisual: true, virtualConsole: vc }).then(dom => {
  const w = dom.window, d = w.document;
  w.addEventListener('load', async () => {
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const $ = s => d.querySelector(s), $$ = s => [...d.querySelectorAll(s)];
    const go = p => $(`.nav-btn[data-page=${p}]`).click();
    let fail = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) fail++; };
    try {
      await wait(800);
      ok(errors.length === 0, 'aucune erreur JavaScript au chargement ' + errors.join(' | '));
      ok($$('.nav-btn').length === 7, 'menu : 7 sections');
      ok($$('.plan2d .room2d').length === 5, 'sans WebGL : plan 2D de secours avec les 5 pièces');
      ok($$('.plan2d .lamp2d').length === 10, 'plan : 10 points lumineux (9 lampes + prise)');
      ok($$('#roomBar .room-chip').length === 6, 'barre des pièces : 5 pièces + tableau');
      ok(/Séjour/.test($('#roomPanel h2').textContent), 'panneau : séjour sélectionné par défaut');
      const tile = $('#roomPanel .tile[aria-label="Séjour plafonnier"]');
      tile.click(); await wait(300);
      ok(tile.classList.contains('on') && /allumé/.test(tile.textContent), 'tuile du plafonnier : allumé');
      ok($$('.plan2d .lamp2d.on').length === 1, 'plan : la lampe du séjour s\'allume');
      $('.room-chip[data-room=Chambre]').click(); await wait(200);
      ok(/Chambre/.test($('#roomPanel h2').textContent), 'clic sur la pièce : panneau de la chambre');
      $('#roomPanel button[aria-label="Descendre"]').click(); await wait(1500);
      ok(/descend/.test($('#roomPanel').textContent), 'volet de la chambre en descente');
      $('#roomPanel button[aria-label="Monter la consigne"]').click(); await wait(400);
      ok(/21,5 °C/.test($('.set-v').textContent), 'consigne confort de la chambre : 21,5 °C');
      $$('#roomPanel .sensor .btn').find(b => b.textContent === 'Ouvrir').click(); await wait(800);
      ok(/hors-gel/i.test($('.why').textContent), 'fenêtre ouverte : explication « hors-gel »');
      $$('.scene-btn')[0].click(); await wait(300);
      ok($$('.plan2d .lamp2d.on').length === 0, 'scène « Tout éteindre »');
      go('activite'); await wait(300);
      const tels = $$('#feed .tel');
      ok(tels.some(t => /1\/2\/0/.test(t.textContent) && /1\.1\.12/.test(t.textContent)) && !tels.some(t => /object/.test(t.textContent)), 'activité : 1/2/0 en phrase, reçu par le variateur 1.1.12');
      go('commande'); await wait(200);
      $('#cmdDom [data-d="2"]').click(); await wait(100);
      ok(!$$('#cmdList .fn').some(f => /état/.test(f.textContent)), 'commande : retours d\'état masqués par défaut');
      $$('#cmdList .fn').find(f => /2\/1\/0/.test(f.textContent)).click(); await wait(100);
      $$('#cmdValue .choice button').find(b => /Descendre/.test(b.textContent)).click();
      ok(/1\.2\.10/.test($('#cmdPreview').textContent), 'commande : aperçu du récepteur (1.2.10, volet des toilettes)');
      $('#cmdSend').click(); await wait(1500);
      ok(/Envoyé/.test($('#cmdResult').textContent), 'commande : résultat affiché après envoi');
      go('installation'); await wait(100);
      ok($$('#install .sp-card').length === 4 && $$('#install .dev-row').length === 19, 'installation : 4 sous-projets, 19 participants');
      $$('#install .dev-row').find(b => /1\.1\.12/.test(b.textContent)).click(); await wait(100);
      ok(!$('#drawer').hidden && $$('#drawerBody .obj').length > 0, 'fiche appareil : objets liés affichés');
      $('#drawerClose').click();
      go('verification'); await wait(100);
      ok(/^0avertissements$/.test($$('#chkSum .stat').pop().textContent), 'vérification : 0 avertissement');
      ok($$('#chkList .chk-row').length === 72, 'vérification : 72 adresses listées');
      ok($('#testsBus').hidden, 'tests : pas d\'avertissement « bus réel » en simulation');
      go('tests'); $('#testAll').click(); await wait(30000);
      const res = $$('#tests .badge').map(b => b.textContent);
      ok(res.every(r => r === 'Réussi'), 'tests automatiques : ' + res.join(' / '));
    } catch (e) { ok(false, 'exception du test : ' + (e.stack || e.message || e)); }
    ok(errors.length === 0, 'aucune erreur JavaScript ' + errors.join(' | '));
    console.log(fail ? fail + ' échec(s)' : 'Interface OK');
    w.close(); process.exit(fail ? 1 : 0);
  });
});
