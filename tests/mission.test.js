const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1180, height: 820 }, hasTouch: true });
  const pg = await ctx.newPage();
  const errs = [];
  pg.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  await pg.addInitScript(() => { localStorage.setItem('mathsNinja.v1', JSON.stringify({profiles:[{name:'Paolo',level:2,stars:37,missions:5,stats:{},history:[]},{name:'Luca',level:1,stars:0,missions:0,stats:{},history:[]}],cur:0,settings:{qcount:15,sound:false,autoread:false,types:{compter:true,placer:true,lire:true,ecouter:true,mot:true,suite:true,avantapres:true,dizaines:true,addition:true,soustraction:true,comparer:true,enigme:true,dessin:true,tableau20:true,tableau100:true}}})); });
  await pg.goto(process.env.APP_URL||''+require('url').pathToFileURL(require('path').join(__dirname,'..','index.html')).href+'');
  await pg.waitForTimeout(400);
  if (process.env.SHOTS) await pg.screenshot({ path: 'home.png' });
  await pg.click('#freeBtn'); await pg.click('#go');
  const seen = {};
  for (let i = 0; i < 15; i++) {
    await pg.waitForTimeout(400);
    const q = await pg.evaluate(() => { const M = window.__mn.state(); const q = M.qs[M.i]; return { type: q.type, blanks: q.blanks, ans: q.ans, choices: q.choices && q.choices.map(c => c.v), place: q.place, split: q.split, draw: !!q.draw }; });
    if (!seen[q.type]) { seen[q.type] = 1; if (process.env.SHOTS) await pg.screenshot({ path: 'q-' + q.type + '.png' }); }
    if (q.blanks) {
      for (const v of q.blanks) { for (const d of String(v)) await pg.click('.pad button[data-d="' + d + '"]'); await pg.click('.pad .okb'); }
    } else if (q.choices) {
      const idx = q.choices.indexOf(q.ans); await pg.click('.opt[data-i="' + idx + '"]');
    } else if (q.split) {
      for (let k = 1; k <= q.split.goal; k++) for (const v of [k, q.split.n - k]) { for (const d of String(v)) await pg.click(`.pad [data-d="${d}"]`); await pg.click('[data-k="ok"]'); }
    } else if (q.place) {
      const cells = await pg.$$('.pgrid20 .cell');
      for (let c = q.place.pre; c < q.place.n; c++) await cells[c].click();
      await pg.click('#pok');
    } else if (q.draw) {
      await pg.click('#fin'); await pg.click('#pyes');
    }
    await pg.waitForTimeout(150);
    if (i === 0) if (process.env.SHOTS) await pg.screenshot({ path: 'after-ok.png' });
    await pg.click('#go2');
  }
  await pg.waitForTimeout(1200);
  if (process.env.SHOTS) await pg.screenshot({ path: 'end.png' });
  const st = await pg.evaluate(() => JSON.parse(localStorage.getItem('mathsNinja.v1')).profiles[0]);
  if (st.stars !== 37 + 15 || st.missions !== 6) { console.error('FAIL stars/missions', st.stars, st.missions); process.exit(1); }
  // wrong answer flow
  await pg.click('#home2'); await pg.click('#go'); await pg.waitForTimeout(400);
  const q0 = await pg.evaluate(() => { const M = window.__mn.state(); return M.qs[M.i]; });
  if (q0.blanks) { await pg.click('.pad button[data-d="0"]'); await pg.click('.pad .okb'); await pg.waitForTimeout(500); await pg.click('.pad button[data-d="0"]'); await pg.click('.pad .okb'); }
  else if (q0.choices) { const w = q0.choices.findIndex(c => c.v !== q0.ans); await pg.click('.opt[data-i="' + w + '"]'); const w2 = q0.choices.findIndex((c,i) => c.v !== q0.ans && i !== w); if (w2>=0) await pg.click('.opt[data-i="' + w2 + '"]'); }
  await pg.waitForTimeout(500);
  if (process.env.SHOTS) await pg.screenshot({ path: 'wrong.png' });
  // sheet
  await pg.click('#quit'); await pg.click('#sheetBtn'); await pg.waitForTimeout(400);
  if (process.env.SHOTS) await pg.screenshot({ path: 'sheet-screen.png' });
  if (process.env.SHOTS) await pg.pdf({ path: 'sheet.pdf', format: 'A4', printBackground: true });
  // portrait tablet + phone home
  await pg.setViewportSize({ width: 820, height: 1180 }); await pg.click('#back'); await pg.click('#go'); await pg.waitForTimeout(400);
  if (process.env.SHOTS) await pg.screenshot({ path: 'portrait-q.png' });
  await b.close();
  if (errs.length) { console.error('FAIL', errs); process.exit(1); }
  console.log('mission: OK (15 questions, types vus : ' + Object.keys(seen).join(', ') + ')');
})();
