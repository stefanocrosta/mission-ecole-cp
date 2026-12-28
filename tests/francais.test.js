// Mots outils (trouver, lire, écrire) et explications pas à pas, joués dans l'interface.
const { chromium } = require('playwright');
const path = require('path');
const URL_APP = require('url').pathToFileURL(path.join(__dirname, '..', 'index.html')).href;
const SHOTS = process.env.SHOTS;
let failed = 0;
const ok = (c, m) => { if (!c) { failed++; console.error('FAIL ' + m); } };
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1180, height: 820 } });
  await ctx.addInitScript(() => {
    window.__said = [];
    window.SpeechSynthesisUtterance = function (t) { this.text = t; };
    Object.defineProperty(window, 'speechSynthesis', { value: { cancel() {}, getVoices: () => [['Eddy (français)', 'fr-FR'], ['Amélie', 'fr-CA'], ['Thomas', 'fr-FR'], ['Audrey (Enhanced)', 'fr-FR'], ['Samantha', 'en-US']].map(([name, lang]) => ({ name, lang, voiceURI: name })), speak: u => { window.__said.push(u.text); window.__voice = u.voice && u.voice.name; } } });
    if (!localStorage.getItem('mathsNinja.v1')) localStorage.setItem('mathsNinja.v1', JSON.stringify({ profiles: [{ name: 'Paolo', level: 2, stars: 10, missions: 1, stats: {}, history: [] }], cur: 0, settings: { qcount: 5, sound: true, autoread: false, types: {}, mots: ['toujours'] } }));
  });
  const pg = await ctx.newPage(); pg.setDefaultTimeout(5000);
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.goto(URL_APP);
  const shot = n => SHOTS && pg.screenshot({ path: n + '.png' });
  const q = () => pg.evaluate(() => { const M = window.__mn.state(), x = M.qs[M.i]; return { type: x.type, ans: x.ans, write: x.write }; });
  const prof = () => pg.evaluate(() => JSON.parse(localStorage.getItem('mathsNinja.v1')).profiles[0]);
  const fbText = () => pg.$eval('#fb', e => e.textContent);

  await pg.click('[data-s="fr"]');
  ok(await pg.$eval('#headTitle', e => e.textContent) === 'Mission français' && !(await pg.$('#sheetBtn')), 'accueil français');
  await shot('fr-home');

  // voix : la meilleure par défaut, ou celle choisie par le parent
  await pg.focus('#parentBtn'); await pg.keyboard.press('Enter'); await pg.click('#voiceTry');
  ok(await pg.evaluate(() => window.__voice) === 'Audrey (Enhanced)', 'meilleure voix par défaut');
  ok((await pg.$$eval('#voice option', e => e.map(x => x.value))).join() === ',Audrey (Enhanced),Thomas,Amélie,Eddy (français)', 'ordre des voix');
  await pg.selectOption('#voice', 'Thomas'); await pg.click('#voiceTry');
  ok(await pg.evaluate(() => window.__voice) === 'Thomas', 'voix choisie');
  await shot('parent'); await pg.click('#pclose');

  // a. trouver le mot entendu, même si la lecture automatique est coupée
  await pg.click('[data-only="fr-trouver"]'); await wait(400);
  const words = await pg.$$eval('.board .opt', e => e.map(x => x.textContent));
  ok(words.length === 34 && new Set(words).size === 34 && words.includes('il y a') && words.includes('toujours'), '33 mots de la classe + 1 ajouté');
  ok((await pg.evaluate(() => window.__said.join())).includes((await q()).ans), 'le mot est lu');
  ok(!(await pg.$eval('.qcard', e => e.textContent)).includes('Touche le mot :'), 'le mot n’est pas écrit dans la consigne');
  await shot('fr-trouver');
  const heard = [];
  for (let i = 0; i < 5; i++) {
    const x = await q(); heard.push(x.ans);
    if (i === 0) { // deux erreurs : la bonne carte est montrée
      for (const k of (await pg.$$eval('.board .opt', (e, w) => e.map((c, j) => c.textContent === w ? -1 : j).filter(j => j >= 0).slice(0, 2), x.ans))) await pg.click('.opt[data-i="' + k + '"]');
      ok(await pg.$eval('.opt.right', e => e.textContent) === x.ans && /en vert/.test(await fbText()), 'correction du mot');
    } else await pg.click('.board .opt >> text="' + x.ans + '"');
    await pg.click('#go2');
  }
  ok(new Set(heard).size === 5, 'pas deux fois le même mot');
  let p = await prof();
  ok(p.stars === 14 && p.stats['fr-trouver'].ok === 4 && p.history.at(-1).s === 'fr', 'étoiles et résultats du français');

  // b. cartes retournées ; « Nouvelle mission » garde le même exercice, « Accueil » change
  await pg.click('#home2'); await pg.click('[data-only="fr-lire"]');
  ok(await pg.$$eval('.opt.back', e => e.length === 34 && e.every(x => !x.textContent.trim())), 'cartes face cachée');
  await pg.click('.opt[data-i="3"]'); await wait(500);
  const w = await pg.$eval('.bigword', e => e.textContent);
  ok(w && await pg.$eval('.opt[data-i="3"]', e => e.textContent) === w, 'la carte se retourne');
  await pg.click('.opt[data-i="5"]', { force: true });
  ok(await pg.$$eval('.opt.flip', e => e.length) === 1, 'une seule carte à la fois');
  await shot('fr-lire');
  await pg.click('#pyes'); await pg.click('#go2');
  ok(await pg.$$eval('.opt.read', e => e.length) === 1, 'la carte lue reste visible');
  await pg.click('.opt[data-i="7"]'); await pg.click('#pno'); await pg.click('#pno');
  ok(/répète/.test(await fbText()) && await pg.$('#go2'), 'lecture refusée deux fois');
  await pg.click('#quit');

  // c. dictée : le mot n'apparaît qu'après « J'ai fini »
  await pg.click('[data-only="fr-ecrire"]'); await wait(400);
  const d = await q();
  ok(!(await pg.$('.bigword')), 'mot caché pendant la dictée');
  await shot('fr-ecrire');
  await pg.click('#fin');
  ok(await pg.$eval('.bigword', e => e.textContent) === d.write, 'mot montré après « J’ai fini »');
  await pg.click('#pno'); ok(/Recopie/.test(await fbText()), 'dictée refusée'); await pg.click('#quit');

  // mission mélangée : seulement du français
  await pg.click('#go');
  ok(await pg.evaluate(() => window.__mn.state().qs.every(x => x.type.startsWith('fr-'))), 'mission de français');
  await pg.click('#quit'); await pg.click('[data-s="maths"]'); await pg.click('#go');
  ok(await pg.evaluate(() => window.__mn.state().qs.every(x => !x.type.startsWith('fr-'))), 'mission de maths');
  await pg.click('#quit');

  // apprendre à calculer
  await pg.click('#learnBtn');
  const walk = async name => { let n = 1; await shot(name + '-1'); while (await pg.$('#lnext')) { await pg.click('#lnext'); n++; await shot(name + '-' + n); } return n; };
  ok(await walk('ligne') >= 2, 'leçon en ligne');
  await pg.click('[data-v="colonnes"]'); ok(await walk('colonnes') >= 4, 'leçon en colonnes');
  await pg.click('[data-v="−"]'); ok(await walk('moins') >= 4, 'soustraction en colonnes');
  await pg.click('#lmore'); ok(await pg.$('#lnext'), 'autre exemple');
  await pg.click('#lclose'); ok(!(await pg.$('#lessonModal.show')), 'leçon fermée');

  // pendant une question : l'aide utilise un autre calcul, l'explication après erreur utilise le vrai
  await pg.evaluate(() => { const s = JSON.parse(localStorage.getItem('mathsNinja.v1')); Object.keys(s.settings.types).forEach(k => s.settings.types[k] = k === 'addposee'); localStorage.setItem('mathsNinja.v1', JSON.stringify(s)); });
  await pg.reload(); await pg.click('#go');
  const c = await pg.evaluate(() => { const M = window.__mn.state(); return M.qs[0].calc.slice(0, 3); });
  const real = c[1] + ' ' + c[0] + ' ' + c[2];
  await pg.click('#explain');
  ok(!(await pg.$eval('#lessonPanel h2', e => e.textContent)).endsWith(': ' + real), 'l’aide ne donne pas la réponse');
  await pg.keyboard.press('5'); await pg.click('#lclose');
  ok(await pg.$eval('.blank.cur', e => e.textContent) === '', 'clavier ignoré derrière la leçon');
  await shot('addposee');
  const wrong = ((c[1] + c[2]) % 10 + 1) % 10;
  for (let i = 0; i < 2; i++) { await pg.click('.pad [data-d="' + wrong + '"]'); await pg.click('.okb'); await wait(500); }
  await pg.click('#why');
  ok((await pg.$eval('#lessonPanel h2', e => e.textContent)).endsWith(': ' + real), 'explication du vrai calcul');
  while (await pg.$('#lnext')) await pg.click('#lnext');
  await pg.click('#lok'); ok(await pg.$('#go2'), 'retour à la question');
  if (SHOTS) for (const [n, W, H] of [['tel', 390, 844], ['portrait', 820, 1180]]) {
    await pg.setViewportSize({ width: W, height: H }); await pg.click('#why'); await shot(n + '-lecon');
    ok(await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.getElementById('lessonPanel').scrollWidth <= document.getElementById('lessonPanel').clientWidth), 'largeur ' + n);
    await pg.click('#lclose'); await pg.click('#quit'); await pg.click('[data-s="fr"]'); await pg.click('[data-only="fr-trouver"]'); await shot(n + '-mots');
    await pg.click('#quit'); await pg.click('[data-s="maths"]'); await pg.click('#go');
    if (n === 'tel') { const k = await pg.evaluate(() => { const M = window.__mn.state(); return (M.qs[0].blanks[0] + 1) % 10; }); for (let i = 0; i < 2; i++) { await pg.click('.pad [data-d="' + k + '"]'); await pg.click('.okb'); await wait(500); } }
  }
  ok(!errs.length, 'erreurs de page ' + errs);
  await b.close();
  console.log('francais + leçons: ' + (failed ? failed + ' échec(s)' : 'OK'));
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
