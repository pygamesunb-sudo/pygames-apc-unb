/**
 * Biblioteca pessoal das conversas já gravadas dos tutores.
 * A lista, o dono e as mensagens continuam em /api/tutors/conversations.
 */

export const LIBRARY_ERROR = 'Não foi possível carregar suas conversas agora.';

const MIRA_MODES = new Set(['exercise', 'exercise_generator']);

export const TUTOR_LABELS = {
  apc: 'Tutor APC (LOGAN)',
  python: 'Tutor Python (CAIO)',
  debug: 'Debugador (DEBI)',
  practice: 'Treinador de Exercícios (TITO)',
  exercise: 'Tutor de Exercícios (MIRA)',
  exercise_generator: 'Tutor de Exercícios (MIRA)',
  assistant: 'Assistente',
};

export const TUTOR_FILTERS = [
  { id: '', label: 'Todos os tutores' },
  { id: 'apc', label: TUTOR_LABELS.apc },
  { id: 'python', label: TUTOR_LABELS.python },
  { id: 'debug', label: TUTOR_LABELS.debug },
  { id: 'practice', label: TUTOR_LABELS.practice },
  { id: 'mira', label: TUTOR_LABELS.exercise_generator },
  { id: 'assistant', label: TUTOR_LABELS.assistant },
];

export function tutorLabel(mode) {
  return TUTOR_LABELS[mode] || 'Tutor';
}

export function conversationMatches(item, { query = '', tutor = '' } = {}) {
  if (!item) return false;
  if (tutor === 'mira' && !MIRA_MODES.has(item.mode)) return false;
  if (tutor && tutor !== 'mira' && item.mode !== tutor) return false;
  const needle = String(query).trim().toLocaleLowerCase('pt-BR');
  if (!needle) return true;
  const title = `${item.title || ''} ${item.preview || ''}`.toLocaleLowerCase('pt-BR');
  return title.includes(needle);
}

export function filterConversations(items, criteria) {
  return (items || []).filter((item) => conversationMatches(item, criteria));
}

export function formatConversationDate(item, format) {
  const raw = String(item?.last_message_at || item?.updated_at || item?.created_at || '');
  const parsed = Date.parse(raw.replace(/-\d{6}$/, ''));
  if (Number.isNaN(parsed)) return '';
  const date = new Date(parsed);
  if (typeof format === 'function') return format(date);
  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(date);
}

export function activityCursor(item) {
  return item?.last_message_at || item?.updated_at || item?.created_at || '';
}

/**
 * Abrir uma conversa antiga não cria outro registro.
 * O Assistente volta para o painel flutuante.
 * A prova importada não tem o XML guardado, então a retomada fica na leitura.
 */
export function resumeTarget(item) {
  if (!item?.conversation_id || !item?.mode) return null;
  if (item.mode === 'assistant') {
    return { kind: 'assistant', conversationId: item.conversation_id, createsConversation: false };
  }
  if (item.mode === 'exercise') {
    return { kind: 'reading', conversationId: item.conversation_id, createsConversation: false };
  }
  return {
    kind: 'tutor',
    conversationId: item.conversation_id,
    mode: item.mode,
    createsConversation: false,
  };
}
