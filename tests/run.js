// Lance tous les fichiers *.test.js en même temps ; échoue si l'un d'eux échoue.
const { spawn } = require('child_process');
const fs = require('fs'), path = require('path');
const files = fs.readdirSync(__dirname).filter(f => f.endsWith('.test.js'));
Promise.all(files.map(f => new Promise(done => {
  let out = '';
  const p = spawn(process.execPath, [path.join(__dirname, f)]);
  p.stdout.on('data', d => out += d); p.stderr.on('data', d => out += d);
  p.on('close', code => { console.log('--- ' + f + (code ? ' : ÉCHEC' : '') + '\n' + out.trim()); done(code); });
}))).then(codes => process.exit(codes.some(Boolean) ? 1 : 0));
