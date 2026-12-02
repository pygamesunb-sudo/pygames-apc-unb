/**
 * pagina dos tutores agentes de aprendizagem (Tutors.jsx).
 * Branch comment: leitura academica do codigo, sem mudar o comportamento.
 */
import { useCallback, useEffect, useState } from 'react';
import { Brain, Bug, Code2, GraduationCap, ListChecks } from 'lucide-react';
import TutorCard from '../components/TutorCard';
import TutorChat from '../components/TutorChat';
import TutorExerciseGenerator from '../components/TutorExerciseGenerator';
import TutorConversationSidebar from '../components/TutorConversationSidebar';
import {
  getTutorConversation,
  listTutorConversations,
  updateTutorConversation,
} from '../services/tutorApi';
import { readConversationFromUrl, writeConversationInUrl } from '../tutorHistory';
import BackToHub from '../../../components/BackToHub';
import '../tutors.css';

const TUTORS = [
  {
    mode: 'apc',
    title: 'Tutor APC (LOGAN)',
    description: 'Tutor APC. Guia o pensamento computacional sem entregar código pronto.',
    icon: GraduationCap,
    color: '#a78bfa',
  },
  {
    mode: 'python',
    title: 'Tutor Python (CAIO)',
    description: 'Tutor Python. Ajuda com sintaxe, indentação, tipos e funções nativas.',
    icon: Code2,
    color: '#22d3ee',
  },
  {
    mode: 'debug',
    title: 'Debugador (DEBI)',
    description: 'Debugadora. Ajuda a rastrear o erro do console sem entregar a linha corrigida.',
    icon: Bug,
    color: '#f59e0b',
  },
  {
    mode: 'practice',
    title: 'Treinador de Exercícios (TITO)',
    description: 'Treinador. Acompanha o exercício atual, uma etapa de cada vez.',
    icon: ListChecks,
    color: '#10b981',
  },
  {
    mode: 'exercise_generator',
    title: 'Tutor de Exercícios (MIRA)',
    description: 'Cria um desafio no seu tema e tutora esse exercício sem revelar a solução.',
    icon: Brain,
    color: '#c4b5fd',
  },
];

const HISTORY_ERROR = 'Não foi possível carregar suas conversas agora.';

function tutorByMode(mode) {
  return TUTORS.find((item) => item.mode === mode) || null;
}

