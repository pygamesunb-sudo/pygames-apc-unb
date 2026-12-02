/**
 * Rotas autenticadas por hash. O Hub e a pagina inicial.
 * #home e atalhos antigos continuam abrindo o Hub.
 */
export const VIEW = {
  HOME: 'home',
  LOADING: 'loading',
  EXERCISE: 'exercise',
  MINIGAME: 'minigame',
  LEADERBOARD: 'leaderboard',
  LEARNING: 'aprendizados',
  HISTORY: 'history',
  CONVERSATIONS: 'conversas',
  DOCS: 'docs',
  PRIVACY: 'privacidade',
  TERMS: 'termos',
  SOCRATIC: 'tutores-socraticos',
  TUTORS: 'tutors',
  HUB: 'hub',
  GENERATOR: 'gerador',
  EXAM: 'prova-tutoria',
  READY: 'exercicios-prontos',
};

export const HUB_HASH = `#${VIEW.HUB}`;

export function isLegacyHomeHash(hash) {
  return hash === '' || hash === VIEW.HOME || hash === 'beecrowd' || hash === VIEW.READY;
}

export function goToHub(location = globalThis.window?.location) {
  if (!location || location.hash === HUB_HASH) return;
  location.hash = HUB_HASH;
}

export function resolveGuestView(hash) {
  if (hash === VIEW.PRIVACY) return 'privacy';
  if (hash === VIEW.TERMS) return 'terms';
  if (hash === 'recursos') return 'resources';
  if (hash === 'como-funciona') return 'how';
  if (hash === 'sobre') return 'about';
  if (hash === 'historia') return 'story';
  if (hash === 'contato') return 'contact';
  return 'home';
}

export function resolveAuthenticatedView(hash, { hasProblem = false } = {}) {
  if (isLegacyHomeHash(hash)) return VIEW.HUB;
  if (!Object.values(VIEW).includes(hash)) return null;
  if ((hash === VIEW.EXERCISE || hash === VIEW.LOADING) && !hasProblem) return VIEW.HUB;
  return hash;
}
