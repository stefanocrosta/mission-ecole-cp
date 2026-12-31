// Cas particuliers de l'interface qui ont déjà posé problème.
const { chromium } = require('playwright');
const path = require('path');
const URL_APP = process.env.APP_URL || require('url').pathToFileURL(path.join(__dirname, '..', 'index.html')).href;
const TYPES = ['compter', 'placer', 'lire', 'ecouter', 'mot', 'suite', 'avantapres', 'dizaines', 'addition', 'soustraction', 'manque', 'decomposer', 'trois', 'egal', 'addposee', 'souposee', 'doubles', 'moities', 'comparer', 'enigme', 'dessin', 'tableau20', 'tableau100'];
const only = (...on) => Object.fromEntries(TYPES.map(t => [t, on.includes(t)]));
const profile = (name, level, stars = 0) => ({ name, level, stars, missions: 1, stats: {}, history: [] });
const data = (types, profiles = [profile('Paolo', 2), profile('Luca', 1)]) => ({ profiles, cur: 0, settings: { qcount: 5, sound: false, autoread: false, types } });

let b;
async function open(ls) {
  const ctx = await b.newContext({ viewport: { width: 1100, height: 800 } });
  await ctx.addInitScript(s => { if (!localStorage.getItem('mathsNinja.v1')) localStorage.setItem('mathsNinja.v1', s); }, JSON.stringify(ls));
  const pg = await ctx.newPage();
  pg.setDefaultTimeout(4000);
  pg.errs = [];
  pg.on('pageerror', e => pg.errs.push(e.message));
  await pg.goto(URL_APP);
  await pg.click('#freeBtn');
  return pg;
}
const wait = ms => new Promise(r => setTimeout(r, ms));
const index = pg => pg.evaluate(() => window.__mn.state().i);
const modalOpen = pg => pg.$eval('#parentModal', e => e.classList.contains('show'));
async function answer(pg) {
  const v = await pg.evaluate(() => { const M = window.__mn.state(); return M.qs[M.i].blanks[0]; });
  for (const d of String(v)) await pg.click('.pad button[data-d="' + d + '"]');
}

const tests = {
  'dessin seul exercice coché : la mission démarre': async () => {
    const pg = await open(data(only('dessin')));
    await pg.click('#go');
    return await pg.$$eval('.pdot', e => e.length) === 5;
  },
  'quitter puis recommencer aussitôt ne saute pas de question': async () => {
    const pg = await open(data(only('addition')));
    await pg.click('#go'); await answer(pg); await pg.click('.pad .okb');
    await pg.click('#quit'); await pg.click('#go'); await wait(2200);
    return await index(pg) === 0;
  },
  'deux doigts sur « Espace parent » puis relâcher : ne s’ouvre pas': async () => {
    const pg = await open(data(only('addition')));
    await pg.evaluate(() => {
      const e = document.getElementById('parentBtn');
      const ev = (t, id) => e.dispatchEvent(new PointerEvent(t, { pointerId: id, bubbles: true, cancelable: true }));
      ev('pointerdown', 1); ev('pointerdown', 2); ev('pointerup', 1); ev('pointerup', 2);
    });
    await wait(1600);
    return !(await modalOpen(pg));
  },
  'Espace parent : l’appui long ouvre, Fermer ferme': async () => {
    const pg = await open(data(only('addition')));
    await pg.hover('#parentBtn'); await pg.mouse.down(); await wait(1500); await pg.mouse.up();
    if (!(await modalOpen(pg))) return false;
    await pg.click('#pclose'); await wait(200);
    return !(await modalOpen(pg));
  },
  'la fiche suit la période de l’enfant choisi': async () => {
    const pg = await open(data(only('addition')));
    await pg.click('#sheetBtn'); await pg.click('#back');
    await pg.click('.prof[data-p="1"]'); await pg.click('#sheetBtn');
    return await pg.$eval('#slvl', e => e.value) === '1';
  },
  'Entrée au clavier ne tape pas aussi le dernier chiffre cliqué': async () => {
    const pg = await open(data(only('avantapres')));
    await pg.click('#go'); await answer(pg); await pg.keyboard.press('Enter');
    return await pg.$eval('.vis [data-i="1"]', e => e.textContent) === '';
  },
  'effacer la progression est daté (sinon la base la restaure)': async () => {
    const pg = await open(data(only('addition'), [profile('Paolo', 2, 40)]));
    await pg.focus('#parentBtn'); await pg.keyboard.press('Enter');
    await pg.click('#reset'); await pg.click('#reset');
    const p = await pg.evaluate(() => JSON.parse(localStorage.getItem('mathsNinja.v1')).profiles[0]);
    return p.stars === 0 && p.updated > 0;
  },
  'choix raté : le message annonce la bonne couleur (vert)': async () => {
    const pg = await open(data(only('comparer')));
    await pg.click('#go');
    const bad = await pg.evaluate(() => { const M = window.__mn.state(), q = M.qs[M.i]; return q.choices.map((c, i) => c.v === q.ans ? -1 : i).filter(i => i >= 0); });
    for (const i of bad) await pg.click('.opt[data-i="' + i + '"]');
    return /en vert/.test(await pg.$eval('#fb', e => e.textContent));
  },
  'dessin refusé deux fois : pas de « bonne réponse affichée »': async () => {
    const pg = await open(data(only('dessin')));
    await pg.click('#go');
    for (let i = 0; i < 2; i++) { await pg.click('#fin'); await pg.click('#pno'); }
    return /une autre fois/.test(await pg.$eval('#fb', e => e.textContent));
  },
  'accord : « 1 étoile »': async () => {
    const pg = await open(data(only('addition'), [profile('Paolo', 2, 49)]));
    return /Encore 1 étoile pour/.test(await pg.$eval('.hero', e => e.textContent));
  }
};

(async () => {
  let failed = 0;
  for (const [name, fn] of Object.entries(tests)) {
    b = await chromium.launch(); // un navigateur par test : une page bloquée ne gêne pas les autres
    let ok = false, why = '';
    try { ok = await Promise.race([fn(), wait(20000).then(() => { throw new Error('page bloquée'); })]); } catch (e) { why = ' : ' + e.message.split('\n')[0]; }
    if (!ok) { failed++; console.error('FAIL ' + name + why); }
    await Promise.race([b.close(), wait(3000)]);
  }
  console.log('regressions: ' + (failed ? failed + ' échec(s)' : 'OK (' + Object.keys(tests).length + ' cas)'));
  process.exit(failed ? 1 : 0);
})();
