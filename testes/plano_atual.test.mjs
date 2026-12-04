/**
 * O plano com que a app arranca sem nada gravado: o ciclo em curso.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { nucleo } from './nucleo.mjs';

const { PLANO_CICLO_ATUAL: A, PLANO_CONFIG_PADRAO: P, gerarPlano, validarPlano } = nucleo;
const copia = x => JSON.parse(JSON.stringify(x));

test('plano atual: passa as 17 regras', () => {
  assert.deepEqual(validarPlano(gerarPlano(copia(A))), []);
});

test('plano atual: arranca numa segunda, com o agachamento a abrir', () => {
  const p = gerarPlano(copia(A));
  assert.equal(p.calendario[0].dias.segunda.data, '2026-11-23');
  assert.equal(new Date(A.dataInicio + 'T12:00:00Z').getUTCDay(), 1);
  assert.equal(A.lifts[0], 'AGACHAMENTO');
});

test('plano atual: maximos e cargas do ciclo em curso; o ciclo 1 nao muda', () => {
  assert.deepEqual([A.lift.MORTO.max, A.lift.SUPINO.max, A.lift.AGACHAMENTO.max, A.lift.OMBRO.max], [217.5, 127.5, 165, 65]);
  assert.equal(A.acc.find(a => a[0] === 'Goblet Squat')[2], 92.5);
  assert.equal(A.acc.some(a => a[0] === 'Leg Extension Machine'), false);
  assert.equal(P.dataInicio, '2026-08-31');
  assert.equal(P.lift.MORTO.max, 180);
  assert.notEqual(A.acc, P.acc);
});
