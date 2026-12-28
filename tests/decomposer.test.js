// Exercice « Décomposer un nombre » : façons trouvées, répétitions, aide puis réponses.
const path = require('path');
const { chromium } = require('playwright');
const URL_APP = 'file://' + path.resolve(__dirname, '..', 'index.html');
(async () => {
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 375, height: 760 }, reducedMotion: 'reduce' }); pg.setDefaultTimeout(5000);
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  const check = (ok, what) => { if (!ok) { console.error('FAIL', what); process.exit(1); } };
  await pg.goto(URL_APP);
  await pg.evaluate(() => { const types = Object.fromEntries(Object.keys(window.__mn.TYPES).map(k => [k, k === 'decomposer']));
    localStorage.setItem('mathsNinja.v1', JSON.stringify({ profiles: [{ name: 'Test', level: 2, stars: 0, missions: 0, stats: {}, history: [] }], cur: 0, settings: { qcount: 5, sound: false, autoread: false, types } })); });
  await pg.waitForTimeout(400); await pg.reload();
  await pg.click('#freeBtn'); await pg.click('#go');
  const st = () => pg.evaluate(() => { const M = window.__mn.state(), q = M.qs[M.i]; return { ...q.split, i: M.i, lock: M.lock, stars: M.stars, res: M.res, fb: document.getElementById('fb').textContent, ways: [...document.querySelectorAll('[data-way]')].map(e => e.textContent.replace(/\s+/g, '')), parts: [...document.querySelectorAll('.part')].map(p => p.children.length), wide: document.documentElement.scrollWidth }; });
  const { n, goal } = await st();
  await pg.click('#sok'); check(/des deux côtés/.test((await st()).fb), 'une partie vide est refusée');
  await pg.click('.part button'); await pg.click('#sok');
  let s = await st(); check(s.ways[0] === n + '=' + (n - 1) + '+1' && s.parts.join() === (n - 1) + ',1', 'première façon ' + s.ways[0]); check(s.wide <= 375, 'largeur sur téléphone');
  await pg.click('#sok'); check(/déjà trouvé/.test((await st()).fb), 'répétition');
  for (let i = 0; i < n - 2; i++) await pg.click('.part button');
  await pg.click('#sok'); s = await st(); check(/autre sens/.test(s.fb) && s.ways[1] === n + '=+', 'même façon dans l’autre sens');
  for (let k = 1; k < goal; k++) { await pg.click('.part + .part button'); await pg.click('#sok'); }
  s = await st(); check(s.lock && s.res[0] === true && s.stars === 1 && new Set(s.ways).size === goal, 'toutes les façons, une étoile');
  await pg.click('#go2');
  await pg.click('#stuck'); check(!(await st()).lock, 'aide sans donner la réponse'); await pg.click('#stuck');
  s = await st(); check(s.lock && s.res[1] === false && s.ways.every(w => { const [x, y] = w.split('='); return eval(y) === +x; }) && new Set(s.ways).size === s.goal, 'réponses montrées ' + JSON.stringify(s));
  check((await pg.evaluate(() => JSON.parse(localStorage.getItem('mathsNinja.v1')).profiles[0].revoir)).some(x => x.t === 'decomposer'), 'à revoir');
  if (errs.length) { console.error('FAIL', errs); process.exit(1); }
  await b.close(); console.log('décomposer: OK');
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
