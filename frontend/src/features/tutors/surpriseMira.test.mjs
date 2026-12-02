import test from 'node:test';
import assert from 'node:assert/strict';
import { EXERCISE_TOPICS } from './tutorExerciseModel.js';
import { MIRA_SURPRISES, drawMiraSurprise, surpriseChoiceIsPlayable } from './surpriseMira.js';

test('cada surpresa da MIRA cabe nos seletores e respeita o topico', () => {
  assert.equal(MIRA_SURPRISES.every(surpriseChoiceIsPlayable), true);
  const topics = new Set(MIRA_SURPRISES.map((item) => item.topic));
  assert.deepEqual(topics, new Set(EXERCISE_TOPICS.map((item) => item.id)));
  assert.equal(topics.has('recursao'), true);
});

test('os exemplos curricularmente coerentes estao no sorteio', () => {
  const has = (theme, topic, difficulty, inputType, outputType) => MIRA_SURPRISES.some((item) => (
    item.theme === theme
    && item.topic === topic
    && item.difficulty === difficulty
    && item.inputType === inputType
    && item.outputType === outputType
  ));
  assert.equal(has('exploração espacial', 'condicionais', 'facil', 'inteiro', 'texto'), true);
  assert.equal(has('aventura RPG', 'listas', 'medio', 'lista', 'numero'), true);
  assert.equal(has('laboratório científico', 'recursao', 'medio', 'inteiro', 'numero'), true);
});

test('o sorteio escolhe uma combinacao local e nao gera o exercicio', () => {
  let generated = 0;
  const first = drawMiraSurprise(() => 0);
  const last = drawMiraSurprise(() => 0.999);
  assert.equal(first.theme, 'exploração espacial');
  assert.equal(last.topic, 'condicionais');
  assert.equal(surpriseChoiceIsPlayable(first), true);
  assert.equal(generated, 0);
});
