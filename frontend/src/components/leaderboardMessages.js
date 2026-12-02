/**
 * Mensagens do ranking. O componente so exibe o texto; o teste cobre a falha de carga.
 */
export function leaderboardLoadError(board) {
  return board === 'learning'
    ? 'Nao foi possivel carregar o placar de aprendizados. Tente novamente.'
    : 'Nao foi possivel carregar o ranking global. Tente novamente.';
}

export function retryLeaderboardLoad(reload = () => window.location.reload()) {
  reload();
}
