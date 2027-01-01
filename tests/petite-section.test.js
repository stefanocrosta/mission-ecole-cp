// Petite Section : générateurs, mission de 5 questions sans rien à lire, classe et période affichées avec chaque prénom.
const path = require('path');
const { chromium } = require('playwright');
const URL_APP = process.env.APP_URL || 'file://' + path.resolve(__dirname, '..', 'index.html'), SHOTS = process.env.SHOTS;
let failed = 0; const ok = (c, what) => { if (!c) { failed++; console.error('FAIL', what); } };
const prof = (name, level, x) => ({ name, level, stars: 0, missions: 0, stats: {}, history: [], ...x });
(async () => {
  const b = await chromium.launch();
  const open = async (profiles, viewport) => {
    const pg = await b.newPage({ viewport: viewport || { width: 820, height: 1180 }, reducedMotion: 'reduce' }); pg.setDefaultTimeout(5000);
    pg.on('pageerror', e => ok(false, 'erreur : ' + e.message));
    await pg.addInitScript(() => { window.__dit = []; const s = window.speechSynthesis; if (s) s.speak = u => { window.__dit.push(u.text); setTimeout(() => u.onend && u.onend(), 5); }; });
    if (SHOTS) pg.setDefaultTimeout(20000); else await pg.route(/^https:/, r => r.abort()); // les polices ne servent qu’aux captures
    await pg.goto(URL_APP); await pg.evaluate(p => { const s = JSON.parse(localStorage.getItem('mathsNinja.v1') || 'null') || {}; localStorage.setItem('mathsNinja.v1', JSON.stringify({ profiles: p, cur: 0, settings: s.settings || { qcount: 10, sound: true, autoread: false, types: {} } })); }, profiles);
    await pg.waitForTimeout(100); await pg.reload(); return pg;
  };
  const text = (pg, s) => pg.$eval(s, e => e.textContent);
  const st = pg => pg.evaluate(() => { const M = window.__mn.state(); if (!M) return null; const q = M.qs[M.i]; return { i: M.i, n: M.qs.length, lock: M.lock, res: M.res, stars: M.stars, type: q.type, ans: q.ans, sol: q.sol, give: q.give && q.give.n, pairs: q.pairs, pop: q.pop, hide: q.hide !== undefined, adult: !!(q.adult || q.draw || q.tell), choices: q.choices && q.choices.map(c => c.v), types: M.qs.map(x => x.type), lv: M.qs.map(x => x.level) }; });
  const saved = pg => pg.evaluate(() => JSON.parse(localStorage.getItem('mathsNinja.v1')));
  const answer = async (pg, good) => { const s = await st(pg);
    if (s.adult) { if (await pg.$('#tgo')) { await pg.evaluate(() => { const M = window.__mn.state(); M.qs[M.i].secs = .3; }); await pg.click('#tgo'); ok(!(await pg.$('#pyes')), 'le disque se vide d’abord'); await pg.waitForSelector('#pyes'); } if (await pg.$('canvas')) await pg.click('#fin'); await pg.click(good ? '#pyes' : '#pno'); return s; }
    if (s.pairs) { const [x, y] = s.pairs.l.map((_, i) => i); if (!good) { await pg.click(`[data-m="i${x}"]`); await pg.click(`[data-m="o${y}"]`); ok(/pas la même forme/.test(await text(pg, '#fb')), 'mauvaise ombre'); } for (let i = 0; i < s.pairs.l.length; i++) { const two = [`[data-m="i${i}"]`, `[data-m="o${i}"]`]; if (i % 2) two.reverse(); for (const t of two) await pg.click(t); if (i < s.pairs.l.length - 1) ok(await pg.$$eval('.links .ln', l => l.length) === i + 1 && await pg.evaluate(([a, b]) => { const p = [...document.querySelectorAll('.links .ln')].pop(), m = p.getScreenCTM(), z = p.getTotalLength(), near = (q, e) => { const r = document.querySelector(e).getBoundingClientRect(), x = q.x + m.e, y = q.y + m.f; return x > r.left && x < r.right && y > r.top - 3 && y < r.bottom + 3; }; return near(p.getPointAtLength(0), a) && near(p.getPointAtLength(z), b); }, [`[data-m="i${i}"]`, `[data-m="o${i}"]`]), 'trait entre l’image et son ombre'); } return s; }
    if (s.pop) { if (!good) await pg.click(`[data-b="${s.pop.l.findIndex(c => c !== s.pop.c)}"]`); for (let i = 0; i < s.pop.l.length; i++) if (s.pop.l[i] === s.pop.c) await pg.click(`[data-b="${i}"]`); return s; }
    if (s.hide) { await pg.click('#hide'); await pg.waitForSelector('.pics'); }
    if (s.give) { const n = good ? s.give : s.give + 1; for (let i = 0; i < n; i++) await pg.click('.stock button'); await pg.click('#gok'); }
    else await pg.click(`.opt[data-i="${s.choices.findIndex(v => (v === s.ans) === good)}"]`); return s; };

  await Promise.all([
    // générateurs : quantités de la période, une seule bonne réponse, jamais de chiffre écrit dans la consigne
    (async () => {
      const pg = await open([prof('Léa', 12)]);
      const bad = await pg.evaluate(() => { const T = window.__mn, bad = [], max = { 11: 2, 12: 3, 13: 3, 14: 4, 15: 4 }, seen = {};
        for (const t of Object.keys(T.TYPES).filter(k => T.TYPES[k].cls === 'PS')) for (let l = 11; l <= 15; l++) { if (T.LEVELS[l].n < T.TYPES[t].min) continue;
          for (let s = 1; s <= 250; s++) { const q = T.gen(t, l, s), no = w => bad.push([t, l, s, w]); (seen[t] = seen[t] || new Set()).add(q.key);
            if (/\d/.test(q.text + q.sol)) no('chiffre'); if (/undefined|NaN/.test(q.text + q.speak + q.vis + q.sol + JSON.stringify(q.choices || ''))) no('texte');
            if (!q.soft || !q.speak) no('consigne parlée'); if (/ (une) (ballon|chat)|un (fleur|fraise)/.test(q.text)) no(q.text);
            if (q.tell) { if (!q.tell.a || !q.vis) no('réponse pour le parent'); continue; } if (q.adult || q.draw) continue;
            if (q.pairs) { const n = q.pairs.l.length; if (n < 2 || n > 3 || new Set(q.pairs.l.map(x => x[1])).size !== n || q.pairs.o.slice().sort().join() !== '0,1,2'.slice(0, n * 2 - 1)) no('paires'); continue; }
            if (q.pop) { if (q.pop.l.filter(c => c === q.pop.c).length !== q.pop.n || new Set(q.pop.l).size < 2) no('ballons'); continue; }
            if (/combien|donne/.test(t) && !q.vis.includes('>' + (q.give ? q.give.n : q.ans) + '<')) no('chiffre absent'); if (/encore|tambour/.test(t) && /bignum/.test(q.vis)) no('réponse donnée'); if (t === 'ps-tambour' && q.drum !== q.ans) no('tambour');
            if (q.give) { if (!/^Touche .* pour (le|la|les) mettre dans la boîte\. Puis touche le bouton vert\.$/.test(q.text) || /pour les/.test(q.text) !== (q.give.n > 1)) no(q.text); if (q.give.n > max[l] || q.give.n < 1 || q.give.stock <= q.give.n) no('quantité'); continue; }
            const v = q.choices.map(c => c.v); if (v.filter(x => x === q.ans).length !== 1 || new Set(v).size !== v.length || v.length < 2 || v.length > 4) no('choix ' + v);
            if (/combien|encore|tambour/.test(t) && (q.ans > max[l] || q.ans < 1)) no('quantité ' + q.ans);
            if (t === 'ps-plus') { const k = q.choices.map(c => (c.h.match(/<span style/g) || []).length), i = v.indexOf(q.ans), o = k[1 - i], m = /moins/.test(q.text); if (m ? k[i] * 2 > o : k[i] < o * 2) no('écart ' + k); }
            if (t === 'ps-prenom' && q.ans !== 'LÉA') no(q.ans); if (t === 'ps-lettre' && !'LEA'.includes(q.ans)) no(q.ans);
            if (t === 'ps-lettre' && l < 14 && q.choices.some(c => c.v !== q.ans && 'LEA'.includes(c.v))) no('deux lettres du prénom');
            if (t === 'ps-suite') { const bits = q.vis.split(/<svg class="shp"|<span class="gapbox"/).slice(1), g = bits.findIndex(x => /data-sign/.test(x)), c = q.choices.find(c => c.v === q.ans).h, same = bits[(g + 2) % 6 === g ? g - 2 : g >= 2 ? g - 2 : g + 2]; if (!same.includes(c.slice(c.indexOf(' viewBox'), c.indexOf('</svg>')))) no('suite'); } } }
        for (const t in seen) if (t !== 'ps-prenom' && seen[t].size < 3) bad.push([t, 'peu varié']); return bad.slice(0, 10); });
      ok(!bad.length, 'générateurs ' + JSON.stringify(bad)); await pg.close();
    })(),
    // une mission : cinq questions, une erreur montre la réponse sans la répéter en boucle, bandeau à 10 étoiles
    (async () => {
      const pg = await open([prof('Léa', 12, { stars: 8, reglages: { types: { 'ps-ballons': false } } }), prof('Tom', 2)]);
      ok(!(await pg.$('.prog2, [data-s], #sheetBtn, #learnBtn')) && /5 questions/.test(await text(pg, '#day')), 'accueil simple');
      ok(/PS · Période 2/.test(await text(pg, '.prof[data-p="0"]')) && /CP · Période 2/.test(await text(pg, '.prof[data-p="1"]')) && /Petite Section, période 2/.test(await text(pg, '.hero')), 'classe et période');
      if (SHOTS) await pg.screenshot({ path: SHOTS + '/ps-accueil.png' });
      await pg.click('#day'); let s = await st(pg); const T = s.types;
      ok(s.n === 5 && new Set(T).size === 5 && s.lv.every(l => l === 12) && T.filter(t => /combien|donne|encore|plus|tambour/.test(t)).length >= 1 && T.filter(t => /^ps-(mot|dire)$/.test(t)).length === 1 && T.filter(t => /^ps-en-/.test(t)).length === 1 && /defi|chasse|trace|disque/.test(T[4]) && !T.slice(0, 4).some(t => /defi|chasse|trace|disque/.test(t)), 'mission variée ' + T);
      ok(await pg.waitForFunction(() => window.__dit.length > 0), 'consigne lue');
      await answer(pg, false); s = await st(pg); ok(s.lock && s.res[0] === false && s.stars === 0 && /Regarde|Écoute/.test(await text(pg, '#fb')), 'réponse montrée'); ok(await pg.evaluate(() => window.__dit.some(x => /Regarde|Écoute\./.test(x))), 'réponse dite');
      await pg.waitForFunction(() => window.__mn.state().i === 1, null, { timeout: 8000 }); // la mission continue seule
      for (let i = 1; i < 5; i++) { await answer(pg, true); s = await st(pg); ok(s.res[i] === true, 'juste ' + s.type); await pg.click('#go2'); }
      ok(/Genin/.test(await text(pg, '#newRank')) && /sans écran/.test(await text(pg, '#idea')) && !(await pg.$('#fix2')), 'fin de mission'); if (SHOTS) await pg.screenshot({ path: SHOTS + '/ps-fin.png' });
      const p = (await saved(pg)).profiles[0]; ok(p.stars === 12 && p.periodes[12].e === 12 && p.history[0].level === 12 && !p.history[0].s && !(p.revoir || []).length && !p.suivi && !p.temps, 'données ' + JSON.stringify(p));
      await pg.click('#home2'); await pg.click('#evoBtn'); ok(await pg.$$eval('#evoPer .evo', e => e.length) === 5 && /Petite Section, période 2/.test(await text(pg, '.card')) && /Genin/.test(await text(pg, '#evoPer .now')) && !(await pg.$('.evocalc')), 'évolution'); if (SHOTS) await pg.screenshot({ path: SHOTS + '/ps-evolution.png', fullPage: true });
      await pg.click('#perGo'); ok((await st(pg)).lv.every(l => l === 12), 'jouer une période'); await pg.close();
    })(),
    // chaque exercice, juste puis faux, sur téléphone ; le clavier numérique n’apparaît jamais
    (async () => {
      const pg = await open([prof('Luca-Test', 14)], { width: 375, height: 700 }); await pg.click('#freeBtn'); const all = await pg.$$eval('[data-only]', e => e.map(x => x.dataset.only)); ok(all.length === 30, 'trente exercices');
      for (const t of all) { await pg.click(`[data-only="${t}"]`); ok(!(await pg.$('.pad')) && await pg.evaluate(() => document.documentElement.scrollWidth) <= 375, 'largeur ' + t); if (SHOTS) await pg.screenshot({ path: `${SHOTS}/${t}.png` });
        await answer(pg, true); ok((await st(pg)).res[0] === true, 'juste ' + t); await pg.click('#go2'); await answer(pg, false); { const z = await st(pg); ok(/ballons|paires/.test(t) ? z.res[1] && z.stars === 1 : z.res[1] === false, 'faux ' + t); } if (SHOTS) await pg.screenshot({ path: `${SHOTS}/${t}-faux.png` }); await pg.click('#quit'); }
      await pg.click('#posterBtn'); ok(await pg.$$eval('.pgrid button', e => e.map(x => x.textContent).join()) === 'LUCA-TEST,L,U,C,A,T,E,S', 'prénom et lettres'); await pg.click('[data-x="1"]'); ok(await pg.evaluate(() => window.__dit.includes('elle')), 'lettre dite');
      await pg.click('[data-o="quantites"]'); await pg.click('[data-x="2"]'); ok(await pg.evaluate(() => window.__dit.includes('trois')), 'quantité dite'); if (SHOTS) await pg.screenshot({ path: SHOTS + '/ps-affiche.png' }); await pg.close();
    })(),
    // espace parent : changer de classe garde les étoiles ; la sauvegarde garde la classe ; un profil avec code montre sa classe
    (async () => {
      const pg = await open([prof('Tom', 2, { stars: 60, pin: '1234' }), prof('Léa', 3)]);
      ok(/CP · Période 2/.test(await text(pg, '[data-who="0"]')) && /CP · Période 3/.test(await text(pg, '[data-who="1"]')), 'qui joue'); await pg.click('[data-who="1"]');
      await pg.focus('#parentBtn'); await pg.keyboard.press('Enter'); ok(await pg.$('#mots') && /CP · Période 3/.test(await text(pg, '.prow + .prow')), 'espace parent CP');
      await pg.click('[data-c="PS"]'); ok((await saved(pg)).profiles[1].level === 13 && !(await pg.$('#mots')) && await pg.$$eval('.lvl', e => e.length) === 5 && await pg.$$eval('[data-t]', e => e.length) === 30 && /PS · Période 3/.test(await text(pg, '[data-pp="1"]')) && /Petite Section, période 3/.test(await text(pg, '#journal')), 'passage en Petite Section');
      if (SHOTS) await pg.screenshot({ path: SHOTS + '/ps-parent.png', fullPage: true });
      await pg.click('#reset'); await pg.click('#reset'); ok((await saved(pg)).profiles[1].level > 10, 'remise à zéro : la classe reste');
      const file = await pg.evaluate(() => new Promise(r => { const o = URL.createObjectURL; URL.createObjectURL = x => { x.text().then(r); return o.call(URL, x); }; document.getElementById('bkSave').click(); }));
      const lvl = JSON.parse(file).profiles[1].level; await pg.click('[data-c="CP"]'); await pg.setInputFiles('#bkFile', { name: 's.json', mimeType: 'application/json', buffer: Buffer.from(file) }); await pg.click('#bkYes'); ok((await saved(pg)).profiles[1].level === lvl, 'sauvegarde');
      await pg.click('[data-pp="0"]'); await pg.click('[data-c="PS"]'); const r = await pg.evaluate(() => window.__mn.ranks(window.__mn.save())); ok(Object.values(r.par).reduce((x, y) => x + y) === 60 && (await saved(pg)).profiles[0].stars === 60, 'étoiles gardées'); await pg.close();
    })()
  ]);
  await b.close(); console.log('petite section: ' + (failed ? failed + ' échec(s)' : 'OK')); process.exit(failed ? 1 : 0);
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
