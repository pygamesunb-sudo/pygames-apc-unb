/**
 * Biblioteca das conversas do próprio aluno.
 * Lê, renomeia e arquiva pelos endpoints que os tutores já usam.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import BackToHub from '../../components/BackToHub';
import TutorConversationMenu from '../tutors/components/TutorConversationMenu';
import { groupConversations } from '../tutors/tutorHistory';
import {
  getTutorConversation,
  listTutorConversations,
  updateTutorConversation,
} from '../tutors/services/tutorApi';
import {
  LIBRARY_ERROR,
  TUTOR_FILTERS,
  activityCursor,
  filterConversations,
  formatConversationDate,
  resumeTarget,
  tutorLabel,
} from './conversationLibrary';
import './conversations.css';

function mergeRows(current, incoming) {
  const seen = new Set(current.map((item) => item.conversation_id));
  const next = [...current];
  for (const item of incoming) {
    if (!seen.has(item.conversation_id)) next.push(item);
  }
  return next;
}

export default function MyConversations({ onBackToHub, onResume, onNewConversation }) {
  const [conversations, setConversations] = useState([]);
  const [archived, setArchived] = useState([]);
  const [showArchived, setShowArchived] = useState(false);
  const [query, setQuery] = useState('');
  const [tutor, setTutor] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [canLoadMore, setCanLoadMore] = useState(false);
  const [listOpen, setListOpen] = useState(false);
  const [selectedId, setSelectedId] = useState('');
  const [detail, setDetail] = useState(null);
  const [detailError, setDetailError] = useState('');
  const [detailLoading, setDetailLoading] = useState(false);
  const loadSeq = useRef(0);

  const loadPage = useCallback(async ({ archivedView, before, replace }) => {
    const seq = ++loadSeq.current;
    setLoading(true);
    setError('');
    try {
      const rows = await listTutorConversations({
        includeArchived: archivedView,
        limit: 50,
        before,
      });
      if (seq !== loadSeq.current) return;
      const page = rows || [];
      if (archivedView) {
        const onlyArchived = page.filter((item) => item.archived);
        setArchived((current) => (replace ? onlyArchived : mergeRows(current, onlyArchived)));
      } else {
        setConversations((current) => (replace ? page : mergeRows(current, page)));
      }
      setCanLoadMore(page.length === 50);
    } catch {
      if (seq === loadSeq.current) setError(LIBRARY_ERROR);
    } finally {
      if (seq === loadSeq.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPage({ archivedView: false, replace: true });
  }, [loadPage]);

  const visible = filterConversations(showArchived ? archived : conversations, { query, tutor });
  const groups = groupConversations(visible);
  const selected = (showArchived ? archived : conversations).find(
    (item) => item.conversation_id === selectedId,
  );

  const openDetail = async (item) => {
    setSelectedId(item.conversation_id);
    setListOpen(false);
    setDetail(null);
    setDetailError('');
    setDetailLoading(true);
    try {
      const loaded = await getTutorConversation(item.conversation_id);
      setDetail(loaded);
    } catch {
      setDetailError(LIBRARY_ERROR);
    } finally {
      setDetailLoading(false);
    }
  };

  const resume = (item) => {
    const target = resumeTarget(item);
    if (!target) return;
    if (target.kind === 'reading') {
      openDetail(item);
      return;
    }
    onResume?.(item);
  };

  const rename = async (item, title) => {
    setNotice('');
    try {
      await updateTutorConversation(item.conversation_id, { title });
      const apply = (rows) => rows.map((row) => (
        row.conversation_id === item.conversation_id ? { ...row, title } : row
      ));
      setConversations(apply);
      setArchived(apply);
      setDetail((current) => (
        current?.conversation_id === item.conversation_id ? { ...current, title } : current
      ));
    } catch {
      setNotice(LIBRARY_ERROR);
    }
  };

  const archive = async (item, archivedFlag) => {
    setNotice('');
    try {
      await updateTutorConversation(item.conversation_id, { archived: archivedFlag });
      if (archivedFlag) {
        setConversations((rows) => rows.filter((row) => row.conversation_id !== item.conversation_id));
        setArchived((rows) => [{ ...item, archived: true }, ...rows.filter((row) => row.conversation_id !== item.conversation_id)]);
      } else {
        setArchived((rows) => rows.filter((row) => row.conversation_id !== item.conversation_id));
        setConversations((rows) => [{ ...item, archived: false }, ...rows.filter((row) => row.conversation_id !== item.conversation_id)]);
      }
      if (selectedId === item.conversation_id) {
        setSelectedId('');
        setDetail(null);
      }
    } catch {
      setNotice(LIBRARY_ERROR);
    }
  };

  const list = (
    <aside className={`conversation-library__list ${listOpen ? 'conversation-library__list--open' : ''}`} aria-label="Minhas conversas">
      <label className="conversation-library__field">
        <span>Buscar por título</span>
        <input
          className="input"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Título da conversa"
        />
      </label>
      <label className="conversation-library__field">
        <span>Tutor</span>
        <select className="input" value={tutor} onChange={(event) => setTutor(event.target.value)}>
          {TUTOR_FILTERS.map((option) => (
            <option key={option.id || 'all'} value={option.id}>{option.label}</option>
          ))}
        </select>
      </label>
      <button type="button" className="btn-secondary conversation-library__new" onClick={onNewConversation}>
        Nova conversa
      </button>
      {loading && visible.length === 0 && <p className="conversation-library__status">Carregando conversas...</p>}
      {error && (
        <div role="alert">
          <p className="conversation-library__status">{error}</p>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => loadPage({ archivedView: showArchived, replace: true })}
          >
            Tentar novamente
          </button>
        </div>
      )}
      {!loading && !error && visible.length === 0 && (
        <p className="conversation-library__status">
          {query
            ? 'Nenhuma conversa com esse título.'
            : showArchived
              ? 'Nenhuma conversa arquivada.'
              : 'Suas conversas com os tutores aparecerão aqui.'}
        </p>
      )}
      {groups.map((group) => (
        <section key={group.id} className="conversation-library__group">
          <h3>{group.label}</h3>
          {group.items.map((item) => {
            const active = item.conversation_id === selectedId;
            return (
              <article key={item.conversation_id} className={`conversation-library__item ${active ? 'conversation-library__item--active' : ''}`}>
                <button
                  type="button"
                  className="conversation-library__open"
                  aria-current={active ? 'true' : undefined}
                  onClick={() => openDetail(item)}
                >
                  <strong>{item.title || item.preview || 'Conversa'}</strong>
                  <span>{tutorLabel(item.mode)}</span>
                  <time dateTime={activityCursor(item)}>{formatConversationDate(item)}</time>
                </button>
                <div className="conversation-library__actions">
                  <button type="button" className="btn-secondary" onClick={() => resume(item)}>
                    {resumeTarget(item)?.kind === 'reading' ? 'Ler conversa' : 'Retomar'}
                  </button>
                  <TutorConversationMenu
                    title={item.title || ''}
                    archiveLabel={showArchived ? 'Restaurar' : 'Arquivar'}
                    onRename={(title) => rename(item, title)}
                    onArchive={() => archive(item, !showArchived)}
                  />
                </div>
              </article>
            );
          })}
        </section>
      ))}
      {canLoadMore && (
        <button
          type="button"
          className="btn-secondary"
          disabled={loading}
          onClick={() => {
            const source = showArchived ? archived : conversations;
            const cursor = activityCursor(source[source.length - 1]);
            if (cursor) loadPage({ archivedView: showArchived, before: cursor, replace: false });
          }}
        >
          Conversas mais antigas
        </button>
      )}
      <button
        type="button"
        className="conversation-library__archived"
        onClick={() => {
          const next = !showArchived;
          setShowArchived(next);
          setSelectedId('');
          setDetail(null);
          loadPage({ archivedView: next, replace: true });
        }}
      >
        {showArchived ? 'Conversas recentes' : 'Conversas arquivadas'}
      </button>
      {notice && <p className="conversation-library__status" role="alert">{notice}</p>}
    </aside>
  );

  return (
    <div className="page-with-hub-back animate-fade-in">
      <BackToHub onClick={onBackToHub} />
      <header className="conversation-library__intro">
        <h2>Minhas Conversas</h2>
        <p>As conversas desta conta, com o tutor e o ponto em que o estudo parou.</p>
      </header>
      <button type="button" className="conversation-library__toggle" onClick={() => setListOpen(true)}>
        Conversas
      </button>
      {listOpen && (
        <button type="button" className="conversation-library__backdrop" aria-label="Fechar conversas" onClick={() => setListOpen(false)} />
      )}
      <div className="conversation-library">
        {list}
        <section className="conversation-library__detail" aria-live="polite">
          {!selected && (
            <p>Escolha uma conversa para ver as mensagens e continuar com o mesmo tutor.</p>
          )}
          {detailLoading && <p>Carregando conversa...</p>}
          {detailError && <p role="alert">{detailError}</p>}
          {detail && selected && (
            <>
              <h3>{detail.title || selected.title || 'Conversa'}</h3>
              <p>{tutorLabel(detail.mode || selected.mode)}</p>
              <p>{formatConversationDate(detail.last_message_at ? detail : selected)}</p>
              {detail.exercise?.title && (
                <p>Exercício associado: {detail.exercise.title}</p>
              )}
              <div className="conversation-library__messages">
                {(detail.messages || []).map((message) => (
                  <p key={message.message_id}>
                    <strong>{message.role === 'assistant' ? 'Tutor' : 'Você'}: </strong>
                    {message.content}
                  </p>
                ))}
                {(detail.messages || []).length === 0 && <p>Esta conversa ainda não tem mensagens.</p>}
              </div>
              <button type="button" className="btn-primary" onClick={() => resume(selected)}>
                {resumeTarget(selected)?.kind === 'reading' ? 'Ler conversa' : 'Retomar'}
              </button>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
