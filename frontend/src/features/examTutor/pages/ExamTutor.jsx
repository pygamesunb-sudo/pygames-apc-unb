import { useMemo, useState } from 'react';
import { FileUp } from 'lucide-react';
import BackToHub from '../../../components/BackToHub';
import TutorFocusToggle from '../../tutors/components/TutorFocusToggle';
import { readTutorFocusMode } from '../../tutors/tutorFocus';
import { sendTutorMessage, tutorErrorMessage } from '../../tutors/services/tutorApi';
import { parseExamXml, tutorExercisePayload } from '../parseExamXml';
import { readExamSession, saveExamSession } from '../examSession';
import '../examTutor.css';

const TUTORS = [
  { mode: 'apc', title: 'LOGAN', detail: 'Lógica e raciocínio algorítmico' },
  { mode: 'python', title: 'CAIO', detail: 'Conceitos e sintaxe Python' },
  { mode: 'debug', title: 'DEBI', detail: 'Interpretação de erros' },
  { mode: 'practice', title: 'TITO', detail: 'Acompanhamento da questão atual' },
  { mode: 'exercise', title: 'MIRA', detail: 'Orientação sobre a questão importada' },
];

const MAX_BYTES = 512 * 1024;

function emptySession(exam) {
  return {
    exam,
    selectedId: exam.questions[0]?.id || '',
    tutorMode: 'apc',
    consent: false,
    studied: [],
    threads: {},
  };
}

function threadKey(questionId, mode) {
  return `${questionId}:${mode}`;
}

