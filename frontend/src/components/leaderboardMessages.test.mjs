import assert from 'node:assert/strict';
import test from 'node:test';
import { leaderboardLoadError, retryLeaderboardLoad } from './leaderboardMessages.js';

test('falha de carga do ranking global mostra o erro da tela', () => {
  const message = leaderboardLoadError('score');
  assert.match(message, /ranking global/i);
  assert.doesNotMatch(message, /aprendizados/i);
});

test('tentar novamente recarrega a pagina sem trocar a rota', () => {
  let calls = 0;
  retryLeaderboardLoad(() => {
    calls += 1;
  });
  assert.equal(calls, 1);
});

test('falha de carga do placar de aprendizados tem mensagem propria', () => {
  const message = leaderboardLoadError('learning');
  assert.match(message, /aprendizados/i);
  assert.notEqual(message, leaderboardLoadError('score'));
});
