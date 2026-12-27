const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const pg = await b.newPage({ viewport: { width: 1024, height: 768 } });
  const errs = [];
  pg.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  pg.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });
  await pg.goto(''+require('url').pathToFileURL(require('path').join(__dirname,'..','index.html')).href+'');
  await pg.waitForTimeout(500);
  const report = await pg.evaluate(() => {
    const T = window.__mn; const out = []; const bad = [];
    const types = Object.keys(T.TYPES).filter(k => !T.TYPES[k].print);
    for (let l = 1; l <= 5; l++) for (const t of types) {
      if (l < T.TYPES[t].min) continue;
      for (let s = 1; s <= 300; s++) {
        let q; try { q = T.gen(t, l, s * 7919 + l); } catch (e) { bad.push([t, l, s, 'throw ' + e.message]); continue; }
        const max = Math.max(T.LEVELS[l].max, 20);
        if (q.blanks) {
          const nb = (q.vis.match(/data-i="/g) || []).length;
          if (nb !== q.blanks.length) bad.push([t, l, s, 'blank count', nb, q.blanks]);
          q.blanks.forEach(v => { if (!Number.isInteger(v) || v < 0 || v > 100) bad.push([t, l, s, 'val', v, q.speak]); });
        }
        if (q.choices) {
          const vs = q.choices.map(c => c.v);
          if (vs.indexOf(q.ans) < 0) bad.push([t, l, s, 'ans not in choices']);
          if (new Set(vs).size !== vs.length) bad.push([t, l, s, 'dup choices', vs]);
          vs.forEach(v => { if (typeof v === 'number' && (v < 0 || v > max)) bad.push([t, l, s, 'choice range', v]); });
        }
        if (t === 'addition') { const m = q.speak.match(/(\d+) plus (\d+)/); if (m && l === 1 && +m[1] + +m[2] > 10) bad.push([t, l, 'sum>10']); }
        if (t === 'soustraction') { q.blanks.forEach(v => { if (v < 0) bad.push([t, l, 'neg']); }); }
        if (t === 'suite' && q.blanks.some(v => v > T.LEVELS[l].max)) bad.push([t, l, s, 'suite > max', q.blanks]);
        if (t === 'placer' && (q.place.n > q.place.cells || q.place.pre < 0)) bad.push([t, l, 'place']);
        if (s <= 2) out.push(l + ' ' + t + ': ' + (q.speak || q.text) + ' => ' + q.key);
      }
    }
    // words check
    const w = [1,16,17,21,70,71,77,80,81,91,99,100].map(n => n + '=' + T.mot(n));
    // sheets
    const sheets = [1,2,3,4,5].map(l => { const h = T.buildSheet(l, 1234); return [l, h.length, (h.match(/class="pitem"/g)||[]).length, /undefined|NaN/.test(h)]; });
    return { bad: bad.slice(0, 30), nbad: bad.length, sample: out, w, sheets };
  });
  if (process.env.VERBOSE) console.log(JSON.stringify(report, null, 1));
  const realErrs = errs.filter(e => !/fonts\.g/.test(e) && !/ERR_|Failed to load resource/.test(e));
  await b.close();
  if (report.nbad || realErrs.length || report.sheets.some(x => x[3])) { console.error('FAIL', JSON.stringify(report.bad), realErrs, report.sheets); process.exit(1); }
  console.log('generators: OK (5 niveaux x tous les types x 300 tirages, 5 fiches)');
})();
