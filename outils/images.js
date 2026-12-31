/* Prépare les images et les écrit dans index.html, entre les balises <script id="images"> … </script>.
     node outils/images.js                 toutes les images de images/images.json
     node outils/images.js --prendre       télécharge d'abord dans images/iconoforge/ les originaux qui manquent (vérifie CC0)
     node outils/images.js --structure id  liste les éléments d'un original, avec leur numéro et leur cadre
   Pour chaque clé de images.json :
     id      image d'Iconoforge (images/iconoforge/<id>.svg)       maison  dessin à nous (images/maison/<nom>.svg)
     sans    éléments à enlever, par leur numéro ("1.4" = 5e enfant du 2e élément), une fois le décor enlevé
     garde   ne garder que ces éléments                            efface  début du tracé (d) des éléments à enlever
     ajout   SVG ajouté par-dessus
     calques image composée, du fond vers l'avant ; chaque calque est l'un de :
               { "maison": nom }                     un dessin de images/maison/
               { "svg": "<path …/>" }                du SVG écrit ici
               { "id": …, "prends": ["1.4", "1.6-1.9"], "t": "translate(…) scale(…)", "teinte": [teinte°, saturation ×, clarté ×, clarté maximale touchée], "couleurs": {"#FFFFFF": "#F0D48A"} }
     dessus  SVG ajouté après la coupe et le trou
     coupe   chemin SVG (repère 400 × 300) hors duquel rien n'est montré       trou    chemin SVG découpé dans l'image
     cadre   [x, y, côté] : cadrage choisi, au lieu du contour de l'image      teinte  comme pour un calque
   Le fond (groupe « decor » ou rectangle plein) est toujours enlevé, puis l'image est cadrée en carré. */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const R = path.join(__dirname, '..'), SITE = 'https://iconoforge.forge.apps.education.fr/', A = process.argv.slice(2);
const map = JSON.parse(fs.readFileSync(R + '/images/images.json', 'utf8')), original = id => R + '/images/iconoforge/' + id + '.svg';

