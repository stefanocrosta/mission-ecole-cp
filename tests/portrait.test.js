// « Mon ninja » (portrait par enfant) et temps de réponse (espace parent seulement).
const { chromium } = require('playwright');
const path = require('path');
const URL_APP = process.env.APP_URL || require('url').pathToFileURL(path.join(__dirname, '..', 'index.html')).href;
const SHOTS = process.env.SHOTS;
let failed = 0;
const ok = (c, m) => { if (!c) { failed++; console.error('FAIL ' + m); } };
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1180, height: 820 }, reducedMotion: 'reduce' });
  await ctx.addInitScript(() => { if (!localStorage.getItem('mathsNinja.v1')) localStorage.setItem('mathsNinja.v1', JSON.stringify({ profiles: ['Paolo', 'Luca'].map(name => ({ name, level: 2, stars: 55, missions: 1, stats: {}, history: [] })), cur: 0, settings: { qcount: 5, sound: false, autoread: false, types: {} } })); });
  const pg = await ctx.newPage(); pg.setDefaultTimeout(5000);
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.goto(URL_APP);
  const prof = i => pg.evaluate(i => JSON.parse(localStorage.getItem('mathsNinja.v1')).profiles[i], i);
  const face = () => pg.$eval('#meBtn svg', e => e.innerHTML);

  // chaque choix de chaque partie change le dessin
  ok(await pg.evaluate(() => { const { ROBOT, svg } = window.__mn.robot; return ROBOT.every(r => { const v = r.v || Object.keys(r.c), base = { h: 'courts' }; return new Set(v.map(x => svg({ ...base, [r.k]: x }))).size === v.length; }); }), 'chaque choix est visible');
  ok(await pg.evaluate(() => !/onerror|script/.test(window.__mn.robot.svg({ h: '<img onerror=1>', c: '"><script>' }))), 'valeurs inconnues ignorées');
  const before = await face();
  await pg.click('#meBtn'); ok(!(await pg.$('[data-k="hc"]')), 'pas de couleur de cheveux sous la cagoule');
  for (const [k, v] of [['g', 'fille'], ['h', 'couettes'], ['hc', 'roux'], ['e', 'contents'], ['l', 'lune'], ['t', 'cape'], ['c', 'turquoise']]) await pg.click('[data-k="' + k + '"][data-v="' + v + '"]');
  if (SHOTS) await pg.screenshot({ path: 'robot.png', fullPage: true });
  await pg.click('#quit'); ok(await face() === before && !(await prof(0)).look, 'Accueil : rien n’est changé');
  await pg.click('#meBtn'); await pg.click('[data-k="g"][data-v="fille"]'); await pg.click('[data-k="h"][data-v="couettes"]'); await pg.click('#meOk');
  ok((await prof(0)).look.h === 'couettes' && (await prof(0)).look.g === 'fille' && await face() !== before && await pg.$eval('#headMascot', e => e.innerHTML) === await face(), 'portrait gardé, à l’accueil et dans le titre');
  await pg.click('.prof[data-p="1"]'); ok(await face() === before && await pg.$eval('#headMascot', e => e.innerHTML) === before, 'un portrait par enfant');
  await pg.click('#meBtn'); await pg.click('#meRnd'); await pg.click('#meOk'); ok((await prof(1)).look, 'surprise');
  if (SHOTS) await pg.screenshot({ path: 'accueil.png' });
  await pg.click('.prof[data-p="0"]');

  // temps de réponse : enregistré, montré au parent, jamais à l'enfant
  await pg.click('#freeBtn'); await pg.click('[data-s="fr"]'); await pg.click('[data-only="fr-montrer"]'); await pg.waitForTimeout(2100);
  const w = await pg.evaluate(() => window.__mn.state().qs[0].key); await pg.click('#pyes');
  let p = await prof(0); ok(p.temps['fr-montrer'].length === 1 && p.temps['fr-montrer'][0] >= 2 && p.suivi['l:' + w][2] === p.temps['fr-montrer'][0], 'temps gardé');
  ok(!/\d+ s\b/.test(await pg.$eval('#screen', e => e.textContent)), 'temps non montré pendant l’exercice');
  await pg.click('#go2'); await pg.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  await pg.click('#pyes'); ok((await prof(0)).temps['fr-montrer'].length === 1, 'page quittée : temps non compté'); await pg.click('#quit');
  await pg.focus('#parentBtn'); await pg.keyboard.press('Enter'); ok(/Lire le mot montré/.test(await pg.$eval('#times', e => e.textContent)), 'temps dans l’espace parent'); await pg.click('#pclose');

  await pg.setViewportSize({ width: 375, height: 700 }); await pg.click('#meBtn'); ok(await pg.evaluate(() => document.documentElement.scrollWidth) <= 375, 'téléphone');
  if (SHOTS) await pg.screenshot({ path: 'robot-tel.png' });
  ok(!errs.length, 'erreurs de page ' + errs);
  await b.close();
  console.log('portrait et temps: ' + (failed ? failed + ' échec(s)' : 'OK'));
  process.exit(failed ? 1 : 0);
})();
