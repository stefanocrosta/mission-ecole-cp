// Lisibilité : aucun texte trop proche de son fond, en mode clair et en mode sombre.
const { chromium } = require('playwright');
const path = require('path');
const URL_APP = process.env.APP_URL || require('url').pathToFileURL(path.join(__dirname, '..', 'index.html')).href;
let failed = 0;
const scan = () => {
  const rgb = c => (c.match(/[\d.]+/g) || []).map(Number);
  const lum = c => { const f = c.slice(0, 3).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * f[0] + .7152 * f[1] + .0722 * f[2]; };
  const out = {};
  document.querySelectorAll('body *').forEach(e => {
    if (e.closest('svg,script,style,[disabled]') || !e.getClientRects().length) return;
    const t = [...e.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent.trim()).join(' ').trim(); if (!t) return;
    const s = getComputedStyle(e); if (s.visibility === 'hidden') return;
    let b = null; for (let x = e; x && !b; x = x.parentElement) { const c = rgb(getComputedStyle(x).backgroundColor); if (c.length === 3 || c[3] > .5) b = c; }
    const a = lum(rgb(s.color)), z = lum(b || [255, 255, 255]), r = (Math.max(a, z) + .05) / (Math.min(a, z) + .05);
    if (r < 3 && !e.matches('.bar h1, .op, .hu, .big, .big *, .go, .go *, .stone.hot, .sheet .n, .qn.five')) out[(e.id ? '#' + e.id : e.tagName + '.' + e.className) + ' « ' + t.slice(0, 40) + ' »'] = r.toFixed(1);
  });
  return out;
};
(async () => {
  const b = await chromium.launch();
  await Promise.all(['light', 'dark'].map(async mode => {
    const pg = await b.newPage({ viewport: { width: 1180, height: 820 }, colorScheme: mode, reducedMotion: 'reduce' }); pg.setDefaultTimeout(5000);
    const see = async name => { const r = await pg.evaluate(scan); for (const k in r) { failed++; console.error('FAIL ' + mode + ', ' + name + ' : ' + k + ' contraste ' + r[k]); } };
    await pg.goto(URL_APP); await see('accueil');
    await pg.click('#meBtn'); await see('mon ninja'); await pg.click('#quit');
    await pg.click('#evoBtn'); await see('évolution'); await pg.click('#ninjasBtn'); await see('les ninjas'); await pg.click('#quit');
    await pg.click('#freeBtn'); await see('exercices libres, maths');
    await pg.click('[data-s="fr"]'); await see('exercices libres, français');
    await pg.click('[data-only="fr-montrer"]'); await see('question de français'); await pg.click('#quit');
    await pg.click('[data-s="maths"]');
    for (let i = 0; i < 12; i++) { // une question avec « Explique-moi »
      await pg.click('#go'); if (await pg.evaluate(() => window.__mn.state().qs.length && !!document.getElementById('explain'))) break; await pg.click('#quit'); }
    await see('question de maths'); await pg.click('#explain'); await see('explication');
    await pg.waitForTimeout(400); await pg.reload(); await pg.click('#day'); await see('mission du jour'); await pg.waitForTimeout(400); await pg.reload(); await pg.focus('#parentBtn'); await pg.keyboard.press('Enter'); await see('espace parent');
    await pg.click('[data-c="PS"]'); await see('espace parent, Petite Section'); await pg.click('#pclose'); await see('accueil, Petite Section'); await pg.click('#posterBtn'); await see('toucher et écouter, Petite Section'); await pg.click('#quit');
    await pg.click('#day'); await see('question, Petite Section'); await pg.click('#quit'); await pg.focus('#parentBtn'); await pg.keyboard.press('Enter');
    await pg.click('[data-del="1"]'); await see('suppression'); await pg.fill('[data-pin="0"]', '1234'); await pg.dispatchEvent('[data-pin="0"]', 'change'); await pg.waitForTimeout(400); await pg.reload(); await see('qui joue');
    await pg.click('[data-who="0"]'); await see('code');
  }).concat(['light', 'dark'].flatMap(mode => [['PS', 13], ['CP', 2]].map(async ([cls, level]) => { // tous les exercices, toutes les affiches, chaque écran secondaire
    const ps = cls === 'PS', pg = await b.newPage({ viewport: { width: 820, height: 1180 }, colorScheme: mode, reducedMotion: 'reduce' }); pg.setDefaultTimeout(5000);
    const see = async name => { const r = await pg.evaluate(scan); for (const k in r) { failed++; console.error('FAIL ' + mode + ', ' + cls + ', ' + name + ' : ' + k + ' contraste ' + r[k]); } };
    await pg.addInitScript(l => { if (!localStorage['mathsNinja.v1']) localStorage['mathsNinja.v1'] = JSON.stringify({ profiles: [{ name: 'Léa', level: l, stars: 0, missions: 0, stats: {}, history: [], updated: 1 }], cur: 0, settings: { qcount: 5, types: Object.fromEntries('compter placer lire ecouter mot suite avantapres dizaines addition soustraction manque decomposer trois egal addposee souposee doubles moities comparer enigme dessin'.split(' ').map(k => [k, true])), sound: false } }); }, level);
    await pg.goto(URL_APP); await pg.click('#freeBtn');
    for (const sj of ps ? [''] : ['maths', 'fr', 'en', 'tps']) { if (sj) await pg.click('[data-s="' + sj + '"]'); await see('exercices libres ' + sj);
      const ks = await pg.$$eval('[data-only]', l => l.map(e => e.dataset.only));
      for (const k of ks) { await pg.click('[data-only="' + k + '"]'); await see(k); await pg.click('#quit'); }
      if (sj === 'maths') for (let i = 0; i < 8; i++) { await pg.click('#go'); await see('exercices mélangés'); await pg.click('#quit'); }
      if (sj === 'fr') { await pg.click('#focusBtn'); await see('mots à ne pas confondre'); await pg.click('[data-f]'); await see('écoute avant la séance'); await pg.click('#quit'); await pg.click('#writeBtn'); await see('fiche d’écriture'); await pg.reload(); await pg.click('#freeBtn'); }
      if (sj === 'maths') { await pg.click('#sheetBtn'); await see('fiche'); await pg.reload(); await pg.click('#freeBtn'); } }
    await pg.click('#posterBtn'); for (const o of await pg.$$eval('[data-o]', l => l.map(e => e.dataset.o))) { await pg.click('[data-o="' + o + '"]'); await see('affiche ' + o); await pg.click('[data-x="0"]'); await see('affiche ' + o + ', case touchée'); }
    await pg.click('#quit'); await pg.click('#evoBtn'); for (const i of [0, 1, 4]) { await (await pg.$$('button.evo'))[i].click(); await see('évolution ' + i); }
  }))));
  await b.close();
  console.log('contraste: ' + (failed ? failed + ' échec(s)' : 'OK'));
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error('FAIL ' + e.message); process.exit(1); });
