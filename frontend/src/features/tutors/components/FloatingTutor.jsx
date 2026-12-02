/**
 * peca de tela dos tutores (FloatingTutor.jsx).
 * Branch comment: leitura academica do codigo, sem mudar o comportamento.
 */
import { useEffect, useRef, useState } from 'react';
import { MessageCircle } from 'lucide-react';
import TutorChat from './TutorChat';
import FloatingConversationSwitch from './FloatingConversationSwitch';
import '../tutors.css';

export default function FloatingTutor({
  problemId = null,
  code = null,
  raised = false,
  resumeRequest = null,
}) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [chatKey, setChatKey] = useState('latest');
  const [initialId, setInitialId] = useState(undefined);
  const buttonRef = useRef(null);
  const hasExercise = Boolean(problemId);

  useEffect(() => {
    if (!resumeRequest?.id) return;
    setMounted(true);
    setOpen(true);
    setInitialId(resumeRequest.id);
    setChatKey(`${resumeRequest.id}-${resumeRequest.nonce}`);
  }, [resumeRequest]);

  const openPanel = () => {
    setMounted(true);
    setOpen(true);
  };

  const closePanel = () => {
    setOpen(false);
    buttonRef.current?.focus();
  };

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') closePanel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  return (
    <div className={`floating-tutor ${raised ? 'floating-tutor--raised' : ''}`}>
      {mounted && (
        <div
          id="floating-tutor-panel"
          className={`floating-tutor__panel ${open ? 'floating-tutor__panel--open' : ''}`}
          role="dialog"
          aria-modal="false"
          aria-label="Assistente"
          hidden={!open}
        >
          <FloatingConversationSwitch
            activeId={initialId}
            onOpen={(conversationId) => {
              setInitialId(conversationId);
              setChatKey(`${conversationId}-${Date.now()}`);
            }}
            onNew={() => {
              setInitialId(null);
              setChatKey(`new-${Date.now()}`);
            }}
          />
          <TutorChat
            key={chatKey}
            mode="assistant"
            surface="floating"
            title="Assistente"
            description="Pergunte sem sair da página."
            problemId={hasExercise ? problemId : null}
            code={hasExercise ? code : null}
            contextNote={hasExercise ? 'Vou considerar o exercício aberto e o código do editor.' : null}
            initialConversationId={initialId}
            onClose={closePanel}
            active={open}
          />
        </div>
      )}
      <button
        type="button"
        ref={buttonRef}
        className="floating-tutor__button"
        aria-expanded={open}
        aria-controls="floating-tutor-panel"
        aria-label={open ? 'Fechar assistente' : 'Abrir assistente'}
        onClick={() => (open ? closePanel() : openPanel())}
      >
        <MessageCircle size={20} aria-hidden="true" />
        <span>Tutor</span>
      </button>
    </div>
  );
}
