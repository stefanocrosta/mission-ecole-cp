// Profils : code, suppression, réglages par enfant ; évolution du ninja.
const { chromium } = require('playwright');
const path = require('path');
const URL_APP = process.env.APP_URL || require('url').pathToFileURL(path.join(__dirname, '..', 'index.html')).href;
const SHOTS = process.env.SHOTS;
let failed = 0;
const ok = (c, m) => { if (!c) { failed++; console.error('FAIL ' + m); } };
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1180, height: 820 }, reducedMotion: 'reduce' });
  await ctx.addInitScript(() => { if (!localStorage.getItem('mathsNinja.v1')) localStorage.setItem('mathsNinja.v1', JSON.stringify({ profiles: [['Paolo', 2, 147], ['Papa', 1, 0], ['Luca', 5, 800]].map(x => ({ name: x[0], level: x[1], stars: x[2], missions: 1, stats: {}, history: [] })), cur: 0, settings: { qcount: 5, sound: false, autoread: false, types: {}, mots: ['toujours'] } })); });
  const pg = await ctx.newPage(); pg.setDefaultTimeout(5000);
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.goto(URL_APP);
  const st = () => pg.evaluate(() => JSON.parse(localStorage.getItem('mathsNinja.v1')));
  const parent = async () => { await pg.focus('#parentBtn'); await pg.keyboard.press('Enter'); };
  const reload = async () => { await pg.waitForTimeout(400); await pg.reload(); };
  const code = async c => { for (const x of c) await pg.click('[data-w="' + x + '"]'); };
  const text = s => pg.$eval(s, e => e.textContent);

  // réglages par enfant ; les réglages d'avant servent de départ
  await parent();
  ok(/Français :/.test(await text('.lvl')) && /Maths :/.test(await text('.lvl')), 'français et maths dans les périodes');
  await pg.click('[data-q="15"]'); await pg.uncheck('[data-t="fr-ecrire"]'); await pg.fill('#mots', 'toujours, chat'); await pg.dispatchEvent('#mots', 'change'); await pg.click('[data-e="attache"]');
  await pg.click('[data-pp="1"]');
  ok(await text('[data-q].on') === '5' && await pg.isChecked('[data-t="fr-ecrire"]') && await pg.inputValue('#mots') === 'toujours', 'réglages propres à chaque enfant');
  await pg.click('[data-q="10"]'); await pg.click('#pclose');
  let s = await st(); ok(s.cur === 0 && s.profiles[0].reglages.qcount === 15 && s.profiles[1].reglages.qcount === 10 && s.settings.qcount === 5, 'régler un autre enfant ne change pas le joueur');
  ok((await pg.evaluate(() => window.__mn.mots())).includes('chat'), 'mots de Paolo'); await pg.click('.prof[data-p="1"]'); ok(!(await pg.evaluate(() => window.__mn.mots())).includes('chat'), 'mots de Papa');

  // code
  await parent(); await pg.fill('[data-pin="1"]', '12'); await pg.dispatchEvent('[data-pin="1"]', 'change'); ok(/4 chiffres/.test(await text('#nameMsg')) && !(await st()).profiles[1].pin, 'code trop court refusé');
  await pg.fill('[data-pin="1"]', '2468'); await pg.dispatchEvent('[data-pin="1"]', 'change'); await pg.click('#pclose');
  ok(await pg.$('#day'), 'pas de code demandé juste après l’avoir choisi');
  await reload(); ok(!(await pg.$('#day')) && await pg.$('[data-who="1"]'), 'à l’ouverture : qui joue ?');
  if (SHOTS) await pg.screenshot({ path: 'qui.png' });
  await pg.click('[data-who="0"]'); ok(/Paolo/.test(await text('.hello')), 'profil sans code : direct');
  await pg.click('.prof[data-p="1"]'); await code('1111'); ok(/pas le bon/.test(await text('#whoMsg')) && !(await pg.$('#day')), 'mauvais code'); if (SHOTS) await pg.screenshot({ path: 'code.png' });
  await pg.click('#whoBack'); ok(/Paolo/.test(await text('.hello')) && (await st()).cur === 0, 'retour : le joueur ne change pas');
  await pg.click('.prof[data-p="1"]'); await code('24'); await pg.click('#whoDel'); await pg.keyboard.press('4'); await code('68'); ok(/Papa/.test(await text('.hello')), 'bon code');
  await pg.click('.prof[data-p="0"]'); await pg.click('.prof[data-p="1"]'); ok(await pg.$('.dots'), 'le code est redemandé'); await pg.click('#whoBack');
  await parent(); await pg.click('[data-pp="1"]'); await pg.click('#pclose'); ok(/Paolo/.test(await text('.hello')), 'l’espace parent n’ouvre pas un profil avec code');

  // suppression
  await parent(); await pg.click('[data-del="1"]'); ok(await pg.isDisabled('#delYes') && /tous les appareils/.test(await text('#delBox')), 'mise en garde');
  await pg.fill('#delName', 'Paolo'); ok(await pg.isDisabled('#delYes'), 'mauvais prénom');
  await pg.click('#delNo'); ok((await st()).profiles.length === 3 && !(await pg.$('#delYes')), 'annuler');
  await pg.click('[data-del="1"]'); await pg.fill('#delName', 'papa'); if (SHOTS) await pg.screenshot({ path: 'parent.png' });
  await pg.click('#delYes'); s = await st(); ok(s.profiles.map(p => p.name).join() === 'Paolo,Luca' && s.gone.papa, 'supprimé'); await pg.click('#pclose'); ok(/Paolo/.test(await text('.hello')), 'le joueur reste');

  // évolution : chaque période a ses rangs, chaque rang et chaque période change le ninja
  const look = sel => pg.$$eval(sel, e => e.map(x => x.innerHTML));
  await pg.click('#evoBtn');
  for (const [id, n] of [['#evoRanks', 4], ['#evoPer', 5]]) { const l = await look(id + ' .mascot'); ok(new Set(l).size === l.length && l.length === n, id + ' : chaque étape est différente'); }
  ok(await pg.$$eval('#evoRanks .now', e => e.length) === 1 && /Genin/.test(await text('#evoRanks .now')) && /Période 2.*Genin.*147 étoiles/.test(await text('#evoPer .now')), 'étape actuelle');
  ok(/Apprenti.*0 étoile/.test(await text('[data-per="1"]')) && !/terminée/i.test(await text('[data-per="1"]')), 'période passée : seulement ce qui a été fait');
  if (SHOTS) await pg.screenshot({ path: 'evolution.png', fullPage: true });
  await pg.click('[data-per="3"]'); ok(/pas encore commencé/.test(await text('#evoOne')) && !(await pg.$('#perGo')), 'période à venir');
  await pg.click('[data-per="1"]'); ok(/Période 1/.test(await text('#evoOne')) && await pg.$$eval('.evocalc li', e => e.length) > 10, 'détail d’une période passée');
  await pg.setViewportSize({ width: 375, height: 700 }); ok(await pg.evaluate(() => document.documentElement.scrollWidth) <= 375, 'téléphone'); if (SHOTS) await pg.screenshot({ path: 'evolution-tel.png', fullPage: true });
  await pg.setViewportSize({ width: 1180, height: 820 });
  await pg.click('#perGo'); ok(await pg.evaluate(() => window.__mn.state().qs.every(q => q.level === 1)), 's’entraîner sur une période passée'); await pg.click('#quit');

  // rang par période, ancien total gardé, Jônin seulement avec tous les calculs maîtrisés
  const r = await pg.evaluate(() => { const f = window.__mn.ranks, h = (level, ok) => ({ d: 1, level, ok, n: 10 }), P = (level, stars, x) => ({ level, stars, history: [], ...x });
    return { a: f(P(2, 93)), b: f(P(2, 90, { history: [h(1, 10), h(2, 5)] })), c: f(P(3, 800)), d: f(P(3, 500, { periodes: { 1: { e: 310, j: '2026-11-01' }, 2: { e: 100 } } })), e: f(P(2, 5, { periodes: { 2: { e: 90 } } })) }; });
  ok(r.a.par[2] === 93 && r.a.now === 'Genin' && r.b.par[1] === 60 && r.b.par[2] === 30, 'étoiles d’avant réparties'); ok(r.c.now === 'Chûnin' && r.c.dans === 0, '300 étoiles ne suffisent pas pour Jônin');
  ok(r.d.now === 'Genin' && r.d.par[3] === 90 && r.d.best === 3 && r.d.dans === 1, 'nouvelle période : le rang recommence, les pièces restent'); ok(Object.values(r.e.par).reduce((x, y) => x + y) === 5, 'jamais plus que le total');

  // nouveau rang en fin de mission : 147 + 5 étoiles
  await parent(); await pg.click('[data-q="5"]'); await pg.click('#pclose');
  await pg.click('#freeBtn'); await pg.click('[data-s="fr"]'); await pg.click('[data-only="fr-montrer"]');
  for (let i = 0; i < 5; i++) { await pg.click('#pyes'); await pg.click('#go2'); }
  ok(/Période 2.*Chûnin/.test(await text('#newRank')) && /rouleau/.test(await text('#newRank')), 'nouvelle pièce annoncée'); if (SHOTS) await pg.screenshot({ path: 'rang.png', fullPage: true });
  s = await st(); ok(s.profiles[0].stars === 152 && s.profiles[0].periodes[2].e === 152, 'étoiles comptées dans la période'); const met = s.profiles[0].ninjas; ok(met.length > 0 && /rencontré/.test(await text('#met')), 'ninjas rencontrés');

  // les autres ninjas : gris tant qu'ils ne sont pas vus
  await pg.click('#home2'); await pg.click('#ninjasBtn'); const g = await pg.$$eval('[data-ninja]', e => e.map(x => [x.dataset.ninja, x.classList.contains('later')]));
  ok(g.length >= 24 && g.every(([n, grey]) => grey !== met.includes(n)), 'galerie'); if (SHOTS) await pg.screenshot({ path: 'ninjas.png', fullPage: true });
  await pg.setViewportSize({ width: 375, height: 700 }); ok(await pg.evaluate(() => document.documentElement.scrollWidth) <= 375, 'galerie, téléphone'); await pg.setViewportSize({ width: 1180, height: 820 }); await pg.click('#quit');
  ok(await pg.evaluate(() => { const T = window.__mn, lv = Object.fromEntries(T.NINJAS.map(n => [n[0], n[3]])); return [1, 2, 3, 4, 5].every(l => { let top = 0; for (let i = 0; i < 300; i++) { const w = T.gen('addition', l, i).who[0]; if (lv[w] > l) return false; if (lv[w] === l) top++; } return top > 120; }); }), 'personnages expérimentés dans les périodes avancées');

  // Jônin : période 1 terminée grâce au dernier calcul, premier dan ; jamais perdu ensuite
  await pg.evaluate(() => { const s = JSON.parse(localStorage.getItem('mathsNinja.v1')), p = s.profiles[0]; p.level = 1; p.stars = 452; p.periodes = { 1: { e: 298 }, 2: { e: 154 } }; p.reglages.types = Object.fromEntries(Object.keys(window.__mn.TYPES).map(k => [k, k === 'fr-montrer' || k === 'addition'])); p.suivi['x1:addition'] = [3, 99999]; localStorage.setItem('mathsNinja.v1', JSON.stringify(s)); });
  await reload(); ok(/Chûnin/.test(await text('.rank')), 'pas encore Jônin'); await pg.click('#freeBtn'); await pg.click('[data-only="fr-montrer"]');
  for (let i = 0; i < 5; i++) { await pg.click('#pyes'); await pg.click('#go2'); }
  ok(/Période 1.*Jônin/.test(await text('#newRank')) && /1er dan/.test(await text('#newRank')) && /soleil/.test(await text('#newRank')), 'Jônin'); if (SHOTS) await pg.screenshot({ path: 'jonin.png' });
  await pg.evaluate(() => { const s = JSON.parse(localStorage.getItem('mathsNinja.v1')), p = s.profiles[0]; p.level = 2; p.suivi['x1:addition'] = [0, 1]; localStorage.setItem('mathsNinja.v1', JSON.stringify(s)); });
  await reload(); await pg.click('#evoBtn'); ok(/Jônin/.test(await text('[data-per="1"]')) && /terminée/.test(await text('[data-per="1"]')) && /Chûnin/.test(await text('[data-per="2"]')), 'Jônin gardé'); if (SHOTS) await pg.screenshot({ path: 'evolution2.png', fullPage: true }); await pg.click('#quit');

  // le bandeau vient avec Genin ; les pièces des rangs ne remplacent rien de ce que l'enfant a choisi
  await pg.click('.prof[data-p="1"]'); await pg.evaluate(() => { const s = JSON.parse(localStorage.getItem('mathsNinja.v1')); s.profiles[1].stars = 0; localStorage.setItem('mathsNinja.v1', JSON.stringify(s)); }); await reload();
  await pg.click('#meBtn'); ok(!(await pg.$('[data-k="l"]')) && /devenant Genin/.test(await text('#parts')), 'pas de bandeau pour un apprenti'); if (SHOTS) await pg.screenshot({ path: 'apprenti.png', fullPage: true }); await pg.click('#quit');
  ok(await pg.evaluate(() => { const { ROBOT, svg } = window.__mn.robot, inner = x => x.replace(/^<svg[^>]*>|<\/svg>$/g, ''); return ROBOT.every(r => (r.v || Object.keys(r.c)).every(v => { const o = { h: 'courts', [r.k]: v }, plain = inner(svg(o)); return svg(o, null, { r: 3, w: 2, d: 0 }).includes(plain) && svg(o, null, { r: 1, w: 5, d: 0 }).includes(plain); })); }), 'choix de l’enfant intacts sous les pièces des rangs');
  ok(!errs.length, 'erreurs de page ' + errs);
  await b.close();
  console.log('profils et évolution: ' + (failed ? failed + ' échec(s)' : 'OK'));
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error('FAIL ' + e.message); process.exit(1); });
