// « Toucher et écouter », mots à ne pas confondre, missions rattrapage : joués dans l'interface.
const { chromium } = require('playwright');
const path = require('path');
const URL_APP = process.env.APP_URL || require('url').pathToFileURL(path.join(__dirname, '..', 'index.html')).href;
const SHOTS = process.env.SHOTS;
let failed = 0;
const ok = (c, m) => { if (!c) { failed++; console.error('FAIL ' + m); } };
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1180, height: 820 }, reducedMotion: 'reduce' });
  await ctx.addInitScript(() => {
    window.__said = [];
    window.SpeechSynthesisUtterance = function (t) { this.text = t; };
    Object.defineProperty(window, 'speechSynthesis', { value: { cancel() {}, getVoices: () => [], speak(u) { window.__said.push(u.text); } } });
    if (!localStorage.getItem('mathsNinja.v1')) localStorage.setItem('mathsNinja.v1', JSON.stringify({ profiles: [{ name: 'Paolo', level: 2, stars: 0, missions: 0, stats: {}, history: [] }, { name: 'Luca', level: 1, stars: 0, missions: 0, stats: {}, history: [] }], cur: 0, settings: { qcount: 5, sound: true, autoread: false, types: { compter: false, placer: false, lire: false, ecouter: false, mot: false, suite: false, avantapres: false, dizaines: false, soustraction: false, manque: false, decomposer: false, trois: false, egal: false, addposee: false, souposee: false, doubles: false, moities: false, comparer: false, enigme: false, dessin: false } } }));
  });
  const pg = await ctx.newPage(); pg.setDefaultTimeout(5000);
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.goto(URL_APP);
  const shot = async n => { if (SHOTS) { await pg.evaluate(() => document.fonts.ready); await pg.screenshot({ path: n + '.png', fullPage: true }); } };
  const said = () => pg.evaluate(() => window.__said.at(-1));
  const prof = () => pg.evaluate(() => JSON.parse(localStorage.getItem('mathsNinja.v1')).profiles[0]);
  const q = () => pg.evaluate(() => { const M = window.__mn.state(), x = M.qs[M.i]; return { type: x.type, ans: x.ans, key: x.key, blanks: x.blanks, vis: x.vis, opts: (x.choices || x.cards || []).map(c => c.v || c.w) }; });
  const text = s => pg.$eval(s, e => e.textContent);
  const type = async v => { for (const d of String(v)) await pg.click('.pad [data-d="' + d + '"]'); await pg.click('.okb'); };

  await pg.click('#freeBtn');
  // nombres : 100 cases, lues au toucher ; suggestion, sans blocage, avant de continuer
  await pg.click('#posterBtn');
  ok(await pg.$$eval('.pgrid.nums button', e => e.length === 100 && e[99].textContent === '100'), 'tableau 1 à 100');
  await pg.click('[data-x="46"]');
  ok(await said() === '47' && /quarante-sept/.test(await text('#pshow')) && /4 dizaines et 7 unités/.test(await text('#pshow')), '47 lu et expliqué');
  await shot('p-nombres');
  await pg.click('#pnext'); ok(/Touche d’abord/.test(await text('#pcount')), 'invite à toucher');
  await pg.click('#pnext'); ok(await pg.$('.pad'), 'un second appui passe'); await pg.click('#quit');

  // alphabet : 26 lettres, trois écritures, puis les mots, puis la mission
  await pg.click('[data-s="fr"]'); await pg.click('#posterBtn');
  ok(await pg.$$eval('.pgrid button', e => e.length === 26 && e.every(x => x.querySelector('.att') && x.querySelector('.book'))), 'alphabet en trois écritures');
  for (let i = 0; i < 26; i++) await pg.click('[data-x="' + i + '"]');
  ok((await pg.evaluate(() => window.__said.slice(-26))).every(t => t && !/\.$/.test(t)) && await said() === 'zède' && /tout écouté/.test(await text('#pcount')), 'lettres lues');
  await pg.click('[data-x="6"]'); await shot('p-alphabet');
  await pg.click('#pnext');
  const n = await pg.$$eval('.board .opt', e => e.length); ok(n === 33, 'mots à écouter');
  for (let i = 0; i < 5; i++) { await pg.click('[data-x="' + i + '"]'); ok(await said() === await text('[data-x="' + i + '"]'), 'mot lu au toucher'); }
  await shot('p-mots');
  ok((await prof()).stars === 0 && !Object.keys((await prof()).stats).length, 'écouter ne compte pas');
  await pg.click('#pnext'); ok(await pg.evaluate(() => window.__mn.state().qs.length) === 5, 'la mission suit'); await pg.click('#quit');

  // mots à ne pas confondre : p et q
  await pg.click('#focusBtn'); await shot('f-choix'); await pg.click('[data-f="pq"]');
  ok(await pg.$$eval('.board .opt', e => e.length) === 9, 'écoute limitée au groupe');
  await pg.click('#pnext'); await pg.click('#pnext');
  ok(await pg.evaluate(() => window.__mn.state().qs.map(x => x.type).join()) === [...Array(4).fill('fr-lettre'), ...Array(3).fill('fr-trouver'), ...Array(3).fill('fr-montrer')].join(), 'séance p et q');
  let x = await q();
  ok(x.key.includes(x.ans) && !(await text('.vis')).includes(x.ans + x.key.slice(1)) && !(await text('.qcard')).includes(x.key), 'lettre cachée');
  await shot('f-lettre');
  ok(await pg.evaluate(() => { const seen = new Set(); for (let i = 0; i < 200; i++) { const y = window.__mn.gen('fr-lettre', 1, i); seen.add(y.key); if (y.text.toLowerCase().split(/[^a-zà-ÿ]+/).includes(y.key)) return false; } return seen.size === 9; }), 'la consigne ne montre aucun des mots');
  const wrongWord = x.key;
  await pg.click('.opt[data-i="' + (x.ans === 'p' ? 1 : 0) + '"]'); // une erreur : la réponse est montrée
  ok(await text('[data-sign]') === x.ans, 'bonne lettre montrée');
  await pg.click('#go2');
  for (let i = 1; i < 10; i++) {
    x = await q(); ok(x.type === 'fr-lettre' || (x.opts.length === 9 && x.opts.includes(x.key)), 'cartes du groupe seulement');
    if (i === 4) await shot('f-trouver');
    if (x.type === 'fr-montrer') await pg.click('#pyes'); else await pg.click('.opt[data-i="' + x.opts.indexOf(x.ans) + '"]');
    await pg.click('#go2');
  }
  ok(JSON.stringify((await prof()).revoir) === JSON.stringify([{ t: 'fr-lettre', w: wrongWord }]), 'erreur gardée');
  ok(/1 question à revoir/.test(await text('.end')), 'rattrapage proposé à la fin'); await shot('f-fin');
  await pg.click('#home2'); await shot('f-accueil');

  // rattrapage : encore faux → reste ; juste du premier coup → effacé
  await pg.click('#fixBtn'); x = await q(); ok(x.key === wrongWord && await pg.evaluate(() => window.__mn.state().qs.length) === 1, 'même mot');
  await pg.click('.opt[data-i="' + (x.ans === 'p' ? 1 : 0) + '"]'); await pg.click('#go2');
  ok((await prof()).revoir.length === 1, 'toujours à revoir');
  await pg.click('#fix2'); x = await q(); await pg.click('.opt[data-i="' + x.opts.indexOf(x.ans) + '"]'); await pg.click('#go2');
  ok((await prof()).revoir.length === 0 && /Toutes les erreurs sont corrigées/.test(await text('.end')) && !(await pg.$('#fix2')) && !(await pg.$('#again2')), 'erreur corrigée');
  await pg.click('#home2'); ok(!(await pg.$('#fixBtn')), 'plus rien à revoir');
  // chaque groupe démarre
  for (const f of ['les', 'ous', 'un', 'il']) { await pg.click('#focusBtn'); await pg.click('[data-f="' + f + '"]'); await pg.click('#pnext'); await pg.click('#pnext'); ok(await pg.evaluate(() => { const Q = window.__mn.state().qs; return Q.length === 10 && Q.every((y, i) => !i || y.key !== Q[i - 1].key); }), 'séance ' + f); if (f === 'les') await shot('f-les'); await pg.click('#quit'); }

  // une carte mal lue revient comme mot à lire
  await pg.click('[data-only="fr-lire"]'); await pg.click('.opt.back'); const lu = await text('.bigword'); await pg.click('#pno'); await pg.click('#pyes'); await pg.click('#quit');
  ok(JSON.stringify((await prof()).revoir) === JSON.stringify([{ t: 'fr-montrer', w: lu }]), 'carte mal lue à revoir');

  // maths : la même question revient à l'identique, séparée du français, même après rechargement
  await pg.click('[data-s="maths"]'); ok(!(await pg.$('#fixBtn')), 'français et maths séparés');
  await pg.click('#go'); const m = await q(); const bad = m.blanks[0] === 1 ? 2 : 1;
  await type(bad); await pg.waitForTimeout(500); await type(m.blanks[0]);
  ok((await prof()).revoir.length === 2, 'juste au deuxième essai : à revoir');
  await pg.waitForTimeout(400); await pg.reload(); await pg.click('#freeBtn'); await pg.click('#fixBtn'); const r = await q();
  ok(r.vis === m.vis && r.key === m.key && r.type === m.type, 'même calcul');
  await type(r.blanks[0]); await pg.click('#go2');
  const p = await prof(); ok(p.revoir.length === 1 && p.revoir[0].w === lu && p.history.at(-1).r === 1, 'calcul corrigé, mot de français gardé');
  await pg.click('#home2'); await pg.click('.prof[data-p="1"]'); await pg.click('[data-s="fr"]'); ok(!(await pg.$('#fixBtn')), 'erreurs propres à chaque enfant');

  // téléphone : rien ne dépasse
  await pg.setViewportSize({ width: 375, height: 700 });
  for (const s of ['alphabet', 'nombres', 'mots']) { await pg.click('#posterBtn'); await pg.click('[data-o="' + s + '"]'); await pg.click('[data-x="20"]'); ok(await pg.evaluate(() => document.documentElement.scrollWidth) <= 375, 'téléphone ' + s); if (SHOTS) await pg.screenshot({ path: 'tel-' + s + '.png' }); await pg.click('#quit'); }
  ok(!errs.length, 'erreurs de page ' + errs);
  await b.close();
  console.log('révisions: ' + (failed ? failed + ' échec(s)' : 'OK'));
  process.exit(failed ? 1 : 0);
})();
