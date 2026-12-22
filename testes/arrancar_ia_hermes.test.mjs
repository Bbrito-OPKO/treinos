/*
 * O vostro/arrancar_ia_hermes.js: lanca o servidor, sai, e o servidor fica vivo, sem janela e sem pai.
 * Corre uma COPIA do programa numa pasta do %TEMP%, com um servidor de ensaio numa porta livre escolhida pelo Windows.
 * O servidor verdadeiro (porta 8813) nunca se lanca.
 *   node --test testes/arrancar_ia_hermes.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.join(AQUI, '..');
const PROGRAMA = 'vostro/arrancar_ia_hermes.js';
const CONHOST = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'conhost.exe');
const espera = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };

// O servidor de ensaio: diz quem e, e o que o arranque lhe deu. Fecha-se sozinho ao fim de 60 s.
const ENSAIO = `
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const eu = { pid: process.pid, args: process.argv.slice(2), cwd: process.cwd(), consola: [0, 1, 2].some(function (f) { return require('node:tty').isatty(f); }), teste: process.env.ARRANQUE_TESTE || null };
const s = http.createServer(function (q, r) { r.end(JSON.stringify(eu)); if (q.url === '/fechar') setTimeout(function () { process.exit(0); }, 50); });
s.listen(0, '127.0.0.1', function () { const f = path.join(__dirname, 'porta.txt'); fs.writeFileSync(f + '.novo', String(s.address().port)); fs.renameSync(f + '.novo', f); });
setTimeout(function () { process.exit(0); }, 60000);
`;

function montar(comServidor) {
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'arranque teste-'));   // com um espaco no caminho, de proposito
  const prog = path.join(raiz, PROGRAMA);
  const servidor = path.join(path.dirname(prog), 'ia_hermes.js');
  fs.mkdirSync(path.dirname(prog), { recursive: true });
  fs.mkdirSync(path.dirname(servidor), { recursive: true });
  fs.copyFileSync(path.join(RAIZ, PROGRAMA), prog);
  if (comServidor) fs.writeFileSync(servidor, ENSAIO);
  return { raiz, prog, servidor, porta: path.join(path.dirname(servidor), 'porta.txt') };
}
// Corre e espera pelo FIM do processo lancado -> { rc, err, largou }. largou = as saidas fecharam-se tambem: o servidor
// que ficou vivo nao as herdou.
function correr(exe, args) {
  return new Promise(function (ok, mau) {
    const p = spawn(exe, args, { windowsHide: true, env: Object.assign({}, process.env, { ARRANQUE_TESTE: 'sim' }) });
    let err = '';
    p.stderr.on('data', function (b) { err += b; });
    p.stdout.resume();
    const t = setTimeout(function () { p.kill(); mau(new Error('nao saiu ao fim de 20 s')); }, 20000);
    p.on('error', mau);
    let largou = false;
    p.on('close', function () { largou = true; });
    p.on('exit', function (rc) { clearTimeout(t); setTimeout(function () { ok({ rc, err, largou }); }, 1000); });
  });
}
async function ler(m, rota) {
  for (let i = 0; i < 100 && !fs.existsSync(m.porta); i++) await espera(100);
  assert.ok(fs.existsSync(m.porta), 'o servidor de ensaio arrancou');
  return (await fetch('http://127.0.0.1:' + fs.readFileSync(m.porta, 'utf8') + (rota || '/'))).json();
}

for (const [nome, exe, antes] of [['pelo conhost, como na tarefa', CONHOST, ['--headless', process.execPath]], ['pelo node', process.execPath, []]]) {
  test('arranque ' + nome + ': sai logo e o servidor fica vivo', async function () {
    const m = montar(true);
    let vivo = false;
    try {
      const r = await correr(exe, antes.concat(m.prog));
      assert.deepEqual([r.rc, r.err, r.largou], [0, '', true]);
      const eu = await ler(m);
      vivo = true;
      await espera(2500);   // tempo para um servidor preso ao conhost cair com ele
      assert.equal((await ler(m)).pid, eu.pid, 'o mesmo servidor ainda responde depois de o arranque acabar');
      assert.equal(eu.consola, false, 'sem consola: nenhuma janela');
      assert.deepEqual(eu.args, []);
      assert.equal(fs.realpathSync(eu.cwd), fs.realpathSync(path.dirname(m.servidor)));
      assert.equal(eu.teste, 'sim', 'o ambiente passa');
    } finally {
      if (vivo) { await ler(m, '/fechar'); await espera(400); }
      fs.rmSync(m.raiz, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    }
  });
}

test('arranque sem o ficheiro do servidor: sai com 1 e diz qual falta', async function () {
  const m = montar(false);
  try {
    const r = await correr(process.execPath, [m.prog]);
    assert.equal(r.rc, 1);
    assert.equal(r.err.trim(), 'nao encontrei ' + m.servidor);
  } finally { fs.rmSync(m.raiz, { recursive: true, force: true }); }
});

test('o servidor que se lanca existe no repositorio', function () {
  assert.ok(fs.existsSync(path.join(path.dirname(path.join(RAIZ, PROGRAMA)), 'ia_hermes.js')));
});

test('o que o servidor lanca leva windowsHide (ele nao tem consola)', function () {
  const pasta = path.dirname(path.join(path.dirname(path.join(RAIZ, PROGRAMA)), 'ia_hermes.js'));
  const maus = [];
  for (const f of fs.readdirSync(pasta).filter(function (x) { return x.endsWith('.js') && !/^(testar|arrancar)/.test(x); })) {
    const s = fs.readFileSync(path.join(pasta, f), 'utf8');
    for (const x of s.matchAll(/(?<![\w.])(?:cp\.)?(?:spawn|execFile)(?:Sync)?\(/g)) {
      // a chamada inteira, ate fechar o parentese
      let n = 0, i = x.index + x[0].length - 1;
      do { if (s[i] === '(') n++; else if (s[i] === ')') n--; i++; } while (n && i < s.length);
      if (!/windowsHide:\s*true/.test(s.slice(x.index, i))) maus.push(f + ': ' + s.slice(x.index, i).slice(0, 80));
    }
  }
  assert.deepEqual(maus, []);
});
