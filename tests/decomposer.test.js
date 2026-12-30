// Exercice « Décomposer un nombre » : nombres écrits, une façon à la fois, puis plusieurs à partir de la période 3 ; shurikens en aide.
const path = require('path');
const { chromium } = require('playwright');
const URL_APP = process.env.APP_URL || 'file://' + path.resolve(__dirname, '..', 'index.html'), SHOTS = process.env.SHOTS;
let failed = 0; const check = (ok, what) => { if (!ok) { failed++; console.error('FAIL', what); } };
(async () => {
  const b = await chromium.launch();
  const open = async level => {
    const pg = await b.newPage({ viewport: { width: 375, height: 760 }, reducedMotion: 'reduce' }); pg.setDefaultTimeout(5000);
    pg.on('pageerror', e => check(false, e.message)); if (!SHOTS) await pg.route(/^https:/, r => r.abort()); await pg.goto(URL_APP);
    await pg.evaluate(level => { const types = Object.fromEntries(Object.keys(window.__mn.TYPES).map(k => [k, k === 'decomposer']));
      localStorage.setItem('mathsNinja.v1', JSON.stringify({ profiles: [{ name: 'Test', level, stars: 0, missions: 0, stats: {}, history: [] }], cur: 0, settings: { qcount: 15, sound: false, autoread: false, types } })); }, level);
    await pg.waitForTimeout(400); await pg.reload(); await pg.click('#freeBtn'); await pg.click('#go'); return pg; };
  const st = pg => pg.evaluate(() => { const M = window.__mn.state(), q = M.qs[M.i]; return { split: q.split, aid: q.aid, blanks: q.blanks, i: M.i, lock: M.lock, stars: M.stars, res: M.res, tries: M.tries, fb: document.getElementById('fb').textContent, eqs: [...document.querySelectorAll('.vis .eq')].map(e => e.textContent.replace(/\s+/g, '')), wide: document.documentElement.scrollWidth }; });
  const type = async (pg, v) => { for (const d of String(v)) await pg.click(`.pad [data-d="${d}"]`); await pg.click('[data-k="ok"]'); };
  const right = e => { const [x, y] = e.split('='); return eval(y) === +x; };
  await Promise.all([
    (async () => { const pg = await open(2); let free = 0, given = 0;
      for (let i = 0; i < 15 && !(free > 2 && given > 0); i++) { let s = await st(pg); check(s.wide <= 375, 'largeur'); check(s.eqs.length === 1, 'une seule égalité');
        if (!s.split) { given++; if (SHOTS) await pg.screenshot({ path: SHOTS + '/dec-donne.png' }); await type(pg, s.blanks[0]); }
        else { const n = s.split.n; free++;
          if (free === 1) { // une paire libre, avec l’aide : les shurikens n’écrivent rien
            check(!(await pg.isVisible('.split')), 'aide fermée au départ'); await pg.click('#aid'); await pg.click('.part button'); await pg.click('.part button');
            check((await pg.$$eval('.part', e => e.map(x => x.children.length))).join() === (n - 2) + ',2' && (await st(pg)).eqs[0] === n + '=+', 'aide sans la réponse'); if (SHOTS) await pg.screenshot({ path: SHOTS + '/dec-libre.png', fullPage: true });
            await type(pg, 0); await type(pg, n); s = await st(pg); check(/entre 1 et/.test(s.fb) && s.tries === 0, 'zéro et tout : expliqué sans faute');
            await type(pg, 2); await pg.click('[data-k="back"]'); await type(pg, 3); await type(pg, n - 3); check((await st(pg)).eqs[0] === `${n}=3+${n - 3}`, 'premier nombre corrigé'); }
          else if (free === 2) { await type(pg, 4); await type(pg, n - 3); s = await st(pg); check(!s.lock && s.fb.includes(`4 + ${n - 3} = ${n + 1}`), 'erreur expliquée ' + s.fb); await type(pg, n - 4); s = await st(pg); check(s.lock && s.res[i] === true, 'juste au deuxième essai'); }
          else { await type(pg, 4); await type(pg, n - 3); await type(pg, n - 3); s = await st(pg); check(s.lock && s.res[i] === false && right(s.eqs[0]) && s.eqs[0].includes('=4+'), 'réponse montrée ' + s.eqs); } }
        s = await st(pg); check(s.lock && right(s.eqs[0]), 'égalité juste ' + s.eqs); await pg.click('#go2');
        while (await pg.$('#pnext')) await pg.click('#pnext'); } // petite pause après plusieurs erreurs
      check(free > 2 && given > 0, 'les deux formes'); check((await pg.evaluate(() => window.__mn.save().revoir)).some(x => x.t === 'decomposer'), 'à revoir'); await pg.close(); })(),
    (async () => { const pg = await open(3); let s = await st(pg), n = s.split.n; check(s.eqs.length === 3, 'trois façons');
      await pg.click('.pad [data-d="5"]'); await pg.click('[data-k="ok"]'); await type(pg, n - 5); await type(pg, 5); check(/déjà trouvé/.test((await st(pg)).fb), 'répétition'); await type(pg, n - 5); s = await st(pg); check(/autre sens/.test(s.fb) && s.tries === 0, 'autre sens');
      await type(pg, 1); await type(pg, n - 1); await type(pg, 2); await type(pg, n - 2); s = await st(pg); check(s.lock && s.res[0] === true && s.stars === 1 && s.eqs.every(right), 'trois façons, une étoile'); if (SHOTS) await pg.screenshot({ path: SHOTS + '/dec-trois.png', fullPage: true }); await pg.click('#go2');
      await pg.click('#stuck'); check(!(await st(pg)).lock, 'aide d’abord'); await pg.click('#stuck'); s = await st(pg); check(s.lock && s.res[1] === false && s.eqs.every(right) && new Set(s.eqs).size === 3, 'réponses montrées ' + s.eqs); await pg.close(); })()
  ]);
  await b.close(); console.log('décomposer: ' + (failed ? failed + ' échec(s)' : 'OK')); process.exit(failed ? 1 : 0);
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
