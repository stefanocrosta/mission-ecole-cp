// Mission du jour : enchaînement, épuisement des mots, acquis sur plusieurs jours, rangs sans fin.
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
    window.__said = []; window.SpeechSynthesisUtterance = function (t) { this.text = t; };
    Object.defineProperty(window, 'speechSynthesis', { value: { cancel() {}, getVoices: () => [], speak(u) { window.__said.push(u.text); window.__u = u; } } });
    if (!localStorage.getItem('mathsNinja.v1')) localStorage.setItem('mathsNinja.v1', JSON.stringify({ profiles: [{ name: 'Paolo', level: 2, stars: 93, missions: 10, stats: {}, history: [] }], cur: 0, settings: { qcount: 10, sound: true, autoread: false, types: {} } }));
    const el = s => document.querySelector(s), all = s => [...document.querySelectorAll(s)];
    // répond à la question affichée ; faux : se trompe jusqu'au bout
    window.__play = good => {
      const M = window.__mn.state(), q = M.qs[M.i];
      if (q.choices) { const at = v => q.choices.findIndex(c => (c.v === q.ans) === v); if (good) all('.opt')[at(true)].click(); else q.choices.forEach((c, i) => { if (c.v !== q.ans && !M.lock) all('.opt')[i].click(); }); }
      else if (q.set) for (let k = 0; k < (good ? 1 : 2); k++) { el('[data-h="' + (good ? q.set : q.set % 12 + 1) + '"]').click(); el('#hok').click(); }
      else if (q.order) { if (good) q.order.forEach((_, i) => el('[data-k="' + i + '"]').click()); else for (let k = 0; k < 2; k++) el('[data-k="' + (q.order.length - 1) + '"]').click(); }
      else if (q.tell) { el('#fin').click(); el(good ? '#pyes' : '#pno').click(); }
      else if (q.write) { el('#fin').click(); el(good ? '#pyes' : '#pno').click(); }
      else if (q.show) { if (good) el('#pyes').click(); else { el('#pno').click(); el('#pno').click(); } }
      else if (q.draw) { el('#fin').click(); el('#pyes').click(); }
      else if (q.split) { if (!good) for (const v of [1, 1, 1]) { el('.pad [data-d="' + v + '"]').click(); el('.okb').click(); } else for (let k = 1; k <= q.split.goal; k++) [k, q.split.n - k].forEach(v => { String(v).split('').forEach(d => el('.pad [data-d="' + d + '"]').click()); el('.okb').click(); }); }
      else if (q.place && !good) { el('#pok').click(); el('#pok').click(); }
      else if (q.blanks && !good) for (let k = 0; k < 2; k++) { String(q.blanks[0] === 1 ? 2 : 1).split('').forEach(d => el('.pad [data-d="' + d + '"]').click()); el('.okb').click(); }
      else if (q.place) { const c = all('.pgrid20 .cell'); for (let i = q.place.pre; i < q.place.n; i++) c[i].click(); el('#pok').click(); }
      else q.blanks.forEach(v => { String(v).split('').forEach(d => el('.pad [data-d="' + d + '"]').click()); el('.okb').click(); });
      return { type: q.type, key: q.key, level: q.level };
    };
    window.__warm = () => { const w = all('.board [data-x]').map(x => x.textContent); if (el('#pnext')) { el('#pnext').click(); if (el('#pnext')) el('#pnext').click(); } return w; };
    window.__round = () => { const words = [], qs = [], steps = []; while (window.__mn.state()) { if (el('#pnext')) { words.push(...window.__warm()); continue; } steps.push(el('.step').textContent); qs.push(window.__play(true)); el('#go2').click(); } return { words, qs, steps }; };
  });
  const pg = await ctx.newPage(); pg.setDefaultTimeout(5000);
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.goto(URL_APP);
  const shot = async n => { if (SHOTS) { await pg.evaluate(() => document.fonts.ready); await pg.screenshot({ path: n + '.png', fullPage: true }); } };
  const text = s => pg.$eval(s, e => e.textContent);
  const prof = () => pg.evaluate(() => JSON.parse(localStorage.getItem('mathsNinja.v1')).profiles[0]);
  const nextDay = async n => { await pg.waitForTimeout(400); /* enregistrement en attente */ await pg.evaluate(n => { const s = JSON.parse(localStorage.getItem('mathsNinja.v1')); Object.values(s.profiles[0].suivi).forEach(x => x[1] -= n); localStorage.setItem('mathsNinja.v1', JSON.stringify(s)); }, n); await pg.waitForTimeout(400); await pg.reload(); };

  // accueil : la mission du jour d'abord, les exercices libres repliés
  ok(await pg.$('#day') && !(await pg.$('#go')) && /0 sur 33/.test(await text('.prog2')), 'accueil');
  await shot('j-accueil');
  await pg.click('#freeBtn'); ok(await pg.$('#go') && await pg.$('[data-s="fr"]'), 'exercices libres'); await shot('j-libre'); await pg.click('#freeBtn'); ok(!(await pg.$('#go')), 'repliés');

  // première mission : nouveaux mots écoutés, puis reconnus ; calcul ensuite
  await pg.click('#day'); await shot('j-ecoute');
  await pg.evaluate(() => window.__warm()); await shot('j-question');
  const first = await pg.evaluate(() => { const M = window.__mn.state(); return { types: M.qs.map(q => q.type), steps: M.steps, lv: M.qs.filter(q => q.level).map(q => q.level) }; });
  ok(first.types.length === 15 && first.types.slice(0, 6).every(t => t === 'fr-trouver') && first.types.slice(6, 8).every(t => t.startsWith('en-')) && first.types.slice(8).every(t => !/^(fr|en)-/.test(t)), 'première mission ' + first.types);
  ok(first.steps[0] === 'Étape 1 sur 4 : mots outils' && first.steps[7] === 'Étape 2 sur 4 : anglais' && first.steps[8] === 'Étape 3 sur 4 : le temps' && first.steps[14] === 'Étape 4 sur 4 : calcul', 'étapes');
  ok(first.types.some(t => ['addition', 'soustraction', 'manque'].includes(t)) && first.lv.includes(1) && first.lv.filter(l => l === 2).length >= 5 && Math.max(...first.lv) === 2, 'période en cours surtout, un peu de la précédente');
  // une erreur : phrase dite, question à revoir dans la mission suivante
  const bad = await pg.evaluate(() => window.__play(false)); await pg.waitForTimeout(50);
  ok(await pg.evaluate(() => window.__mn.phrases.missed.includes(window.__said.at(-1))), 'phrase après une erreur');
  await pg.click('#go2'); await pg.evaluate(() => { while (window.__mn.state()) { if (document.querySelector('#pnext')) { window.__numbers = !!document.querySelector('.pgrid.nums'); window.__warm(); continue; } window.__play(true); document.querySelector('#go2').click(); } });
  ok(await pg.evaluate(() => window.__numbers), 'tableau des nombres avant le calcul, à la première mission du jour');
  ok(/Mission du jour terminée/.test(await text('.end')) && await text('#again2') === 'Encore une !' && !(await pg.$('#fix2')), 'fin'); await shot('j-fin');
  await pg.click('#again2'); let r = await pg.evaluate(() => window.__round());
  ok(r.qs[0].key === bad.key && r.qs[0].type === bad.type && /à revoir/.test(r.steps[0]), 'l’erreur revient en premier');
  ok((await prof()).revoir.length === 0 && (await prof()).suivi['t:' + bad.key][0] === 0, 'corrigée, mais pas encore acquise');
  await pg.click('#home2'); ok(/Encore une mission/.test(await text('#day')) && /2 missions faites/.test(await text('#day')), 'compte du jour');

  // encore et encore : tous les mots sont vus, lus et écrits
  let n = 2; const seen = { t: new Set(), l: new Set(), e: new Set() };
  for (; n < 30; n++) { await pg.click('#day'); r = await pg.evaluate(() => window.__round()); ok(r.qs.length === 15 && r.qs.filter(q => q.type === 'fr-ecrire').length <= 3, 'mission ' + n); await pg.click('#home2');
    const s = (await prof()).suivi; Object.keys(s).forEach(k => seen[k[0]] && seen[k[0]].add(k.slice(2))); if (seen.e.size === 32) break; }
  ok(seen.t.size === 33 && seen.l.size === 32 && seen.e.size === 32, 'tous les mots travaillés en ' + n + ' missions'); console.log('mots épuisés en', n + 1, 'missions');
  await pg.click('#day'); r = await pg.evaluate(() => window.__round()); ok(r.qs.length === 15 && !r.words.length && r.qs.slice(0, 6).every(q => q.type.startsWith('fr-')), 'on peut continuer'); await pg.click('#home2');
  ok(/0 sur 33/.test(await text('.prog2')), 'rien n’est maîtrisé en un seul jour');

  // jours suivants : les mots reviennent, et sont maîtrisés au troisième jour réussi
  await nextDay(1); await pg.click('#day'); r = await pg.evaluate(() => window.__round()); const w = r.qs.find(q => q.type === 'fr-trouver').key;
  ok((await prof()).suivi['t:' + w][0] === 2 || w === bad.key, 'deuxième jour'); await pg.click('#home2');
  for (let d = 0; d < 8; d++) { for (let k = 0; k < 6; k++) { await pg.click('#day'); await pg.evaluate(() => window.__round()); await pg.click('#home2'); } await nextDay(3); }
  const m = Number(/Mots maîtrisés : (\d+) sur 33/.exec(await text('.prog2'))[1]); ok(m > 20, 'mots maîtrisés : ' + m); await shot('j-apres');
  await pg.focus('#parentBtn'); await pg.keyboard.press('Enter'); ok(/Mots écrits/.test(await text('#parentPanel')), 'acquis dans l’espace parent');

  // journal : mots de départ, acquis datés, changement de période ; nouveaux mots datés et proposés en premier
  ok((await prof()).journal.length > 20 && /33 premiers mots outils/.test(await text('#journal')) && /Mots reconnus/.test(await text('#journal')) && /Calculs maîtrisés, période 2/i.test(await text('#journal')), 'journal');
  await pg.fill('#mots', 'toujours, parce que'); await pg.dispatchEvent('#mots', 'change'); await pg.click('#pclose');
  await pg.click('#day'); r = await pg.evaluate(() => window.__round()); ok(['toujours', 'parce que'].every(x => r.words.includes(x)), 'nouveaux mots proposés aussitôt : ' + r.words); await pg.click('#home2');
  await pg.focus('#parentBtn'); await pg.keyboard.press('Enter'); ok(/Nouveaux mots : toujours, parce que/.test(await text('#journal')), 'date des nouveaux mots');
  if (SHOTS) { await pg.locator('text=Ce qui est acquis').scrollIntoViewIfNeeded(); await pg.screenshot({ path: 'j-parent.png' }); }
  // période suivante : jamais avant que tout soit maîtrisé
  const sugg = (date, boxes) => pg.evaluate(([date, boxes]) => { const D = Date, p = JSON.parse(localStorage.getItem('mathsNinja.v1')); const st = window.__mn; const s = st.save(); s.level = 2; s.suivi = {}; Object.keys(st.TYPES).filter(k => !st.TYPES[k].subj && !st.TYPES[k].print && st.TYPES[k].min <= 2).forEach((k, i) => s.suivi['x2:' + k] = [i ? 3 : boxes, 1]); window.Date = class extends D { constructor(...a) { super(...(a.length ? a : [date])); } }; const r = st.suggestUp(); window.Date = D; Object.assign(s, { suivi: p.profiles[0].suivi }); return r; }, [date, boxes]);
  ok(!(await sugg('2026-12-28T12:00', 3)), 'pas de période 3 en décembre'); ok(!(await sugg('2027-01-15T12:00', 2)), 'pas si un calcul n’est pas maîtrisé'); ok(await sugg('2027-01-15T12:00', 3), 'proposée en janvier si tout est maîtrisé');
  await pg.click('#pclose');

  // plusieurs erreurs : petite pause avec les mots ou les nombres concernés, puis la mission reprend au même endroit
  await pg.click('#day');
  const rc = await pg.evaluate(() => { const el = s => document.querySelector(s), out = []; let last = [];
    while (window.__mn.state()) { if (el('#pnext')) { const M = window.__mn.state(); out.push({ i: M.i, t: el('.step').textContent, words: [...document.querySelectorAll('.board [data-x]')].map(x => x.textContent), marks: [...document.querySelectorAll('.mark')].length, last: last.slice() }); window.__warm(); if (window.__mn.state().i !== M.i || el('#pnext')) out.push('bloqué'); continue; }
      const p = window.__play(false); last.push(p.key); el('#go2').click(); } return out; });
  const fr = rc.filter(x => /réécoute/.test(x.t)), ma = rc.filter(x => /Petite pause : touche/.test(x.t));
  ok(fr.length && fr[0].i === 2 && fr[0].last.every(k => fr[0].words.includes(k)) && fr[0].words.length <= 8, 'pause sur les mots ratés ' + JSON.stringify(fr[0])); ok(ma.length && ma.some(x => x.marks), 'pause sur les nombres'); ok(!rc.includes('bloqué'), 'reprise');
  await pg.click('#home2'); await pg.click('#day'); await pg.evaluate(() => { const el = s => document.querySelector(s); while (!(el('#pnext') && el('.mark'))) { if (el('#pnext')) window.__warm(); else { window.__play(false); el('#go2').click(); } } }); await shot('j-pause'); await pg.click('#quit');

  // deux secondes au moins, et jamais avant la fin de la phrase
  await pg.click('#day'); await pg.evaluate(() => { while (document.querySelector('#pnext')) window.__warm(); window.__play(true); });
  await pg.waitForTimeout(2500); ok(await pg.evaluate(() => window.__mn.state().i) === 0, 'attend la fin de la phrase');
  await pg.evaluate(() => window.__u.onend()); ok(await pg.evaluate(() => window.__mn.state().i) === 1, 'puis passe à la suite');
  await pg.evaluate(() => { window.__play(true); window.__u.onend(); }); await pg.waitForTimeout(1500); ok(await pg.evaluate(() => window.__mn.state().i) === 1, 'deux secondes pleines');
  await pg.waitForTimeout(800); ok(await pg.evaluate(() => window.__mn.state().i) === 2, 'puis suite');
  await pg.click('#quit');

  // seulement du français ou seulement des maths
  for (const fr of [true, false]) { await pg.evaluate(fr => { const s = JSON.parse(localStorage.getItem('mathsNinja.v1')); Object.keys(s.settings.types).forEach(k => s.settings.types[k] = k.startsWith('fr-') === fr); localStorage.setItem('mathsNinja.v1', JSON.stringify(s)); }, fr); await pg.waitForTimeout(400); await pg.reload(); await pg.click('#day'); r = await pg.evaluate(() => window.__round()); ok(r.qs.length >= 12 && r.qs.every(q => q.type.startsWith('fr-') === fr), 'une seule matière ' + r.qs.length); }
  await pg.click('#home2'); await pg.setViewportSize({ width: 375, height: 700 }); ok(await pg.evaluate(() => document.documentElement.scrollWidth) <= 375, 'téléphone');
  ok(!errs.length, 'erreurs de page ' + errs);
  await b.close();
  console.log('mission du jour: ' + (failed ? failed + ' échec(s)' : 'OK'));
  process.exit(failed ? 1 : 0);
})();
