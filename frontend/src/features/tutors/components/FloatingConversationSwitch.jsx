/**
 * Atalho discreto para trocar a conversa do Assistente.
 * O chat continua sendo o mesmo painel.
 */
import { useState } from 'react';
import { listTutorConversations } from '../services/tutorApi';

export default function FloatingConversationSwitch({ activeId, onOpen, onNew }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [error, setError] = useState('');

  const toggle = async () => {
    const next = !open;
    setOpen(next);
    if (!next) return;
    try {
      const rows = await listTutorConversations({ limit: 20 });
      setItems((rows || []).filter((item) => item.mode === 'assistant').slice(0, 6));
      setError('');
    } catch {
      setItems([]);
      setError('Não foi possível carregar as conversas recentes.');
    }
  };

  return (
    <div className="floating-tutor__history">
      <button
        type="button"
        className="floating-tutor__history-toggle"
        aria-expanded={open}
        onClick={toggle}
      >
        Recentes
      </button>
      {open && (
        <div className="floating-tutor__history-panel">
          <button type="button" onClick={() => { setOpen(false); onNew(); }}>
            Nova conversa
          </button>
          {error && <p role="alert">{error}</p>}
          {!error && items.length === 0 && <p>Nenhuma conversa recente do Assistente.</p>}
          {items.map((item) => (
            <button
              key={item.conversation_id}
              type="button"
              aria-current={item.conversation_id === activeId ? 'true' : undefined}
              onClick={() => {
                setOpen(false);
                onOpen(item.conversation_id);
              }}
            >
              {item.title || item.preview || 'Conversa'}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
