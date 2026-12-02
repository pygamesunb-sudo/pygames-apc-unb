import test from 'node:test';
import assert from 'node:assert/strict';
import { rollSurprise } from './surpriseRoll.js';

test('a rolagem visita 14 valores e termina no ultimo, sem outra acao', () => {
  const seen = [];
  const timers = [];
  let finished = 0;
  let generated = 0;
  rollSurprise({
    pick: () => seen.length,
    onValue: (value) => seen.push(value),
    schedule: (fn) => {
      timers.push(fn);
    },
    onFinish: () => {
      finished += 1;
    },
  });
  while (timers.length) timers.shift()();
  assert.equal(seen.length, 14);
  assert.equal(seen.at(-1), 13);
  assert.equal(finished, 1);
  assert.equal(generated, 0);
});
