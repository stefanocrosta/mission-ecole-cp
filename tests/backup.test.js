// Export et import du fichier de sauvegarde.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const URL_APP = process.env.APP_URL || require('url').pathToFileURL(path.join(__dirname, '..', 'index.html')).href;
const V1 = fs.readFileSync(path.join(__dirname, 'fixtures', 'sauvegarde-v1.json'), 'utf8');
let failed = 0;
const ok = (c, m) => { if (!c) { failed++; console.error('FAIL ' + m); } };
const state = pg => pg.evaluate(() => JSON.parse(localStorage.getItem('mathsNinja.v1')));
(async () => {
  const b = await chromium.launch();
  const errs = [];
  async function open(claude) {
    const ctx = await b.newContext({ viewport: { width: 1000, height: 900 } });
    if (claude) await ctx.addInitScript(() => { window.claude = { use: n => Promise.resolve(n === 'downloads' ? { save: r => { window.__saved = r; return Promise.resolve({ status: 'saved' }); } } : null) }; });
    const pg = await ctx.newPage(); pg.setDefaultTimeout(5000);
    pg.on('pageerror', e => errs.push(e.message));
    await pg.goto(URL_APP); await parent(pg); return pg;
  }
  async function parent(pg) { await pg.focus('#parentBtn'); await pg.keyboard.press('Enter'); }
  async function choose(pg, text) {
    await pg.setInputFiles('#bkFile', { name: 's.json', mimeType: 'application/json', buffer: Buffer.from(text) });
    await pg.waitForFunction(() => document.getElementById('bkMsg').textContent || document.getElementById('bkYes'));
    return pg.$eval('#bkMsg', e => e.textContent);
  }

  // référence v1 : aperçu, annulation, import
  const pg = await open(false);
  await choose(pg, V1);
  ok(/Élodie.*nouveau profil.*3 étoiles, 1 mission/.test(await pg.$eval('#bkBox', e => e.textContent)), 'aperçu');
  await pg.click('#bkNo');
  ok(!(await pg.$('#bkYes')), 'annuler');
  await choose(pg, V1); await pg.click('#bkYes');
  let s = await state(pg);
  ok(s.profiles.map(p => p.name).join() === 'Paolo,Élodie', 'profils importés, Ninja 1/2 retirés');
  ok(s.profiles[0].stars === 42 && s.profiles[0].stats.addition.ok === 9 && s.profiles[0].history.length === 1 && s.profiles[0].updated > 0, 'progression importée');
  ok(!s.settings.mots, 'ancienne sauvegarde sans mots ajoutés');
  ok(s.settings.qcount === 5 && s.settings.types.dessin === false && s.settings.types.compter === true, 'réglages importés');

  // aller-retour : export (lien direct hors claude.ai) puis import donnent les mêmes données
  const [dl] = await Promise.all([pg.waitForEvent('download'), pg.click('#bkSave')]);
  ok(/^sauvegarde-mission-ecole-\d{4}-\d\d-\d\d\.json$/.test(dl.suggestedFilename()), 'nom du fichier');
  const out = fs.readFileSync(await dl.path(), 'utf8');
  ok(JSON.stringify(JSON.parse(out).profiles.map(p => [p.name, p.stars, p.level])) === '[["Paolo",42,2],["Élodie",3,1]]', 'contenu exporté');
  const pg2 = await open(true);
  await choose(pg2, out); await pg2.click('#bkYes');
  const strip = x => JSON.stringify(x.profiles.map(p => [p.name, p.level, p.stars, p.missions, p.stats, p.history, p.revoir || [], p.suivi || {}, p.journal || [], p.look || null, p.temps || {}, p.reglages || null, p.pin || null, p.periodes || null, p.ninjas || []]));
  ok(strip(await state(pg2)) === strip(s), 'aller-retour identique');
  await pg2.click('#bkSave');
  const saved = await pg2.evaluate(() => window.__saved);
  ok(saved && JSON.parse(saved.data).format === 1, 'export par la capacité downloads');

  // fichier incomplet, abîmé ou venant d'une version qui a ajouté des champs
  await choose(pg2, JSON.stringify({ app: 'mission-ecole-cp', format: 1, nouveau: 1, settings: { mots: ['toujours', 'les', 7, '<b>'], ecriture: 'gothique', motsLe: { 'm:toujours': '2027-01-05', 'm:<b>': 'hier', 'm:autre': '2027-01-05' } }, profiles: [
    { name: '<img src=x onerror=window.__xss=1>', level: 99, stars: '7', stats: { 'fr-syllabes': { ok: 2, tot: 3 }, addition: 'x' }, history: [{ d: 1, level: 42, ok: 1, n: 1 }, null], pin: '12a4', reglages: { qcount: 7, ecriture: 'attache', types: { addition: false, inconnu: true, suite: 3 }, mots: ['chat', 'ma'], autre: 1 }, look: { h: 'long', c: 'fluo' }, temps: { addition: [4, 'x', 999, 7], inconnu: [3] }, suivi: { 't:ma': [2, 5, 9], 'l:ma': [9, 5], 'x2:addition': [1, 99999999], 'x2:constructor': [1, 5], 'z:ma': [1, 5], 't:la': 3 }, revoir: [{ t: 'fr-montrer', w: 'ma' }, { t: 'addition', l: 2, n: 5 }, { t: 'addition', l: 9, n: 5 }, { t: 'fr-lettre', w: 'les' }, { t: 'fr-lire', w: 'ma' }, { t: 'constructor' }, 3] }, { stars: 4 }, null, { name: 'Paolo' }] }));
  await pg2.click('#bkYes');
  s = await state(pg2); const odd = s.profiles.find(p => p.stars === 7);
  ok(odd && odd.level >= 1 && odd.level <= 5 && odd.stats['fr-syllabes'].tot === 3 && !odd.stats.addition && odd.history.length === 0, 'données réparées, matière inconnue gardée');
  ok(JSON.stringify(odd.revoir) === '[{"t":"fr-montrer","w":"ma"},{"t":"addition","l":2,"n":5}]', 'erreurs à revoir nettoyées');
  ok(Object.keys(odd.suivi).join() === 't:ma,x2:addition' && odd.suivi['x2:addition'][1] < 99999, 'acquis nettoyés');
  ok(JSON.stringify(s.settings.motsLe) === '{"m:toujours":"2027-01-05"}', 'dates des mots nettoyées');
  ok(odd.look.h === 'long' && odd.look.c === 'marine' && JSON.stringify(odd.temps) === '{"addition":[4,7]}' && odd.suivi['t:ma'][2] === 9, 'portrait et temps nettoyés');
  ok(!odd.pin && JSON.stringify(odd.reglages) === '{"ecriture":"attache","types":{"addition":false},"mots":["chat"],"motsLe":{}}', 'code et réglages nettoyés');
  ok(!s.settings.ecriture, 'écriture inconnue ignorée');
  ok(JSON.stringify(s.settings.mots) === '["toujours","<b>"]', 'mots ajoutés importés et nettoyés');
  ok(s.profiles.length === 3 && s.profiles.some(p => p.name === 'Élodie' && p.stars === 3), 'profil absent du fichier inchangé');
  await pg2.click('#pclose');
  for (let i = 0; i < 3; i++) await pg2.click('.prof[data-p="' + i + '"]');
  ok(!(await pg2.evaluate(() => window.__xss)), 'prénom échappé');

  // refus, sans rien modifier
  await parent(pg2);
  const before = JSON.stringify(await state(pg2));
  ok(/Claude/.test(await choose(pg2, V1.replace('"format": 1', '"format": 2'))), 'format plus récent refusé');
  for (const bad of ['pas du json', '[]', '{"profiles":[]}']) ok(/pas une sauvegarde/.test(await choose(pg2, bad)), 'fichier refusé : ' + bad);
  ok(JSON.stringify(await state(pg2)) === before, 'un refus ne change rien');
  if (process.env.SHOTS) { await choose(pg2, V1); await pg2.locator('#bkBox').scrollIntoViewIfNeeded(); await pg2.screenshot({ path: 'backup.png' }); }
  ok(!errs.length, 'erreurs de page ' + errs);
  await b.close();
  console.log('backup: ' + (failed ? failed + ' échec(s)' : 'OK'));
  process.exit(failed ? 1 : 0);
})();
