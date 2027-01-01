const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const pg = await b.newPage({ viewport: { width: 1024, height: 768 } });
  const errs = [];
  pg.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  pg.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });
  await pg.goto(process.env.APP_URL||''+require('url').pathToFileURL(require('path').join(__dirname,'..','index.html')).href+'');
  await pg.waitForTimeout(500);
  const report = await pg.evaluate(() => {
    const T = window.__mn; const out = []; const bad = [];
    const types = Object.keys(T.TYPES).filter(k => !T.TYPES[k].print && !T.TYPES[k].cls);
    const dec = [0, 1, 2, 3, 4, 5].map(() => ({ libre: 0, 'donné': 0 })); let calc2 = 0, small2 = 0, add2 = 0, over2 = 0; const eg = { '=': 0, '≠': 0 }, seen2 = {}, forms = { 'n + n': 0, 'double de': 0, trou: 0 };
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
          const inv = q.ans > 9 && q.ans < 100 && q.ans % 10 ? +String(q.ans).split('').reverse().join('') : q.ans < 10 ? q.ans * 10 : 0;
          if (t === 'mot' || t === 'ecouter') { if (vs.length !== 4) bad.push([t, l, s, 'quatre choix', vs]); if (inv && inv !== q.ans && !vs.includes(inv)) bad.push([t, l, s, 'inverse', vs]); if (q.ans > 10 && q.ans < 100 && q.ans % 10 === 0 && !vs.some(v => v === 10 + q.ans / 10 || v === 20 + q.ans / 10)) bad.push([t, l, s, 'inverse de dizaine', vs]); }
          vs.forEach(v => { if (typeof v === 'number' && (v < 0 || v > max && !(v === inv && (t === 'mot' || t === 'ecouter')))) bad.push([t, l, s, 'choice range', v]); });
        }
        if (t === 'addition') { const m = q.speak.match(/(\d+) plus (\d+)/); if (m && l === 1 && +m[1] + +m[2] > 10) bad.push([t, l, 'sum>10']); }
        if (t === 'soustraction') { q.blanks.forEach(v => { if (v < 0) bad.push([t, l, 'neg']); }); }
        if (t === 'doubles' && (/quel nombre/.test(q.text) ? 2 * q.blanks[0] !== +q.text.match(/\d+/)[0] : q.blanks[0] !== 2 * q.text.match(/\d+/)[0])) bad.push([t, l, s, 'double']);
        if (t === 'moities' && (q.blanks.length !== 2 || q.blanks[0] * 2 !== +q.ptext.match(/\d+/)[0])) bad.push([t, l, s, 'moitié']);
        if (t === 'addposee' || t === 'souposee') {
          const [op, a, b] = q.calc, r = op === '+' ? a + b : a - b, carry = op === '+' && a % 10 + b % 10 >= 10, broken = op !== '+' && a % 10 < b % 10;
          if (r < 10 || r > 99 || q.blanks[0] !== r % 10 || q.blanks[q.blanks.length - 1] !== Math.floor(r / 10) || q.blanks.length !== (carry ? 3 : 2)) bad.push([t, l, s, 'colonnes', q.key]);
          if (l === 2 && (carry || broken)) bad.push([t, l, s, 'retenue trop tôt', q.key]);
        }
        if (l === 2 && (t === 'addition' || t === 'soustraction')) { const m = q.speak.match(/\d+/g); calc2++; if (+m[1] === 1) small2++; if (+m[1] > 9) bad.push([t, l, s, '> 9']); }
        if (t === 'manque' || t === 'trois' || (t === 'addition' && q.blanks.length === 1)) { // l'égalité complétée est juste
          const d = document.createElement('div'); d.innerHTML = q.vis; const e = d.querySelector('.eq'); e.querySelectorAll('.blank').forEach(b => b.textContent = q.blanks[b.dataset.i]);
          const [x, y] = e.textContent.replace(/−/g, '-').split('=').map(z => eval(z)); if (x !== y || q.blanks[0] < 1) bad.push([t, l, s, 'égalité', e.textContent]);
          if (t === 'manque') { const n = e.textContent.match(/\d+/g).map(Number), top = Math.max(...n); if (l === 1 && top > 9 || l === 2 && top > 19) bad.push([t, l, s, 'trop grand', e.textContent]); if (l === 2) { seen2[top] = 1; const p = d.querySelectorAll('.fillv .a').length, v = d.querySelectorAll('.fillv .e').length; if (p + v !== top || v !== q.blanks[0]) bad.push([t, l, s, 'image', p, v, e.textContent]); } }
          if (t === 'trois' && l === 2 && (q.blanks[0] < 11 || q.blanks[0] > 19)) bad.push([t, l, s, 'somme', q.blanks[0]]); }
        if (t === 'doubles') forms[/double de …? ?=|double de  =/.test(q.vis.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ')) ? 'trou' : /double de \d+/.test(q.vis) ? 'double de' : 'n + n']++;
        if (t === 'decomposer' && q.split) { const { n, goal } = q.split, lim = [0, [5, 8], [9, 14], [14, 20], [11, 20], [11, 20]][l]; if (n < lim[0] || n > lim[1] || goal !== (l < 3 ? 1 : 3) || q.aid !== n || (q.vis.match(/data-way/g) || []).length !== goal) bad.push([t, l, s, n, goal]);
          const w = q.key.split(' = ')[1].split(' ou '); if (w.length !== Math.floor(n / 2) || w.some(x => eval(x) !== n)) bad.push([t, l, s, q.key]); }
        if (t === 'decomposer') { dec[l][q.split ? 'libre' : 'donné']++; if (!q.split) { const [x, y] = q.key.split(' = '); if (eval(y) !== +x || q.aid !== +x || q.calc[1] + q.calc[2] !== +x || !y.split(' + ').includes(String(q.blanks[0]))) bad.push([t, l, s, q.key]); } }
        if (t === 'egal') { const [x, y] = q.key.split(/ [=≠] /).map(z => eval(z)); if ((x === y) !== (q.ans === '=')) bad.push([t, l, s, q.key]); eg[q.ans]++; if (/\b0\b|-/.test(q.key)) bad.push([t, l, s, 'zéro', q.key]); }
        if (l === 2 && t === 'addition') { add2++; if (q.blanks[0] > 20) over2++; }
        if (t === 'suite' && q.blanks.some(v => v > T.LEVELS[l].max)) bad.push([t, l, s, 'suite > max', q.blanks]);
        if (t === 'placer' && (q.place.n > q.place.cells || q.place.pre < 0)) bad.push([t, l, 'place']);
        if (s <= 2) out.push(l + ' ' + t + ': ' + (q.speak || q.text) + ' => ' + q.key);
      }
    }
    if (over2 / add2 > .2 || !over2) bad.push(['période 2', 'additions au-dessus de 20', over2 / add2]); if (Math.min(eg['='], eg['≠']) < 450) bad.push(['égal', eg]);
    if (Math.min(...Object.values(forms)) < 300) bad.push(['doubles', 'formes', forms]);
    for (const n of [9, 10, 11, 12, 13, 14]) if (!seen2[n]) bad.push(['manque', 2, 'jamais', n]);
    for (const l of [1, 2]) if (Math.min(dec[l].libre, dec[l]['donné']) < 90) bad.push(['decomposer', l, dec[l]]); for (const l of [3, 4, 5]) if (dec[l]['donné']) bad.push(['decomposer', l, dec[l]]);
    if (small2) bad.push(['période 2', small2 + ' calculs de ±1 sur ' + calc2]);
    const steps2 = new Set(T.LEVELS[2].steps); for (let k = 1; k <= 9; k++) if (!steps2.has(k) || !steps2.has(-k)) bad.push(['suite', 2, 'pas manquant', k]);
    // explications : la dernière étape donne le bon résultat, pour tous les calculs possibles
    const txt = h => { const d = document.createElement('div'); d.innerHTML = h; return d; };
    let lessons = 0;
    for (let a = 1; a <= 99; a++) for (let b = 1; b <= 99; b++) for (const op of ['+', '−']) {
      const r = op === '+' ? a + b : a - b; if (r < 0 || r > 99 || (op === '−' && b >= a)) continue;
      for (const how of ['lineSteps', 'colSteps']) {
        const st = T[how](op, a, b), last = st[st.length - 1]; lessons++;
        if (!last.t.endsWith('= ' + r + '.') || st.some(x => /undefined|NaN/.test(x.t + x.h))) bad.push([how, a, op, b, last.t]);
        st.forEach(x => (x.t.match(/\d+(?: [+−] \d+)+ = \d+/g) || []).forEach(e => { const [l0, r0] = e.split(' = '); if (eval(l0.replace(/−/g, '-')) !== +r0) bad.push([how, 'étape fausse', e]); }));
      }
    }
    // images : autant d'objets dessinés (non barrés) que le résultat
    for (const [a, b] of [[8, 5], [14, 6], [37, 8], [20, 7]]) { const d = txt(T.lineSteps('−', a, b).pop().h); if (a <= 20 && d.querySelectorAll('.lf .a').length !== a - b) bad.push(['image', a, b]); }
    // words check
    const w = [1,16,17,21,70,71,77,80,81,91,99,100].map(n => n + '=' + T.mot(n));
    // sheets
    const sheets = [1,2,3,4,5].map(l => { const h = T.buildSheet(l, 1234); return [l, h.length, (h.match(/class="pitem"/g)||[]).length, /undefined|NaN/.test(h)]; });
    return { lessons, bad: bad.slice(0, 30), nbad: bad.length, sample: out, w, sheets };
  });
  if (process.env.VERBOSE) console.log(JSON.stringify(report, null, 1));
  const realErrs = errs.filter(e => !/fonts\.g/.test(e) && !/ERR_|Failed to load resource/.test(e));
  await b.close();
  if (report.nbad || realErrs.length || report.sheets.some(x => x[3])) { console.error('FAIL', JSON.stringify(report.bad), realErrs, report.sheets); process.exit(1); }
  console.log('generators: OK (5 niveaux x tous les types x 300 tirages, 5 fiches, ' + report.lessons + ' explications)');
})();
