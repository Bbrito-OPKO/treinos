// Lanca a ponte Treinos <-> Hermes sem janela e sai logo. Corre de 5 em 5 min pela tarefa Treinos_IA_Hermes
// (conhost.exe --headless node.exe arrancar_ia_hermes.js): se ja houver um vivo, o novo ve a porta 8813 ocupada e sai logo.
//
// O servidor fica solto (`detached`, sem entradas nem saidas): vive depois de a tarefa acabar, por isso o limite de
// tempo da tarefa e a paragem por bateria nao lhe chegam. Fica tambem sem consola: tudo o que ele lance precisa de
// `windowsHide: true`, senao abre uma janela no ecra.
// Nao se lanca por outro conhost: sem entradas, o `conhost --headless` fecha antes de o node arrancar.
// Sai com 0 se lancou, 1 se nao (a tarefa mostra-o no ultimo resultado).
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');

const SERVIDOR = path.join(__dirname, 'ia_hermes.js');

if (!fs.existsSync(SERVIDOR)) {
  console.error('nao encontrei ' + SERVIDOR);
  process.exitCode = 1;
} else {
  const p = spawn(process.execPath, [SERVIDOR], { cwd: path.dirname(SERVIDOR), detached: true, stdio: 'ignore', windowsHide: true });
  p.on('error', function (e) { console.error('nao consegui lancar ' + SERVIDOR + ': ' + e.message); process.exitCode = 1; });
  p.unref();
}