export default function Tutors({ onBackToHub }) {
  const [selected, setSelected] = useState(null);
  const [session, setSession] = useState({ id: undefined, nonce: 0 });
  const [conversations, setConversations] = useState([]);
  const [archived, setArchived] = useState([]);
  const [showArchived, setShowArchived] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState('');

  const refreshHistory = useCallback(async (archivedView = showArchived) => {
    setHistoryLoading(true);
    setHistoryError('');
    try {
      const rows = await listTutorConversations({
        includeArchived: archivedView,
        limit: 20,
      });
      if (archivedView) setArchived((rows || []).filter((item) => item.archived));
      else setConversations(rows || []);
    } catch {
      setHistoryError(HISTORY_ERROR);
    } finally {
      setHistoryLoading(false);
    }
  }, [showArchived]);

  useEffect(() => {
    refreshHistory(false);
    const saved = readConversationFromUrl();
    if (!saved) return undefined;
    let cancelled = false;
    getTutorConversation(saved)
      .then((detail) => {
        if (cancelled || !detail) return;
        const tutor = tutorByMode(detail.mode);
        if (!tutor) return;
        setSelected(tutor);
        setSession({ id: detail.conversation_id, nonce: 1 });
      })
      .catch(() => {
        writeConversationInUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [refreshHistory]);

  const openTutor = (tutor) => {
    setSelected(tutor);
    setSession((current) => ({ id: undefined, nonce: current.nonce + 1 }));
    writeConversationInUrl('');
  };

  const openConversation = (item) => {
    const tutor = tutorByMode(item.mode);
    if (!tutor) return;
    setSelected(tutor);
    setSession((current) => ({ id: item.conversation_id, nonce: current.nonce + 1 }));
    writeConversationInUrl(item.conversation_id);
  };

  const startBlank = () => {
    setSession((current) => ({ id: null, nonce: current.nonce + 1 }));
    writeConversationInUrl('');
    if (!selected) setSelected(TUTORS[0]);
  };

  const rememberConversation = useCallback((conversationId) => {
    if (!conversationId) {
      writeConversationInUrl('');
      return;
    }
    writeConversationInUrl(conversationId);
    refreshHistory(showArchived);
  }, [refreshHistory, showArchived]);

  const rename = async (item, title) => {
    await updateTutorConversation(item.conversation_id, { title });
    refreshHistory(showArchived);
  };

  const archive = async (item) => {
    await updateTutorConversation(item.conversation_id, { archived: true });
    if (session.id === item.conversation_id) startBlank();
    refreshHistory(showArchived);
  };

  const restore = async (item) => {
    await updateTutorConversation(item.conversation_id, { archived: false });
    refreshHistory(true);
  };

  const chat = selected?.mode === 'exercise_generator' ? (
    <TutorExerciseGenerator
      key={`exercise-${session.nonce}`}
      title={selected.title}
      description={selected.description}
      initialConversationId={session.id || null}
      onConversationChange={rememberConversation}
      onBack={() => {
        setSelected(null);
        writeConversationInUrl('');
      }}
    />
  ) : selected ? (
    <TutorChat
      key={`${selected.mode}-${session.nonce}`}
      mode={selected.mode}
      surface="page"
      title={selected.title}
      description={selected.description}
      initialConversationId={session.id}
      onConversationChange={rememberConversation}
      onBack={() => {
        setSelected(null);
        writeConversationInUrl('');
      }}
    />
  ) : (
    <>
      <header className="tutors-page__intro">
        <h2>Tutores agentes de aprendizagem</h2>
        <p>Escolha um perfil. O tutor conduz o raciocínio antes de mostrar uma solução.</p>
      </header>
      <div className="tutors-grid">
        {TUTORS.map((tutor) => (
          <TutorCard key={tutor.mode} tutor={tutor} onSelect={openTutor} />
        ))}
      </div>
      <section className="tutors-reference">
        <h3>Referencial teórico</h3>
        <p>
          Os tutores usam estes dois livros como base, antes da personalidade de cada um.
        </p>
        <p>
          Pense Python, 2ª edição, de Allen Downey, tradução de Jeffrey Elkner.
          {' '}
          <a href="https://penseallen.github.io/PensePython2e/" target="_blank" rel="noreferrer">
            https://penseallen.github.io/PensePython2e/
          </a>
        </p>
        <p>
          Python Fluente, 2ª edição, de Luciano Ramalho, © 2023. Tradução de Fluent Python,
          Second Edition, por Paulo C. e produção de Luciano Ramalho. Licença aberta
          CC BY-NC-ND 4.0: crédito ao autor, sem uso comercial e sem republicar versão modificada.
          {' '}
          <a href="https://github.com/pythonfluente/pythonfluente2e" target="_blank" rel="noreferrer">
            https://github.com/pythonfluente/pythonfluente2e
          </a>
        </p>
      </section>
    </>
  );

  return (
    <div className="page-with-hub-back animate-fade-in">
      <BackToHub onClick={onBackToHub} />
      <div className="tutors-shell">
      <TutorConversationSidebar
        conversations={conversations}
        archived={archived}
        loading={historyLoading}
        error={historyError}
        activeId={session.id || ''}
        showArchived={showArchived}
        onToggleArchived={() => {
          const next = !showArchived;
          setShowArchived(next);
          refreshHistory(next);
        }}
        onOpen={openConversation}
        onNew={startBlank}
        onRename={rename}
        onArchive={archive}
        onRestore={restore}
      />
      <div className="tutors-page">
        {chat}
      </div>
    </div>
    </div>
  );
}
