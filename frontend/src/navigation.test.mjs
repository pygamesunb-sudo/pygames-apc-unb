import assert from 'node:assert/strict';
import test from 'node:test';
import { HUB_HASH, VIEW, goToHub, resolveAuthenticatedView, resolveGuestView } from './navigation.js';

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
  assert.equal(resolveAuthenticatedView('conversas'), VIEW.CONVERSATIONS);
  assert.equal(resolveAuthenticatedView('history'), VIEW.HISTORY);
  assert.equal(resolveAuthenticatedView('privacidade'), VIEW.PRIVACY);
  assert.equal(resolveAuthenticatedView('termos'), VIEW.TERMS);
});

test('visitante abre as paginas publicas antes do login', () => {
  assert.equal(resolveGuestView(''), 'home');
  assert.equal(resolveGuestView('inicio'), 'home');
  assert.equal(resolveGuestView('hub'), 'home');
  assert.equal(resolveGuestView('recursos'), 'resources');
  assert.equal(resolveGuestView('como-funciona'), 'how');
  assert.equal(resolveGuestView('sobre'), 'about');
  assert.equal(resolveGuestView('historia'), 'story');
  assert.equal(resolveGuestView('contato'), 'contact');
  assert.equal(resolveGuestView('privacidade'), 'privacy');
  assert.equal(resolveGuestView('termos'), 'terms');
});

test('as paginas publicas nao substituem as rotas autenticadas', () => {
  assert.equal(resolveAuthenticatedView('recursos'), null);
  assert.equal(resolveAuthenticatedView('como-funciona'), null);
  assert.equal(resolveAuthenticatedView('sobre'), null);
  assert.equal(resolveAuthenticatedView('historia'), null);
  assert.equal(resolveAuthenticatedView('history'), VIEW.HISTORY);
  assert.equal(resolveAuthenticatedView('contato'), null);
  assert.equal(resolveAuthenticatedView('inicio'), null);
});
