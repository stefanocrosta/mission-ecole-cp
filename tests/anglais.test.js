// Anglais (CP et Petite Section) et mots de la classe : images, voix anglaise, réponse écrite pour le parent, rattrapage, mission du jour.
const path = require('path');
const { chromium } = require('playwright');
const URL_APP = process.env.APP_URL || 'file://' + path.resolve(__dirname, '..', 'index.html'), SHOTS = process.env.SHOTS;
let failed = 0; const ok = (c, what) => { if (!c) { failed++; console.error('FAIL', what); } };
const prof = (name, level) => ({ name, level, stars: 0, missions: 0, stats: {}, history: [] });
(async () => {
  const b = await chromium.launch();
  const open = async (p, noEn) => { const pg = await b.newPage({ viewport: { width: 375, height: 760 }, reducedMotion: 'reduce' }); pg.setDefaultTimeout(5000); pg.on('pageerror', e => ok(false, e.message));
    await pg.addInitScript(noEn => { window.__dit = []; const s = window.speechSynthesis; s.speak = u => { window.__dit.push([u.lang, u.text]); setTimeout(() => u.onend && u.onend(), 5); }; if (noEn) s.getVoices = () => [{ name: 'Marie', lang: 'fr-FR', voiceURI: 'm' }]; }, noEn);
    await pg.addInitScript(() => { Object.defineProperty(SpeechSynthesisUtterance.prototype, 'voice', { set() {}, get() { return null; } }); });
    if (!SHOTS) await pg.route(/^https:/, r => r.abort());
    await pg.goto(URL_APP); await pg.evaluate(p => localStorage.setItem('mathsNinja.v1', JSON.stringify({ profiles: [p], cur: 0, settings: { qcount: 5, sound: true, autoread: false, types: {} } })), p); await pg.waitForTimeout(100); await pg.reload(); return pg; };
  const st = pg => pg.evaluate(() => { const M = window.__mn.state(), q = M.qs[M.i]; return { i: M.i, lock: M.lock, res: M.res, type: q.type, key: q.key, ans: q.ans, tell: q.tell, choices: q.choices && q.choices.map(c => c.v), types: M.qs.map(x => x.type), steps: M.steps, fb: document.getElementById('fb') && document.getElementById('fb').textContent }; });
  const text = (pg, s) => pg.$eval(s, e => e.textContent), shot = (pg, n, f) => SHOTS && pg.screenshot({ path: `${SHOTS}/${n}.png`, fullPage: !!f });
  await Promise.all([
    (async () => { // contenu et générateurs
      const pg = await open(prof('Léa', 12));
      const bad = await pg.evaluate(async () => { const T = window.__mn, bad = [], fam = {};
        const W = T.THEMES.flatMap(x => x.words); if (T.THEMES.map(x => x.words.length).join() !== '14,30') bad.push('nombre de mots ' + T.THEMES.map(x => x.words.length));
        W.forEach(w => { if (!T.ART[w.a] && !T.IMG[w.a]) bad.push('image ' + w.a); fam[w.n] = w; }); if (new Set(W.map(w => w.n)).size !== W.length) bad.push('doublon');
        T.EN.forEach(x => { if (typeof x.pic === 'string' && x.pic[0] === '=' && !T.ART[x.pic.slice(1)] && !T.IMG[x.pic.slice(1)]) bad.push('image ' + x.en); }); if (new Set(T.EN.map(x => x.en)).size !== T.EN.length || T.EN.filter(x => x.ps).length !== 24) bad.push('mots anglais');
        for (const k in T.IMG) if (T.ART[k] || /<script|href="[^#]|<image/.test(T.IMG[k])) bad.push('photo ' + k);
        for (const k in T.IMG) { const im = new Image(); im.src = URL.createObjectURL(new Blob([T.IMG[k]], { type: 'image/svg+xml' })); try { await im.decode(); } catch (e) { bad.push('illisible ' + k); } }
        for (let n = 0; n < 300; n++) { const q = T.gen('ps-mot', 11 + n % 5, n + 1), st = new Set(q.choices.map(c => /<img/.test(c.h))); if (st.size > 1) bad.push('styles mélangés ' + q.key); }
        for (const h of Object.values(T.ART)) if (/undefined|NaN/.test(h)) bad.push('dessin');
        const seen = {};
        for (let s = 1; s <= 600; s++) { let q = T.gen('ps-mot', 12, s), a = q.ans; (seen.m = seen.m || new Set()).add(a);
          if (q.choices.length !== 3) bad.push('trois images : ' + a); q.choices.forEach(c => { if (c.v !== a && (fam[c.v].k !== fam[a].k || (fam[a].f && fam[c.v].f === fam[a].f))) bad.push(a + ' / ' + c.v); });
          q = T.gen('ps-dire', 12, s); seen.d = (seen.d || new Set()).add(q.key); if (q.tell.a !== q.key) bad.push('dire');
          q = T.gen('ps-en-mot', 12, s); seen.e = (seen.e || new Set()).add(q.key); if (q.choices.filter(c => c.v === q.ans).length !== 1 || q.choices.length < 3 || !q.speak.some(x => x.en === q.key)) bad.push('en ' + q.key);
          q = T.gen('ps-en-dire', 12, s); seen.f = (seen.f || new Set()).add(q.key);
          for (const t of ['en-image', 'en-mot', 'en-lire', 'en-dire']) { q = T.gen(t, 2, s); if (q.choices && (q.choices.length !== 4 || new Set(q.choices.map(c => c.v)).size !== 4 || !q.choices.some(c => c.v === q.ans))) bad.push(t + q.key); if (/listen/.test(t) && q.text.includes(q.key)) bad.push('réponse donnée'); } }
        const z = Object.values(seen).map(x => x.size).join(); if (z !== '44,44,17,18') bad.push('tous les mots : ' + z);
        if (T.gen('ps-en-dire', 12, 1).key === undefined) bad.push('clé'); return [...new Set(bad)].slice(0, 12); });
      ok(!bad.length, 'contenu ' + JSON.stringify(bad));
      // Petite Section : la réponse est écrite pour le parent, dite après
      await pg.click('#freeBtn'); await pg.click('[data-only="ps-dire"]'); let s = await st(pg); ok(await text(pg, '.tella') === s.tell.a && /Parent/.test(await text(pg, '.tell')), 'réponse écrite'); await shot(pg, 'ps-dire');
      await pg.click('#pno'); s = await st(pg); ok(s.lock && s.res[0] === false && /^Écoute\./.test(s.fb), 'pas encore : ' + s.fb); await pg.click('#quit');
      await pg.click('[data-only="ps-mot"]'); s = await st(pg); await shot(pg, 'ps-mot'); await pg.click(`.opt[data-i="${s.choices.indexOf(s.ans)}"]`); ok((await st(pg)).res[0] === true && await pg.isVisible('.cap'), 'image trouvée, mot écrit'); await shot(pg, 'ps-mot-apres'); await pg.click('#quit');
      await pg.click('[data-only="ps-en-mot"]'); s = await st(pg); await pg.waitForFunction(k => window.__dit.some(x => x[0] === 'en-GB' && x[1] === k) && window.__dit.some(x => x[0] === 'fr-FR'), s.key); await shot(pg, 'ps-en-mot'); await pg.click('#quit');
      await pg.click('[data-only="ps-en-dire"]'); ok((await text(pg, '.tella')).length > 1, 'réponse anglaise écrite'); await shot(pg, 'ps-en-dire'); await pg.click('#quit');
      await pg.click('#posterBtn'); for (const o of ['prehistoire', 'vetements', 'couleurs', 'ps-anglais']) { await pg.click(`[data-o="${o}"]`); await pg.click('.pix [data-x="1"]'); ok(await pg.evaluate(() => document.documentElement.scrollWidth) <= 375, 'largeur ' + o); await shot(pg, 'affiche-' + o, true); }
      ok(await pg.evaluate(() => window.__dit.some(x => x[1] === 'le mammouth') && window.__dit.some(x => x[0] === 'en-GB' && x[1] === 'dog')), 'affiches dites');
      await pg.click('[data-o="vetements"]'); ok((await pg.$$eval('.pix h3', e => e.map(x => x.textContent))).join() === 'Noms,Verbes,Adjectifs', 'noms, verbes, adjectifs'); ok(/LA CHEMISE DE NUIT/.test(await text(pg, '.pix')), 'chemise de nuit');
      await pg.click('#pnext'); if (await pg.$('#pnext')) await pg.click('#pnext'); ok(await pg.evaluate(() => { const w = window.__mn.THEMES[1].words.map(x => x.n), Q = window.__mn.state().qs; return Q.length === 5 && Q.every(q => w.includes(q.key)); }), 'séance sur un thème'); await pg.close();
const p1 = await open(prof('Léa', 11)); await p1.click('#day'); s = await st(p1); ok(s.types.length === 5 && s.types.some(x => /^ps-(mot|dire)$/.test(x)) && s.types.some(x => /^ps-en-/.test(x)), 'dès la période 1 ' + s.types);
      ok(await p1.evaluate(() => [1, 2, 3, 4, 5, 6, 7, 8].every(i => ['ps-mot', 'ps-en-mot'].every(t => window.__mn.gen(t, 11, i).choices.length === 2))), 'deux images en période 1'); await p1.close();
    })(),
    (async () => { // CP
      const pg = await open(prof('Tom', 2), true); await pg.click('#freeBtn'); await pg.click('[data-s="en"]'); await shot(pg, 'en-accueil', true);
      await pg.click('[data-only="en-image"]'); let s = await st(pg); ok((await text(pg, '.note')).includes(s.key), 'sans voix anglaise : mot à lire par un parent'); await shot(pg, 'en-image');
      const no = s.choices.findIndex(c => c !== s.ans); await pg.click(`.opt[data-i="${no}"]`); ok(!(await st(pg)).lock, 'deuxième essai'); await pg.click(`.opt[data-i="${s.choices.indexOf(s.ans)}"]`);
      let p = await pg.evaluate(() => window.__mn.save()); ok(p.revoir.length === 1 && p.revoir[0].w === s.key && !Object.keys(p.suivi || {}).length, 'à revoir ' + JSON.stringify(p.revoir)); await pg.click('#quit');
      ok(await pg.$('#fixBtn'), 'rattrapage'); await pg.click('[data-s="maths"]'); ok(!(await pg.$('#fixBtn')), 'séparé des maths'); await pg.click('[data-s="en"]'); await pg.click('#fixBtn'); ok((await st(pg)).key === s.key, 'même mot'); await pg.click('#quit');
      await pg.click('[data-only="en-dire"]'); ok(!(await pg.$('.tella')), 'réponse cachée au CP'); await pg.click('#fin'); ok(await pg.$('.tella'), 'puis montrée'); await shot(pg, 'en-dire'); await pg.click('#pno'); ok((await st(pg)).res[0] === false, 'pas encore'); await pg.click('#quit');
      for (const t of ['en-mot', 'en-lire']) { await pg.click(`[data-only="${t}"]`); s = await st(pg); await shot(pg, t); ok(await pg.evaluate(() => document.documentElement.scrollWidth) <= 375, 'largeur ' + t); await pg.click(`.opt[data-i="${s.choices.indexOf(s.ans)}"]`); ok((await st(pg)).res[0] === true, t); await pg.click('#quit'); }
      await pg.click('#go'); for (let i = 0; i < 5; i++) { s = await st(pg); if (s.tell) { await pg.click('#fin'); await pg.click('#pyes'); } else await pg.click(`.opt[data-i="${s.choices.indexOf(s.ans)}"]`); await pg.click('#go2'); }
      p = await pg.evaluate(() => window.__mn.save()); ok(p.history[0].s === 'en' && p.stars === 7, 'mission d’anglais'); await pg.click('#home2'); await pg.click('#posterBtn'); ok(await pg.$$eval('.pix button', e => e.length) === 56, 'affiche'); await shot(pg, 'affiche-anglais', true); await pg.click('#quit');
      // mission du jour : deux questions, après avoir touché et écouté les mots
      await pg.click('#day'); const d = await pg.evaluate(() => { const M = window.__mn.state(), f = (M.fix || []).length, Q = M.qs.slice(f), i = f + Q.findIndex(q => /^en-/.test(q.type)), w = M.before[i], wk = window.__mn.enWeek().concat(window.__mn.enWeek(1)).map(x => x.en); return { n: M.qs.length, en: Q.filter(q => /^en-/.test(q.type)).length, id: w && w.id, all: Q.filter(q => /^en-/.test(q.type)).every(q => w.words.includes(q.key) && wk.includes(q.key)), step: M.steps[i] }; });
      ok(d.n === 15 && d.en === 2 && d.id === 'anglais' && d.all && /anglais/.test(d.step), 'mission du jour ' + JSON.stringify(d)); await pg.click('#quit');
      await pg.focus('#parentBtn'); await pg.keyboard.press('Enter'); ok(/pas de voix anglaise/.test(await text(pg, '#parentPanel')), 'voix absente signalée');
      for (const t of ['en-image', 'en-mot', 'en-lire', 'en-dire']) await pg.uncheck(`[data-t="${t}"]`); await pg.click('#pclose'); await pg.click('#day'); ok(!(await pg.evaluate(() => window.__mn.state().qs.some(q => /^en-/.test(q.type)))) && await pg.evaluate(() => window.__mn.state().qs.length) === 15, 'anglais décoché'); await pg.close();
    })()
  ]);
  await b.close(); console.log('anglais: ' + (failed ? failed + ' échec(s)' : 'OK')); process.exit(failed ? 1 : 0);
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