export default function ExamTutor({ onBackToHub }) {
  const [session, setSession] = useState(() => readExamSession());
  const [error, setError] = useState('');
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);

  const question = useMemo(() => {
    if (!session) return null;
    return session.exam.questions.find((item) => item.id === session.selectedId) || null;
  }, [session]);

  const payload = question ? tutorExercisePayload(question) : null;
  const thread = session && question
    ? session.threads[threadKey(question.id, session.tutorMode)] || { conversationId: null, messages: [] }
    : { conversationId: null, messages: [] };

  const update = (next) => {
    saveExamSession(next);
    setSession(next);
  };

  const importFile = async (file) => {
    setError('');
    if (!file) return;
    if (file.size > MAX_BYTES) {
      setError('O arquivo passa de 512 KB.');
      return;
    }
    try {
      const text = await file.text();
      const exam = parseExamXml(text);
      update(emptySession(exam));
      setDraft('');
    } catch (err) {
      setError(err.message || 'Não foi possível ler o XML.');
    }
  };

  const send = async (event) => {
    event.preventDefault();
    const message = draft.trim();
    if (!session || !question || !message || sending || !session.consent) return;
    if (session.tutorMode === 'exercise' && !payload) return;
    setSending(true);
    setError('');
    try {
      const body = {
        mode: session.tutorMode,
        surface: 'page',
        message,
        focus_mode: readTutorFocusMode(),
      };
      if (thread.conversationId) body.conversation_id = thread.conversationId;
      if (session.tutorMode === 'exercise' && payload) body.exercise = payload;
      const response = await sendTutorMessage(body);
      const messages = [
        ...thread.messages,
        { role: 'user', content: message },
        { role: 'assistant', content: response.reply },
      ];
      const studied = session.studied.includes(question.id)
        ? session.studied
        : [...session.studied, question.id];
      update({
        ...session,
        studied,
        threads: {
          ...session.threads,
          [threadKey(question.id, session.tutorMode)]: {
            conversationId: response.conversation_id,
            messages,
          },
        },
      });
      setDraft('');
    } catch (err) {
      setError(tutorErrorMessage(err));
    } finally {
      setSending(false);
    }
  };

  if (!session) {
    return (
      <div className="page-with-hub-back">
      <BackToHub onClick={onBackToHub} />
      <section className="exam-tutor card">
        <header>
          <h2>Prova com Tutoria</h2>
          <p>Importe questões em XML e estude com orientação personalizada dos Tutores IA.</p>
        </header>
        <label className="btn-primary exam-tutor__import">
          <FileUp size={16} aria-hidden="true" />
          Importar prova
          <input
            type="file"
            accept=".xml,text/xml,application/xml"
            onChange={(event) => importFile(event.target.files?.[0])}
          />
        </label>
        {error && <p className="exam-tutor__error" role="alert">{error}</p>}
        <p className="exam-tutor__note">
          A leitura reconhece lista simples, Moodle XML e IMS QTI. O arquivo real do professor ainda precisa ser conferido. O XML não é gravado no servidor.
        </p>
      </section>
      </div>
    );
  }

  const studiedCount = session.studied.length;
  return (
    <div className="page-with-hub-back">
    <BackToHub onClick={onBackToHub} />
    <section className="exam-study">
      <header className="exam-study__top card">
        <div>
          <h2>{session.exam.title || 'Prova importada'}</h2>
          <p>{session.exam.questions.length} questões · formato {session.exam.format}</p>
        </div>
        <p>Estudadas nesta sessão: {studiedCount} de {session.exam.questions.length}</p>
        <label className="btn-secondary exam-tutor__import">
          Trocar XML
          <input
            type="file"
            accept=".xml,text/xml,application/xml"
            onChange={(event) => importFile(event.target.files?.[0])}
          />
        </label>
      </header>

      {error && <p className="exam-tutor__error" role="alert">{error}</p>}

      <div className="exam-study__grid">
        <aside className="card exam-study__list" aria-label="Questões">
          <h3>Questões</h3>
          <ol>
            {session.exam.questions.map((item, index) => (
              <li key={item.id}>
                <button
                  type="button"
                  className={item.id === question?.id ? 'is-active' : ''}
                  aria-current={item.id === question?.id ? 'true' : undefined}
                  onClick={() => update({ ...session, selectedId: item.id })}
                >
                  <span>{index + 1}. {item.title}</span>
                  {session.studied.includes(item.id) && <small>estudada</small>}
                </button>
              </li>
            ))}
          </ol>
        </aside>

        <article className="card exam-study__question" aria-live="polite">
          <h3>{question?.title}</h3>
          {question?.type && <p>Tipo: {question.type}</p>}
          {question?.topic && <p>Conteúdo de APC: {question.topic}</p>}
          <p>{question?.statement}</p>
          {question?.input && <p><strong>Entrada: </strong>{question.input}</p>}
          {question?.output && <p><strong>Saída: </strong>{question.output}</p>}
          {question?.exampleInput && <p><strong>Exemplo de entrada: </strong>{question.exampleInput}</p>}
          {question?.exampleOutput && <p><strong>Exemplo de saída: </strong>{question.exampleOutput}</p>}
        </article>

        <aside className="card exam-study__chat">
          <h3>Tutor</h3>
          <label htmlFor="exam-tutor-mode">Tutor selecionado</label>
          <select
            id="exam-tutor-mode"
            className="input"
            value={session.tutorMode}
            onChange={(event) => update({ ...session, tutorMode: event.target.value })}
          >
            {TUTORS.map((tutor) => (
              <option key={tutor.mode} value={tutor.mode}>{tutor.title} — {tutor.detail}</option>
            ))}
          </select>
          <TutorFocusToggle />
          <p className="exam-tutor__note">
            {session.tutorMode === 'exercise'
              ? 'MIRA recebe o enunciado público pelo campo de exercício já existente. Gabarito não entra.'
              : 'LOGAN, CAIO, DEBI e TITO seguem o método socrático atual. O servidor ainda não anexa a prova importada ao contexto desses modos.'}
          </p>
          <div className="exam-study__log" aria-live="polite">
            {thread.messages.map((item, index) => (
              <p key={`${item.role}-${index}`} className={item.role === 'assistant' ? 'is-tutor' : ''}>
                <strong>{item.role === 'assistant' ? 'Tutor' : 'Você'}</strong>
                {item.content}
              </p>
            ))}
            {thread.messages.length === 0 && <p>Nenhuma mensagem nesta questão com este tutor.</p>}
          </div>
          <label className="exam-tutor__consent">
            <input
              type="checkbox"
              checked={session.consent}
              onChange={(event) => update({ ...session, consent: event.target.checked })}
            />
            Autorizo enviar o enunciado público desta questão ao tutor, sem gabarito.
          </label>
          {session.tutorMode === 'exercise' && !payload && (
            <p className="exam-tutor__note">
              Esta questão não tem todos os campos que o contrato atual exige para a MIRA. Nada foi inventado para completar o envio.
            </p>
          )}
          <form onSubmit={send}>
            <label htmlFor="exam-tutor-message">Mensagem</label>
            <textarea
              id="exam-tutor-message"
              className="input"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault();
                  event.currentTarget.form?.requestSubmit();
                }
              }}
            />
            <button
              type="submit"
              className="btn-primary"
              disabled={sending || !session.consent || !draft.trim() || (session.tutorMode === 'exercise' && !payload)}
            >
              {sending ? 'Enviando…' : 'Enviar'}
            </button>
          </form>
        </aside>
      </div>
    </section>
    </div>
  );
}
