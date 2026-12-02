import assert from 'node:assert/strict';
import test from 'node:test';
import { HUB_HASH, VIEW, goToHub, resolveAuthenticatedView } from './navigation.js';

test('o hub e a rota inicial e os atalhos antigos caem nele', () => {
  assert.equal(HUB_HASH, '#hub');
  assert.equal(resolveAuthenticatedView(''), VIEW.HUB);
  assert.equal(resolveAuthenticatedView('home'), VIEW.HUB);
  assert.equal(resolveAuthenticatedView('beecrowd'), VIEW.HUB);
  assert.equal(resolveAuthenticatedView('exercicios-prontos'), VIEW.HUB);
  assert.equal(resolveAuthenticatedView('exercise', { hasProblem: false }), VIEW.HUB);
});

test('goToHub grava a rota do hub e nao reescreve quando ja esta nela', () => {
  const location = { hash: '#tutors' };
  goToHub(location);
  assert.equal(location.hash, HUB_HASH);

  location.hash = HUB_HASH;
  goToHub(location);
  assert.equal(location.hash, HUB_HASH);
});

test('as paginas internas continuam com a propria rota', () => {
  assert.equal(resolveAuthenticatedView('tutors'), VIEW.TUTORS);
  assert.equal(resolveAuthenticatedView('minigame'), VIEW.MINIGAME);
  assert.equal(resolveAuthenticatedView('gerador'), VIEW.GENERATOR);
  assert.equal(resolveAuthenticatedView('prova-tutoria'), VIEW.EXAM);
  assert.equal(resolveAuthenticatedView('leaderboard'), VIEW.LEADERBOARD);
  assert.equal(resolveAuthenticatedView('aprendizados'), VIEW.LEARNING);
});