async function prendre() {
  for (const id of new Set(Object.values(map).flatMap(x => [x.id, ...(x.calques || []).map(c => c.id)]).filter(Boolean))) {
    if (fs.existsSync(original(id))) continue;
    const get = async u => { const r = await fetch(SITE + u); if (!r.ok) throw new Error(u + ' : ' + r.status); return r; };
    const f = await (await get('catalogue/fiches/' + id + '.json')).json();
    if (f.licence !== 'CC0-1.0') throw new Error(id + ' : licence ' + f.licence);
    const s = await (await get(f.fichiers.svg || Object.values(f.fichiers).find(u => /\.svg$/.test(u)))).text();
    if (/<script|foreignObject|<image|\son[a-z]+=|href="[^#]/i.test(s)) throw new Error(id + ' : contenu refusé');
    fs.writeFileSync(original(id), s); console.log('pris', id);
  }
}
/* dans la page : enlève le fond, applique les retouches, cadre en carré */
async function preparer({ src, o, structure, calques }) {
  const NS = 'http://www.w3.org/2000/svg', lire = t => new DOMParser().parseFromString(t, 'image/svg+xml').documentElement;
  const teindre = (root, [dh, ks, kl, max = 1]) => root.querySelectorAll('*').forEach(e => ['fill', 'stroke', 'stop-color'].forEach(a => { const v = e.getAttribute(a) || '', m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(v); if (!m) return;
    const h = m[1].length === 3 ? [...m[1]].map(c => c + c).join('') : m[1], [r, g, b] = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255), M = Math.max(r, g, b), n = Math.min(r, g, b), d = M - n, l = (M + n) / 2, s = d ? d / (1 - Math.abs(2 * l - 1)) : 0; if (l > max) return;
    let H = d ? (M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60 : 0; H = (H + dh + 360) % 360; const S = Math.min(1, s * ks), L = Math.min(.97, l * kl), C = (1 - Math.abs(2 * L - 1)) * S;
    e.setAttribute(a, '#' + [0, 8, 4].map(k => { const t = (k + H / 30) % 12; return Math.round((L - C / 2 * Math.max(-1, Math.min(t - 3, 9 - t, 1))) * 255).toString(16).padStart(2, '0'); }).join('')); }));
  if (calques) { /* un seul SVG avec tous les calques ; les identifiants reçoivent un préfixe par calque */
    const out = lire('<svg xmlns="' + NS + '" viewBox="0 0 400 300"/>');
    calques.forEach((c, i) => { const q = lire(c.texte.replace(/\bid="/g, 'id="c' + i + '-').replace(/url\(#/g, 'url(#c' + i + '-')), g = document.createElementNS(NS, 'g'); if (c.t) g.setAttribute('transform', c.t);
      const dec = q.querySelector('#c' + i + '-decor'); if (dec) { dec.querySelectorAll('defs,linearGradient,radialGradient').forEach(e => q.insertBefore(e, q.firstChild)); dec.remove(); } else if (c.id) { const r = [...q.children].find(e => e.tagName === 'rect' && +e.getAttribute('width') >= 400 && +e.getAttribute('height') >= 300); if (r) r.remove(); }
      if (c.prends) { const at = p => { const e = p.split('.').reduce((e, n) => e && e.children[+n], q); if (!e) throw new Error(c.id + ' : élément ' + p + ' absent'); return e; }, l = [];
        c.prends.forEach(p => { const [a, b] = p.split('-'); if (!b) return l.push(at(a)); const k = a.lastIndexOf('.') + 1, u = a.slice(0, k); for (let n = +a.slice(k); n <= +b.slice(k); n++) l.push(at(u + n)); });
        const clones = l.map(e => { let x = e.cloneNode(true); for (let a = e.parentNode; a !== q; a = a.parentNode) if (a.attributes.length) { const w = document.createElementNS(NS, 'g'); [...a.attributes].forEach(t => { if (!/^(id|clip-path)$/.test(t.name)) w.setAttribute(t.name, t.value); }); w.append(x); x = w; } return x; });
        q.querySelectorAll('linearGradient,radialGradient,clipPath,mask').forEach(e => { if (!l.some(x => x.contains(e))) g.append(e.cloneNode(true)); }); g.append(...clones); }
      else g.append(...q.children);
      if (c.couleurs) g.querySelectorAll('*').forEach(e => ['fill', 'stroke'].forEach(a => { const v = c.couleurs[e.getAttribute(a)]; if (v) e.setAttribute(a, v); }));
      if (c.teinte) teindre(g, c.teinte); out.append(document.importNode(g, true)); });
    src = new XMLSerializer().serializeToString(out);
  }
  const s = lire(src), dec = s.querySelector('#decor');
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
  if (o.teinte) teindre(s, o.teinte);
  const dans = (nom, h) => { const g = document.createElementNS(NS, 'g'); [...s.children].forEach(e => { if (!/^(defs|linearGradient|radialGradient|clipPath|mask)$/.test(e.tagName)) g.append(e); }); [...lire('<svg xmlns="' + NS + '">' + h + '</svg>').children].forEach(e => s.prepend(document.importNode(e, true))); g.setAttribute(nom === 'coupe' ? 'clip-path' : 'mask', 'url(#' + nom + '-ici)'); s.append(g); };
  if (o.trou) dans('trou', '<mask id="trou-ici" maskUnits="userSpaceOnUse" x="-100" y="-100" width="600" height="500"><path d="M-100-100H500V400H-100Z" fill="#fff"/><path d="' + o.trou + '" fill="#000"/></mask>');
  if (o.coupe) dans('coupe', '<clipPath id="coupe-ici"><path d="' + o.coupe + '"/></clipPath>');
  if (o.dessus) [...lire('<svg xmlns="' + NS + '">' + o.dessus + '</svg>').children].forEach(e => s.append(document.importNode(e, true)));
  s.setAttribute('viewBox', '0 0 400 300'); s.setAttribute('width', 800); s.setAttribute('height', 600);
  const im = new Image(); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(s)); await im.decode();
  const c = document.createElement('canvas'); c.width = 800; c.height = 600; const x = c.getContext('2d'); x.drawImage(im, 0, 0, 800, 600); const a = x.getImageData(0, 0, 800, 600).data;
  let x0 = 800, y0 = 600, x1 = 0, y1 = 0; for (let y = 0; y < 600; y++) for (let k = 0; k < 800; k++) if (a[(y * 800 + k) * 4 + 3] > 25) { x0 = Math.min(x0, k); x1 = Math.max(x1, k); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const m = Math.max(x1 - x0, y1 - y0) / 2 * 1.06, r = v => Math.round(v * 10) / 10;
  s.removeAttribute('width'); s.removeAttribute('height'); s.setAttribute('viewBox', o.cadre ? [o.cadre[0], o.cadre[1], o.cadre[2], o.cadre[2]].join(' ') : [(x0 + x1) / 4 - m / 2, (y0 + y1) / 4 - m / 2, m, m].map(r).join(' ')); return new XMLSerializer().serializeToString(s);
}
(async () => {
  if (A.includes('--prendre')) await prendre();
  const b = await chromium.launch(), p = await b.newPage();
  if (A[0] === '--structure') { console.log(await p.evaluate(preparer, { src: fs.readFileSync(original(A[1]), 'utf8'), structure: true })); return b.close(); }
  const { optimize } = require('svgo'), res = {};
  for (const [k, o] of Object.entries(map)) {
    const texte = x => x.svg ? '<svg xmlns="http://www.w3.org/2000/svg">' + x.svg + '</svg>' : fs.readFileSync(x.maison ? R + '/images/maison/' + x.maison + '.svg' : original(x.id), 'utf8');
    const arg = o.calques ? { o, calques: o.calques.map(c => ({ ...c, texte: texte(c) })) } : { o, src: texte(o) };
    let s; try { s = await p.evaluate(preparer, arg); } catch (e) { throw new Error(k + ' : ' + e.message); }
    res[k] = optimize(s, { multipass: true, floatPrecision: 2, plugins: [{ name: 'preset-default', params: { overrides: { removeViewBox: false } } }] }).data;
  }
  await b.close();
  const f = R + '/index.html', h = fs.readFileSync(f, 'utf8'), re = /(<script id="images">)[\s\S]*?(<\/script>)/;
  if (!re.test(h)) throw new Error('balise <script id="images"> absente');
  const js = '\n/* Fait par outils/images.js : ne pas modifier ici. Images : images/images.json. Iconoforge (CC0), https://iconoforge.forge.apps.education.fr/ */\nvar IMG={\n' + Object.entries(res).map(([k, v]) => k + ':' + JSON.stringify(v).replace(/<\//g, '<\\/')).join(',\n') + '\n};\n';
  fs.writeFileSync(f, h.replace(re, (m, x, y) => x + js + y)); console.log(Object.keys(res).length + ' images, ' + Math.round(js.length / 1024) + ' Ko');
})().catch(e => { console.error(e.message); process.exit(1); });
