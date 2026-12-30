const { chromium } = require('playwright');
const store = {}; let writes = 0;
function stable(o){if(Array.isArray(o))return o.map(stable);if(o&&typeof o==='object'){const r={};Object.keys(o).sort().forEach(k=>r[k]=stable(o[k]));return r;}return o;}
// Le mock suit le contrat réel de la capacité `db` : données livrées gelées, première livraison
// partielle (fromCache: true), et document de réglages qui arrive après les profils.
const MOCK = `
(function(){
  function freeze(o){if(o&&typeof o==='object'){Object.keys(o).forEach(function(k){freeze(o[k]);});Object.freeze(o);}return o;}
  function mk(){
    var subs=[];
    function poll(){subs.forEach(function(s){window.__dbAll().then(function(all){s.tick(all);});});}
    setInterval(poll,200);
    function docSnap(id,d){freeze(d);return {id:id,exists:d!==undefined,data:function(){return d;},metadata:{fromCache:false,hasPendingWrites:false}};}
    var db={
      doc:function(path){return {path:path,
        set:function(b){return window.__dbSet(path,JSON.stringify(b)).then(function(){poll();});},
        delete:function(){return window.__dbDel(path).then(function(){poll();});},
        get:function(){return window.__dbAll().then(function(all){return docSnap(path.split('/').pop(),all[path]);});},
        onSnapshot:function(next){var last=null,t0=Date.now();subs.push({tick:function(all){if(Date.now()-t0<1500)return;var s=JSON.stringify(all[path]);if(s!==last){last=s;next(docSnap(path.split('/').pop(),all[path]));}}});return function(){};}};},
      collection:function(cp){return {onSnapshot:function(next){var prev=null;setTimeout(function(){next({docs:[],size:0,empty:true,docChanges:function(){return [];},metadata:{fromCache:true,hasPendingWrites:false}});},0);subs.push({tick:function(all){
        var cur={};Object.keys(all).forEach(function(k){if(k.indexOf(cp+'/')===0&&k.split('/').length===2)cur[k.split('/')[1]]=all[k];});
        var sig=JSON.stringify(cur);if(prev!==null&&sig===prev.sig)return;
        var changes=[];var old=prev?prev.cur:{};
        Object.keys(cur).forEach(function(id){if(!(id in old))changes.push({type:'added',doc:docSnap(id,cur[id])});else if(JSON.stringify(old[id])!==JSON.stringify(cur[id]))changes.push({type:'modified',doc:docSnap(id,cur[id])});});
        Object.keys(old).forEach(function(id){if(!(id in cur))changes.push({type:'removed',doc:docSnap(id,old[id])});});
        prev={sig:sig,cur:cur};
        var docs=Object.keys(cur).sort().map(function(id){return docSnap(id,cur[id]);});
        next({docs:docs,size:docs.length,empty:!docs.length,docChanges:function(){return changes;},metadata:{fromCache:false,hasPendingWrites:false}});}});return function(){};}};}
    };return db;}
  var db=mk();
  window.claude={use:function(n){return Promise.resolve(n==='db'?db:null);}};
})();`;
async function device(b, ls, withDb=true) {
  const ctx = await b.newContext({ viewport: { width: 1100, height: 800 } });
  await ctx.exposeFunction('__dbSet', (p, j) => { writes++; store[p] = stable(JSON.parse(j)); });
  await ctx.exposeFunction('__dbDel', (p) => { writes++; delete store[p]; });
  await ctx.exposeFunction('__dbAll', () => JSON.parse(JSON.stringify(store)));
  if (withDb) await ctx.addInitScript(MOCK);
  if (ls) await ctx.addInitScript((s) => { if (!localStorage.getItem('mathsNinja.v1')) localStorage.setItem('mathsNinja.v1', s); }, JSON.stringify(ls));
  const pg = await ctx.newPage(); const errs = [];
  pg.on('pageerror', e => errs.push(e.message));
  await pg.goto(process.env.APP_URL||''+require('url').pathToFileURL(require('path').join(__dirname,'..','index.html')).href+'');
  pg.errs = errs; return pg;
}
const ty={};['compter','placer','lire','ecouter','mot','suite','avantapres','dizaines','addition','soustraction','manque', 'decomposer', 'trois', 'egal', 'addposee','souposee','doubles','moities','comparer','enigme','dessin','tableau20','tableau100'].forEach(k=>ty[k]=k!=='dessin'&&k!=='placer'&&k!=='ecouter'&&k!=='mot'&&k!=='comparer'&&k!=='egal'&&k!=='decomposer');
const ok = (c, m) => { if (!c) { console.error('FAIL ' + m); process.exitCode = 1; } };
const wait = ms => new Promise(r => setTimeout(r, ms));
const names = pg => pg.$$eval('#screen .prof', b => b.map(x => x.firstChild.textContent));
(async () => {
  const b = await chromium.launch();
  const d1 = await device(b, { profiles: [{ name: 'Paolo', level: 2, stars: 37, missions: 5, stats: {addition:{ok:9,tot:10}}, history: [{d:1,level:2,ok:9,n:10}] }, { name: 'Luca', level: 1, stars: 3, missions: 1, stats: {}, history: [] }], cur: 0, settings: { qcount: 5, sound: false, autoread: false, types: ty } });
  await wait(3500);
  ok(store['profiles/paolo'] && store['profiles/luca'] && store['settings/famille'], 'A upload');
  console.log('A store keys', Object.keys(store).sort().join(','), 'paolo stars', store['profiles/paolo']?.stars, '| d1 sync:', await d1.$eval('.syncLine', e => e.textContent));
  const w = writes;
  const d2 = await device(b, null);
  await wait(3500);
  ok((await names(d2)).join() === 'Luca,Paolo', 'B profils récupérés, sans Ninja 1/2');
  ok(!Object.keys(store).some(k => /ninja/.test(k)), 'B pas de profil par défaut envoyé');
  ok(store['settings/famille'].qcount === 5, 'B réglages de la famille non écrasés');
  ok(writes === w, 'B ouvrir un appareil n’écrit rien');
  console.log('B d2 profiles', await names(d2), 'qcount', await d2.evaluate(() => JSON.parse(localStorage.getItem('mathsNinja.v1')).settings.qcount));
  // d2 plays mission as Paolo
  await d2.click('#screen .prof:has-text("Paolo")'); await wait(200); await d2.click('#freeBtn'); await d2.click('#go');
  for (let i = 0; i < 5; i++) {
    await wait(300);
    const q = await d2.evaluate(() => { const M = window.__mn.state(); const q = M.qs[M.i]; return { blanks: q.blanks }; });
    for (const v of q.blanks) { for (const c of String(v)) await d2.click('.pad button[data-d="' + c + '"]'); await d2.click('.pad .okb'); }
    await d2.click('#go2');
  }
  await wait(2500);
  ok(store['profiles/paolo'].stars === 42, 'C stars synced');
  console.log('C store paolo stars', store['profiles/paolo'].stars, 'missions', store['profiles/paolo'].missions, '| d1 home text:', await d1.$eval('.rank', e => e.textContent));
  const w0 = writes; await wait(3000); ok(writes === w0, 'D no write loop'); console.log('D idle writes', writes - w0);
  // rename Luca -> Lucas on d1
  await d1.focus('#parentBtn'); await d1.keyboard.press('Enter');
  await wait(300);
  const opened = await d1.$('#parentModal.show [data-n="1"]');
  if (opened) { await opened.fill('Lucas'); await opened.dispatchEvent('change'); }
  await d1.click('#pclose'); await wait(2500);
  ok(store['profiles/lucas'] && store['profiles/luca'].supprime && !store['profiles/luca'].name, 'E rename');
  console.log('E store', Object.keys(store).sort().join(','), '| d2 profiles', await d2.evaluate(() => JSON.parse(localStorage.getItem('mathsNinja.v1')).profiles.map(p=>p.name)));
  // device3 with pre-sync Paolo data
  const d3 = await device(b, { profiles: [{ name: 'paolo', level: 3, stars: 90, missions: 2, stats: {}, history: [{d:2,level:3,ok:5,n:5}] }], cur: 0, settings: { qcount: 10, sound: false, autoread: false, types: ty } });
  await wait(2500);
  ok(store['profiles/paolo'].stars === 90 && store['profiles/paolo'].history.length === 3, 'F merge');
  console.log('F store paolo', JSON.stringify({s:store['profiles/paolo'].stars,m:store['profiles/paolo'].missions,l:store['profiles/paolo'].level,h:store['profiles/paolo'].history.length,name:store['profiles/paolo'].name}), 'd3 profiles', await names(d3));
  const w1 = writes; await wait(3000); console.log('F idle writes', writes - w1);
  // restaurer une sauvegarde : elle l'emporte sur la base et arrive sur les autres appareils
  await d1.focus('#parentBtn'); await d1.keyboard.press('Enter');
  await d1.setInputFiles('#bkFile', require('path').join(__dirname, 'fixtures', 'sauvegarde-v1.json'));
  await d1.click('#bkYes'); await wait(2500);
  ok(store['profiles/paolo'].stars === 42 && store['profiles/elodie'] && store['profiles/lucas'], 'H import envoyé à la base');
  ok(await d2.evaluate(() => JSON.parse(localStorage.getItem('mathsNinja.v1')).profiles.find(p => p.name === 'Paolo').stars) === 42, 'H import reçu par un autre appareil');
  // mots ajoutés par un parent : partagés entre appareils
  await d1.evaluate(() => { const e = document.getElementById('mots'); e.value = ' toujours, les, il était,toujours '; e.dispatchEvent(new Event('change')); });
  await wait(2500);
  const who = await d1.evaluate(() => { const s = JSON.parse(localStorage.getItem('mathsNinja.v1')); return s.profiles[s.cur].name; }), whoKey = 'profiles/' + who.normalize('NFD').replace(/[^a-zA-Z]/g, '').toLowerCase();
  ok(JSON.stringify(store[whoKey].reglages.mots) === '["toujours","il était"]' && !store['settings/famille'].mots, 'I mots ajoutés envoyés pour cet enfant seulement, sans doublon');
  ok(Object.keys(store[whoKey].reglages.motsLe).sort().join() === 'm:il était,m:toujours', 'I date d’ajout partagée');
  const conf2 = n => d2.evaluate(n => JSON.parse(localStorage.getItem('mathsNinja.v1')).profiles.find(p => p.name === n).reglages, n);
  ok((await conf2(who)).mots.includes('il était'), 'I mots ajoutés reçus');
  await d1.click('[data-e="mixte"]'); await wait(2500);
  ok((await conf2(who)).ecriture === 'mixte', 'J écriture des cartes partagée');
  // une erreur à revoir passe d'un appareil à l'autre, en gardant les données d'une version plus ancienne
  await d1.click('#pclose'); await d1.click('#screen .prof:has-text("Paolo")'); await d1.click('#freeBtn'); await d1.click('[data-s="fr"]'); await d1.click('[data-only="fr-montrer"]');
  await d1.click('#pno'); await d1.click('#pyes'); await d1.click('#quit'); await wait(2500);
  ok(store['profiles/paolo'].revoir.length === 1 && await d2.evaluate(() => JSON.parse(localStorage.getItem('mathsNinja.v1')).profiles.find(p => p.name === 'Paolo').revoir.length) === 1, 'K erreur à revoir partagée');
  ok(Object.keys(store['profiles/paolo'].suivi).some(k => k.startsWith('l:')), 'K acquis partagés');
  await d1.click('#meBtn'); await d1.click('[data-k="t"][data-v="cape"]'); await d1.click('#meOk'); await wait(2500);
  ok(store['profiles/paolo'].look.t === 'cape' && await d2.evaluate(() => JSON.parse(localStorage.getItem('mathsNinja.v1')).profiles.find(p => p.name === 'Paolo').look.t) === 'cape', 'K portrait partagé');
  const w2 = writes; await wait(1500); ok(writes === w2, 'K pas de boucle');
  const saved = pg => pg.evaluate(() => JSON.parse(localStorage.getItem('mathsNinja.v1')).profiles.map(p => p.name));
  // suppression : un appareil éteint à ce moment-là ne fait pas revenir le profil
  const off = await d3.evaluate(() => localStorage.getItem('mathsNinja.v1')); ok(/Lucas/.test(off), 'L profil présent avant'); await d3.close();
  const del = async (pg, name) => { await pg.focus('#parentBtn'); await pg.keyboard.press('Enter'); const i = await pg.$$eval('[data-n]', (e, n) => e.findIndex(x => x.value === n), name); await pg.click('[data-del="' + i + '"]'); await pg.fill('#delName', name); await pg.click('#delYes'); await pg.click('#pclose'); };
  await del(d1, 'Lucas'); await wait(2500);
  ok(store['profiles/lucas'].supprime && !(await saved(d2)).includes('Lucas'), 'L supprimé des autres appareils');
  const d5 = await device(b, JSON.parse(off)); await wait(3000);
  ok(!(await saved(d5)).includes('Lucas') && store['profiles/lucas'].supprime && (await saved(d5)).includes('Paolo'), 'L appareil éteint : le profil ne revient pas');
  // le même prénom peut être recréé, et arrive partout
  await d1.focus('#parentBtn'); await d1.keyboard.press('Enter'); await d1.fill('#newName', 'Lucas'); await d1.click('#addName'); await d1.click('#pclose'); await wait(2500);
  ok(store['profiles/lucas'].name === 'Lucas' && store['profiles/lucas'].stars === 0 && (await saved(d1)).includes('Lucas') && (await saved(d2)).includes('Lucas') && (await saved(d5)).includes('Lucas'), 'L profil recréé');
  const w3 = writes; await wait(1500); ok(writes === w3, 'L pas de boucle');
  const d4 = await device(b, null, false); await wait(5600);
  console.log('G no db:', await d4.$eval('.syncLine', e => e.textContent));
  ok(![d1, d2, d3, d4, d5].some(d => d.errs.length), 'page errors');
  await b.close();
  console.log(process.exitCode ? 'sync: FAIL' : 'sync: OK');
})();
