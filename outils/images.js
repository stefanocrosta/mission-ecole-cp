/* Prépare les images et les écrit dans index.html, entre les balises <script id="images"> … </script>.
     node outils/images.js                 toutes les images de images/images.json
     node outils/images.js --prendre       télécharge d'abord dans images/iconoforge/ les originaux qui manquent (vérifie CC0)
     node outils/images.js --structure id  liste les éléments d'un original, avec leur numéro et leur cadre
   Pour chaque clé de images.json :
     id      image d'Iconoforge (images/iconoforge/<id>.svg)       maison  dessin à nous (images/maison/<nom>.svg)
     sans    éléments à enlever, par leur numéro ("1.4" = 5e enfant du 2e élément), une fois le décor enlevé
     garde   ne garder que ces éléments                            efface  début du tracé (d) des éléments à enlever
     ajout   SVG ajouté par-dessus
   Le fond (groupe « decor » ou rectangle plein) est toujours enlevé, puis l'image est cadrée en carré. */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const R = path.join(__dirname, '..'), SITE = 'https://iconoforge.forge.apps.education.fr/', A = process.argv.slice(2);
const map = JSON.parse(fs.readFileSync(R + '/images/images.json', 'utf8')), original = id => R + '/images/iconoforge/' + id + '.svg';

async function prendre() {
  for (const id of new Set(Object.values(map).map(x => x.id).filter(Boolean))) {
    if (fs.existsSync(original(id))) continue;
    const get = async u => { const r = await fetch(SITE + u); if (!r.ok) throw new Error(u + ' : ' + r.status); return r; };
    const f = await (await get('catalogue/fiches/' + id + '.json')).json();
    if (f.licence !== 'CC0-1.0') throw new Error(id + ' : licence ' + f.licence);
    const s = await (await get(f.fichiers.svg)).text();
    if (/<script|foreignObject|<image|\son[a-z]+=|href="[^#]/i.test(s)) throw new Error(id + ' : contenu refusé');
    fs.writeFileSync(original(id), s); console.log('pris', id);
  }
}
/* dans la page : enlève le fond, applique les retouches, cadre en carré */
async function preparer({ src, o, structure }) {
  const s = new DOMParser().parseFromString(src, 'image/svg+xml').documentElement, dec = s.querySelector('#decor');
  if (dec) { dec.querySelectorAll('defs,linearGradient,radialGradient').forEach(e => s.insertBefore(e, s.firstChild)); dec.remove(); }
  else { const q = [...s.children].find(e => e.tagName === 'rect' && +e.getAttribute('width') >= 400 && +e.getAttribute('height') >= 300); if (q) q.remove(); }
  const UTILE = /^(defs|linearGradient|radialGradient|clipPath|mask|style)$/;
  if (structure) {
    document.body.innerHTML = ''; document.body.append(document.importNode(s, true)); const v = document.querySelector('svg'), z = v.getBoundingClientRect(), k = 400 / z.width, l = [];
    (function w(e, p, n) { [...e.children].forEach((c, i) => { if (UTILE.test(c.tagName)) return; const q = c.getBoundingClientRect(); l.push(p + i + ' ' + c.tagName + ' ' + (c.getAttribute('fill') || '') + ' [' + [q.x - z.x, q.y - z.y, q.right - z.x, q.bottom - z.y].map(t => Math.round(t * k)).join() + ']'); if (c.tagName === 'g' && n < 2) w(c, p + i + '.', n + 1); }); })(v, '', 0); return l.join('\n');
  }
  const at = p => { const e = p.split('.').reduce((e, n) => e && e.children[+n], s); if (!e) throw new Error('élément ' + p + ' absent'); return e; };
  const out = (o.sans || []).map(at); if (o.garde) { const g = o.garde.map(at); [...s.children].forEach(e => { if (!UTILE.test(e.tagName) && !g.includes(e)) out.push(e); }); }
  (o.efface || []).forEach(d => { const l = [...s.querySelectorAll('path')].filter(e => e.getAttribute('d').startsWith(d)); if (!l.length) throw new Error('tracé absent : ' + d); out.push(...l); });
  out.forEach(e => e.remove());
  if (o.ajout) { const g = new DOMParser().parseFromString('<svg xmlns="http://www.w3.org/2000/svg">' + o.ajout + '</svg>', 'image/svg+xml').documentElement; [...g.children].forEach(e => s.append(e)); }
  s.setAttribute('viewBox', '0 0 400 300'); s.setAttribute('width', 800); s.setAttribute('height', 600);
  const im = new Image(); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(s)); await im.decode();
  const c = document.createElement('canvas'); c.width = 800; c.height = 600; const x = c.getContext('2d'); x.drawImage(im, 0, 0, 800, 600); const a = x.getImageData(0, 0, 800, 600).data;
  let x0 = 800, y0 = 600, x1 = 0, y1 = 0; for (let y = 0; y < 600; y++) for (let k = 0; k < 800; k++) if (a[(y * 800 + k) * 4 + 3] > 25) { x0 = Math.min(x0, k); x1 = Math.max(x1, k); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const m = Math.max(x1 - x0, y1 - y0) / 2 * 1.06, r = v => Math.round(v * 10) / 10;
  s.removeAttribute('width'); s.removeAttribute('height'); s.setAttribute('viewBox', [(x0 + x1) / 4 - m / 2, (y0 + y1) / 4 - m / 2, m, m].map(r).join(' ')); return new XMLSerializer().serializeToString(s);
}
(async () => {
  if (A.includes('--prendre')) await prendre();
  const b = await chromium.launch(), p = await b.newPage();
  if (A[0] === '--structure') { console.log(await p.evaluate(preparer, { src: fs.readFileSync(original(A[1]), 'utf8'), structure: true })); return b.close(); }
  const { optimize } = require('svgo'), res = {};
  for (const [k, o] of Object.entries(map)) {
    const src = fs.readFileSync(o.maison ? R + '/images/maison/' + o.maison + '.svg' : original(o.id), 'utf8');
    let s; try { s = await p.evaluate(preparer, { src, o }); } catch (e) { throw new Error(k + ' : ' + e.message); }
    res[k] = optimize(s, { multipass: true, floatPrecision: 2, plugins: [{ name: 'preset-default', params: { overrides: { removeViewBox: false } } }] }).data;
  }
  await b.close();
  const f = R + '/index.html', h = fs.readFileSync(f, 'utf8'), re = /(<script id="images">)[\s\S]*?(<\/script>)/;
  if (!re.test(h)) throw new Error('balise <script id="images"> absente');
  const js = '\n/* Fait par outils/images.js : ne pas modifier ici. Images : images/images.json. Iconoforge (CC0), https://iconoforge.forge.apps.education.fr/ */\nvar IMG={\n' + Object.entries(res).map(([k, v]) => k + ':' + JSON.stringify(v).replace(/<\//g, '<\\/')).join(',\n') + '\n};\n';
  fs.writeFileSync(f, h.replace(re, (m, x, y) => x + js + y)); console.log(Object.keys(res).length + ' images, ' + Math.round(js.length / 1024) + ' Ko');
})().catch(e => { console.error(e.message); process.exit(1); });
