// Lance tous les fichiers *.test.js en même temps (ou ceux dont le nom contient l'argument) ; échoue si l'un d'eux échoue.
// La page est servie en HTTP local : en file://, Chromium perd souvent localStorage quand un test recharge la page.
const { spawn } = require('child_process');
const fs = require('fs'), path = require('path'), http = require('http');
const page = path.join(__dirname, '..', 'index.html'), only = process.argv[2] || '';
const files = fs.readdirSync(__dirname).filter(f => f.endsWith('.test.js') && f.includes(only));
if (!files.length) { console.error('Aucun test : ' + only); process.exit(1); }
const server = http.createServer((q, r) => { r.setHeader('Content-Type', 'text/html; charset=utf-8'); r.end(fs.readFileSync(page)); });
server.listen(0, '127.0.0.1', () => { const env = { ...process.env, APP_URL: 'http://127.0.0.1:' + server.address().port + '/' };
  Promise.all(files.map(f => new Promise(done => {
    let out = '';
    const p = spawn(process.execPath, [path.join(__dirname, f)], { env });
    p.stdout.on('data', d => out += d); p.stderr.on('data', d => out += d);
    p.on('close', code => { console.log('--- ' + f + (code ? ' : ÉCHEC' : '') + '\n' + out.trim()); done(code); });
  }))).then(codes => process.exit(codes.some(Boolean) ? 1 : 0)); });
