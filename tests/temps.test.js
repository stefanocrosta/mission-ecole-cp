// Le temps (CP) : horloge, jours, mois, saisons. Réponses recalculées ici, écrans, rattrapage, mission du jour, sans effet sur les acquis.
const path = require('path');
const { chromium } = require('playwright');
const URL_APP = process.env.APP_URL || 'file://' + path.resolve(__dirname, '..', 'index.html');
let failed = 0; const ok = (c, what) => { if (!c) { failed++; console.error('FAIL', what); } };
(async () => {
  const b = await chromium.launch();
  const open = async (level, x) => {
    const pg = await b.newPage({ viewport: { width: 390, height: 800 }, reducedMotion: 'reduce' }); pg.setDefaultTimeout(5000); pg.on('pageerror', e => ok(false, 'erreur : ' + e.message)); await pg.route(/^https:/, r => r.abort());
    await pg.addInitScript(p => { if (!localStorage['mathsNinja.v1']) localStorage['mathsNinja.v1'] = JSON.stringify({ subject: 'tps', profiles: [p], cur: 0, settings: { qcount: 5, sound: false, autoread: false, types: {} } }); }, { name: 'Tom', level, stars: 0, missions: 0, stats: {}, history: [], updated: 1, ...x });
    await pg.goto(URL_APP); return pg;
  };
  const st = pg => pg.evaluate(() => { const M = window.__mn.state(), q = M && M.qs[M.i]; return q && { i: M.i, n: M.qs.length, type: q.type, key: q.key, ans: q.ans, set: q.set, order: q.order && q.order.length, choices: q.choices && q.choices.map(c => c.v), res: M.res, tries: M.tries, text: q.text }; });
  const answer = async (pg, good) => { const s = await st(pg);
    if (s.set) { const h = good ? s.set : s.set % 12 + 1; for (let i = 0; i < (good ? 1 : 2); i++) { await pg.click(`[data-h="${h}"]`); await pg.click('#hok'); } return; }
    if (s.order) { if (good) for (let i = 0; i < s.order; i++) await pg.click(`[data-k="${i}"]`); else for (let i = 0; i < 2; i++) await pg.click(`[data-k="${s.order - 1}"]`); return; }
    if (good) { await pg.click(`.opt[data-i="${s.choices.indexOf(s.ans)}"]`); return; }
    const w = s.choices.map((v, i) => i).filter(i => s.choices[i] !== s.ans); await pg.click(`.opt[data-i="${w[0]}"]`); await pg.click(`.opt[data-i="${w[1]}"]`); };
  await Promise.all([
    (async () => { // chaque question, recalculée à partir de sa consigne et de l’horloge dessinée
      const pg = await open(2);
      const bad = await pg.evaluate(() => { const T = window.__mn, bad = [], seen = {}, D = 'lundi mardi mercredi jeudi vendredi samedi dimanche'.split(' '), Mo = 'janvier février mars avril mai juin juillet août septembre octobre novembre décembre'.split(' '), S = ['le printemps', 'l’été', 'l’automne', 'l’hiver'], at = (l, x, k) => l[(l.indexOf(x) + k + l.length) % l.length];
        const hand = v => +/class="hh" transform="rotate\((\d+)\)/.exec(v)[1] / 30;
        for (const t of Object.keys(T.TYPES).filter(k => T.TYPES[k].subj === 'tps')) for (let l = 1; l <= 5; l++) for (let s = 1; s <= 250; s++) { const q = T.gen(t, l, s), no = w => bad.push([t, l, s, w]), x = q.text.replace(/\u00a0/g, ' '); (seen[t] = seen[t] || new Set()).add(q.key); let m, want;
          if (/undefined|NaN/.test(JSON.stringify(q))) no('texte'); if (JSON.stringify(q) !== JSON.stringify(T.gen(t, l, s))) no('pas la même question avec la même graine');
          if (q.choices) { const v = q.choices.map(c => c.v); if (new Set(v).size !== v.length || v.filter(c => c === q.ans).length !== 1 || v.length < 3 || v.length > 4) no('choix ' + v); }
          if ((m = /c’est (\S+)\. Quel jour (étions|serons)/.exec(x))) want = at(D, m[1], m[2] === 'étions' ? -1 : 1);
          else if ((m = /^Quel (jour|mois) vient juste (avant|après) (\S+) \?/.exec(x))) want = at(m[1] === 'jour' ? D : Mo, m[3], m[2] === 'avant' ? -1 : 1);
          else if ((m = /^Nous sommes en (\S+)\./.exec(x))) want = S[{ 3: 0, 4: 0, 6: 1, 7: 1, 9: 2, 10: 2, 0: 3, 1: 3 }[Mo.indexOf(m[1])]];
          else if ((m = /^Quelle saison vient après (.+) \?/.exec(x))) want = ['arbreprintemps', 'arbreete', 'arbreautomne', 'arbrehiver'][(S.indexOf(m[1]) + 1) % 4];
          else if (t === 'tps-heure') { const h = hand(q.vis); want = h + ' heure' + (h > 1 ? 's' : ''); }
          else if (t === 'tps-duree') { m = /^Il est (\d+) heures?\. .* dans (\S+) heures?/.exec(x); const n = ['', 'une', 'deux', 'trois', 'quatre', 'cinq'].indexOf(m[2]), e = (+m[1] + n - 1) % 12 + 1; if (hand(q.vis) !== +m[1] || hand(q.after) !== e) no('horloge'); want = e + ' heure' + (e > 1 ? 's' : ''); }
          else if (t === 'tps-moment') { m = /^Il est (?:(\d+) heures? (du matin|de l’après-midi|du soir)|midi)\./.exec(x); const h = m[1] ? +m[1] + (m[2] === 'du matin' ? 0 : 12) : 12, M = T.MOMENTS; want = M.find(y => y[2] === h)[0]; if (hand(q.vis) !== (h % 12 || 12)) no('horloge'); if (q.choices.some(c => c.v !== want && Math.abs(M.find(y => y[0] === c.v)[2] - h) < 3)) no('deux réponses possibles'); }
          else if (t === 'tps-regler') { if (q.set < 1 || q.set > 12 || !x.includes('Il est ' + q.set + ' heure')) no('réglage'); }
          else if (t === 'tps-ordre') { const a = q.order.map(o => o.al), L = D.includes(a[0]) ? D : Mo.includes(a[0]) ? Mo : S.includes(a[0]) ? S : null, H = a.map(y => (T.MOMENTS.find(z => z[1] === y) || [])[2]);
            if (q.mixed.slice().sort().join() !== a.map((_, i) => i).join() || q.mixed.join() === a.map((_, i) => i).join()) no('mélange'); if (L ? a.some((y, i) => i && y !== at(L, a[i - 1], 1)) || !x.includes('Commence par ' + a[0]) : H.some((h, i) => i && !(h > H[i - 1]))) no('ordre ' + a); }
          if (want !== undefined && q.ans !== want) no(q.ans + ' au lieu de ' + want); }
        for (const t in seen) if (seen[t].size < 7) bad.push([t, 'peu varié']); return bad.slice(0, 8); });
      ok(!bad.length, 'générateurs ' + JSON.stringify(bad)); await pg.close();
    })(),
    (async () => { // chaque exercice, juste puis faux ; l’erreur revient à l’identique en rattrapage
      const pg = await open(3); await pg.click('#freeBtn'); const all = await pg.$$eval('[data-only]', l => l.map(e => e.dataset.only)); ok(all.length === 8 && !(await pg.$('#sheetBtn')), 'huit exercices');
      for (const t of all) { await pg.click(`[data-only="${t}"]`); await answer(pg, true); let s = await st(pg); ok(s.res[0] === true, 'juste ' + t); await pg.click('#go2'); await answer(pg, false); s = await st(pg); ok(s.res[1] === false, 'faux ' + t);
        ok(!/undefined/.test(await pg.$eval('#fb', e => e.textContent)) && await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'écran ' + t); await pg.click('#quit'); }
      const p = await pg.evaluate(() => window.__mn.save()); ok(p.revoir.length === 8 && p.revoir.every(x => /^tps-/.test(x.t) && x.l === 3 && Number.isInteger(x.n)) && !Object.keys(p.suivi || {}).length, 'à revoir, sans acquis ' + JSON.stringify(p.revoir));
      await pg.click('[data-s="maths"]'); ok(!(await pg.$('#fixBtn')), 'séparé des maths'); await pg.click('[data-s="tps"]'); await pg.click('#fixBtn');
      for (let i = 0; i < 5; i++) { await answer(pg, true); await pg.click('#go2'); } const e = await pg.evaluate(() => window.__mn.save()); ok(e.revoir.length === 3 && e.history[0].s === 'tps' && e.history[0].r === 1, 'rattrapage'); await pg.close();
    })(),
    (async () => { // affiches, aujourd’hui, mission du jour, espace parent
      const pg = await open(2); await pg.click('#posterBtn'); await pg.click('[data-o="jours"]'); const d = new Date().toLocaleDateString('fr-FR', { weekday: 'long' }), m = new Date().toLocaleDateString('fr-FR', { month: 'long' });
      ok((await pg.$eval('#pshow', e => e.textContent)).includes('c’est ' + d), 'jour d’aujourd’hui'); await pg.click('[data-o="mois"]'); ok((await pg.$eval('#pshow', e => e.textContent)).includes('en ' + m), 'mois en cours');
      await pg.click('[data-o="horloge"]'); for (const x of [2, 3]) await pg.click(`[data-x="${x}"]`); ok(/rotate\(120\)/.test(await pg.$eval('#pshow', e => e.innerHTML)) && /4 heures/.test(await pg.$eval('#pshow', e => e.textContent)), 'horloge à 4 heures');
      for (const x of [4, 5, 6]) await pg.click(`[data-x="${x}"]`); await pg.click('#pnext'); ok(/^tps-(heure|regler|moment|duree)$/.test((await st(pg)).type), 's’entraîner'); await pg.click('#quit');
      for (let i = 0; i < 6; i++) { await pg.click('#day'); const ty = await pg.evaluate(() => { const M = window.__mn.state() || null; return M && M.qs.map(q => q.type); }); ok(ty && ty.length === 15 && ty.filter(t => /^tps-/.test(t)).length === 1, 'une question par mission du jour ' + ty); await pg.click('#quit'); }
      await pg.focus('#parentBtn'); await pg.keyboard.press('Enter'); for (const t of await pg.$$eval('[data-t^="tps-"]', l => l.map(e => e.dataset.t))) await pg.uncheck(`[data-t="${t}"]`); await pg.click('#pclose'); await pg.click('#day');
      const ty = await pg.evaluate(() => window.__mn.state().qs.map(q => q.type)); ok(ty.length === 15 && !ty.some(t => /^tps-/.test(t)), 'décoché par un parent'); await pg.close();
    })()]);
  await b.close(); console.log('temps: ' + (failed ? failed + ' échec(s)' : 'OK')); process.exit(failed ? 1 : 0);
})().catch(e => { console.error('FAIL ' + e.message); process.exit(1); });
