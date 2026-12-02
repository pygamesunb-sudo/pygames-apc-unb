import test from 'node:test';
import assert from 'node:assert/strict';
import {
  filterConversations,
  formatConversationDate,
  resumeTarget,
  tutorLabel,
} from './conversationLibrary.js';

const rows = [
  { conversation_id: '1', mode: 'apc', title: 'Laços com while', preview: 'como conto' },
  { conversation_id: '2', mode: 'python', title: 'Fatiar string', preview: 'indice' },
  { conversation_id: '3', mode: 'exercise_generator', title: 'Planeta — Condicionais', preview: '' },
  { conversation_id: '4', mode: 'assistant', title: 'Dúvida rápida', preview: 'print' },
  { conversation_id: '5', mode: 'exercise', title: 'Questão da lista', preview: '' },
];

test('a busca usa o título e não mistura o tutor', () => {
  const found = filterConversations(rows, { query: '  WHILE ' });
  assert.deepEqual(found.map((item) => item.conversation_id), ['1']);
});

test('o filtro separa o tutor e a MIRA reúne os dois modos', () => {
  assert.deepEqual(
    filterConversations(rows, { tutor: 'python' }).map((item) => item.conversation_id),
    ['2'],
  );
  assert.deepEqual(
    filterConversations(rows, { tutor: 'mira' }).map((item) => item.conversation_id),
    ['3', '5'],
  );
});

test('busca e filtro juntos não apagam as outras conversas da conta', () => {
  const found = filterConversations(rows, { query: 'string', tutor: 'apc' });
  assert.equal(found.length, 0);
  assert.equal(rows.length, 5);
});

test('retomar uma conversa antiga não pede criação de outra', () => {
  assert.equal(resumeTarget(rows[0]).kind, 'tutor');
  assert.equal(resumeTarget(rows[0]).createsConversation, false);
  assert.equal(resumeTarget(rows[3]).kind, 'assistant');
  assert.equal(resumeTarget(rows[4]).kind, 'reading');
  assert.equal(resumeTarget({}), null);
  assert.equal(tutorLabel('debug'), 'Debugador (DEBI)');
});

test('a data da última atividade sai do carimbo da conversa', () => {
  const label = formatConversationDate(
    { last_message_at: '2026-10-21T15:04:00+00:00' },
    (date) => date.toISOString(),
  );
  assert.equal(label, '2026-10-21T15:04:00.000Z');
  assert.equal(formatConversationDate({}), '');
});
