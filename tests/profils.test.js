// Profils : code, suppression, réglages par enfant ; évolution du ninja.
const { chromium } = require('playwright');
const path = require('path');
const URL_APP = require('url').pathToFileURL(path.join(__dirname, '..', 'index.html')).href;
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
  ok(await text('.seg .on') === '5' && await pg.isChecked('[data-t="fr-ecrire"]') && await pg.inputValue('#mots') === 'toujours', 'réglages propres à chaque enfant');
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

  // évolution : chaque rang et chaque période change le ninja
  const look = sel => pg.$$eval(sel, e => e.map(x => x.innerHTML));
  await pg.click('#evoBtn');
  for (const id of ['#evoRanks', '#evoPer']) { const l = await look(id + ' .mascot'); ok(new Set(l).size === l.length && l.length >= 5, id + ' : chaque étape est différente'); }
  ok(await pg.$$eval('#evoRanks .now', e => e.length) === 1 && /Genin/.test(await text('#evoRanks .now')) && /Période 2/.test(await text('#evoPer .now')), 'étape actuelle');
  if (SHOTS) await pg.screenshot({ path: 'evolution.png', fullPage: true });
  await pg.click('#quit'); await pg.click('.prof[data-p="1"]'); await pg.click('#evoBtn'); ok(/4e dan/.test(await text('#evoRanks .now')), 'rang : ' + await text('#evoRanks .now')); if (SHOTS) await pg.screenshot({ path: 'evolution2.png', fullPage: true });
  await pg.setViewportSize({ width: 375, height: 700 }); ok(await pg.evaluate(() => document.documentElement.scrollWidth) <= 375, 'téléphone'); await pg.click('#quit'); ok(await pg.evaluate(() => document.documentElement.scrollWidth) <= 375, 'téléphone, accueil'); if (SHOTS) await pg.screenshot({ path: 'tel.png' });
  await pg.setViewportSize({ width: 1180, height: 820 });

  // nouveau rang en fin de mission : 147 + 5 étoiles
  await pg.click('.prof[data-p="0"]'); await parent(); await pg.click('[data-q="5"]'); await pg.click('#pclose');
  await pg.click('#freeBtn'); await pg.click('[data-s="fr"]'); await pg.click('[data-only="fr-montrer"]');
  for (let i = 0; i < 5; i++) { await pg.click('#pyes'); await pg.click('#go2'); }
  ok(/Chûnin/.test(await text('#newRank')) && /épaulières/.test(await text('#newRank')), 'nouvelle pièce annoncée'); if (SHOTS) await pg.screenshot({ path: 'rang.png' });
  ok(!errs.length, 'erreurs de page ' + errs);
  await b.close();
  console.log('profils et évolution: ' + (failed ? failed + ' échec(s)' : 'OK'));
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error('FAIL ' + e.message); process.exit(1); });
