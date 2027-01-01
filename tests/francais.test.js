// Mots outils (trouver, lire, écrire) et explications pas à pas, joués dans l'interface.
const { chromium } = require('playwright');
const path = require('path');
const URL_APP = process.env.APP_URL || require('url').pathToFileURL(path.join(__dirname, '..', 'index.html')).href;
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

  await pg.click('#freeBtn'); await pg.click('[data-s="fr"]');
  ok(await pg.$eval('#headTitle', e => e.textContent) === 'Mission École CP · Période 2 · Exercices libres · Français' && !(await pg.$('#sheetBtn')), 'accueil français');
  { // titre et nom de l'exercice, pour les parents
    const head = async want => { const t = await pg.$eval('#headTitle small', e => e.textContent); ok(t === want, 'titre : ' + t); };
    const named = async () => ok(await pg.evaluate(() => { const M = window.__mn.state(); return document.querySelector('.step').textContent.includes(window.__mn.TYPES[M.qs[M.i].type].label); }), 'nom de l’exercice');
    await pg.click('[data-only="fr-montrer"]'); await head('CP · Période 2 · Exercices libres · Français'); await named(); await pg.click('#quit');
    await pg.click('#freeBtn'); await head('CP · Période 2'); await pg.click('#posterBtn'); await head('CP · Période 2 · Toucher et écouter'); await pg.click('#quit');
    await pg.click('#day'); await head('CP · Période 2 · Mission du jour'); await pg.click('#quit'); await pg.click('#freeBtn');
  }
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
  ok(!(await pg.$('.board .att')), 'script par défaut');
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
  ok((await pg.$$eval('.bigword', e => e.map(x => x.textContent + x.classList.contains('att')))).join() === d.write + 'false,' + d.write + 'true', 'mot montré en script et en attaché après « J’ai fini »');
  await shot('fr-corrige');
  await pg.click('#pno'); ok(/Recopie/.test(await fbText()), 'dictée refusée'); await pg.click('#quit');

  // écriture attachée : cartes seulement, selon le réglage du parent
  const setStyle = async e => { await pg.focus('#parentBtn'); await pg.keyboard.press('Enter'); await pg.click('[data-e="' + e + '"]'); await pg.click('#pclose'); };
  await setStyle('attache'); await pg.click('[data-only="fr-trouver"]');
  ok(await pg.$$eval('.board .opt', e => e.length === 34 && e.every(x => x.classList.contains('att'))), 'cartes en attaché');
  ok(!(await pg.$('.qcard .att')), 'consigne jamais en attaché');
  await pg.evaluate(() => document.fonts.ready); await wait(300); await shot('fr-attache'); await pg.click('#quit');
  await pg.click('[data-only="fr-lire"]'); await pg.click('.opt[data-i="2"]');
  ok(await pg.$('.bigword.att') && await pg.$('.opt.flip.att'), 'carte retournée en attaché'); await pg.click('#quit');
  await setStyle('mixte'); await pg.click('[data-only="fr-trouver"]');
  const n = await pg.$$eval('.board .att', e => e.length); ok(n > 3 && n < 31, 'styles mélangés : ' + n); await pg.click('#quit');

  // fiche d'écriture
  await pg.click('#writeBtn');
  const sheet = () => pg.$$eval('#printzone .wline', e => e.map(x => x.querySelector('text').textContent));
  const s1 = await sheet(); ok(s1.length === 7 && await pg.$$eval('#printzone .wline svg', e => e.length) === 14, 'fiche : 7 mots, modèle + ligne vide');
  ok(await pg.evaluate(() => [...document.querySelectorAll('#printzone svg')].every(v => { const t = [...v.querySelectorAll('text')].map(x => x.getBBox()); return t.every((b, i) => b.x + b.width <= (t[i + 1] ? t[i + 1].x : 188)); })), 'fiche : mots sans chevauchement');
  await pg.click('#regen'); ok((await sheet()).join() !== s1.join(), 'autres mots');
  if (SHOTS) await pg.pdf({ path: 'ecriture.pdf', preferCSSPageSize: true, printBackground: true });
  await pg.selectOption('#swords', '999'); ok((await sheet()).length === 34, 'tous les mots');
  if (SHOTS) await pg.pdf({ path: 'ecriture-tous.pdf', preferCSSPageSize: true, printBackground: true });
  await pg.click('#back');

  // « ma. » serait lu « mardi » : aucun point après le mot, pour tous les mots
  const bad = await pg.evaluate(() => { const r = [], seen = new Set(); for (let i = 0; i < 200; i++) for (const t of ['fr-trouver', 'fr-ecrire']) { const x = window.__mn.gen(t, 1, i); seen.add(x.key); if (!x.speak.endsWith(' : ' + x.key)) r.push(x.speak); } if (!seen.has('ma')) r.push('« ma » jamais tiré'); return r; });
  ok(!bad.length, 'pas de point après le mot lu : ' + bad[0]);

  // lire le mot montré : une seule carte entourée, le mot n'est pas dit
  await pg.click('[data-only="fr-montrer"]');
  const sh = () => pg.evaluate(() => { const M = window.__mn.state(); return M.qs[M.i].show; });
  await pg.evaluate(() => { window.__said = []; });
  ok(await pg.$$eval('.board .opt', e => e.length) === 34 && (await pg.$$eval('.opt.show', e => e.map(x => x.textContent))).join() === await sh(), 'un seul mot entouré');
  await pg.click('#speak'); ok((await pg.evaluate(() => window.__said.join())) === 'Lis à voix haute le mot entouré en orange.', 'le mot montré n’est pas dit');
  await wait(400); await shot('fr-montrer');
  await pg.click('#pno'); await pg.click('#pno');
  ok((await pg.evaluate(() => window.__said.at(-1))) === 'Pas encore. Écoute : ' + await sh() && await pg.$('#go2'), 'mot dit après deux erreurs');
  await pg.click('#go2'); await pg.click('#pno'); await wait(60); ok(await pg.evaluate(() => window.__mn.phrases.retry.includes(window.__said.at(-1))), 'encouragement dit'); await pg.click('#pyes'); ok((await fbText()).startsWith(await pg.evaluate(() => window.__said.at(-1))), 'félicitation dite');  await pg.click('#quit');

  // entraînement complet : 3 questions de chaque exercice, dans l'ordre, puis fin
  await shot('fr-home2'); await pg.click('#fullBtn'); await pg.click('#pnext'); await pg.click('#pnext');
  ok(await pg.evaluate(() => window.__mn.state().qs.map(x => x.type).join()) === ['fr-trouver', 'fr-montrer', 'fr-lire', 'fr-ecrire'].flatMap(t => [t, t, t]).join(), 'complet : 4 x 3');
  for (let i = 0; i < 12; i++) {
    const x = await q();
    ok((await pg.$eval('.step', e => e.textContent)).startsWith('Exercice ' + (Math.floor(i / 3) + 1) + ' sur 4'), 'étape ' + i);
    if (i === 3) await shot('fr-complet');
    if (x.type === 'fr-trouver') await pg.click('.board .opt >> text="' + x.ans + '"');
    else { if (x.type === 'fr-lire') await pg.click('.opt.back'); if (x.type === 'fr-ecrire') await pg.click('#fin'); await pg.click('#pyes'); }
    await pg.click('#go2');
  }
  ok(/12 bonnes réponses sur 12/.test(await pg.$eval('.end', e => e.textContent)), 'complet terminé');
  await pg.click('#again2'); ok(await pg.$('.step') && await pg.evaluate(() => window.__mn.state().qs.length) === 12, 'on peut recommencer le complet'); await pg.click('#quit');

  // un ninja différent par prénom
  ok(await pg.evaluate(() => { const n = window.__mn.ninjas(); return n.length >= 24 && n.every(x => !/undefined|NaN/.test(x[1])) && new Set(n.map(x => x[1].replace(/#\w{6}/g, ''))).size === n.length && new Set(n.map(x => x[0])).size === n.length; }), 'silhouettes différentes');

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
  await pg.waitForTimeout(400); await pg.reload(); await pg.click('#freeBtn'); await pg.click('#go');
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
